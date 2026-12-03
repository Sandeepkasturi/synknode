import { describe, expect, test } from "bun:test";
import { LIMITS, validateTransferBatch } from "./transferLimits";

describe("transfer batch limits", () => {
  test("allows unlimited files and unlimited individual file sizes", () => {
    expect(LIMITS.IS_UNLIMITED).toBe(true);
    const hugeFiles = Array.from({ length: 120 }, (_, i) => ({
      name: `archive-${i}.zip`,
      size: 12 * 1024 * 1024 * 1024, // 12 GB each (1.44 TB batch)
    }));
    const result = validateTransferBatch(hugeFiles);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.totalBytes).toBe(120 * 12 * 1024 * 1024 * 1024);
  });

  test("rejects zero-byte empty files while retaining valid check behavior", () => {
    const result = validateTransferBatch([
      { name: "valid-huge.bin", size: 25 * 1024 * 1024 * 1024 },
      { name: "empty.txt", size: 0 },
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(['"empty.txt" is empty (0 bytes).']);
  });

  test("rejects empty selections", () => {
    expect(validateTransferBatch([]).valid).toBe(false);
    expect(validateTransferBatch([]).errors).toEqual(["No files selected."]);
  });
});
