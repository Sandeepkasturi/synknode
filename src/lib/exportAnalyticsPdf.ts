import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import {
  CohortRow,
  ExecutiveAnalyticsData,
  formatBytesReadable,
} from "@/lib/executiveAnalytics";

const MARGIN_X = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 182mm
const TOP_START_Y = 18;
const BOTTOM_LIMIT = 276;

const BRAND_CHARCOAL: [number, number, number] = [24, 26, 36];
const BRAND_ORANGE: [number, number, number] = [244, 114, 22];
const BRAND_SUCCESS: [number, number, number] = [22, 163, 74];
const BRAND_BLUE: [number, number, number] = [37, 99, 235];
const BRAND_TEXT: [number, number, number] = [30, 34, 45];
const BRAND_MUTED: [number, number, number] = [100, 108, 122];
const BRAND_BORDER: [number, number, number] = [226, 230, 238];

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function getFinalY(doc: JsPdfWithAutoTable, fallback: number): number {
  return doc.lastAutoTable?.finalY ?? fallback;
}

function ensureSpace(doc: jsPDF, currentY: number, neededMm: number): number {
  if (currentY + neededMm > BOTTOM_LIMIT) {
    doc.addPage();
    return TOP_START_Y;
  }
  return currentY;
}

function drawSectionHeading(doc: jsPDF, y: number, title: string, subtitle: string): number {
  const nextY = ensureSpace(doc, y, 16);
  doc.setFillColor(...BRAND_ORANGE);
  doc.rect(MARGIN_X, nextY, 2.5, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...BRAND_TEXT);
  doc.text(title, MARGIN_X + 5.5, nextY + 4.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND_MUTED);
  doc.text(subtitle, MARGIN_X + 5.5, nextY + 8.6);
  return nextY + 12.5;
}

