import { describe, expect, test } from "bun:test";
import mammoth from "mammoth";
import { buildDocxBytes } from "./documentPackager";

describe("document packager OOXML DOCX generation", () => {
  test("creates a valid DOCX archive readable by mammoth with embedded slide images", async () => {
    // Minimal 1x1 JPEG bytes
    const sampleJpg = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
      0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
    ]);

    const docxBytes = buildDocxBytes(
      [
        { bytes: sampleJpg, ext: "jpg", width: 800, height: 1000 },
        { bytes: sampleJpg, ext: "jpg", width: 800, height: 1000 },
      ],
      "Unit_Test_Scan",
    );

    // Verify PKZIP signature
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);

    // Parse using mammoth to confirm valid OOXML structure & image tags
    const result = await mammoth.convertToHtml({ buffer: Buffer.from(docxBytes) });
    expect(result.value).toContain("<img");
  });
});
