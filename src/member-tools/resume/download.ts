import latin from "@fontsource/inter/files/inter-latin-400-normal.woff?url";
import latinBold from "@fontsource/inter/files/inter-latin-700-normal.woff?url";
import latinExtended from "@fontsource/inter/files/inter-latin-ext-400-normal.woff?url";
import latinExtendedBold from "@fontsource/inter/files/inter-latin-ext-700-normal.woff?url";
import greek from "@fontsource/inter/files/inter-greek-400-normal.woff?url";
import greekBold from "@fontsource/inter/files/inter-greek-700-normal.woff?url";
import cyrillic from "@fontsource/inter/files/inter-cyrillic-400-normal.woff?url";
import cyrillicBold from "@fontsource/inter/files/inter-cyrillic-700-normal.woff?url";
import vietnamese from "@fontsource/inter/files/inter-vietnamese-400-normal.woff?url";
import vietnameseBold from "@fontsource/inter/files/inter-vietnamese-700-normal.woff?url";
import { buildResumeDocx } from "./docx";
import { paperForLocale, resumeFileName, type ResumeDocument, type ResumeFormat } from "./model";
import type { ResumeRasterText } from "./pdf";

/** Browser-only: loads the bundled Inter subsets, creates the file on this device and saves it. */
const FACES = [
  [latin, latinBold],
  [latinExtended, latinExtendedBold],
  [greek, greekBold],
  [cyrillic, cyrillicBold],
  [vietnamese, vietnameseBold]
];
const FONT_ERROR = "The resume font could not load. Check your connection and try again.";

async function fontBytes(url: string) {
  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new Error(FONT_ERROR);
  }
  if (!response.ok) throw new Error(FONT_ERROR);
  return new Uint8Array(await response.arrayBuffer());
}

/** System-font fallback for characters outside the bundled scripts. They are drawn as images and may not be selectable. */
function canvasRaster(): ResumeRasterText {
  const scale = 4,
    unavailable =
      "Some characters in your profile cannot be drawn in a PDF in this browser. Download the Word document instead.";
  const font = (size: number, bold: boolean) =>
    `${bold ? 700 : 400} ${size * scale}px system-ui, sans-serif`;
  const context = () => {
    const canvas = document.createElement("canvas"),
      drawing = canvas.getContext("2d");
    if (!drawing) throw new Error(unavailable);
    return { canvas, drawing };
  };
  let measuring: CanvasRenderingContext2D | undefined;
  return {
    measure(text, size, bold) {
      const drawing = (measuring ||= context().drawing);
      drawing.font = font(size, bold);
      return drawing.measureText(text).width / scale;
    },
    draw(text, size, bold, color) {
      const { canvas, drawing } = context();
      drawing.font = font(size, bold);
      const width = Math.max(1, Math.ceil(drawing.measureText(text).width)),
        height = Math.ceil(size * 1.35 * scale),
        baseline = Math.round(size * 1.05 * scale);
      canvas.width = width;
      canvas.height = height;
      drawing.font = font(size, bold);
      drawing.fillStyle = color;
      drawing.textBaseline = "alphabetic";
      drawing.fillText(text, 0, baseline);
      return {
        png: canvas.toDataURL("image/png"),
        width: width / scale,
        height: height / scale,
        descent: (height - baseline) / scale
      };
    }
  };
}

function save(bytes: Uint8Array, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function downloadResume(doc: ResumeDocument, format: ResumeFormat) {
  const paper = paperForLocale(navigator.language);
  if (format === "docx") {
    save(
      buildResumeDocx(doc, paper),
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      resumeFileName(doc.name, "docx")
    );
    return;
  }
  const [{ renderResumePdf }, faces] = await Promise.all([
    import("./pdf"),
    Promise.all(
      FACES.map(async ([regular, bold]) => ({
        regular: await fontBytes(regular),
        bold: await fontBytes(bold)
      }))
    )
  ]);
  const { bytes } = await renderResumePdf(doc, { faces, paper, raster: canvasRaster() });
  save(bytes, "application/pdf", resumeFileName(doc.name, "pdf"));
}
