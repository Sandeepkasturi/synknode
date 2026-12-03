import { describe, it, expect } from "bun:test";
import { fitsQuota, isTransferExpired, USER_SPACE_QUOTA_BYTES, verifySenderDailyQuota } from "./quota";

describe("user space quota", () => {
  it("allows up to exactly 2 GB and rejects beyond", () => {
    expect(USER_SPACE_QUOTA_BYTES).toBe(2147483648);
    expect(fitsQuota(2147483648 - 10, 10)).toBe(true);
    expect(fitsQuota(2147483648 - 10, 11)).toBe(false);
  });
});

describe("3-day auto deletion", () => {
  const upload = new Date("2026-10-01T00:00:00Z");
  it("keeps files at 72 hours", () => {
    expect(isTransferExpired(upload, new Date("2026-10-04T00:00:00Z"))).toBe(false);
  });
  it("expires files after 72 hours", () => {
    expect(isTransferExpired(upload, new Date("2026-10-04T00:00:01Z"))).toBe(true);
  });
});

describe("daily transfer quota resilience", () => {
  it("falls back cleanly without blocking when the remote RPC is unavailable", async () => {
    const res = await verifySenderDailyQuota("test_user", 1024 * 1024, 50);
    expect(res.allowed).toBe(true);
    expect(res.limitBytes).toBe(50 * 1024 * 1024 * 1024);
  });

  it("blocks transfers exceeding the 50 GB daily allowance even in fallback mode", async () => {
    const res = await verifySenderDailyQuota("test_user", 51 * 1024 * 1024 * 1024, 50);
    expect(res.allowed).toBe(false);
  });
});
