import type { OcrLineBox } from "@/lib/ocrEngine";

export type ScanOutputFormat = "pdf" | "docx" | "jpg" | "png";

export interface ScannedSlideInput {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  ocrText?: string;
  ocrLines?: OcrLineBox[];
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Pure-TS Store-mode ZIP builder so DOCX files package reliably with zero extra dependencies. */
export function buildZipArchive(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // Store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, entry.data);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += localHeader.length + size;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) throw new Error("Invalid slide image data");
  const mime = match[1];
  const bin = atob(match[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, mime };
}

function sanitizeBaseName(title: string): string {
  const cleaned = title
    .trim()
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || `SynkNode_Scan_${new Date().toISOString().slice(0, 10)}`;
}

async function reencodeImage(dataUrl: string, mime: "image/jpeg" | "image/png", quality = 0.92): Promise<string> {
  if (dataUrl.startsWith(`data:${mime};base64,`)) return dataUrl;
  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not encode scanned image"));
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL(mime, quality);
}

/** Builds a valid multi-page OOXML .docx file embedding each scanned slide and extracted OCR text. */
export function buildDocxBytes(
  slides: Array<{ bytes: Uint8Array; ext: "jpg" | "png"; width: number; height: number; ocrText?: string }>,
  title: string,
): Uint8Array {
  const enc = new TextEncoder();
  const escapeXml = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  const hasPng = slides.some((s) => s.ext === "png");
  const hasJpg = slides.some((s) => s.ext === "jpg");

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  ${hasJpg ? '<Default Extension="jpg" ContentType="image/jpeg"/>' : ""}
  ${hasPng ? '<Default Extension="png" ContentType="image/png"/>' : ""}
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsItems = slides
    .map(
      (slide, i) =>
        `  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/slide_${i + 1}.${slide.ext}"/>`,
    )
    .join("\n");

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${docRelsItems}
</Relationships>`;

  // Printable US Letter / A4 safe area: 6.5 in wide x 9.0 in tall in EMU (1 in = 914400 EMU)
  const MAX_EMU_W = 5943600;
  const MAX_EMU_H = 8229600;

  const paragraphs = slides
    .map((slide, i) => {
      const ratio = Math.min(MAX_EMU_W / Math.max(1, slide.width), MAX_EMU_H / Math.max(1, slide.height));
      const cx = Math.max(914400, Math.round(slide.width * ratio));
      const cy = Math.max(914400, Math.round(slide.height * ratio));
      const docPrId = i + 1;
      const rId = `rId${i + 1}`;
      const pageBreak = i < slides.length - 1 ? "<w:r><w:br w:type=\"page\"/></w:r>" : "";
      const ocrParagraphs = (slide.ocrText || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map(
          (line) =>
            `<w:p><w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
        )
        .join("\n");

      return `<w:p>
      <w:pPr><w:jc w:val="center"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
            <wp:extent cx="${cx}" cy="${cy}"/>
            <wp:docPr id="${docPrId}" name="Scan_${docPrId}" descr="${escapeXml(title)} Slide ${docPrId}"/>
            <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:nvPicPr>
                    <pic:cNvPr id="${docPrId}" name="slide_${docPrId}.${slide.ext}"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>${pageBreak}
    </w:p>${ocrParagraphs ? `\n${ocrParagraphs}` : ""}`;
    })
    .join("\n");

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${paragraphs}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const entries: ZipEntry[] = [
    { name: "[Content_Types].xml", data: enc.encode(contentTypesXml) },
    { name: "_rels/.rels", data: enc.encode(rootRelsXml) },
    { name: "word/_rels/document.xml.rels", data: enc.encode(docRelsXml) },
    { name: "word/document.xml", data: enc.encode(documentXml) },
    ...slides.map((slide, i) => ({
      name: `word/media/slide_${i + 1}.${slide.ext}`,
      data: slide.bytes,
    })),
  ];

  return buildZipArchive(entries);
}

/** Packages scanned slides into the user's chosen document format: PDF, DOCX, JPG, or PNG. */
export async function prepareScannedDocuments(
  slides: ScannedSlideInput[],
  format: ScanOutputFormat,
  title: string,
): Promise<File[]> {
  if (slides.length === 0) throw new Error("Capture at least one slide before preparing a document.");
  const baseName = sanitizeBaseName(title);

  if (format === "png" || format === "jpg") {
    const mime = format === "png" ? "image/png" : "image/jpeg";
    const files: File[] = [];
    for (let i = 0; i < slides.length; i++) {
      const encoded = await reencodeImage(slides[i].dataUrl, mime, 0.93);
      const { bytes } = dataUrlToBytes(encoded);
      const suffix = slides.length > 1 ? `_slide_${i + 1}` : "";
      files.push(
        new File([bytes.slice().buffer as ArrayBuffer], `${baseName}${suffix}.${format}`, {
          type: mime,
          lastModified: Date.now(),
        }),
      );
    }
    return files;
  }

  if (format === "docx") {
    const encodedSlides = await Promise.all(
      slides.map(async (slide) => {
        const jpgUrl = await reencodeImage(slide.dataUrl, "image/jpeg", 0.9);
        const { bytes } = dataUrlToBytes(jpgUrl);
        return {
          bytes,
          ext: "jpg" as const,
          width: slide.width,
          height: slide.height,
          ocrText: slide.ocrText,
        };
      }),
    );
    const docxBytes = buildDocxBytes(encodedSlides, baseName);
    return [
      new File(
        [docxBytes.slice().buffer as ArrayBuffer],
        `${baseName}.docx`,
        {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          lastModified: Date.now(),
        },
      ),
    ];
  }

  // PDF multi-page document via jsPDF
  const { jsPDF } = await import("jspdf");
  const first = slides[0];
  const doc = new jsPDF({
    orientation: first.width > first.height ? "landscape" : "portrait",
    unit: "pt",
    format: "a4",
  });

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const landscape = slide.width > slide.height;
    if (i > 0) {
      doc.addPage("a4", landscape ? "landscape" : "portrait");
    }
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 18;
    const availW = pageW - margin * 2;
    const availH = pageH - margin * 2;
    const scale = Math.min(availW / Math.max(1, slide.width), availH / Math.max(1, slide.height));
    const drawW = slide.width * scale;
    const drawH = slide.height * scale;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;

    const jpgUrl = await reencodeImage(slide.dataUrl, "image/jpeg", 0.92);
    doc.addImage(jpgUrl, "JPEG", x, y, drawW, drawH, `slide-${i + 1}`, "FAST");

    // Embed invisible searchable OCR text layer on top of scanned slide when available
    if (slide.ocrLines && slide.ocrLines.length > 0) {
      for (const line of slide.ocrLines) {
        const lx = x + line.x0 * drawW;
        const ly = y + line.y1 * drawH;
        const lineH = Math.max(6, Math.min(28, (line.y1 - line.y0) * drawH * 0.9));
        doc.setFontSize(lineH);
        doc.text(line.text, lx, ly, { renderingMode: "invisible" });
      }
    } else if (slide.ocrText && slide.ocrText.trim()) {
      doc.setFontSize(10);
      doc.text(slide.ocrText.trim(), x + 4, y + 14, {
        renderingMode: "invisible",
        maxWidth: Math.max(40, drawW - 8),
      });
    }
  }

  const blob = doc.output("blob");
  return [new File([blob], `${baseName}.pdf`, { type: "application/pdf", lastModified: Date.now() })];
}
