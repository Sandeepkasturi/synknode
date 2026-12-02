import { describe, expect, test } from "bun:test";
import { isAnalyticsProfileCredential, sha256Hex } from "./analyticsAuth";
import { computeExecutiveMetrics } from "./executiveAnalytics";

describe("analytics profile authentication", () => {
  test("matches sha256 digest deterministically for analytics credentials", () => {
    expect(sha256Hex("Sandeep1526@")).toBe(
      "d7ca08cb13e201ce63a1ee9732a1654ddfb64c590a698faec3a038e9a2f04a05"
    );
    expect(isAnalyticsProfileCredential("Sandeep", "Sandeep1526@")).toBe(true);
    expect(isAnalyticsProfileCredential(" Sandeep ", "Sandeep1526@")).toBe(true);
    expect(isAnalyticsProfileCredential("Sandeep", "Srgec@1526")).toBe(false);
    expect(isAnalyticsProfileCredential("Other", "Sandeep1526@")).toBe(false);
  });
});

describe("executive analytics calculations", () => {
  const now = new Date("2026-12-02T12:00:00Z");

  test("computes 6-month activity, north star, engagement, retention, churn, and cohorts", () => {
    const result = computeExecutiveMetrics({
      now,
      transfers: [
        // July cohort: Alice uploads + downloads; Bob expires
        { sender_name: "Alice", file_name: "a.pdf", file_size: 1000, file_type: "application/pdf", status: "uploaded", created_at: "2026-07-15T10:00:00Z" },
        { sender_name: "Alice", file_name: "a.pdf", file_size: 1000, file_type: "application/pdf", status: "downloaded", created_at: "2026-07-15T11:00:00Z" },
        { sender_name: "Bob", file_name: "b.png", file_size: 2000, file_type: "image/png", status: "uploaded", created_at: "2026-07-20T10:00:00Z" },
        { sender_name: "Bob", file_name: "b.png", file_size: 2000, file_type: "image/png", status: "expired", created_at: "2026-07-23T10:00:00Z" },
        // August: Alice returns; Charlie joins
        { sender_name: "alice ", file_name: "a2.pdf", file_size: 3000, file_type: "application/pdf", status: "uploaded", created_at: "2026-08-10T10:00:00Z" },
        { sender_name: "Charlie", file_name: "c.png", file_size: 4000, file_type: "image/png", status: "uploaded", created_at: "2026-08-12T10:00:00Z" },
        // Last 7 days (North Star current week) & last 24h (DAU)
        { sender_name: "Alice", file_name: "a3.pdf", file_size: 5000, file_type: "application/pdf", status: "uploaded", created_at: "2026-12-02T09:00:00Z" },
        { sender_name: "Alice", file_name: "a3.pdf", file_size: 5000, file_type: "application/pdf", status: "downloaded", created_at: "2026-12-02T10:00:00Z" },
      ],
      visits: [
        { visitor_id: "v1", created_at: "2026-07-15T09:50:00Z" },
        { visitor_id: "v2", created_at: "2026-07-20T09:50:00Z" },
        { visitor_id: "v1", created_at: "2026-08-10T09:50:00Z" },
        { visitor_id: "v3", created_at: "2026-11-28T09:50:00Z" },
        { visitor_id: "v1", created_at: "2026-12-02T08:50:00Z" },
      ],
      pendingTransfers: [
        { sender_name: "Dana", file_name: "wait.pdf", file_size: 1024, created_at: "2026-11-30T08:00:00Z", downloaded: false },
      ],
      heartbeats: [
        { source: "cron", note: "scheduled wake-up", created_at: "2026-12-02T10:00:00Z" },
      ],
      receivers: [{ id: "1", username: "Sandeep", is_primary: true, created_at: "2025-12-13T03:10:12Z" }],
    });

    expect(result.sixMonthActivity.map((m) => m.monthKey)).toEqual([
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(result.overview.uploadedFiles).toBe(5);
    expect(result.overview.downloadedFiles).toBe(2);
    expect(result.overview.expiredFiles).toBe(1);
    expect(result.overview.uniqueSenders).toBe(3); // Alice, Bob, Charlie
    expect(result.overview.uniqueVisitors).toBe(3); // v1, v2, v3
    expect(result.overview.pendingFilesCount).toBe(1);
    expect(result.overview.pendingOver48hCount).toBe(1);

    expect(result.northStar.currentWeekDelivered).toBe(1);
    expect(result.kpis.resolvedDeliveryRatePct).toBeCloseTo(66.7, 1);

    // DAU / WAU / MAU
    expect(result.engagement.visitors.dau).toBe(1); // v1
    expect(result.engagement.visitors.wau).toBe(2); // v1, v3
    expect(result.engagement.visitors.mau).toBe(2); // v1, v3
    expect(result.engagement.senders.dau).toBe(1); // alice

    // Cohort M+1 on Jul cohort (v1 + v2 -> v1 returned in Aug = 50%, churn = 50%)
    const julVisitorCohort = result.retention.visitorCohorts[0];
    expect(julVisitorCohort.cohortSize).toBe(2);
    expect(julVisitorCohort.periods[1].count).toBe(1);
    expect(julVisitorCohort.periods[1].pct).toBe(50);
  });
});

