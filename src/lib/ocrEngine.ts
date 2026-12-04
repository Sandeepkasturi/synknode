import type { Worker } from "tesseract.js";

export interface OcrLineBox {
  text: string;
  x0: number; // Normalized [0, 1]
  y0: number; // Normalized [0, 1]
  x1: number; // Normalized [0, 1]
  y1: number; // Normalized [0, 1]
}

export interface OcrExtractionResult {
  text: string;
  confidence: number;
  lines: OcrLineBox[];
}

let workerPromise: Promise<Worker> | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      return worker;
    })().catch((err) => {
      workerPromise = null;
      throw err;
    });
  }
  return workerPromise;
}

/**
 * Runs local browser OCR on an aligned slide data URL, returning clean text
 * and normalized line bounding boxes for searchable PDF/DOCX generation.
 */
export async function extractOcrFromDataUrl(
  dataUrl: string,
  slideWidth: number,
  slideHeight: number,
): Promise<OcrExtractionResult> {
  const worker = await getOcrWorker();
  const result = await worker.recognize(dataUrl, {}, { blocks: true });
  const text = (result.data.text || "").trim();
  const confidence = Number(result.data.confidence || 0);

  const lines: OcrLineBox[] = [];
  const safeW = Math.max(1, slideWidth);
  const safeH = Math.max(1, slideHeight);

  const blocks = result.data.blocks || [];
  for (const block of blocks) {
    for (const para of block.paragraphs || []) {
      for (const line of para.lines || []) {
        const cleanLine = (line.text || "").trim();
        if (!cleanLine) continue;
        const b = line.bbox;
        lines.push({
          text: cleanLine,
          x0: Math.max(0, Math.min(1, b.x0 / safeW)),
          y0: Math.max(0, Math.min(1, b.y0 / safeH)),
          x1: Math.max(0, Math.min(1, b.x1 / safeW)),
          y1: Math.max(0, Math.min(1, b.y1 / safeH)),
        });
      }
    }
  }

  return { text, confidence, lines };
}
