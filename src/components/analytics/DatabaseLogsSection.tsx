import React, { useState } from "react";
import { Clock, Database, HeartPulse, ListTree } from "lucide-react";
import { ExecutiveAnalyticsData, formatBytesReadable } from "@/lib/executiveAnalytics";

interface Props {
  data: ExecutiveAnalyticsData;
}

type LogTab = "transfers" | "pending" | "heartbeats";

export const DatabaseLogsSection: React.FC<Props> = ({ data }) => {
  const [tab, setTab] = useState<LogTab>("transfers");
  const { logs } = data;

  return (
    <section aria-label="Database logs and telemetry" className="glass-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center">
            <Database className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-foreground">
              Real-Time Database &amp; System Logs
            </h2>
            <p className="text-xs text-muted-foreground">
              {data.totalRecordsAnalyzed.toLocaleString()} total records audited · Cron uptime {logs.cronUptimePct.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="analytics-range" role="group" aria-label="Log table selection">
          <button type="button" aria-pressed={tab === "transfers"} onClick={() => setTab("transfers")} className="px-3">
            Transfer Events
          </button>
          <button type="button" aria-pressed={tab === "pending"} onClick={() => setTab("pending")} className="px-3">
            Active Queue ({data.overview.pendingFilesCount})
          </button>
          <button type="button" aria-pressed={tab === "heartbeats"} onClick={() => setTab("heartbeats")} className="px-3">
            Cron Heartbeats
          </button>
        </div>
      </div>

      {tab === "transfers" && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 px-2">Sender</th>
                <th className="py-2 px-2">File</th>
                <th className="py-2 px-2 text-right">Size</th>
                <th className="py-2 pl-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.recentTransfers.map((t, idx) => (
                <tr key={`${t.createdAt}-${idx}`} className="border-b border-border/30 last:border-0">
                  <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                    {new Date(t.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td className="py-2 px-2 font-medium text-foreground">{t.senderName}</td>
                  <td className="py-2 px-2 text-foreground/85 max-w-[260px] truncate">{t.fileName}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{formatBytesReadable(t.fileSize)}</td>
                  <td className="py-2 pl-2 text-right">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        t.status === "downloaded"
                          ? "bg-success/12 text-success"
                          : t.status === "expired"
                          ? "bg-destructive/12 text-destructive"
                          : "bg-primary/12 text-primary"
                      }`}
                    >
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "pending" && (
        <div className="overflow-x-auto">
          {logs.oldestPendingTransfers.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No active pending files in the queue.</p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-3">Queued At</th>
                  <th className="py-2 px-2">Sender</th>
                  <th className="py-2 px-2">File</th>
                  <th className="py-2 px-2 text-right">Size</th>
                  <th className="py-2 pl-2 text-right">Age (of 72h TTL)</th>
                </tr>
              </thead>
              <tbody>
                {logs.oldestPendingTransfers.map((p, idx) => (
                  <tr key={`${p.createdAt}-${idx}`} className="border-b border-border/30 last:border-0">
                    <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                      {new Date(p.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2 px-2 font-medium text-foreground">{p.senderName}</td>
                    <td className="py-2 px-2 text-foreground/85 max-w-[260px] truncate">{p.fileName}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{formatBytesReadable(p.fileSize)}</td>
                    <td className="py-2 pl-2 text-right font-semibold tabular-nums">
                      <span className={p.ageHours >= 48 ? "text-amber-600 dark:text-amber-400" : "text-foreground"}>
                        {p.ageHours.toFixed(1)}h
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "heartbeats" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-background/50 p-3 flex items-center gap-2.5">
              <HeartPulse className="w-4 h-4 text-success shrink-0" />
              <div>
                <p className="text-muted-foreground">7D Scheduled Pings</p>
                <p className="font-bold text-foreground">{logs.heartbeatCount7d} / {logs.expectedHeartbeats7d}</p>
              </div>
            </div>
            <div className="rounded-xl bg-background/50 p-3 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-primary shrink-0" />
              <div>
                <p className="text-muted-foreground">Latest Heartbeat</p>
                <p className="font-bold text-foreground">
                  {logs.latestHeartbeatAgeMinutes !== null ? `${logs.latestHeartbeatAgeMinutes} min ago` : "N/A"}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-background/50 p-3 flex items-center gap-2.5">
              <ListTree className="w-4 h-4 text-primary shrink-0" />
              <div>
                <p className="text-muted-foreground">Authorized Receivers</p>
                <p className="font-bold text-foreground">
                  {logs.receivers.map((r) => r.username).join(", ") || "None"}
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 px-2">Source</th>
                  <th className="py-2 pl-2">Note</th>
                </tr>
              </thead>
              <tbody>
                {logs.recentHeartbeats.map((hb, idx) => (
                  <tr key={`${hb.created_at}-${idx}`} className="border-b border-border/30 last:border-0">
                    <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                      {new Date(hb.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="py-2 px-2 font-mono text-foreground">{hb.source}</td>
                    <td className="py-2 pl-2 text-muted-foreground">{hb.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};

