import { describe, expect, test } from "bun:test";
import { createUuid, safeLocalGet, safeLocalRemove, safeLocalSet, safeSessionGet, safeSessionRemove, safeSessionSet } from "./safeRuntime";

describe("safeRuntime helpers", () => {
  test("createUuid returns valid v4 UUID strings even when crypto.randomUUID is unavailable", () => {
    const id1 = createUuid();
    const id2 = createUuid();
    expect(id1).not.toBe(id2);
    expect(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id1)).toBe(true);
  });

  test("safeLocal/safeSession fall back to memory without throwing", () => {
    safeLocalSet("test_k", "v1");
    expect(safeLocalGet("test_k")).toBe("v1");
    safeLocalRemove("test_k");

    safeSessionSet("sess_k", "s1");
    expect(safeSessionGet("sess_k")).toBe("s1");
    safeSessionRemove("sess_k");
  });
});
