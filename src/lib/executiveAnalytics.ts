import { supabase } from "@/integrations/supabase/client";
import { USER_SPACE_QUOTA_BYTES, TRANSFER_RETENTION_HOURS } from "@/lib/quota";
import { LIMITS } from "@/lib/transferLimits";

export interface RawTransferEvent {
  id?: string;
  sender_name: string;
  file_name?: string;
  file_size: number;
  file_type?: string | null;
  status: string;
  created_at: string;
}

export interface RawSiteVisit {
  visitor_id: string;
  user_agent?: string | null;
  created_at: string;
}

export interface RawPendingTransfer {
  id?: string;
  sender_name: string;
  file_name: string;
  file_size: number;
  file_type?: string | null;
  created_at: string;
  downloaded?: boolean | null;
}

export interface RawHeartbeat {
  source: string;
  note?: string | null;
  created_at: string;
}

export interface RawReceiver {
  id: string;
  username: string | null;
  is_primary: boolean | null;
  created_at: string | null;
}

export interface RawUserFile {
  file_size: number;
}

export interface SiteAnalyticsSummary {
  total_transfers?: number;
  total_bytes?: number;
  total_downloaded?: number;
  active_transfers?: number;
  unique_visitors?: number;
  total_visits?: number;
  visitors_24h?: number;
}

export interface MonthlyActivityPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  isPartialMonth: boolean;
  uploads: number;
  downloads: number;
  expired: number;
  totalEvents: number;
  visits: number;
  uniqueVisitors: number;
  uniqueSenders: number;
  uploadedBytes: number;
  deliveredBytes: number;
  totalBytes: number;
  uploadedGB: number;
  deliveredGB: number;
  totalGB: number;
  resolvedDeliveryRatePct: number;
  completionRatioPct: number;
  heartbeats: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  uploads: number;
  downloads: number;
  visits: number;
  dauVisitors: number;
  dauSenders: number;
  uploadedBytes: number;
}

export interface WeeklyNorthStarPoint {
  weekIndex: number;
  weekStart: string;
  label: string;
  deliveredFiles: number;
  uploadedFiles: number;
  expiredFiles: number;
  activeSenders: number;
  activeVisitors: number;
}

export type GuardrailStatus = "healthy" | "watch" | "alert";

export interface GuardrailMetric {
  id: string;
  name: string;
  valueDisplay: string;
  targetDisplay: string;
  status: GuardrailStatus;
  detail: string;
}

export interface EngagementCohortWindow {
  dau: number;
  prevDau: number;
  dauDeltaPct: number | null;
  wau: number;
  prevWau: number;
  wauDeltaPct: number | null;
  mau: number;
  prevMau: number;
  mauDeltaPct: number | null;
  dauMauStickinessPct: number;
  wauMauStickinessPct: number;
  avgEventsPerMau30d: number;
}

export interface CohortCell {
  offset: number;
  monthKey: string;
  monthLabel: string;
  isPartialMonth: boolean;
  count: number;
  pct: number;
}

export interface CohortRow {
  cohortMonth: string;
  label: string;
  isPartialCohort: boolean;
  cohortSize: number;
  periods: CohortCell[];
}

export interface FileTypeSummary {
  category: string;
  count: number;
  bytes: number;
  sharePct: number;
}

export interface RecentLogTransfer {
  senderName: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  status: string;
  createdAt: string;
}

export interface ActiveQueueSnapshot {
  senderName: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
  ageHours: number;
}

export interface ExecutiveAnalyticsData {
  generatedAt: string;
  dataWindowStart: string | null;
  dataWindowEnd: string | null;
  totalRecordsAnalyzed: number;
  overview: {
    totalTransferEvents: number;
    uploadedFiles: number;
    downloadedFiles: number;
    expiredFiles: number;
    totalVisits: number;
    transfers24h: number;
    uploads24h: number;
    downloads24h: number;
    visits24h: number;
    pendingFilesCount: number;
    pendingSendersCount: number;
    pendingBytes: number;
    oldestPendingHours: number;
    pendingOver48hCount: number;
    uniqueVisitors: number;
    uniqueSenders: number;
    authorizedReceivers: number;
    registeredProfiles: number;
    feedbackResponses: number;
    returningVisitors: number;
    returningSenders: number;
  };
  capacity: {
    totalEventBytes: number;
    uploadedBytes: number;
    deliveredBytes: number;
    bytes24h: number;
    peakSender24hBytes: number;
    pendingQueueBytes: number;
    userSpaceUsedBytes: number;
    maxFileSizeBytes: number;
    maxBatchSizeBytes: number;
    dailySenderQuotaBytes: number;
    userSpaceQuotaBytes: number;
    retentionHours: number;
    peakSenderQuotaPct: number;
    pendingVsBatchCapPct: number;
    avgFileSizeBytes: number;
    maxObservedFileBytes: number;
    fileTypeBreakdown: FileTypeSummary[];
  };
  sixMonthActivity: MonthlyActivityPoint[];
  dailyActivity30d: DailyActivityPoint[];
  weeklyNorthStar: WeeklyNorthStarPoint[];
  northStar: {
    title: string;
    definition: string;
    currentWeekDelivered: number;
    previousWeekDelivered: number;
    wowDeltaPct: number | null;
    sixMonthWeeklyAvg: number;
    peakWeekDelivered: number;
    peakWeekLabel: string;
    allTimeDelivered: number;
  };
  kpis: {
    resolvedDeliveryRatePct: number;
    uploadToDownloadRatioPct: number;
    visitorToSenderConversionPct: number;
    avgFilesPerSender: number;
    avgFileSizeBytes: number;
    totalDeliveredGB: number;
    activeDaysCount: number;
    avgDailyUploads: number;
  };
  guardrails: GuardrailMetric[];
  engagement: {
    visitors: EngagementCohortWindow;
    senders: EngagementCohortWindow;
  };
  retention: {
    visitorM1RetentionPct: number;
    visitorM1ChurnPct: number;
    senderM1RetentionPct: number;
    senderM1ChurnPct: number;
    latestCompletedTransitionLabel: string;
    latestCompletedVisitorRetentionPct: number;
    latestCompletedVisitorChurnPct: number;
    latestCompletedSenderRetentionPct: number;
    latestCompletedSenderChurnPct: number;
    visitorMultiDayReturnPct: number;
    senderMultiDayReturnPct: number;
    visitorInactive30dChurnPct: number;
    senderInactive30dChurnPct: number;
    visitorCohorts: CohortRow[];
    senderCohorts: CohortRow[];
  };
  logs: {
    recentTransfers: RecentLogTransfer[];
    recentHeartbeats: RawHeartbeat[];
    oldestPendingTransfers: ActiveQueueSnapshot[];
    heartbeatCount7d: number;
    expectedHeartbeats7d: number;
    cronUptimePct: number;
    latestHeartbeatAgeMinutes: number | null;
    receivers: Array<{ username: string; isPrimary: boolean; createdAt: string | null }>;
  };
}

