import { describe, expect, test } from "bun:test";
import {
  buildUsernameSuggestions,
  normalizeUsername,
  validateUsernameFormat,
} from "./deviceRegistry";

describe("device username validation and availability helpers", () => {
  test("normalizes whitespace and validates format rules", () => {
    expect(normalizeUsername("  rahul   cs  ")).toBe("rahul cs");
    expect(validateUsernameFormat("a")).not.toBeNull();
    expect(validateUsernameFormat("SRGEC")).not.toBeNull();
    expect(validateUsernameFormat("admin")).not.toBeNull();
    expect(validateUsernameFormat("_invalid")).not.toBeNull();
    expect(validateUsernameFormat("rahul_cs24")).toBeNull();
    expect(validateUsernameFormat("Maya.K")).toBeNull();
  });

  test("generates unique non-colliding suggestions", () => {
    const taken = new Set(["rahul", "rahul_01", "rahul_24"]);
    const suggestions = buildUsernameSuggestions("Rahul", taken);
    expect(suggestions.length).toBeGreaterThanOrEqual(2);
    for (const s of suggestions) {
      expect(taken.has(s.toLowerCase())).toBe(false);
    }
  });
});
