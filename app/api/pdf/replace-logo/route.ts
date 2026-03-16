import { promises as fs } from "fs";
import { NextResponse } from "next/server";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { getTemplatePdfPath } from "@/lib/pdf/templatePath";

export const runtime = "nodejs";
const FOOTER_CLEAR_HEIGHT = 72;
const RENDER_SCALE = 2;
const MAX_LOGO_FILL_RATIO = 0.82;

type PdfRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

function getButtonRect(button: unknown): PdfRect | null {
  const acroField = (button as { acroField?: { getWidgets?: () => unknown[] } })
    .acroField;
  const widgets = acroField?.getWidgets?.();

  if (!widgets || widgets.length === 0) {
    return null;
  }

  const firstWidget = widgets[0] as {
    getRectangle?: () => { x?: number; y?: number; width?: number; height?: number };
  };

  const rect = firstWidget.getRectangle?.();
  if (
    rect?.x === undefined ||
    rect?.y === undefined ||
    rect.width === undefined ||
    rect.height === undefined
  ) {
    return null;
  }

  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

function clampDimension(value: number): number {
  return Math.max(1, Math.round(value));
}

type CropBox = { left: number; top: number; width: number; height: number };

async function detectContentCropBox(uploadedBytes: Buffer): Promise<CropBox | null> {
  const image = sharp(uploadedBytes, { failOn: "none" }).rotate().ensureAlpha();
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;

  if (width < 2 || height < 2) {
    return null;
  }

  const raw = await image.raw().toBuffer();
  const channels = 4;
  const patch = Math.max(1, Math.floor(Math.min(width, height) * 0.03));

  const samplePatch = (startX: number, startY: number) => {
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let aSum = 0;
    let count = 0;

    for (let y = startY; y < Math.min(height, startY + patch); y += 1) {
      for (let x = startX; x < Math.min(width, startX + patch); x += 1) {
        const idx = (y * width + x) * channels;
        rSum += raw[idx];
        gSum += raw[idx + 1];
        bSum += raw[idx + 2];
        aSum += raw[idx + 3];
        count += 1;
      }
    }

    return {
      r: rSum / Math.max(1, count),
      g: gSum / Math.max(1, count),
      b: bSum / Math.max(1, count),
      a: aSum / Math.max(1, count),
    };
  };

  const tl = samplePatch(0, 0);
  const tr = samplePatch(Math.max(0, width - patch), 0);
  const bl = samplePatch(0, Math.max(0, height - patch));
  const br = samplePatch(Math.max(0, width - patch), Math.max(0, height - patch));

  const bg = {
    r: (tl.r + tr.r + bl.r + br.r) / 4,
    g: (tl.g + tr.g + bl.g + br.g) / 4,
    b: (tl.b + tr.b + bl.b + br.b) / 4,
    a: (tl.a + tr.a + bl.a + br.a) / 4,
  };

  const colorThreshold = 30;
  const alphaThreshold = 18;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * channels;
      const r = raw[idx];
      const g = raw[idx + 1];
      const b = raw[idx + 2];
      const a = raw[idx + 3];

      const colorDistance = Math.sqrt(
        (r - bg.r) * (r - bg.r) +
          (g - bg.g) * (g - bg.g) +
          (b - bg.b) * (b - bg.b),
      );
      const alphaDistance = Math.abs(a - bg.a);
      const isContent = colorDistance > colorThreshold || alphaDistance > alphaThreshold;

      if (isContent) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  const margin = 2;
  const left = Math.max(0, minX - margin);
  const top = Math.max(0, minY - margin);
  const right = Math.min(width - 1, maxX + margin);
  const bottom = Math.min(height - 1, maxY + margin);
  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;

  const changed =
    left > 0 || top > 0 || right < width - 1 || bottom < height - 1;
  const keepsEnough =
    cropWidth >= Math.floor(width * 0.2) && cropHeight >= Math.floor(height * 0.2);

  if (!changed || !keepsEnough) {
    return null;
  }

  return {
    left,
    top,
    width: cropWidth,
    height: cropHeight,
  };
}

async function buildLogoPng(
  uploadedBytes: Buffer,
  targetWidth: number,
  targetHeight: number,
) {
  const normalizedWidth = clampDimension(targetWidth);
  const normalizedHeight = clampDimension(targetHeight);
  const renderWidth = clampDimension(normalizedWidth * RENDER_SCALE);
  const renderHeight = clampDimension(normalizedHeight * RENDER_SCALE);
  const maxVisibleWidth = clampDimension(renderWidth * MAX_LOGO_FILL_RATIO);
  const maxVisibleHeight = clampDimension(renderHeight * MAX_LOGO_FILL_RATIO);

  let pipeline = sharp(uploadedBytes, { failOn: "none" }).rotate().ensureAlpha();
  const cropBox = await detectContentCropBox(uploadedBytes);
  if (cropBox) {
    pipeline = pipeline.extract({
      left: cropBox.left,
      top: cropBox.top,
      width: cropBox.width,
      height: cropBox.height,
    });
  }

  const contained = await pipeline
    .resize({
      width: maxVisibleWidth,
      height: maxVisibleHeight,
      fit: "contain",
      kernel: sharp.kernel.lanczos3,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .toBuffer();

  const xPadding = Math.max(0, renderWidth - maxVisibleWidth);
  const yPadding = Math.max(0, renderHeight - maxVisibleHeight);

  return sharp(contained, { failOn: "none" })
    .extend({
      left: Math.floor(xPadding / 2),
      right: Math.ceil(xPadding / 2),
      top: Math.floor(yPadding / 2),
      bottom: Math.ceil(yPadding / 2),
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    })
    .png({
      palette: false,
      compressionLevel: 6,
      effort: 10,
      adaptiveFiltering: true,
    })
    .toBuffer();
}

function sanitizeCompanyName(raw: string): string {
  return raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.+$/g, "")
    .slice(0, 80);
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const logo = formData.get("logo");
    const companyNameRaw = formData.get("companyName");
    const companyName =
      typeof companyNameRaw === "string" ? sanitizeCompanyName(companyNameRaw) : "";

    if (!(logo instanceof File)) {
      return NextResponse.json(
        { error: "Missing logo upload. Send multipart/form-data with field 'logo'." },
        { status: 400 },
      );
    }

    if (logo.size === 0) {
      return NextResponse.json(
        { error: "Uploaded logo file is empty." },
        { status: 400 },
      );
    }

    if (!companyName) {
      return NextResponse.json(
        { error: "Company name is required." },
        { status: 400 },
      );
    }

    const templatePath = getTemplatePdfPath();
    let templateBytes: Buffer;

    try {
      templateBytes = await fs.readFile(templatePath);
    } catch {
      return NextResponse.json(
        { error: "Template PDF not found at lib/pdf/template.pdf." },
        { status: 500 },
      );
    }

    const pdfDoc = await PDFDocument.load(templateBytes);
    const form = pdfDoc.getForm();
    let logoButton;
    try {
      logoButton = form.getButton("logo");
    } catch {
      try {
        logoButton = form.getButton("Logo");
      } catch {
        return NextResponse.json(
          { error: "Logo field was not found in the template. Expected 'logo' or 'Logo'." },
          { status: 400 },
        );
      }
    }

    const rect = getButtonRect(logoButton);
    if (!rect) {
      return NextResponse.json(
        { error: "Could not determine dimensions for button field 'logo'." },
        { status: 400 },
      );
    }

    const targetWidth = clampDimension(rect.width);
    const targetHeight = clampDimension(rect.height);
    const uploadedBytes = Buffer.from(await logo.arrayBuffer());
    const resizedPng = await buildLogoPng(uploadedBytes, targetWidth, targetHeight);

    const buttonImage = await pdfDoc.embedPng(resizedPng);
    logoButton.setImage(buttonImage);

    form.updateFieldAppearances();

    for (const page of pdfDoc.getPages()) {
      const { width } = page.getSize();
      page.drawRectangle({
        x: 0,
        y: 0,
        width,
        height: FOOTER_CLEAR_HEIGHT,
        color: rgb(1, 1, 1),
      });
    }

    const outputPdf = await pdfDoc.save();
    const outputName = `Employee Direct Deposit Form_${companyName}.pdf`;

    return new Response(Buffer.from(outputPdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${outputName}"`,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json(
      { error: `Failed to replace logo: ${message}` },
      { status: 500 },
    );
  }
}
