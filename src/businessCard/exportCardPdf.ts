import type { CardOrientation } from "./cardTemplates";

/** Exact US business card dimensions with 0.125" bleed on all sides: 3.75" x 2.25" = 270pt x 162pt. */
export const PRINT_CARD_WIDTH_PT = 270;
export const PRINT_CARD_HEIGHT_PT = 162;

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Packs 300-DPI front (and optional back) PNG data URLs into a press-ready PDF with 0.125" bleed. */
export async function buildBusinessCardPrintPdf(params: {
  frontPngDataUrl: string;
  backPngDataUrl?: string | null;
  orientation?: CardOrientation;
  title?: string;
}): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  if (params.title) doc.setTitle(params.title);
  doc.setCreator("Foundry Business Card Studio");

  const pageW = params.orientation === "vertical" ? PRINT_CARD_HEIGHT_PT : PRINT_CARD_WIDTH_PT;
  const pageH = params.orientation === "vertical" ? PRINT_CARD_WIDTH_PT : PRINT_CARD_HEIGHT_PT;

  const frontImage = await doc.embedPng(dataUrlToUint8Array(params.frontPngDataUrl));
  const frontPage = doc.addPage([pageW, pageH]);
  frontPage.drawImage(frontImage, { x: 0, y: 0, width: pageW, height: pageH });

  if (params.backPngDataUrl) {
    const backImage = await doc.embedPng(dataUrlToUint8Array(params.backPngDataUrl));
    const backPage = doc.addPage([pageW, pageH]);
    backPage.drawImage(backImage, { x: 0, y: 0, width: pageW, height: pageH });
  }

  const pdfBytes = await doc.save();
  const buffer = new ArrayBuffer(pdfBytes.byteLength);
  new Uint8Array(buffer).set(pdfBytes);
  return new Blob([buffer], { type: "application/pdf" });
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function cardPdfFileName(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${base || "business-card"}-300dpi-print.pdf`;
}