/** Draws a high-resolution 6-Month Activity Combo Chart onto an offscreen canvas for crisp PDF embedding. */
function renderSixMonthChartDataUrl(data: ExecutiveAnalyticsData): string {
  const width = 1280;
  const height = 460;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const pad = { top: 54, right: 32, bottom: 56, left: 74 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const points = data.sixMonthActivity;
  const maxVal = Math.max(
    10,
    ...points.flatMap((p) => [p.uploads, p.downloads, p.visits])
  );
  const yCeiling = Math.ceil((maxVal * 1.15) / 500) * 500 || maxVal * 1.15;

  // Title & Legend
  ctx.fillStyle = "#1e222d";
  ctx.font = "bold 20px Helvetica, Arial, sans-serif";
  ctx.fillText("6-Month Real-Data Activity Trend", pad.left, 28);

  const legends = [
    { label: "Uploaded Files", color: "#f47216" },
    { label: "Delivered Files", color: "#16a34a" },
    { label: "Site Visits", color: "#2563eb" },
    { label: "Expired", color: "#dc2626" },
  ];
  let lx = width - 480;
  ctx.font = "14px Helvetica, Arial, sans-serif";
  for (const leg of legends) {
    ctx.fillStyle = leg.color;
    ctx.fillRect(lx, 17, 14, 14);
    ctx.fillStyle = "#334155";
    ctx.fillText(leg.label, lx + 20, 29);
    lx += 116;
  }

  // Horizontal grid lines
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.font = "13px Helvetica, Arial, sans-serif";
  ctx.textAlign = "right";
  for (let i = 0; i <= 5; i++) {
    const val = Math.round((yCeiling * i) / 5);
    const py = pad.top + plotH - (i / 5) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.left, py);
    ctx.lineTo(width - pad.right, py);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.fillText(val.toLocaleString(), pad.left - 10, py + 4);
  }

  const groupW = plotW / Math.max(points.length, 1);
  const barW = Math.min(34, groupW * 0.22);

  points.forEach((p, idx) => {
    const cx = pad.left + groupW * idx + groupW / 2;

    const bars = [
      { val: p.uploads, color: "#f47216", offset: -barW * 1.1 },
      { val: p.downloads, color: "#16a34a", offset: 0 },
      { val: p.visits, color: "#2563eb", offset: barW * 1.1 },
    ];
    for (const b of bars) {
      const h = (b.val / yCeiling) * plotH;
      ctx.fillStyle = b.color;
      ctx.fillRect(cx + b.offset - barW / 2, pad.top + plotH - h, barW, h);
    }

    // Month X-label
    ctx.fillStyle = "#1e293b";
    ctx.textAlign = "center";
    ctx.font = "bold 14px Helvetica, Arial, sans-serif";
    ctx.fillText(p.isPartialMonth ? `${p.label} (MTD)` : p.label, cx, height - 22);
  });

  // Expired line overlay
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((p, idx) => {
    const cx = pad.left + groupW * idx + groupW / 2;
    const py = pad.top + plotH - (p.expired / yCeiling) * plotH;
    if (idx === 0) ctx.moveTo(cx, py);
    else ctx.lineTo(cx, py);
  });
  ctx.stroke();

  points.forEach((p, idx) => {
    const cx = pad.left + groupW * idx + groupW / 2;
    const py = pad.top + plotH - (p.expired / yCeiling) * plotH;
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(cx, py, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  return canvas.toDataURL("image/png");
}

/** Draws a high-resolution 30-Day DAU (Visitors vs Senders) Chart for PDF embedding. */
function renderDailyEngagementChartDataUrl(data: ExecutiveAnalyticsData): string {
  const width = 1280;
  const height = 380;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const pad = { top: 48, right: 32, bottom: 50, left: 66 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const days = data.dailyActivity30d;
  const maxVal = Math.max(5, ...days.map((d) => Math.max(d.dauVisitors, d.dauSenders)));
  const yCeiling = Math.ceil((maxVal * 1.15) / 10) * 10 || 10;

  ctx.fillStyle = "#1e222d";
  ctx.font = "bold 19px Helvetica, Arial, sans-serif";
  ctx.fillText("30-Day Daily Active Visitors & Senders", pad.left, 26);

  ctx.fillStyle = "#2563eb";
  ctx.fillRect(width - 330, 15, 13, 13);
  ctx.fillStyle = "#334155";
  ctx.font = "14px Helvetica, Arial, sans-serif";
  ctx.fillText("Daily Visitors", width - 310, 27);

  ctx.fillStyle = "#f47216";
  ctx.fillRect(width - 185, 15, 13, 13);
  ctx.fillStyle = "#334155";
  ctx.fillText("Daily Senders", width - 165, 27);

  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.textAlign = "right";
  ctx.font = "12px Helvetica, Arial, sans-serif";
  for (let i = 0; i <= 4; i++) {
    const val = Math.round((yCeiling * i) / 4);
    const py = pad.top + plotH - (i / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.left, py);
    ctx.lineTo(width - pad.right, py);
    ctx.stroke();
    ctx.fillStyle = "#64748b";
    ctx.fillText(val.toLocaleString(), pad.left - 10, py + 4);
  }

  const slotW = plotW / Math.max(days.length, 1);
  const barW = Math.max(6, slotW * 0.56);

  days.forEach((d, idx) => {
    const cx = pad.left + slotW * idx + slotW / 2;
    const h = (d.dauVisitors / yCeiling) * plotH;
    ctx.fillStyle = "rgba(37, 99, 235, 0.78)";
    ctx.fillRect(cx - barW / 2, pad.top + plotH - h, barW, h);

    if (idx % 5 === 0 || idx === days.length - 1) {
      ctx.fillStyle = "#475569";
      ctx.textAlign = "center";
      ctx.font = "12px Helvetica, Arial, sans-serif";
      ctx.fillText(d.label, cx, height - 18);
    }
  });

  ctx.strokeStyle = "#f47216";
  ctx.lineWidth = 3;
  ctx.beginPath();
  days.forEach((d, idx) => {
    const cx = pad.left + slotW * idx + slotW / 2;
    const py = pad.top + plotH - (d.dauSenders / yCeiling) * plotH;
    if (idx === 0) ctx.moveTo(cx, py);
    else ctx.lineTo(cx, py);
  });
  ctx.stroke();

  return canvas.toDataURL("image/png");
}

function buildCohortTable(
  doc: JsPdfWithAutoTable,
  startY: number,
  title: string,
  rows: CohortRow[]
): number {
  let y = ensureSpace(doc, startY, 52);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...BRAND_TEXT);
  doc.text(title, MARGIN_X, y + 3);
  y += 6;

  const maxPeriods = rows.length;
  const headRow = [
    "Cohort",
    "Size",
    ...Array.from({ length: maxPeriods }, (_, idx) => (idx === 0 ? "M0" : `M+${idx}`)),
  ];

  const bodyRows = rows.map((r) => [
    r.isPartialCohort ? `${r.label} (MTD)` : r.label,
    r.cohortSize.toLocaleString(),
    ...Array.from({ length: maxPeriods }, (_, offset) => {
      const cell = r.periods.find((p) => p.offset === offset);
      if (!cell) return "—";
      return `${cell.pct.toFixed(1)}%\n(${cell.count})`;
    }),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [headRow],
    body: bodyRows,
    theme: "grid",
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      halign: "center",
      valign: "middle",
      textColor: BRAND_TEXT,
      lineColor: BRAND_BORDER,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: BRAND_CHARCOAL,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
    },
    columnStyles: {
      0: { halign: "left", fontStyle: "bold", cellWidth: 26 },
      1: { halign: "right", fontStyle: "bold", cellWidth: 16 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index >= 2) {
        const offset = hookData.column.index - 2;
        const cohortRow = rows[hookData.row.index];
        const cell = cohortRow?.periods.find((p) => p.offset === offset);
        if (!cell) {
          hookData.cell.styles.fillColor = [248, 250, 252];
          hookData.cell.styles.textColor = [160, 168, 180];
          return;
        }
        const t = Math.min(1, cell.pct / 100);
        if (cell.isPartialMonth) {
          hookData.cell.styles.fillColor = [
            Math.round(239 - t * 65),
            Math.round(246 - t * 40),
            255,
          ];
        } else {
          hookData.cell.styles.fillColor = [
            255,
            Math.round(247 - t * 95),
            Math.round(237 - t * 155),
          ];
        }
      }
    },
  });

  return getFinalY(doc, y + 40) + 7;
}

/**
 * Generates and downloads a multi-page, strictly aligned A4 Executive PDF report
 * containing every metric, 6-month chart, KPI, guardrail, DAU/WAU/MAU, retention/churn,
 * and cohort matrix from live database telemetry.
 */
export function exportExecutiveAnalyticsPdf(
  data: ExecutiveAnalyticsData,
  username = "Sandeep"
): string {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  }) as JsPdfWithAutoTable;

  const generatedDate = new Date(data.generatedAt);
  const stamp = generatedDate.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const windowRange =
    data.dataWindowStart && data.dataWindowEnd
      ? `${new Date(data.dataWindowStart).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} – ${new Date(data.dataWindowEnd).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : "Last 6 Months";

  // ==================== PAGE 1: COVER BANNER + OVERVIEW + DIRECTION ====================
  doc.setFillColor(...BRAND_CHARCOAL);
  doc.rect(0, 0, PAGE_W, 34, "F");
  doc.setFillColor(...BRAND_ORANGE);
  doc.rect(0, 32.5, PAGE_W, 1.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text("SynkNode Executive Analytics Report", MARGIN_X, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Profile: ${username}  |  Coverage: ${windowRange}  |  Records Audited: ${data.totalRecordsAnalyzed.toLocaleString()}`,
    MARGIN_X,
    21.5
  );
  doc.text(`Generated: ${stamp}`, MARGIN_X, 27.5);

  let y = 41;

  // Overview 4 KPI Cards across CONTENT_W (182mm)
  const cardGap = 3.5;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cardH = 23;
  const cards = [
    {
      title: "TRANSFERS",
      value: data.overview.totalTransferEvents.toLocaleString(),
      sub: `${data.overview.uploadedFiles.toLocaleString()} up · ${data.overview.downloadedFiles.toLocaleString()} down`,
    },
    {
      title: "ACTIVE TRANSFERS",
      value: data.overview.pendingFilesCount.toLocaleString(),
      sub: `${data.overview.pendingSendersCount} senders · ${formatBytesReadable(data.overview.pendingBytes)}`,
    },
    {
      title: "TOTAL CAPACITY",
      value: formatBytesReadable(data.capacity.totalEventBytes),
      sub: `${formatBytesReadable(data.capacity.uploadedBytes)} up · 50 GB/24h cap`,
    },
    {
      title: "NO. OF USERS",
      value: data.overview.uniqueVisitors.toLocaleString(),
      sub: `${data.overview.uniqueSenders.toLocaleString()} senders · ${data.overview.authorizedReceivers} receiver`,
    },
  ];

  cards.forEach((c, idx) => {
    const cx = MARGIN_X + idx * (cardW + cardGap);
    doc.setFillColor(250, 251, 253);
    doc.setDrawColor(...BRAND_BORDER);
    doc.roundedRect(cx, y, cardW, cardH, 2.2, 2.2, "FD");
    doc.setFillColor(...BRAND_ORANGE);
    doc.rect(cx, y, cardW, 1.3, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(...BRAND_MUTED);
    doc.text(c.title, cx + 3, y + 6.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(...BRAND_TEXT);
    doc.text(c.value, cx + 3, y + 13.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...BRAND_MUTED);
    doc.text(c.sub, cx + 3, y + 19.5);
  });

  y += cardH + 8;

  // Section 1: High-Level Direction Metrics
  y = drawSectionHeading(
    doc,
    y,
    "1. High-Level Direction Metrics",
    "North Star metric, key performance indicators (KPIs), and safety guardrails"
  );

  // North Star Highlight Box
  doc.setFillColor(255, 247, 237);
  doc.setDrawColor(253, 186, 116);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 24, 2.2, 2.2, "FD");
  doc.setFillColor(...BRAND_ORANGE);
  doc.rect(MARGIN_X, y, 2.5, 24, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND_ORANGE);
  doc.text("NORTH STAR METRIC", MARGIN_X + 6, y + 5.8);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...BRAND_TEXT);
  doc.text(
    `${data.northStar.title}: ${data.northStar.currentWeekDelivered.toLocaleString()} delivered (last 7d)`,
    MARGIN_X + 6,
    y + 11.8
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...BRAND_MUTED);
  const wowText =
    data.northStar.wowDeltaPct !== null
      ? `${data.northStar.wowDeltaPct >= 0 ? "+" : ""}${data.northStar.wowDeltaPct.toFixed(1)}% WoW`
      : "N/A";
  doc.text(
    `Definition: "${data.northStar.definition}"`,
    MARGIN_X + 6,
    y + 16.8
  );
  doc.text(
    `WoW: ${wowText} (prev ${data.northStar.previousWeekDelivered.toLocaleString()})   |   6M Weekly Avg: ${data.northStar.sixMonthWeeklyAvg.toLocaleString()}   |   Peak: ${data.northStar.peakWeekDelivered.toLocaleString()} (${data.northStar.peakWeekLabel})   |   All-Time: ${data.northStar.allTimeDelivered.toLocaleString()}`,
    MARGIN_X + 6,
    y + 21.4
  );

  y += 28;

  // KPIs Table
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Key Performance Indicator (KPI)", "Measured Value", "Methodology / Context"]],
    body: [
      [
        "Resolved Delivery Completion Rate",
        `${data.kpis.resolvedDeliveryRatePct.toFixed(1)}%`,
        `${data.overview.downloadedFiles.toLocaleString()} delivered of ${(data.overview.downloadedFiles + data.overview.expiredFiles).toLocaleString()} resolved transfers`,
      ],
      [
        "Upload-to-Download Ratio",
        `${data.kpis.uploadToDownloadRatioPct.toFixed(1)}%`,
        `${data.overview.downloadedFiles.toLocaleString()} downloads vs ${data.overview.uploadedFiles.toLocaleString()} uploads`,
      ],
      [
        "Visitor-to-Sender Conversion Rate",
        `${data.kpis.visitorToSenderConversionPct.toFixed(1)}%`,
        `${data.overview.uniqueSenders.toLocaleString()} distinct senders from ${data.overview.uniqueVisitors.toLocaleString()} unique visitors`,
      ],
      [
        "Average Files per Active Sender",
        `${data.kpis.avgFilesPerSender.toFixed(2)} files`,
        `Avg file payload ${formatBytesReadable(data.kpis.avgFileSizeBytes)} · Max seen ${formatBytesReadable(data.capacity.maxObservedFileBytes)}`,
      ],
      [
        "Total Delivered Payload & Daily Pace",
        `${data.kpis.totalDeliveredGB.toFixed(2)} GB`,
        `${data.kpis.avgDailyUploads.toFixed(1)} avg uploads/day across ${data.kpis.activeDaysCount} active days`,
      ],
    ],
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 62, fontStyle: "bold" },
      1: { cellWidth: 34, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 86 },
    },
  });

  y = getFinalY(doc, y + 40) + 6;

  // Guardrails Table
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Guardrail Metric", "Current Reading", "Target", "Status"]],
    body: data.guardrails.map((g) => [
      `${g.name}\n${g.detail}`,
      g.valueDisplay,
      g.targetDisplay,
      g.status.toUpperCase(),
    ]),
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 2.5, textColor: BRAND_TEXT, lineColor: BRAND_BORDER, valign: "middle" },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 78 },
      1: { cellWidth: 44, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 38, halign: "center" },
      3: { cellWidth: 22, halign: "center", fontStyle: "bold" },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index === 3) {
        const val = String(hookData.cell.raw || "");
        if (val === "HEALTHY") {
          hookData.cell.styles.fillColor = [220, 252, 231];
          hookData.cell.styles.textColor = [21, 128, 61];
        } else if (val === "WATCH") {
          hookData.cell.styles.fillColor = [254, 243, 199];
          hookData.cell.styles.textColor = [180, 83, 9];
        } else {
          hookData.cell.styles.fillColor = [254, 226, 226];
          hookData.cell.styles.textColor = [185, 28, 28];
        }
      }
    },
  });

  // ==================== PAGE 2: 6-MONTH REAL ACTIVITY & CAPACITY ====================
  doc.addPage();
  y = TOP_START_Y;
  y = drawSectionHeading(
    doc,
    y,
    "6-Month Activity Trend & Capacity Utilization",
    "Monthly real-data transfer activity, active users, volume (GB), and storage limits"
  );

  const chart1Url = renderSixMonthChartDataUrl(data);
  if (chart1Url) {
    doc.setDrawColor(...BRAND_BORDER);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, 67, 2, 2, "S");
    doc.addImage(chart1Url, "PNG", MARGIN_X + 1, y + 1, CONTENT_W - 2, 65);
    y += 72;
  }

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [[
      "Month",
      "Uploads",
      "Delivered",
      "Expired",
      "Visits",
      "Senders",
      "Visitors",
      "Upload GB",
      "Deliv %",
    ]],
    body: data.sixMonthActivity.map((m) => [
      m.isPartialMonth ? `${m.label} (MTD)` : m.label,
      m.uploads.toLocaleString(),
      m.downloads.toLocaleString(),
      m.expired.toLocaleString(),
      m.visits.toLocaleString(),
      m.uniqueSenders.toLocaleString(),
      m.uniqueVisitors.toLocaleString(),
      `${m.uploadedGB.toFixed(2)}`,
      `${m.resolvedDeliveryRatePct.toFixed(1)}%`,
    ]),
    theme: "striped",
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: "bold" },
      1: { cellWidth: 19, halign: "right" },
      2: { cellWidth: 20, halign: "right", textColor: BRAND_SUCCESS, fontStyle: "bold" },
      3: { cellWidth: 18, halign: "right" },
      4: { cellWidth: 19, halign: "right" },
      5: { cellWidth: 19, halign: "right" },
      6: { cellWidth: 19, halign: "right" },
      7: { cellWidth: 21, halign: "right" },
      8: { cellWidth: 21, halign: "right", fontStyle: "bold" },
    },
  });

  y = getFinalY(doc, y + 48) + 8;

  // Capacity & Payload Mix side-by-side / sequential clean table
  y = ensureSpace(doc, y, 52);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Capacity & Payload Breakdown", "Files / Limit", "Volume / Usage", "Share / Utilization"]],
    body: [
      [
        "Active Pending Queue vs 5 GB Batch Cap",
        `${data.overview.pendingFilesCount} files queued`,
        formatBytesReadable(data.capacity.pendingQueueBytes),
        `${data.capacity.pendingVsBatchCapPct.toFixed(2)}% of 5 GB cap`,
      ],
      [
        "Peak 24h Single Sender vs 50 GB Quota",
        "24h rolling cap: 50 GB",
        formatBytesReadable(data.capacity.peakSender24hBytes),
        `${data.capacity.peakSenderQuotaPct.toFixed(2)}% of daily quota`,
      ],
      ...data.capacity.fileTypeBreakdown.map((ft) => [
        `Payload Type: ${ft.category}`,
        `${ft.count.toLocaleString()} files`,
        formatBytesReadable(ft.bytes),
        `${ft.sharePct.toFixed(1)}% of uploads`,
      ]),
    ],
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 2.3, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 66, fontStyle: "bold" },
      1: { cellWidth: 38 },
      2: { cellWidth: 38, halign: "right" },
      3: { cellWidth: 40, halign: "right" },
    },
  });

  // ==================== PAGE 3: ENGAGEMENT + RETENTION & CHURN ====================
  doc.addPage();
  y = TOP_START_Y;
  y = drawSectionHeading(
    doc,
    y,
    "2. Engagement & Active Usage Metrics",
    "Daily (DAU), Weekly (WAU), and Monthly (MAU) active visitors, senders, and stickiness"
  );

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Engagement Metric", "Unique Visitors", "Active Senders", "Comparison / Benchmark"]],
    body: [
      [
        "Daily Active Users (DAU · 24h)",
        data.engagement.visitors.dau.toLocaleString(),
        data.engagement.senders.dau.toLocaleString(),
        `Prior 24h: ${data.engagement.visitors.prevDau} visitors / ${data.engagement.senders.prevDau} senders`,
      ],
      [
        "Weekly Active Users (WAU · 7d)",
        data.engagement.visitors.wau.toLocaleString(),
        data.engagement.senders.wau.toLocaleString(),
        `Prior 7d: ${data.engagement.visitors.prevWau} visitors / ${data.engagement.senders.prevWau} senders`,
      ],
      [
        "Monthly Active Users (MAU · 30d)",
        data.engagement.visitors.mau.toLocaleString(),
        data.engagement.senders.mau.toLocaleString(),
        `Prior 30d: ${data.engagement.visitors.prevMau} visitors / ${data.engagement.senders.prevMau} senders`,
      ],
      [
        "DAU / MAU Stickiness Ratio",
        `${data.engagement.visitors.dauMauStickinessPct.toFixed(1)}%`,
        `${data.engagement.senders.dauMauStickinessPct.toFixed(1)}%`,
        "Daily habit frequency relative to 30d base",
      ],
      [
        "WAU / MAU Stickiness Ratio",
        `${data.engagement.visitors.wauMauStickinessPct.toFixed(1)}%`,
        `${data.engagement.senders.wauMauStickinessPct.toFixed(1)}%`,
        `30d intensity: ${data.engagement.visitors.avgEventsPerMau30d} visits/visitor · ${data.engagement.senders.avgEventsPerMau30d} files/sender`,
      ],
    ],
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 56, fontStyle: "bold" },
      1: { cellWidth: 32, halign: "right", fontStyle: "bold", textColor: BRAND_BLUE },
      2: { cellWidth: 32, halign: "right", fontStyle: "bold", textColor: BRAND_ORANGE },
      3: { cellWidth: 62 },
    },
  });

  y = getFinalY(doc, y + 40) + 6;

  const chart2Url = renderDailyEngagementChartDataUrl(data);
  if (chart2Url) {
    y = ensureSpace(doc, y, 58);
    doc.setDrawColor(...BRAND_BORDER);
    doc.roundedRect(MARGIN_X, y, CONTENT_W, 55, 2, 2, "S");
    doc.addImage(chart2Url, "PNG", MARGIN_X + 1, y + 1, CONTENT_W - 2, 53);
    y += 60;
  }

  y = drawSectionHeading(
    doc,
    y,
    "3. Retention & Churn Metrics (Do users actually stay?)",
    "Completed-month cohort retention, churn rate, multi-day repeat usage, and 30d inactivity"
  );

  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Retention / Churn Dimension", "Visitors", "Senders", "Analytical Definition"]],
    body: [
      [
        "M+1 Cohort Retention Rate (Weighted)",
        `${data.retention.visitorM1RetentionPct.toFixed(1)}%`,
        `${data.retention.senderM1RetentionPct.toFixed(1)}%`,
        "Weighted % returning in Month +1 across completed months",
      ],
      [
        "M+1 Cohort Churn Rate (Weighted)",
        `${data.retention.visitorM1ChurnPct.toFixed(1)}%`,
        `${data.retention.senderM1ChurnPct.toFixed(1)}%`,
        "100% minus M+1 cohort retention across completed cohorts",
      ],
      [
        `Latest Completed (${data.retention.latestCompletedTransitionLabel})`,
        `${data.retention.latestCompletedVisitorRetentionPct.toFixed(1)}% ret`,
        `${data.retention.latestCompletedSenderRetentionPct.toFixed(1)}% ret`,
        `Churn: ${data.retention.latestCompletedVisitorChurnPct.toFixed(1)}% visitors / ${data.retention.latestCompletedSenderChurnPct.toFixed(1)}% senders`,
      ],
      [
        "Multi-Day Returning Rate (≥ 2 days)",
        `${data.retention.visitorMultiDayReturnPct.toFixed(1)}%`,
        `${data.retention.senderMultiDayReturnPct.toFixed(1)}%`,
        `${data.overview.returningVisitors.toLocaleString()} repeat visitors · ${data.overview.returningSenders.toLocaleString()} repeat senders`,
      ],
      [
        "30-Day Inactivity Churn (>30d Cohort)",
        `${data.retention.visitorInactive30dChurnPct.toFixed(1)}%`,
        `${data.retention.senderInactive30dChurnPct.toFixed(1)}%`,
        "Users acquired >30d ago with zero events in the last 30d",
      ],
    ],
    theme: "striped",
    styles: { fontSize: 8, cellPadding: 2.5, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 56, fontStyle: "bold" },
      1: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 70 },
    },
  });

  // ==================== PAGE 4: COHORT MATRICES & SYSTEM LOGS ====================
  doc.addPage();
  y = TOP_START_Y;
  y = drawSectionHeading(
    doc,
    y,
    "6-Month Cohort Retention Matrices & Live Logs",
    "Cohort tracking from acquisition month (M0) through M+5 (blue cells denote in-progress MTD month)"
  );

  y = buildCohortTable(
    doc,
    y,
    "Visitor Retention Cohort Matrix (Unique Visitor IDs)",
    data.retention.visitorCohorts
  );

  y = buildCohortTable(
    doc,
    y,
    "Sender Retention Cohort Matrix (Unique File Senders)",
    data.retention.senderCohorts
  );

  y = ensureSpace(doc, y, 50);
  autoTable(doc, {
    startY: y,
    margin: { left: MARGIN_X, right: MARGIN_X },
    tableWidth: CONTENT_W,
    head: [["Recent Transfer Log Timestamp", "Sender", "File Name", "Size", "Status"]],
    body: data.logs.recentTransfers.slice(0, 10).map((t) => [
      new Date(t.createdAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      t.senderName,
      t.fileName.length > 36 ? `${t.fileName.slice(0, 33)}…` : t.fileName,
      formatBytesReadable(t.fileSize),
      t.status.toUpperCase(),
    ]),
    theme: "striped",
    styles: { fontSize: 7.4, cellPadding: 2, textColor: BRAND_TEXT, lineColor: BRAND_BORDER },
    headStyles: { fillColor: BRAND_CHARCOAL, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 34 },
      1: { cellWidth: 34, fontStyle: "bold" },
      2: { cellWidth: 68 },
      3: { cellWidth: 22, halign: "right" },
      4: { cellWidth: 24, halign: "center", fontStyle: "bold" },
    },
  });

  // Stamp running headers (pages 2+) and aligned footers (all pages)
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...BRAND_TEXT);
      doc.text("SynkNode Executive Analytics", MARGIN_X, 10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...BRAND_MUTED);
      doc.text(`Profile: ${username} · ${stamp}`, PAGE_W - MARGIN_X, 10, { align: "right" });
      doc.setDrawColor(...BRAND_BORDER);
      doc.line(MARGIN_X, 12.5, PAGE_W - MARGIN_X, 12.5);
    }

    doc.setDrawColor(...BRAND_BORDER);
    doc.line(MARGIN_X, PAGE_H - 14, PAGE_W - MARGIN_X, PAGE_H - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...BRAND_MUTED);
    doc.text(
      "SynkNode Telemetry Report · Live Supabase Database & System Logs",
      MARGIN_X,
      PAGE_H - 9
    );
    doc.text(`Page ${i} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 9, {
      align: "right",
    });
  }

  const fileDate = generatedDate.toISOString().slice(0, 10);
  const filename = `SynkNode-Analytics-Report-${fileDate}.pdf`;
  doc.save(filename);
  return filename;
}

