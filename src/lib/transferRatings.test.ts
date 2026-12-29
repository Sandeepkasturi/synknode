import { describe, expect, test } from "bun:test";
import { normalizeTransferRatingSummary, validateTransferRating } from "./transferRatings";

describe("transfer rating validation", () => {
  test("accepts only a named user and an integer from one through five", () => {
    expect(validateTransferRating(" Sandeep ", 1)).toBeNull();
    expect(validateTransferRating("Ari", 5)).toBeNull();
    expect(validateTransferRating(" ", 4)).not.toBeNull();
    expect(validateTransferRating("Ari", 0)).not.toBeNull();
    expect(validateTransferRating("Ari", 5.5)).not.toBeNull();
    expect(validateTransferRating("Ari", 6)).not.toBeNull();
  });
});

describe("transfer rating summary normalization", () => {
  test("keeps aggregate totals and valid recent ratings from the database response", () => {
    const summary = normalizeTransferRatingSummary({
      total_ratings: 3,
      average_rating: 4.33,
      distribution: [{ rating: 5, count: 2 }, { rating: 4, count: 1 }, { rating: 6, count: 9 }],
      recent: [{ id: "r1", username: "Ari", rating: 5, rater_role: "sender", created_at: "2026-12-29T18:00:00Z" }],
    });

    expect(summary.totalRatings).toBe(3);
    expect(summary.averageRating).toBe(4.33);
    expect(summary.distribution).toHaveLength(2);
    expect(summary.recent[0].username).toBe("Ari");
  });
});