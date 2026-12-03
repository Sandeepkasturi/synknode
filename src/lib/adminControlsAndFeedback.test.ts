import { describe, expect, it } from "bun:test";
import { parsePeekholeFlag } from "./appSettings";
import { mergeFeedbackRecords, validateFeedbackSubmission, type PlatformFeedbackRecord } from "./feedbackService";

describe("appSettings peekhole flag parsing", () => {
  it("parses boolean, string, and object settings cleanly", () => {
    expect(parsePeekholeFlag(true, false)).toBe(true);
    expect(parsePeekholeFlag(false, true)).toBe(false);
    expect(parsePeekholeFlag("false", true)).toBe(false);
    expect(parsePeekholeFlag("true", false)).toBe(true);
    expect(parsePeekholeFlag({ enabled: false }, true)).toBe(false);
    expect(parsePeekholeFlag(undefined, true)).toBe(true);
  });
});

describe("feedbackService validation & merging", () => {
  it("rejects incomplete rating or missing fields and accepts valid submissions", () => {
    const invalid = validateFeedbackSubmission({
      senderUsername: "Test",
      overallRating: 0,
      uiFeedback: "Clean",
      animationFeedback: "Cute",
      favoriteFeature: "Send to SRGEC",
      speedReliability: "Fast",
      deviceContext: "Desktop",
      suggestions: "",
      wishlist: [],
    });
    expect(invalid).toBe("Please select an overall star rating (1 to 5).");

    const valid = validateFeedbackSubmission({
      senderUsername: "Test",
      overallRating: 5,
      uiFeedback: "Clean & Modern",
      animationFeedback: "Love Piggie & Mascots",
      favoriteFeature: "Send to SRGEC",
      speedReliability: "Blazing Fast",
      deviceContext: "Desktop / Laptop",
      suggestions: "Add sound effects on bonk!",
      wishlist: ["More Mascots"],
    });
    expect(valid).toBeNull();
  });

  it("merges remote and local feedback chronologically without duplicates", () => {
    const r1: PlatformFeedbackRecord = {
      id: "fb-1",
      sender_username: "Alice",
      device_id: null,
      overall_rating: 5,
      ui_feedback: "Great",
      animation_feedback: "Love Piggie",
      favorite_feature: "Send to SRGEC",
      speed_reliability: "Fast",
      device_context: "Desktop",
      suggestions: "Nice",
      extra: { wishlist: ["Voice Notes"] },
      is_read: false,
      created_at: "2026-12-03T10:00:00Z",
    };
    const r2: PlatformFeedbackRecord = {
      ...r1,
      id: "fb-2",
      sender_username: "Bob",
      created_at: "2026-12-03T12:00:00Z",
    };
    const merged = mergeFeedbackRecords([r1], [r1, r2]);
    expect(merged.map((m) => m.id)).toEqual(["fb-2", "fb-1"]);
  });
});
