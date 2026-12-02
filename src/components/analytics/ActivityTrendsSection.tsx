import React, { useMemo, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowUpRight,
  Database,
  HardDrive,
  Send,
  Users,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import {
  ExecutiveAnalyticsData,
  formatBytesReadable,
} from "@/lib/executiveAnalytics";

type ChartMode = "activity" | "users" | "volume" | "weekly";

interface Props {
  data: ExecutiveAnalyticsData;
}

export const ActivityTrendsSection: React.FC<Props> = ({ data }) => {
  const [chartMode, setChartMode] = useState<ChartMode>("activity");
  const { overview, capacity, sixMonthActivity, weeklyNorthStar } = data;

  const summaryCards = [
    {
      label: "Transfers",
      value: overview.totalTransferEvents.toLocaleString(),
      sub: `${overview.uploads24h.toLocaleString()} uploaded · ${overview.downloads24h.toLocaleString()} delivered (24h)`,
      detail: `${overview.uploadedFiles.toLocaleString()} up · ${overview.downloadedFiles.toLocaleString()} down · ${overview.expiredFiles.toLocaleString()} exp`,
      icon: ArrowUpRight,
    },
    {
      label: "Active Transfers",
      value: overview.pendingFilesCount.toLocaleString(),
      sub: `${overview.pendingSendersCount} active sender${overview.pendingSendersCount === 1 ? "" : "s"} in queue`,
      detail: `${formatBytesReadable(overview.pendingBytes)} waiting · oldest ${overview.oldestPendingHours}h`,
      icon: Activity,
    },
    {
      label: "Total Capacity",
      value: formatBytesReadable(capacity.totalEventBytes),
      sub: `${formatBytesReadable(capacity.uploadedBytes)} uploaded · ${formatBytesReadable(capacity.deliveredBytes)} delivered`,
      detail: `Limits: 50 GB/24h quota · 5 GB batch · 100 MB file`,
      icon: Database,
    },
    {
      label: "No. of Users",
      value: overview.uniqueVisitors.toLocaleString(),
      sub: `${overview.uniqueSenders.toLocaleString()} unique senders · ${overview.authorizedReceivers} receiver${overview.authorizedReceivers === 1 ? "" : "s"}`,
      detail: `${overview.returningVisitors.toLocaleString()} repeat visitors · ${overview.visits24h} today`,
      icon: Users,
    },
  ];

  const weeklyChartData = useMemo(
    () =>
      weeklyNorthStar.map((w) => ({
        label: w.label,
        delivered: w.deliveredFiles,
        uploaded: w.uploadedFiles,
        senders: w.activeSenders,
      })),
    [weeklyNorthStar]
  );

  return (
    <section aria-label="Analytics overview and 6-month activity" className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card p-4 transition-transform hover:-translate-y-0.5">
              <div className="flex items-start justify-between mb-3">
                <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary/12 text-primary">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Live DB
                </span>
              </div>
              <div className="font-display text-2xl font-bold text-foreground leading-none sm:text-3xl">
                {card.value}
              </div>
              <p className="text-xs font-semibold text-foreground mt-2">{card.label}</p>
              <p className="text-[11px] text-muted-foreground mt-1">{card.sub}</p>
              <p className="text-[10px] text-muted-foreground/75 mt-1 pt-1.5 border-t border-border/50">
                {card.detail}
              </p>
            </div>
          );
        })}
      </div>

      {/* 6-Month Activity Graph */}
      <div className="glass-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-foreground">
              6-Month Platform Activity
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Real database records from{" "}
              {sixMonthActivity[0]?.label} – {sixMonthActivity[sixMonthActivity.length - 1]?.fullLabel}
            </p>
          </div>
          <div className="analytics-range flex-wrap" role="group" aria-label="Activity graph view">
            {(
              [
                ["activity", "Transfers & Visits"],
                ["users", "Active Users"],
                ["volume", "Volume (GB)"],
                ["weekly", "Weekly 26W"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={chartMode === mode}
                onClick={() => setChartMode(mode)}
                className="px-3"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "activity" ? (
              <ComposedChart data={sixMonthActivity} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="execUploadsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(24, 92%, 54%)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="hsl(24, 92%, 54%)" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="uploads" name="Uploaded Files" stroke="hsl(24, 92%, 52%)" strokeWidth={2.5} fill="url(#execUploadsFill)" />
                <Bar dataKey="downloads" name="Delivered Files" fill="hsl(152, 62%, 42%)" radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Line type="monotone" dataKey="visits" name="Site Visits" stroke="hsl(217, 85%, 58%)" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="expired" name="Expired Files" stroke="hsl(0, 70%, 56%)" strokeWidth={1.8} strokeDasharray="4 4" dot={{ r: 2.5 }} />
              </ComposedChart>
            ) : chartMode === "users" ? (
              <ComposedChart data={sixMonthActivity} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="uniqueVisitors" name="Unique Visitors (MAU)" fill="hsl(217, 85%, 58%)" radius={[5, 5, 0, 0]} maxBarSize={28} />
                <Bar dataKey="uniqueSenders" name="Unique Active Senders" fill="hsl(24, 92%, 54%)" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </ComposedChart>
            ) : chartMode === "volume" ? (
              <ComposedChart data={sixMonthActivity} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} unit=" GB" />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                  formatter={(v: number) => [`${v.toFixed(2)} GB`, undefined]}
                />
                <Bar dataKey="uploadedGB" name="Uploaded (GB)" fill="hsl(24, 92%, 54%)" radius={[5, 5, 0, 0]} maxBarSize={28} />
                <Bar dataKey="deliveredGB" name="Delivered (GB)" fill="hsl(152, 62%, 42%)" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </ComposedChart>
            ) : (
              <ComposedChart data={weeklyChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} interval={3} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid hsl(var(--glass-border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="delivered" name="Weekly Delivered (North Star)" fill="hsl(152, 62%, 42%)" radius={[3, 3, 0, 0]} />
                <Line type="monotone" dataKey="uploaded" name="Weekly Uploaded" stroke="hsl(24, 92%, 52%)" strokeWidth={2} dot={false} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Monthly breakdown strip */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="py-2 pr-3">Month</th>
                <th className="py-2 px-2 text-right">Uploads</th>
                <th className="py-2 px-2 text-right">Delivered</th>
                <th className="py-2 px-2 text-right">Expired</th>
                <th className="py-2 px-2 text-right">Visits</th>
                <th className="py-2 px-2 text-right">Senders</th>
                <th className="py-2 px-2 text-right">Visitors</th>
                <th className="py-2 px-2 text-right">Volume</th>
                <th className="py-2 pl-2 text-right">Delivery %</th>
              </tr>
            </thead>
            <tbody>
              {sixMonthActivity.map((m) => (
                <tr key={m.monthKey} className="border-b border-border/30 last:border-0 hover:bg-muted/30">
                  <td className="py-2 pr-3 font-medium text-foreground whitespace-nowrap">
                    {m.label}{" "}
                    {m.isPartialMonth && (
                      <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold text-primary">
                        MTD
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.uploads.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-success font-medium">{m.downloads.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums text-destructive/80">{m.expired.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.visits.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.uniqueSenders.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.uniqueVisitors.toLocaleString()}</td>
                  <td className="py-2 px-2 text-right tabular-nums">{m.uploadedGB.toFixed(2)} GB</td>
                  <td className="py-2 pl-2 text-right tabular-nums font-semibold">{m.resolvedDeliveryRatePct.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Capacity & Payload Distribution */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-primary" />
                System Capacity &amp; Quota Telemetry
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Live storage utilization against configured safety limits
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-semibold text-primary">
              {capacity.retentionHours}h TTL
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Active Queue Storage vs 5 GB Batch Cap</span>
                <span className="font-semibold tabular-nums">
                  {formatBytesReadable(capacity.pendingQueueBytes)} / 5 GB ({capacity.pendingVsBatchCapPct.toFixed(2)}%)
                </span>
              </div>
              <Progress value={Math.min(100, Math.max(2, capacity.pendingVsBatchCapPct))} className="h-2" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">Peak 24h Single-Sender Usage vs 50 GB Rolling Quota</span>
                <span className="font-semibold tabular-nums">
                  {formatBytesReadable(capacity.peakSender24hBytes)} / 50 GB ({capacity.peakSenderQuotaPct.toFixed(2)}%)
                </span>
              </div>
              <Progress value={Math.min(100, Math.max(2, capacity.peakSenderQuotaPct))} className="h-2" />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/50 text-center">
              <div className="rounded-xl bg-background/50 p-2.5">
                <p className="text-[10px] text-muted-foreground">24h Throughput</p>
                <p className="text-sm font-bold mt-0.5">{formatBytesReadable(capacity.bytes24h)}</p>
              </div>
              <div className="rounded-xl bg-background/50 p-2.5">
                <p className="text-[10px] text-muted-foreground">Avg File Size</p>
                <p className="text-sm font-bold mt-0.5">{formatBytesReadable(capacity.avgFileSizeBytes)}</p>
              </div>
              <div className="rounded-xl bg-background/50 p-2.5">
                <p className="text-[10px] text-muted-foreground">Max File Seen</p>
                <p className="text-sm font-bold mt-0.5">{formatBytesReadable(capacity.maxObservedFileBytes)}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" />
                Uploaded Payload Mix
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Breakdown across {overview.uploadedFiles.toLocaleString()} uploaded files
              </p>
            </div>
          </div>
          <div className="space-y-2.5">
            {capacity.fileTypeBreakdown.map((ft) => (
              <div key={ft.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{ft.category}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {ft.count.toLocaleString()} files · {formatBytesReadable(ft.bytes)} ({ft.sharePct.toFixed(1)}%)
                  </span>
                </div>
                <Progress value={ft.sharePct} className="h-1.5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

