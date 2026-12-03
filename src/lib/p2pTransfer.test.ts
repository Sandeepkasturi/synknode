import { describe, expect, test } from "bun:test";
import {
  buildRoomShareUrl,
  decodeChunkFrame,
  encodeChunkFrame,
  FRAME_HEADER_BYTES,
  generateRoomCode,
  parseRoomQrPayload,
  pickChunkSize,
  CHUNK_SIZE_LARGE,
  CHUNK_SIZE_STANDARD,
} from "./p2pTransfer";
import { P2P_LIMITS, validateP2PBatch } from "./transferLimits";

describe("4-channel P2P framing and 5GB per-file validation", () => {
  test("encodes and decodes 12-byte offset frames cleanly for unordered striping", () => {
    const payload = new Uint8Array([10, 20, 30, 40, 50]).buffer;
    const largeOffset = 4 * 1024 * 1024 * 1024 + 65536; // > 4GB offset (tests 64-bit offset)
    const frame = encodeChunkFrame(7, largeOffset, payload);
    expect(frame.byteLength).toBe(FRAME_HEADER_BYTES + 5);

    const decoded = decodeChunkFrame(frame);
    expect(decoded.fileIndex).toBe(7);
    expect(decoded.byteOffset).toBe(largeOffset);
    expect(Array.from(decoded.payload)).toEqual([10, 20, 30, 40, 50]);
  });

  test("validates 100+ files up to 5GB each (500GB+ total) while rejecting >5GB single files", () => {
    const manyFiles = Array.from({ length: 100 }, (_, i) => ({
      name: `archive_${i}.bin`,
      size: P2P_LIMITS.MAX_FILE_SIZE_BYTES,
    }));
    const validRes = validateP2PBatch(manyFiles);
    expect(validRes.valid).toBe(true);
    expect(validRes.totalBytes).toBe(100 * P2P_LIMITS.MAX_FILE_SIZE_BYTES);

    const tooBig = validateP2PBatch([
      { name: "oversize.iso", size: P2P_LIMITS.MAX_FILE_SIZE_BYTES + 1 },
    ]);
    expect(tooBig.valid).toBe(false);
  });

  test("picks 64KB chunks for normal files and 128KB chunks for >100MB files", () => {
    expect(pickChunkSize(10 * 1024 * 1024)).toBe(CHUNK_SIZE_STANDARD);
    expect(pickChunkSize(500 * 1024 * 1024)).toBe(CHUNK_SIZE_LARGE);
  });

  test("generates SN-prefixed room codes and puts E2EE key in URL hash only", () => {
    const code = generateRoomCode();
    expect(code.startsWith("SN-")).toBe(true);
    const url = buildRoomShareUrl(code, "deadbeef1234");
    expect(url).toContain(`?room=${code}#key=deadbeef1234`);
  });

  test("parses scanned room QR URLs, pair URLs, and raw SN codes", () => {
    expect(parseRoomQrPayload("https://synknode.com/?room=sn-91ab2c#key=secret77")).toEqual({
      roomCode: "SN-91AB2C",
      hashKey: "secret77",
    });
    expect(parseRoomQrPayload("#sn-88zz44")).toEqual({ roomCode: "SN-88ZZ44" });
    expect(parseRoomQrPayload("https://synknode.com/direct?code=a7k9p2")).toEqual({
      pairCode: "A7K9P2",
    });
    expect(parseRoomQrPayload("   ")).toBeNull();
  });
});
