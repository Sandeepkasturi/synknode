import React, { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Flame, Repeat, UserCheck, UserMinus } from "lucide-react";
import { CohortRow, ExecutiveAnalyticsData } from "@/lib/executiveAnalytics";

interface Props {
  data: ExecutiveAnalyticsData;
}

const heatCellStyle = (pctVal: number, isPartial: boolean): React.CSSProperties => {
  if (pctVal <= 0) {
    return {
      backgroundColor: "hsl(var(--muted) / 0.35)",
      color: "hsl(var(--muted-foreground))",
    };
  }
  const intensity = Math.min(1, Math.max(0.12, pctVal / 100));
  if (isPartial) {
    return {
      backgroundColor: `hsla(217, 85%, 56%, ${(intensity * 0.45).toFixed(2)})`,
      color: "hsl(var(--foreground))",
    };
  }
  return {
    backgroundColor: `hsla(24, 92%, 52%, ${(intensity * 0.55).toFixed(2)})`,
    color: intensity > 0.68 ? "#ffffff" : "hsl(var(--foreground))",
  };
};

const DeltaBadge: React.FC<{ delta: number | null; prev: number }> = ({ delta, prev }) => {
  if (delta === null) return <span className="text-[10px] text-muted-foreground">prev {prev}</span>;
  const up = delta >= 0;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        up ? "bg-success/12 text-success" : "bg-destructive/12 text-destructive"
      }`}
    >
      {up ? "+" : ""}
      {delta.toFixed(1)}% vs prev ({prev.toLocaleString()})
    </span>
  );
};

export const EngagementRetentionSection: React.FC<Props> = ({ data }) => {
  const { engagement, retention, dailyActivity30d } = data;
  const [cohortMode, setCohortMode] = useState<"visitors" | "senders">("visitors");
  const activeCohorts: CohortRow[] =
    cohortMode === "visitors" ? retention.visitorCohorts : retention.senderCohorts;
  const maxOffsets = activeCohorts.length;

  return (
    <div className="space-y-6">
      {/* 2. Engagement and Active usage metrics */}
      <section aria-label="Engagement and active usage metrics" className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
            <Flame className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">
              2. Engagement &amp; Active Usage Metrics
            </h2>
            <p className="text-xs text-muted-foreground">
              Daily (DAU), Weekly (WAU), and Monthly (MAU) active visitors and file senders
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* DAU */}
          <div className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Daily Active Users (DAU)
              </span>
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-3xl font-bold text-foreground tabular-nums">
                {engagement.visitors.dau.toLocaleString()}
              </p>
              <DeltaBadge delta={engagement.visitors.dauDeltaPct} prev={engagement.visitors.prevDau} />
            </div>
            <p className="text-xs text-muted-foreground">
              Unique visitors (24h) ·{" "}
              <strong className="text-foreground">{engagement.senders.dau.toLocaleString()}</strong> active senders
            </p>
            <div className="pt-2 border-t border-border/50 flex justify-between text-[11px] text-muted-foreground">
              <span>Visitor DAU/MAU: <strong className="text-foreground">{engagement.visitors.dauMauStickinessPct.toFixed(1)}%</strong></span>
              <span>Sender DAU/MAU: <strong className="text-foreground">{engagement.senders.dauMauStickinessPct.toFixed(1)}%</strong></span>
            </div>
          </div>

          {/* WAU */}
          <div className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Weekly Active Users (WAU)
              </span>
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-3xl font-bold text-foreground tabular-nums">
                {engagement.visitors.wau.toLocaleString()}
              </p>
              <DeltaBadge delta={engagement.visitors.wauDeltaPct} prev={engagement.visitors.prevWau} />
            </div>
            <p className="text-xs text-muted-foreground">
              Unique visitors (7d) ·{" "}
              <strong className="text-foreground">{engagement.senders.wau.toLocaleString()}</strong> active senders
            </p>
            <div className="pt-2 border-t border-border/50 flex justify-between text-[11px] text-muted-foreground">
              <span>Visitor WAU/MAU: <strong className="text-foreground">{engagement.visitors.wauMauStickinessPct.toFixed(1)}%</strong></span>
              <span>Sender WAU/MAU: <strong className="text-foreground">{engagement.senders.wauMauStickinessPct.toFixed(1)}%</strong></span>
            </div>
          </div>

          {/* MAU */}
          <div className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Monthly Active Users (MAU)
              </span>
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-3xl font-bold text-foreground tabular-nums">
                {engagement.visitors.mau.toLocaleString()}
              </p>
              <DeltaBadge delta={engagement.visitors.mauDeltaPct} prev={engagement.visitors.prevMau} />
            </div>
            <p className="text-xs text-muted-foreground">
              Unique visitors (30d) ·{" "}
              <strong className="text-foreground">{engagement.senders.mau.toLocaleString()}</strong> active senders
            </p>
            <div className="pt-2 border-t border-border/50 flex justify-between text-[11px] text-muted-foreground">
              <span>Visits / Visitor (30d): <strong className="text-foreground">{engagement.visitors.avgEventsPerMau30d}</strong></span>
              <span>Files / Sender (30d): <strong className="text-foreground">{engagement.senders.avgEventsPerMau30d}</strong></span>
            </div>
          </div>
        </div>

        {/* 30D Daily Active Users Chart */}
        <div className="glass-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                30-Day Daily Active Visitors &amp; Senders
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Daily distinct user activity alongside upload volume
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyActivity30d} margin={{ top: 6, right: 12, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={4} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="dauVisitors" name="Daily Active Visitors" fill="hsl(217, 85%, 58%)" radius={[4, 4, 0, 0]} maxBarSize={14} />
                <Line type="monotone" dataKey="dauSenders" name="Daily Active Senders" stroke="hsl(24, 92%, 52%)" strokeWidth={2.2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 3. Retention and churn metrics */}
      <section aria-label="Retention and churn metrics" className="space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
            <Repeat className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-foreground">
              3. Retention &amp; Churn Metrics (Do users actually stay?)
            </h2>
            <p className="text-xs text-muted-foreground">
              Completed-month cohort retention, churn rates, and 6-month retention matrices
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="glass-card p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>M+1 Retention Rate</span>
              <UserCheck className="w-4 h-4 text-success" />
            </div>
            <p className="font-display text-2xl font-bold text-success tabular-nums">
              {retention.visitorM1RetentionPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Visitors · Senders: <strong className="text-foreground">{retention.senderM1RetentionPct.toFixed(1)}%</strong>
            </p>
            <p className="text-[10px] text-muted-foreground/80">
              Latest completed ({retention.latestCompletedTransitionLabel}): {retention.latestCompletedVisitorRetentionPct.toFixed(1)}% visitors / {retention.latestCompletedSenderRetentionPct.toFixed(1)}% senders
            </p>
          </div>

          <div className="glass-card p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>M+1 Churn Rate</span>
              <UserMinus className="w-4 h-4 text-destructive" />
            </div>
            <p className="font-display text-2xl font-bold text-destructive tabular-nums">
              {retention.visitorM1ChurnPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Visitors · Senders: <strong className="text-foreground">{retention.senderM1ChurnPct.toFixed(1)}%</strong>
            </p>
            <p className="text-[10px] text-muted-foreground/80">
              Weighted churn across completed follow-up cohorts (excludes partial MTD)
            </p>
          </div>

          <div className="glass-card p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Multi-Day Return Rate</span>
              <Repeat className="w-4 h-4 text-primary" />
            </div>
            <p className="font-display text-2xl font-bold text-foreground tabular-nums">
              {retention.senderMultiDayReturnPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Repeat senders (≥2 days) · Visitors: <strong className="text-foreground">{retention.visitorMultiDayReturnPct.toFixed(1)}%</strong>
            </p>
            <p className="text-[10px] text-muted-foreground/80">
              {data.overview.returningSenders.toLocaleString()} senders &amp; {data.overview.returningVisitors.toLocaleString()} visitors returned across multiple days
            </p>
          </div>

          <div className="glass-card p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>30-Day Inactivity Churn</span>
              <UserMinus className="w-4 h-4 text-amber-500" />
            </div>
            <p className="font-display text-2xl font-bold text-foreground tabular-nums">
              {retention.visitorInactive30dChurnPct.toFixed(1)}%
            </p>
            <p className="text-[11px] text-muted-foreground">
              Inactive visitors (&gt;30d) · Senders: <strong className="text-foreground">{retention.senderInactive30dChurnPct.toFixed(1)}%</strong>
            </p>
            <p className="text-[10px] text-muted-foreground/80">
              Users acquired &gt;30 days ago with zero activity in the last 30 days
            </p>
          </div>
        </div>

        {/* Cohort Analysis Matrix */}
        <div className="glass-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-foreground">
                6-Month Cohort Analysis Matrix
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Percentage (and count) of each acquisition month returning in Month +1 through Month +5
              </p>
            </div>
            <div className="analytics-range" role="group" aria-label="Cohort user type">
              <button
                type="button"
                aria-pressed={cohortMode === "visitors"}
                onClick={() => setCohortMode("visitors")}
                className="px-3"
              >
                Visitor Cohorts
              </button>
              <button
                type="button"
                aria-pressed={cohortMode === "senders"}
                onClick={() => setCohortMode("senders")}
                className="px-3"
              >
                Sender Cohorts
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left py-2 px-2">Cohort</th>
                  <th className="text-right py-2 px-2">Users</th>
                  {Array.from({ length: maxOffsets }, (_, idx) => (
                    <th key={idx} className="text-center py-2 px-2">
                      {idx === 0 ? "M0" : `M+${idx}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activeCohorts.map((row) => (
                  <tr key={row.cohortMonth}>
                    <td className="py-2 px-2 font-semibold text-foreground whitespace-nowrap">
                      {row.label}
                      {row.isPartialCohort && (
                        <span className="ml-1 text-[9px] font-semibold text-primary">(MTD)</span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-semibold text-foreground tabular-nums">
                      {row.cohortSize.toLocaleString()}
                    </td>
                    {Array.from({ length: maxOffsets }, (_, offset) => {
                      const cell = row.periods.find((p) => p.offset === offset);
                      if (!cell) {
                        return (
                          <td key={offset} className="rounded-lg bg-muted/15 py-2 px-2 text-center text-muted-foreground/40">
                            —
                          </td>
                        );
                      }
                      return (
                        <td
                          key={offset}
                          style={heatCellStyle(cell.pct, cell.isPartialMonth)}
                          className="rounded-lg py-2 px-2 text-center tabular-nums transition-colors"
                          title={`${row.label} → ${cell.monthLabel}${cell.isPartialMonth ? " (Month-to-date partial)" : ""}: ${cell.count} of ${row.cohortSize} (${cell.pct.toFixed(1)}%)`}
                        >
                          <div className="font-bold leading-tight">{cell.pct.toFixed(1)}%</div>
                          <div className="text-[9px] opacity-80">({cell.count.toLocaleString()})</div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Note: Blue-tinted columns indicate the current in-progress month (month-to-date partial data).
          </p>
        </div>
      </section>
    </div>
  );
};

