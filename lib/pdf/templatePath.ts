import path from "path";

export function getTemplatePdfPath() {
  return path.join(process.cwd(), "lib", "pdf", "template.pdf");
}
