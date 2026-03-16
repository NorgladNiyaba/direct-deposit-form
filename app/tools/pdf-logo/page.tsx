"use client";

import { FormEvent, useEffect, useState } from "react";

const DEFAULT_FILE_NAME = "Employee Direct Deposit Form.pdf";

function sanitizeCompanyName(raw: string): string {
  return raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.+$/g, "")
    .slice(0, 80);
}

export default function PdfLogoPage() {
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultFileName, setResultFileName] = useState(DEFAULT_FILE_NAME);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);

  const extractFileName = (contentDisposition: string | null): string => {
    if (!contentDisposition) {
      return DEFAULT_FILE_NAME;
    }

    const match = /filename="([^"]+)"/i.exec(contentDisposition);
    return match?.[1] ?? DEFAULT_FILE_NAME;
  };

  const downloadResult = (url: string, fileName: string) => {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  useEffect(() => {
    return () => {
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
      }
    };
  }, [resultUrl]);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl((currentUrl) => {
        if (currentUrl) {
          URL.revokeObjectURL(currentUrl);
        }
        return null;
      });
      return;
    }

    const previewUrl = URL.createObjectURL(logoFile);
    setLogoPreviewUrl((currentUrl) => {
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
      return previewUrl;
    });

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [logoFile]);

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!logoFile) {
      setError("Please choose a logo image first.");
      return;
    }

    if (!companyName.trim()) {
      setError("Please enter a company name.");
      return;
    }

    setIsLoading(true);

    try {
      const payload = new FormData();
      payload.append("logo", logoFile);
      payload.append("companyName", companyName.trim());

      const response = await fetch("/api/pdf/replace-logo", {
        method: "POST",
        body: payload,
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(data?.error ?? "Failed to generate PDF.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const fileName = extractFileName(response.headers.get("Content-Disposition"));
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
      }
      setResultFileName(fileName);
      setResultUrl(objectUrl);
      downloadResult(objectUrl, fileName);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unexpected client error.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const cleanedCompanyName = sanitizeCompanyName(companyName);
  const outputFileName = cleanedCompanyName
    ? `Employee Direct Deposit Form_${cleanedCompanyName}.pdf`
    : DEFAULT_FILE_NAME;

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,#dbeafe_0%,#f8fafc_28%,#eef2ff_100%)] px-4 py-8 text-slate-900 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <section className="overflow-hidden rounded-[32px] border border-white/70 bg-white/85 shadow-[0_30px_80px_rgba(15,23,42,0.12)] backdrop-blur">
          <div className="grid gap-0 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="relative px-6 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-11">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky-200 to-transparent" />
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-sky-50/90 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
                Direct Deposit Form
              </div>
              <h1 className="mt-5 max-w-2xl text-4xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-5xl">
                Prepare a branded direct deposit form your team can use right away.
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                Add your company name and logo, then download a polished PDF ready to share with employees.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    1
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-900">
                    Enter the company name exactly as you want it shown.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    2
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-900">
                    Upload a clear PNG or JPG logo.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/90 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    3
                  </p>
                  <p className="mt-2 text-sm font-medium text-slate-900">
                    Download the completed PDF as soon as it is ready.
                  </p>
                </div>
              </div>
            </div>

            <aside className="relative border-t border-slate-200/80 bg-[linear-gradient(180deg,rgba(241,245,249,0.65),rgba(255,255,255,0.92))] px-6 py-8 sm:px-8 lg:border-t-0 lg:border-l lg:px-8">
              <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent lg:inset-x-8" />
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
                Your document
              </p>
              <div className="mt-5 rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      Company
                    </p>
                    <p className="mt-2 text-lg font-semibold tracking-tight text-slate-950">
                      {cleanedCompanyName || "Add your company name"}
                    </p>
                  </div>
                  <div className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    PDF
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/90 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Logo preview
                  </p>
                  <div className="mt-3 flex min-h-28 items-center justify-center rounded-2xl bg-white p-4 shadow-[inset_0_0_0_1px_rgba(148,163,184,0.12)]">
                    {logoPreviewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoPreviewUrl}
                        alt="Selected company logo preview"
                        className="max-h-20 w-auto object-contain"
                      />
                    ) : (
                      <p className="text-sm text-slate-400">Your logo will appear here.</p>
                    )}
                  </div>
                  <p className="mt-3 truncate text-sm font-medium text-slate-700">
                    {logoFile?.name ?? "No file selected"}
                  </p>
                </div>

                <div className="mt-4 rounded-2xl border border-sky-100 bg-sky-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">
                    Download name
                  </p>
                  <p className="mt-2 break-words text-sm font-semibold text-sky-950">
                    {outputFileName}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-[28px] border border-slate-200/80 bg-white/92 p-6 shadow-[0_20px_55px_rgba(15,23,42,0.08)] backdrop-blur sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Form details
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
                  Customize the form
                </h2>
              </div>
              <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                About 1 minute
              </div>
            </div>

            <form className="mt-8 space-y-6" onSubmit={handleGenerate} noValidate>
              <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                    1
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-950">Company information</h3>
                    <p className="text-sm text-slate-600">
                      This name will be used in the downloaded file.
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="company-name"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Company name
                  </label>
                  <input
                    id="company-name"
                    type="text"
                    value={companyName}
                    onChange={(event) => {
                      setCompanyName(event.target.value);
                      setError(null);
                    }}
                    placeholder="Acme Inc."
                    className="block w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-base text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100"
                  />
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                    2
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-950">Brand logo</h3>
                    <p className="text-sm text-slate-600">
                      Use a sharp logo with a transparent or clean background when possible.
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <label
                    htmlFor="logo-upload"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Logo image
                  </label>
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-4 shadow-sm transition hover:border-sky-300 hover:bg-sky-50/30">
                    <input
                      id="logo-upload"
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setLogoFile(file);
                        setError(null);
                      }}
                      className="block w-full cursor-pointer text-sm text-slate-700 file:mr-4 file:rounded-xl file:border-0 file:bg-slate-900 file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-slate-700"
                    />
                    <p className="mt-3 text-sm leading-6 text-slate-500">
                      Accepted formats: PNG or JPG.
                    </p>
                  </div>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {error}
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="inline-flex min-h-13 flex-1 items-center justify-center rounded-2xl bg-slate-950 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? "Preparing your PDF..." : "Generate PDF"}
                </button>

                {resultUrl ? (
                  <button
                    type="button"
                    onClick={() => downloadResult(resultUrl, resultFileName)}
                    className="inline-flex min-h-13 flex-1 items-center justify-center rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-slate-100"
                  >
                    Download again
                  </button>
                ) : null}
              </div>
            </form>
          </section>

          <aside className="rounded-[28px] border border-slate-200/80 bg-white/92 p-6 shadow-[0_20px_55px_rgba(15,23,42,0.08)] backdrop-blur sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-slate-500">
              Before you download
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
              Quick check
            </h2>

            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
                <p className="text-sm font-semibold text-slate-900">Review the company name</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Make sure spelling, spacing, and capitalization match how you want the file delivered.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
                <p className="text-sm font-semibold text-slate-900">Choose the clearest logo version</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  A high-quality image will produce the cleanest result in the PDF.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
                <p className="text-sm font-semibold text-slate-900">Download and share</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  The PDF downloads automatically once it is generated.
                </p>
              </div>
            </div>

            {resultUrl ? (
              <div className="mt-6 rounded-[24px] border border-emerald-200 bg-emerald-50/80 p-5">
                <p className="text-sm font-semibold text-emerald-900">Your document is ready.</p>
                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  If the download did not start, use the download button to save the PDF.
                </p>
                <p className="mt-4 break-words text-sm font-medium text-emerald-900">
                  {resultFileName}
                </p>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}
