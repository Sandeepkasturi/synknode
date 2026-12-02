import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Gauge,
  ShieldAlert,
  Sparkles,
  Target,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { ExecutiveAnalyticsData, formatBytesReadable, GuardrailStatus } from "@/lib/executiveAnalytics";

interface Props {
  data: ExecutiveAnalyticsData;
}

const statusPill = (status: GuardrailStatus) => {
  if (status === "healthy") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-0.5 text-[10px] font-semibold text-success border border-success/20">
        <CheckCircle2 className="h-3 w-3" /> Healthy
      </span>
    );
  }
  if (status === "watch") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/25">
        <AlertTriangle className="h-3 w-3" /> Watch
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-destructive/12 px-2.5 py-0.5 text-[10px] font-semibold text-destructive border border-destructive/25">
      <ShieldAlert className="h-3 w-3" /> Alert
    </span>
  );
};

export const DirectionMetricsSection: React.FC<Props> = ({ data }) => {
  const { northStar, kpis, guardrails, weeklyNorthStar } = data;
  const sparkData = weeklyNorthStar.slice(-12);

  const kpiCards = [
    {
      label: "Resolved Delivery Rate",
      value: `${kpis.resolvedDeliveryRatePct.toFixed(1)}%`,
      note: "Downloaded / (Downloaded + Expired)",
    },
    {
      label: "Upload → Download Ratio",
      value: `${kpis.uploadToDownloadRatioPct.toFixed(1)}%`,
      note: "All-time delivered vs uploaded events",
    },
    {
      label: "Visitor → Sender Conv.",
      value: `${kpis.visitorToSenderConversionPct.toFixed(1)}%`,
      note: "Unique senders / unique visitors",
    },
    {
      label: "Files / Active Sender",
      value: `${kpis.avgFilesPerSender.toFixed(2)}`,
      note: `Avg ${formatBytesReadable(kpis.avgFileSizeBytes)} per file`,
    },
    {
      label: "Total Delivered Volume",
      value: `${kpis.totalDeliveredGB.toFixed(2)} GB`,
      note: `${kpis.avgDailyUploads.toFixed(1)} avg uploads across ${kpis.activeDaysCount} active days`,
    },
  ];

  return (
    <section aria-label="High level direction metrics" className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
          <Compass className="w-4 h-4" />
        </span>
        <div>
          <h2 className="text-lg font-bold text-foreground">
            1. High-Level Direction Metrics
          </h2>
          <p className="text-xs text-muted-foreground">
            North Star alignment, core performance KPIs, and operational guardrails
          </p>
        </div>
      </div>

      {/* North Star Card */}
      <div className="glass-card p-5 border border-primary/25 bg-gradient-to-br from-primary/10 via-transparent to-transparent">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              <Sparkles className="w-3 h-3" /> North Star Metric
            </div>
            <h3 className="text-xl font-bold text-foreground">{northStar.title}</h3>
            <p className="text-xs text-muted-foreground">
              &ldquo;{northStar.definition}&rdquo; — SynkNode product north star
            </p>
            <div className="flex flex-wrap items-baseline gap-4 pt-2">
              <div>
                <span className="font-display text-3xl sm:text-4xl font-bold text-primary tabular-nums">
                  {northStar.currentWeekDelivered.toLocaleString()}
                </span>
                <span className="ml-2 text-xs text-muted-foreground">files delivered (last 7d)</span>
              </div>
              {northStar.wowDeltaPct !== null && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    northStar.wowDeltaPct >= 0
                      ? "bg-success/12 text-success"
                      : "bg-destructive/12 text-destructive"
                  }`}
                >
                  {northStar.wowDeltaPct >= 0 ? "+" : ""}
                  {northStar.wowDeltaPct.toFixed(1)}% WoW (prev {northStar.previousWeekDelivered.toLocaleString()})
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-4 pt-2 text-[11px] text-muted-foreground">
              <span>6M Weekly Avg: <strong className="text-foreground">{northStar.sixMonthWeeklyAvg.toLocaleString()}</strong></span>
              <span>Peak Week: <strong className="text-foreground">{northStar.peakWeekDelivered.toLocaleString()}</strong> ({northStar.peakWeekLabel})</span>
              <span>All-Time Delivered: <strong className="text-foreground">{northStar.allTimeDelivered.toLocaleString()}</strong></span>
            </div>
          </div>

          <div className="lg:col-span-5 h-32">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 6, right: 6, left: 6, bottom: 0 }}>
                <defs>
                  <linearGradient id="nsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(24, 92%, 54%)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(24, 92%, 54%)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <Tooltip
                  contentStyle={{
                    borderRadius: 10,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 11,
                  }}
                  formatter={(v: number) => [`${v.toLocaleString()} delivered`, "Week"]}
                  labelFormatter={(label) => `Week of ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="deliveredFiles"
                  stroke="hsl(24, 92%, 52%)"
                  strokeWidth={2.5}
                  fill="url(#nsFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-foreground">Key Performance Indicators (KPIs)</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {kpiCards.map((k) => (
            <div key={k.label} className="rounded-xl border border-border/50 bg-background/50 p-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">{k.label}</p>
              <p className="font-display text-xl font-bold text-foreground mt-1 tabular-nums">{k.value}</p>
              <p className="text-[10px] text-muted-foreground/80 mt-1">{k.note}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Guardrails */}
      <div className="glass-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-foreground">Guardrail Metrics</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {guardrails.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-border/60 bg-background/50 p-4 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground">{g.name}</p>
                  <p className="text-sm font-bold text-foreground mt-1 tabular-nums">{g.valueDisplay}</p>
                </div>
                {statusPill(g.status)}
              </div>
              <div className="pt-2 border-t border-border/40 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground">
                <span>{g.detail}</span>
                <span className="font-mono">Target: {g.targetDisplay}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