export interface ExecutiveFetchProgress {
  stage: string;
  loaded: number;
  total: number;
}

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const CACHE_TTL_MS = 60_000;

let cachedResult: { data: ExecutiveAnalyticsData; fetchedAt: number } | null = null;

export function clearExecutiveAnalyticsCache() {
  cachedResult = null;
}

function pct(num: number, den: number): number {
  if (!den || !Number.isFinite(den)) return 0;
  return Math.round((num / den) * 1000) / 10;
}

function deltaPct(curr: number, prev: number): number | null {
  if (prev <= 0) return curr > 0 ? 100 : null;
  return Math.round(((curr - prev) / prev) * 1000) / 10;
}

function normalizeSender(name: string | null | undefined): string {
  return (name || "").trim().toLowerCase();
}

function monthLabel(monthKey: string, short = true): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  if (short) {
    const mon = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    return `${mon} '${String(y).slice(-2)}`;
  }
  return d.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function getTrailingSixMonthKeys(now: Date): string[] {
  const keys: string[] = [];
  const baseYear = now.getUTCFullYear();
  const baseMonth = now.getUTCMonth();
  for (let offset = -5; offset <= 0; offset++) {
    const d = new Date(Date.UTC(baseYear, baseMonth + offset, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    keys.push(`${y}-${m}`);
  }
  return keys;
}

function classifyFileCategory(fileType: string | null | undefined, fileName?: string): string {
  const ft = (fileType || "").toLowerCase();
  const ext = fileName?.includes(".") ? fileName.split(".").pop()?.toLowerCase() || "" : "";
  if (ft.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "Images";
  if (ft.includes("pdf") || ext === "pdf") return "PDF Documents";
  if (
    ft.includes("word") ||
    ft.includes("officedocument") ||
    ft.includes("presentation") ||
    ft.includes("spreadsheet") ||
    ["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext)
  ) {
    return "Office & Slides";
  }
  if (ft.startsWith("text/") || ["txt", "csv", "md", "json"].includes(ext)) return "Text & Data";
  if (ft.startsWith("video/") || ft.startsWith("audio/")) return "Audio & Video";
  return "Archives & Other";
}

function computeEngagementWindow(
  entries: Array<{ id: string; ts: number }>,
  nowMs: number
): EngagementCohortWindow {
  const dauSet = new Set<string>();
  const prevDauSet = new Set<string>();
  const wauSet = new Set<string>();
  const prevWauSet = new Set<string>();
  const mauSet = new Set<string>();
  const prevMauSet = new Set<string>();
  let events30d = 0;

  for (const e of entries) {
    if (!e.id) continue;
    const age = nowMs - e.ts;
    if (age < 0) continue;
    if (age <= DAY_MS) dauSet.add(e.id);
    else if (age <= 2 * DAY_MS) prevDauSet.add(e.id);

    if (age <= 7 * DAY_MS) wauSet.add(e.id);
    else if (age <= 14 * DAY_MS) prevWauSet.add(e.id);

    if (age <= 30 * DAY_MS) {
      mauSet.add(e.id);
      events30d++;
    } else if (age <= 60 * DAY_MS) {
      prevMauSet.add(e.id);
    }
  }

  const dau = dauSet.size;
  const prevDau = prevDauSet.size;
  const wau = wauSet.size;
  const prevWau = prevWauSet.size;
  const mau = mauSet.size;
  const prevMau = prevMauSet.size;

  return {
    dau,
    prevDau,
    dauDeltaPct: deltaPct(dau, prevDau),
    wau,
    prevWau,
    wauDeltaPct: deltaPct(wau, prevWau),
    mau,
    prevMau,
    mauDeltaPct: deltaPct(mau, prevMau),
    dauMauStickinessPct: pct(dau, mau),
    wauMauStickinessPct: pct(wau, mau),
    avgEventsPerMau30d: mau > 0 ? Math.round((events30d / mau) * 10) / 10 : 0,
  };
}

function computeRetentionAndCohorts(
  entries: Array<{ id: string; ts: number; monthKey: string; dateKey: string }>,
  sixMonthKeys: string[],
  currentMonthKey: string,
  nowMs: number
) {
  const firstMonth = new Map<string, string>();
  const firstTs = new Map<string, number>();
  const lastTs = new Map<string, number>();
  const activeMonths = new Map<string, Set<string>>();
  const activeDays = new Map<string, Set<string>>();

  for (const e of entries) {
    if (!e.id) continue;
    const fm = firstMonth.get(e.id);
    if (!fm || e.monthKey < fm) firstMonth.set(e.id, e.monthKey);
    const ft = firstTs.get(e.id);
    if (ft === undefined || e.ts < ft) firstTs.set(e.id, e.ts);
    const lt = lastTs.get(e.id);
    if (lt === undefined || e.ts > lt) lastTs.set(e.id, e.ts);

    let mSet = activeMonths.get(e.id);
    if (!mSet) {
      mSet = new Set();
      activeMonths.set(e.id, mSet);
    }
    mSet.add(e.monthKey);

    let dSet = activeDays.get(e.id);
    if (!dSet) {
      dSet = new Set();
      activeDays.set(e.id, dSet);
    }
    dSet.add(e.dateKey);
  }

  const totalUnique = firstMonth.size;
  let multiDayCount = 0;
  for (const dSet of activeDays.values()) {
    if (dSet.size >= 2) multiDayCount++;
  }

  // 30-day inactivity churn: users acquired >30d ago who did NOT return in the last 30d
  let olderThan30d = 0;
  let churnedOlderThan30d = 0;
  for (const [id, ft] of firstTs.entries()) {
    if (nowMs - ft > 30 * DAY_MS) {
      olderThan30d++;
      const lt = lastTs.get(id) ?? ft;
      if (nowMs - lt > 30 * DAY_MS) churnedOlderThan30d++;
    }
  }

  const cohortUsersByMonth = new Map<string, string[]>();
  for (const k of sixMonthKeys) cohortUsersByMonth.set(k, []);
  for (const [id, fm] of firstMonth.entries()) {
    if (cohortUsersByMonth.has(fm)) cohortUsersByMonth.get(fm)!.push(id);
  }

  const cohorts: CohortRow[] = sixMonthKeys.map((cohortMonth, rowIdx) => {
    const users = cohortUsersByMonth.get(cohortMonth) || [];
    const cohortSize = users.length;
    const periods: CohortCell[] = [];
    for (let targetIdx = rowIdx; targetIdx < sixMonthKeys.length; targetIdx++) {
      const targetMonth = sixMonthKeys[targetIdx];
      let count = 0;
      for (const uid of users) {
        if (activeMonths.get(uid)?.has(targetMonth)) count++;
      }
      periods.push({
        offset: targetIdx - rowIdx,
        monthKey: targetMonth,
        monthLabel: monthLabel(targetMonth, true),
        isPartialMonth: targetMonth === currentMonthKey,
        count,
        pct: pct(count, cohortSize),
      });
    }
    return {
      cohortMonth,
      label: monthLabel(cohortMonth, true),
      isPartialCohort: cohortMonth === currentMonthKey,
      cohortSize,
      periods,
    };
  });

  // Compute weighted M+1 retention strictly over completed follow-up months
  let m1Base = 0;
  let m1Retained = 0;
  let latestTransitionLabel = "N/A";
  let latestTransitionRetention = 0;

  for (let i = 0; i < cohorts.length - 1; i++) {
    const row = cohorts[i];
    const m1 = row.periods[1];
    if (!m1 || row.cohortSize === 0) continue;
    if (!m1.isPartialMonth) {
      m1Base += row.cohortSize;
      m1Retained += m1.count;
      latestTransitionLabel = `${row.label} → ${m1.monthLabel}`;
      latestTransitionRetention = m1.pct;
    }
  }

  // Fallback if all follow-up months are partial (e.g., tiny 2-month test fixture)
  if (m1Base === 0) {
    for (let i = 0; i < cohorts.length - 1; i++) {
      const row = cohorts[i];
      const m1 = row.periods[1];
      if (!m1 || row.cohortSize === 0) continue;
      m1Base += row.cohortSize;
      m1Retained += m1.count;
      latestTransitionLabel = `${row.label} → ${m1.monthLabel}`;
      latestTransitionRetention = m1.pct;
    }
  }

  const m1RetentionPct = m1Base > 0 ? pct(m1Retained, m1Base) : 0;
  const m1ChurnPct = m1Base > 0 ? Math.round((100 - m1RetentionPct) * 10) / 10 : 0;

  return {
    totalUnique,
    multiDayCount,
    multiDayReturnPct: pct(multiDayCount, totalUnique),
    inactive30dChurnPct: pct(churnedOlderThan30d, olderThan30d),
    m1RetentionPct,
    m1ChurnPct,
    latestTransitionLabel,
    latestTransitionRetention,
    latestTransitionChurn: Math.round((100 - latestTransitionRetention) * 10) / 10,
    cohorts,
  };
}

export interface ComputeExecutiveInput {
  transfers: RawTransferEvent[];
  visits: RawSiteVisit[];
  pendingTransfers: RawPendingTransfer[];
  heartbeats: RawHeartbeat[];
  receivers: RawReceiver[];
  userFiles?: RawUserFile[];
  profilesCount?: number;
  feedbackCount?: number;
  siteSummary?: SiteAnalyticsSummary | null;
  now?: Date;
}

/** Pure, deterministic computation of all executive dashboard metrics from real DB records. */
export function computeExecutiveMetrics(input: ComputeExecutiveInput): ExecutiveAnalyticsData {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const sixMonthKeys = getTrailingSixMonthKeys(now);
  const currentMonthKey = sixMonthKeys[sixMonthKeys.length - 1];
  const sixMonthSet = new Set(sixMonthKeys);

  let uploadedFiles = 0;
  let downloadedFiles = 0;
  let expiredFiles = 0;
  let totalEventBytes = 0;
  let uploadedBytes = 0;
  let deliveredBytes = 0;
  let maxObservedFileBytes = 0;
  let uploads24h = 0;
  let downloads24h = 0;
  let bytes24h = 0;
  let minTs = Infinity;
  let maxTs = -Infinity;

  const sender24hBytes = new Map<string, number>();
  const activeDaysSet = new Set<string>();
  const fileCategoryMap = new Map<string, { count: number; bytes: number }>();

  const monthlyMap = new Map<
    string,
    {
      uploads: number;
      downloads: number;
      expired: number;
      totalEvents: number;
      visits: number;
      visitors: Set<string>;
      senders: Set<string>;
      uploadedBytes: number;
      deliveredBytes: number;
      totalBytes: number;
      heartbeats: number;
    }
  >();

  for (const k of sixMonthKeys) {
    monthlyMap.set(k, {
      uploads: 0,
      downloads: 0,
      expired: 0,
      totalEvents: 0,
      visits: 0,
      visitors: new Set(),
      senders: new Set(),
      uploadedBytes: 0,
      deliveredBytes: 0,
      totalBytes: 0,
      heartbeats: 0,
    });
  }

  // 30-day daily buckets
  const dailyKeys: string[] = [];
  const dailyMap = new Map<
    string,
    {
      uploads: number;
      downloads: number;
      visits: number;
      visitors: Set<string>;
      senders: Set<string>;
      uploadedBytes: number;
    }
  >();
  for (let i = 29; i >= 0; i--) {
    const dk = new Date(nowMs - i * DAY_MS).toISOString().slice(0, 10);
    dailyKeys.push(dk);
    dailyMap.set(dk, {
      uploads: 0,
      downloads: 0,
      visits: 0,
      visitors: new Set(),
      senders: new Set(),
      uploadedBytes: 0,
    });
  }

  // 26-week (6-month) rolling North Star buckets ending at nowMs
  const NUM_WEEKS = 26;
  const weeklyBuckets: Array<{
    weekIndex: number;
    weekStart: string;
    label: string;
    deliveredFiles: number;
    uploadedFiles: number;
    expiredFiles: number;
    senders: Set<string>;
    visitors: Set<string>;
  }> = [];
  for (let w = 0; w < NUM_WEEKS; w++) {
    const weeksAgo = NUM_WEEKS - 1 - w;
    const startMs = nowMs - (weeksAgo + 1) * 7 * DAY_MS;
    const startDate = new Date(startMs);
    weeklyBuckets.push({
      weekIndex: w,
      weekStart: startDate.toISOString().slice(0, 10),
      label: startDate.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      deliveredFiles: 0,
      uploadedFiles: 0,
      expiredFiles: 0,
      senders: new Set(),
      visitors: new Set(),
    });
  }

  const senderEntries: Array<{ id: string; ts: number; monthKey: string; dateKey: string }> = [];
  const sortedTransfers = [...input.transfers].sort((a, b) =>
    a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0
  );

  for (const t of input.transfers) {
    const ts = new Date(t.created_at).getTime();
    if (!Number.isFinite(ts)) continue;
    if (ts < minTs) minTs = ts;
    if (ts > maxTs) maxTs = ts;

    const size = Number(t.file_size || 0);
    const monthKey = t.created_at.slice(0, 7);
    const dateKey = t.created_at.slice(0, 10);
    const senderNorm = normalizeSender(t.sender_name);

    totalEventBytes += size;
    if (size > maxObservedFileBytes) maxObservedFileBytes = size;
    if (sixMonthSet.has(monthKey)) activeDaysSet.add(dateKey);

    if (t.status === "uploaded") {
      uploadedFiles++;
      uploadedBytes += size;
      const cat = classifyFileCategory(t.file_type, t.file_name);
      const prevCat = fileCategoryMap.get(cat) ?? { count: 0, bytes: 0 };
      prevCat.count++;
      prevCat.bytes += size;
      fileCategoryMap.set(cat, prevCat);
    } else if (t.status === "downloaded") {
      downloadedFiles++;
      deliveredBytes += size;
    } else if (t.status === "expired") {
      expiredFiles++;
    }

    const age = nowMs - ts;
    if (age >= 0 && age <= DAY_MS) {
      if (t.status === "uploaded") {
        uploads24h++;
        bytes24h += size;
        if (senderNorm) sender24hBytes.set(senderNorm, (sender24hBytes.get(senderNorm) || 0) + size);
      } else if (t.status === "downloaded") {
        downloads24h++;
      }
    }

    if (senderNorm) {
      senderEntries.push({ id: senderNorm, ts, monthKey, dateKey });
    }

    const mb = monthlyMap.get(monthKey);
    if (mb) {
      mb.totalEvents++;
      mb.totalBytes += size;
      if (t.status === "uploaded") {
        mb.uploads++;
        mb.uploadedBytes += size;
      } else if (t.status === "downloaded") {
        mb.downloads++;
        mb.deliveredBytes += size;
      } else if (t.status === "expired") {
        mb.expired++;
      }
      if (senderNorm) mb.senders.add(senderNorm);
    }

    const db = dailyMap.get(dateKey);
    if (db) {
      if (t.status === "uploaded") {
        db.uploads++;
        db.uploadedBytes += size;
      } else if (t.status === "downloaded") {
        db.downloads++;
      }
      if (senderNorm) db.senders.add(senderNorm);
    }

    if (age >= 0 && age < NUM_WEEKS * 7 * DAY_MS) {
      const bucketIdx = NUM_WEEKS - 1 - Math.floor(age / (7 * DAY_MS));
      const wb = weeklyBuckets[bucketIdx];
      if (wb) {
        if (t.status === "downloaded") wb.deliveredFiles++;
        else if (t.status === "uploaded") wb.uploadedFiles++;
        else if (t.status === "expired") wb.expiredFiles++;
        if (senderNorm) wb.senders.add(senderNorm);
      }
    }
  }

  const visitEntries: Array<{ id: string; ts: number; monthKey: string; dateKey: string }> = [];
  let visits24h = 0;

  for (const v of input.visits) {
    const ts = new Date(v.created_at).getTime();
    if (!Number.isFinite(ts) || !v.visitor_id) continue;
    if (ts < minTs) minTs = ts;
    if (ts > maxTs) maxTs = ts;

    const monthKey = v.created_at.slice(0, 7);
    const dateKey = v.created_at.slice(0, 10);
    const age = nowMs - ts;

    if (age >= 0 && age <= DAY_MS) visits24h++;
    visitEntries.push({ id: v.visitor_id, ts, monthKey, dateKey });

    const mb = monthlyMap.get(monthKey);
    if (mb) {
      mb.visits++;
      mb.visitors.add(v.visitor_id);
    }

    const db = dailyMap.get(dateKey);
    if (db) {
      db.visits++;
      db.visitors.add(v.visitor_id);
    }

    if (age >= 0 && age < NUM_WEEKS * 7 * DAY_MS) {
      const bucketIdx = NUM_WEEKS - 1 - Math.floor(age / (7 * DAY_MS));
      weeklyBuckets[bucketIdx]?.visitors.add(v.visitor_id);
    }
  }

  let heartbeatCount7d = 0;
  let latestHeartbeatTs: number | null = null;
  for (const hb of input.heartbeats) {
    const ts = new Date(hb.created_at).getTime();
    if (!Number.isFinite(ts)) continue;
    if (latestHeartbeatTs === null || ts > latestHeartbeatTs) latestHeartbeatTs = ts;
    const age = nowMs - ts;
    if (age >= 0 && age <= 7 * DAY_MS) heartbeatCount7d++;
    const mb = monthlyMap.get(hb.created_at.slice(0, 7));
    if (mb) mb.heartbeats++;
  }

  const activePending = input.pendingTransfers.filter((p) => !p.downloaded);
  const pendingSenders = new Set(activePending.map((p) => normalizeSender(p.sender_name)).filter(Boolean));
  let pendingBytes = 0;
  let oldestPendingHours = 0;
  let pendingOver48hCount = 0;

  const pendingSnapshots: ActiveQueueSnapshot[] = activePending
    .map((p) => {
      const size = Number(p.file_size || 0);
      const ts = new Date(p.created_at).getTime();
      const ageHours = Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / HOUR_MS) : 0;
      pendingBytes += size;
      if (ageHours > oldestPendingHours) oldestPendingHours = ageHours;
      if (ageHours >= 48) pendingOver48hCount++;
      return {
        senderName: p.sender_name,
        fileName: p.file_name,
        fileSize: size,
        createdAt: p.created_at,
        ageHours: Math.round(ageHours * 10) / 10,
      };
    })
    .sort((a, b) => b.ageHours - a.ageHours);

  const visitorEngagement = computeEngagementWindow(visitEntries, nowMs);
  const senderEngagement = computeEngagementWindow(senderEntries, nowMs);
  const visitorRetention = computeRetentionAndCohorts(visitEntries, sixMonthKeys, currentMonthKey, nowMs);
  const senderRetention = computeRetentionAndCohorts(senderEntries, sixMonthKeys, currentMonthKey, nowMs);

  // Weekly North Star calculations
  const weeklyNorthStar: WeeklyNorthStarPoint[] = weeklyBuckets.map((b) => ({
    weekIndex: b.weekIndex,
    weekStart: b.weekStart,
    label: b.label,
    deliveredFiles: b.deliveredFiles,
    uploadedFiles: b.uploadedFiles,
    expiredFiles: b.expiredFiles,
    activeSenders: b.senders.size,
    activeVisitors: b.visitors.size,
  }));

  const currentWeekDelivered = weeklyNorthStar[weeklyNorthStar.length - 1]?.deliveredFiles ?? 0;
  const previousWeekDelivered = weeklyNorthStar[weeklyNorthStar.length - 2]?.deliveredFiles ?? 0;
  const activeWeeks = weeklyNorthStar.filter((w) => w.deliveredFiles > 0 || w.uploadedFiles > 0);
  const sixMonthWeeklyAvg = activeWeeks.length
    ? Math.round(activeWeeks.reduce((s, w) => s + w.deliveredFiles, 0) / activeWeeks.length)
    : 0;
  let peakWeek = weeklyNorthStar[0] ?? { deliveredFiles: 0, label: "N/A" };
  for (const w of weeklyNorthStar) {
    if (w.deliveredFiles > peakWeek.deliveredFiles) peakWeek = w;
  }

  // Monthly 6-month series
  const sixMonthActivity: MonthlyActivityPoint[] = sixMonthKeys.map((k) => {
    const b = monthlyMap.get(k)!;
    const resolved = b.downloads + b.expired;
    return {
      monthKey: k,
      label: monthLabel(k, true),
      fullLabel:
        k === currentMonthKey
          ? `${monthLabel(k, false)} (MTD)`
          : monthLabel(k, false),
      isPartialMonth: k === currentMonthKey,
      uploads: b.uploads,
      downloads: b.downloads,
      expired: b.expired,
      totalEvents: b.totalEvents,
      visits: b.visits,
      uniqueVisitors: b.visitors.size,
      uniqueSenders: b.senders.size,
      uploadedBytes: b.uploadedBytes,
      deliveredBytes: b.deliveredBytes,
      totalBytes: b.totalBytes,
      uploadedGB: Math.round((b.uploadedBytes / 1024 ** 3) * 100) / 100,
      deliveredGB: Math.round((b.deliveredBytes / 1024 ** 3) * 100) / 100,
      totalGB: Math.round((b.totalBytes / 1024 ** 3) * 100) / 100,
      resolvedDeliveryRatePct: resolved > 0 ? pct(b.downloads, resolved) : pct(b.downloads, b.uploads),
      completionRatioPct: pct(b.downloads, b.uploads),
      heartbeats: b.heartbeats,
    };
  });

  const dailyActivity30d: DailyActivityPoint[] = dailyKeys.map((dk) => {
    const d = dailyMap.get(dk)!;
    return {
      dateKey: dk,
      label: new Date(`${dk}T00:00:00Z`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      uploads: d.uploads,
      downloads: d.downloads,
      visits: d.visits,
      dauVisitors: d.visitors.size,
      dauSenders: d.senders.size,
      uploadedBytes: d.uploadedBytes,
    };
  });

  // Capacity & Guardrails
  const dailySenderQuotaBytes = Number.isFinite(LIMITS.DEFAULT_DAILY_LIMIT_GB)
    ? LIMITS.DEFAULT_DAILY_LIMIT_GB * 1024 ** 3
    : 0;
  const peakSender24hBytes = Math.max(0, ...sender24hBytes.values());
  const userSpaceUsedBytes = (input.userFiles ?? []).reduce((s, f) => s + Number(f.file_size || 0), 0);
  const avgFileSizeBytes = uploadedFiles > 0 ? Math.round(uploadedBytes / uploadedFiles) : 0;

  const fileTypeBreakdown: FileTypeSummary[] = [...fileCategoryMap.entries()]
    .map(([category, info]) => ({
      category,
      count: info.count,
      bytes: info.bytes,
      sharePct: pct(info.count, uploadedFiles),
    }))
    .sort((a, b) => b.count - a.count);

  const resolvedTotal = downloadedFiles + expiredFiles;
  const expirationWastePct = pct(expiredFiles, resolvedTotal);
  const expectedHeartbeats7d = 84; // 7 days * 12 runs/day ('0 */2 * * *')
  const cronUptimePct = Math.min(100, pct(heartbeatCount7d, expectedHeartbeats7d));
  const latestHeartbeatAgeMinutes =
    latestHeartbeatTs !== null ? Math.max(0, Math.round((nowMs - latestHeartbeatTs) / 60_000)) : null;

  const guardrails: GuardrailMetric[] = [
    {
      id: "expiration-rate",
      name: "Unclaimed File Expiration Rate",
      valueDisplay: `${expirationWastePct.toFixed(1)}% (${expiredFiles.toLocaleString()} expired)`,
      targetDisplay: "< 10.0% Healthy · < 15.0% Watch",
      status: expirationWastePct <= 10 ? "healthy" : expirationWastePct <= 15 ? "watch" : "alert",
      detail: `${downloadedFiles.toLocaleString()} delivered vs ${expiredFiles.toLocaleString()} expired after 72h TTL`,
    },
    {
      id: "queue-sla",
      name: "Queue Aging Guardrail (>48h of 72h TTL)",
      valueDisplay: `${pendingOver48hCount} / ${activePending.length} files (${Math.round(oldestPendingHours * 10) / 10}h max)`,
      targetDisplay: "0 files > 48h · 72h auto-expiry",
      status:
        pendingOver48hCount === 0
          ? "healthy"
          : oldestPendingHours >= 68
          ? "alert"
          : "watch",
      detail:
        activePending.length > 0
          ? `Oldest queued payload waiting ${oldestPendingHours.toFixed(1)}h before 72h auto-cleanup`
          : "All queued transfers delivered within SLA",
    },
    {
      id: "cron-heartbeat",
      name: "Backend Keep-Alive Cron Uptime (7D)",
      valueDisplay: `${cronUptimePct.toFixed(1)}% (${heartbeatCount7d}/${expectedHeartbeats7d} pings)`,
      targetDisplay: ">= 95.0% · 2h pg_cron schedule",
      status:
        latestHeartbeatAgeMinutes !== null && latestHeartbeatAgeMinutes > 360
          ? "alert"
          : cronUptimePct >= 95
          ? "healthy"
          : "watch",
      detail:
        latestHeartbeatAgeMinutes !== null
          ? `Last scheduled wake-up ${latestHeartbeatAgeMinutes} min ago`
          : "No recent heartbeat logs found",
    },
    {
      id: "quota-compliance",
      name: "SRGEC Queue Throughput & Peak File",
      valueDisplay: `${(peakSender24hBytes / (1024 * 1024)).toFixed(1)} MB peak 24h · ${(maxObservedFileBytes / (1024 * 1024)).toFixed(1)} MB max`,
      targetDisplay: "Unlimited files · Unlimited file size",
      status: "healthy",
      detail: `Active 24h peak sender uploaded ${(peakSender24hBytes / (1024 * 1024)).toFixed(1)} MB to SRGEC`,
    },
  ];

  const totalTransfersSummary = input.siteSummary?.total_transfers ?? input.transfers.length;
  const uniqueVisitorsSummary = input.siteSummary?.unique_visitors ?? visitorRetention.totalUnique;
  const totalVisitsSummary = input.siteSummary?.total_visits ?? input.visits.length;

  return {
    generatedAt: now.toISOString(),
    dataWindowStart: Number.isFinite(minTs) ? new Date(minTs).toISOString() : null,
    dataWindowEnd: Number.isFinite(maxTs) ? new Date(maxTs).toISOString() : null,
    totalRecordsAnalyzed: input.transfers.length + input.visits.length + input.pendingTransfers.length + input.heartbeats.length,
    overview: {
      totalTransferEvents: totalTransfersSummary,
      uploadedFiles,
      downloadedFiles,
      expiredFiles,
      totalVisits: totalVisitsSummary,
      transfers24h: uploads24h + downloads24h,
      uploads24h,
      downloads24h,
      visits24h: input.siteSummary?.visitors_24h ?? visits24h,
      pendingFilesCount: input.siteSummary?.active_transfers ?? activePending.length,
      pendingSendersCount: pendingSenders.size,
      pendingBytes,
      oldestPendingHours: Math.round(oldestPendingHours * 10) / 10,
      pendingOver48hCount,
      uniqueVisitors: uniqueVisitorsSummary,
      uniqueSenders: senderRetention.totalUnique,
      authorizedReceivers: input.receivers.length,
      registeredProfiles: input.profilesCount ?? 0,
      feedbackResponses: input.feedbackCount ?? 0,
      returningVisitors: visitorRetention.multiDayCount,
      returningSenders: senderRetention.multiDayCount,
    },
    capacity: {
      totalEventBytes: input.siteSummary?.total_bytes ?? totalEventBytes,
      uploadedBytes,
      deliveredBytes,
      bytes24h,
      peakSender24hBytes,
      pendingQueueBytes: pendingBytes,
      userSpaceUsedBytes,
      maxFileSizeBytes: Number.isFinite(LIMITS.MAX_FILE_SIZE_BYTES) ? LIMITS.MAX_FILE_SIZE_BYTES : 0,
      maxBatchSizeBytes: Number.isFinite(LIMITS.MAX_BATCH_SIZE_BYTES) ? LIMITS.MAX_BATCH_SIZE_BYTES : 0,
      dailySenderQuotaBytes,
      userSpaceQuotaBytes: USER_SPACE_QUOTA_BYTES,
      retentionHours: TRANSFER_RETENTION_HOURS,
      peakSenderQuotaPct: dailySenderQuotaBytes > 0 ? pct(peakSender24hBytes, dailySenderQuotaBytes) : 0,
      pendingVsBatchCapPct: Number.isFinite(LIMITS.MAX_BATCH_SIZE_BYTES) ? pct(pendingBytes, LIMITS.MAX_BATCH_SIZE_BYTES) : 0,
      avgFileSizeBytes,
      maxObservedFileBytes,
      fileTypeBreakdown,
    },
    sixMonthActivity,
    dailyActivity30d,
    weeklyNorthStar,
    northStar: {
      title: "Weekly Delivered Files",
      definition: "Sent files downloaded by a receiver each week",
      currentWeekDelivered,
      previousWeekDelivered,
      wowDeltaPct: deltaPct(currentWeekDelivered, previousWeekDelivered),
      sixMonthWeeklyAvg,
      peakWeekDelivered: peakWeek.deliveredFiles,
      peakWeekLabel: peakWeek.label,
      allTimeDelivered: downloadedFiles,
    },
    kpis: {
      resolvedDeliveryRatePct: pct(downloadedFiles, resolvedTotal),
      uploadToDownloadRatioPct: pct(downloadedFiles, uploadedFiles),
      visitorToSenderConversionPct: pct(senderRetention.totalUnique, uniqueVisitorsSummary),
      avgFilesPerSender:
        senderRetention.totalUnique > 0
          ? Math.round((uploadedFiles / senderRetention.totalUnique) * 100) / 100
          : 0,
      avgFileSizeBytes,
      totalDeliveredGB: Math.round((deliveredBytes / 1024 ** 3) * 100) / 100,
      activeDaysCount: activeDaysSet.size,
      avgDailyUploads: activeDaysSet.size > 0 ? Math.round((uploadedFiles / activeDaysSet.size) * 10) / 10 : 0,
    },
    guardrails,
    engagement: {
      visitors: visitorEngagement,
      senders: senderEngagement,
    },
    retention: {
      visitorM1RetentionPct: visitorRetention.m1RetentionPct,
      visitorM1ChurnPct: visitorRetention.m1ChurnPct,
      senderM1RetentionPct: senderRetention.m1RetentionPct,
      senderM1ChurnPct: senderRetention.m1ChurnPct,
      latestCompletedTransitionLabel: visitorRetention.latestTransitionLabel,
      latestCompletedVisitorRetentionPct: visitorRetention.latestTransitionRetention,
      latestCompletedVisitorChurnPct: visitorRetention.latestTransitionChurn,
      latestCompletedSenderRetentionPct: senderRetention.latestTransitionRetention,
      latestCompletedSenderChurnPct: senderRetention.latestTransitionChurn,
      visitorMultiDayReturnPct: visitorRetention.multiDayReturnPct,
      senderMultiDayReturnPct: senderRetention.multiDayReturnPct,
      visitorInactive30dChurnPct: visitorRetention.inactive30dChurnPct,
      senderInactive30dChurnPct: senderRetention.inactive30dChurnPct,
      visitorCohorts: visitorRetention.cohorts,
      senderCohorts: senderRetention.cohorts,
    },
    logs: {
      recentTransfers: sortedTransfers.slice(0, 15).map((t) => ({
        senderName: t.sender_name,
        fileName: t.file_name || "file",
        fileSize: Number(t.file_size || 0),
        fileType: t.file_type || "application/octet-stream",
        status: t.status,
        createdAt: t.created_at,
      })),
      recentHeartbeats: [...input.heartbeats]
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 10),
      oldestPendingTransfers: pendingSnapshots.slice(0, 10),
      heartbeatCount7d,
      expectedHeartbeats7d,
      cronUptimePct,
      latestHeartbeatAgeMinutes,
      receivers: input.receivers.map((r) => ({
        username: r.username || "Receiver",
        isPrimary: Boolean(r.is_primary),
        createdAt: r.created_at,
      })),
    },
  };
}

async function fetchTablePaginated<T>(
  table: "transfer_events" | "site_visits",
  columns: string,
  onBatch?: (loadedInTable: number, totalInTable: number) => void
): Promise<T[]> {
  const pageSize = 1000;
  const { count, error: headError } = await supabase
    .from(table)
    .select(columns, { count: "exact", head: true });
  if (headError) throw headError;

  const total = count ?? 0;
  if (total === 0) return [];

  const pages = Math.ceil(total / pageSize);
  const buckets: T[][] = new Array(pages);
  let nextPage = 0;
  let loaded = 0;
  const concurrency = 6;

  async function worker() {
    while (nextPage < pages) {
      const p = nextPage++;
      const start = p * pageSize;
      const end = start + pageSize - 1;
      const { data, error } = await supabase
        .from(table)
        .select(columns)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(start, end);
      if (error) throw error;
      buckets[p] = (data ?? []) as T[];
      loaded += buckets[p].length;
      onBatch?.(Math.min(loaded, total), total);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, pages) }, worker));
  return buckets.flat();
}

/**
 * Fetches live production rows from Supabase (`transfer_events`, `site_visits`,
 * `pending_transfers`, `system_heartbeat`, `authorized_receivers`, `profiles`,
 * `user_files`, `sender_feedback_responses`) and computes all executive metrics.
 */
export async function fetchExecutiveMetrics(options?: {
  forceRefresh?: boolean;
  onProgress?: (progress: ExecutiveFetchProgress) => void;
}): Promise<ExecutiveAnalyticsData> {
  if (!options?.forceRefresh && cachedResult && Date.now() - cachedResult.fetchedAt < CACHE_TTL_MS) {
    return cachedResult.data;
  }

  let transferLoaded = 0;
  let transferTotal = 0;
  let visitLoaded = 0;
  let visitTotal = 0;

  const report = (stage: string) => {
    options?.onProgress?.({
      stage,
      loaded: transferLoaded + visitLoaded,
      total: Math.max(transferTotal + visitTotal, 1),
    });
  };

  report("Connecting to telemetry database…");

  const [
    summaryRes,
    pendingRes,
    heartbeatRes,
    receiversRes,
    profilesHeadRes,
    feedbackHeadRes,
    userFilesRes,
    transfers,
    visits,
  ] = await Promise.all([
    supabase.rpc("get_site_analytics"),
    supabase
      .from("pending_transfers")
      .select("id,sender_name,file_name,file_size,file_type,created_at,downloaded")
      .order("created_at", { ascending: true }),
    supabase
      .from("system_heartbeat")
      .select("source,note,created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("authorized_receivers")
      .select("id,username,is_primary,created_at")
      .order("created_at", { ascending: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("sender_feedback_responses").select("id", { count: "exact", head: true }),
    supabase.from("user_files").select("file_size"),
    fetchTablePaginated<RawTransferEvent>(
      "transfer_events",
      "id,sender_name,file_name,file_size,file_type,status,created_at",
      (l, t) => {
        transferLoaded = l;
        transferTotal = t;
        report("Loading transfer event logs…");
      }
    ),
    fetchTablePaginated<RawSiteVisit>(
      "site_visits",
      "visitor_id,user_agent,created_at",
      (l, t) => {
        visitLoaded = l;
        visitTotal = t;
        report("Loading site visit & cohort logs…");
      }
    ),
  ]);

  report("Computing cohorts, retention & KPIs…");

  const computed = computeExecutiveMetrics({
    transfers,
    visits,
    pendingTransfers: (pendingRes.data ?? []) as RawPendingTransfer[],
    heartbeats: (heartbeatRes.data ?? []) as RawHeartbeat[],
    receivers: (receiversRes.data ?? []) as RawReceiver[],
    userFiles: (userFilesRes.data ?? []) as RawUserFile[],
    profilesCount: profilesHeadRes.count ?? 0,
    feedbackCount: feedbackHeadRes.count ?? 0,
    siteSummary: (summaryRes.data as SiteAnalyticsSummary | null) ?? null,
    now: new Date(),
  });

  cachedResult = { data: computed, fetchedAt: Date.now() };
  return computed;
}

export function formatBytesReadable(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : idx === 1 ? 1 : 2)} ${units[idx]}`;
}

