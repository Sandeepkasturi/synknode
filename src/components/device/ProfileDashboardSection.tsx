import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Edit3,
  Laptop,
  ScanLine,
  Send,
  ShieldCheck,
} from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar3D } from "@/components/Avatar3D";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { cn } from "@/lib/utils";

interface ProfileDashboardSectionProps {
  onOpenIdentityDialog: () => void;
}

interface DayBucket {
  key: string;
  label: string;
  send: number;
  bytes: number;
}

const formatBytes = (bytes: number) => {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const formatCompactBytes = (bytes: number) => {
  if (!bytes) return "0";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}K`;
  if (bytes < 1024 * 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)}M`;
  }
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb >= 10 ? Math.round(gb) : gb.toFixed(1)}G`;
};

export const ProfileDashboardSection: React.FC<ProfileDashboardSectionProps> = ({
  onOpenIdentityDialog,
}) => {
  const { identity, deviceLabel } = useDeviceIdentity();
  const { openScanner } = useScanner();

  const [counts, setCounts] = useState({ sent: 0, totalBytes: 0, pending: 0 });
  const [weekBuckets, setWeekBuckets] = useState<DayBucket[]>([]);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadSendActivity = async () => {
      const since = new Date(Date.now() - 6 * 24 * 3600 * 1000);
      since.setHours(0, 0, 0, 0);

      const skeleton: DayBucket[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(since.getTime() + i * 24 * 3600 * 1000);
        skeleton.push({
          key: d.toISOString().slice(0, 10),
          label: d.toLocaleDateString("en-US", { weekday: "short" }).toLowerCase(),
          send: 0,
          bytes: 0,
        });
      }

      const username = identity?.username?.trim();
      if (!username) {
        if (!cancelled) {
          setCounts({ sent: 0, totalBytes: 0, pending: 0 });
          setWeekBuckets(skeleton);
        }
        return;
      }

      const [
        { data: uploadedRows },
        { count: uploadedCount },
        { count: pendingCount },
      ] = await Promise.all([
        supabase
          .from("transfer_events")
          .select("file_size, created_at")
          .ilike("sender_name", username)
          .eq("status", "uploaded")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("transfer_events")
          .select("id", { count: "exact", head: true })
          .ilike("sender_name", username)
          .eq("status", "uploaded"),
        supabase
          .from("pending_transfers")
          .select("id", { count: "exact", head: true })
          .ilike("sender_name", username)
          .eq("downloaded", false),
      ]);

      if (cancelled) return;

      const sentRows = uploadedRows || [];
      const totalBytes = sentRows.reduce((sum, row) => sum + Number(row.file_size || 0), 0);

      setCounts({
        sent: uploadedCount ?? sentRows.length,
        totalBytes,
        pending: pendingCount ?? 0,
      });

      const map = new Map(skeleton.map((b) => [b.key, b]));
      for (const row of sentRows) {
        const k = row.created_at.slice(0, 10);
        const bucket = map.get(k);
        if (bucket) {
          bucket.send++;
          bucket.bytes += Number(row.file_size || 0);
        }
      }
      setWeekBuckets(skeleton);
    };

    void loadSendActivity();

    const channel = supabase
      .channel("profile-srgec-send-activity")
      .on("postgres_changes", { event: "*", schema: "public", table: "transfer_events" }, () => {
        void loadSendActivity();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "pending_transfers" }, () => {
        void loadSendActivity();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [identity?.username]);

  const maxBytes = useMemo(() => {
    return Math.max(1, ...weekBuckets.map((b) => b.bytes));
  }, [weekBuckets]);

  const peakKey = useMemo(() => {
    let best = "";
    let bestBytes = 0;
    for (const b of weekBuckets) {
      if (b.bytes > bestBytes) {
        bestBytes = b.bytes;
        best = b.key;
      }
    }
    return best;
  }, [weekBuckets]);

  const weekSummary = useMemo(() => {
    const files = weekBuckets.reduce((s, b) => s + b.send, 0);
    const bytes = weekBuckets.reduce((s, b) => s + b.bytes, 0);
    return { files, bytes };
  }, [weekBuckets]);

  const activeDay = useMemo(() => {
    if (selectedDayKey) {
      return weekBuckets.find((b) => b.key === selectedDayKey) || null;
    }
    return peakKey ? weekBuckets.find((b) => b.key === peakKey) || null : null;
  }, [weekBuckets, selectedDayKey, peakKey]);

  return (
    <section className="space-y-4">
      {/* Top Profile Identity Card (IP hidden) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            {identity?.syncedToDb ? "Registered Handle" : "Device Profile"}
          </span>
          <button
            type="button"
            onClick={openScanner}
            className="header-action-square"
            aria-label="Open Scan to Document camera"
            title="Scan to Document"
          >
            <ScanLine className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center">
          <Avatar3D
            avatarId={identity?.avatarId}
            name={identity?.username || "SynkNode"}
            size="xl"
            shape="squircle"
            online={Boolean(identity)}
          />
          <h2 className="mt-4 text-xl font-extrabold tracking-tight text-foreground">
            {identity ? `@${identity.username}` : "Unregistered Device"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground inline-flex items-center justify-center gap-1.5">
            <Laptop className="h-3.5 w-3.5" />
            <span>{deviceLabel}</span>
            <span>·</span>
            <span>Privacy Protected</span>
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenIdentityDialog}
            className="mt-4 rounded-full h-9 px-4 text-xs font-semibold"
          >
            <Edit3 className="h-3.5 w-3.5 mr-1.5 text-[#2563EB]" />
            {identity ? "Change Username & Check Availability" : "Register Unique Username"}
          </Button>
        </div>

        {/* Real Send-to-SRGEC Summary Stats */}
        <div className="mt-6 grid grid-cols-3 rounded-2xl border border-border/80 bg-secondary/35 py-3.5 px-2 text-center">
          <div className="border-r border-border/70">
            <p className="text-[11px] text-muted-foreground">Sent to SRGEC</p>
            <strong className="mt-0.5 block font-mono text-lg font-extrabold text-foreground">
              {counts.sent}
            </strong>
          </div>
          <div className="border-r border-border/70">
            <p className="text-[11px] text-muted-foreground">Data Shared</p>
            <strong className="mt-0.5 block font-mono text-lg font-extrabold text-foreground">
              {formatBytes(counts.totalBytes)}
            </strong>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">In SRGEC Queue</p>
            <strong className="mt-0.5 block font-mono text-lg font-extrabold text-foreground">
              {counts.pending}
            </strong>
          </div>
        </div>
      </motion.div>

      {/* Activity Section (Send Tab Only · Shared Data & File Count Graph) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-card p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground">Activity</h3>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <Building2 className="h-3 w-3 text-[#2563EB]" />
              {identity?.username
                ? `Data shared to SRGEC by @${identity.username} (7d: ${formatBytes(weekSummary.bytes)} · ${weekSummary.files} files)`
                : "Register a username to view your shared SRGEC data"}
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Profile activity direction"
            className="flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 shrink-0"
          >
            <span
              role="tab"
              aria-selected="true"
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold bg-[#2563EB] text-white"
            >
              <Send className="h-3 w-3" />
              Send
            </span>
          </div>
        </div>

        {/* Selected / Peak Day Shared Data Detail Strip */}
        {activeDay && activeDay.bytes > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/75 px-3 py-2 text-xs">
            <span className="font-semibold capitalize text-foreground">
              {activeDay.label} ({activeDay.key.slice(5)})
            </span>
            <span className="font-mono font-semibold text-[#2563EB]">
              {formatBytes(activeDay.bytes)} · {activeDay.send}{" "}
              {activeDay.send === 1 ? "file" : "files"}
            </span>
          </div>
        )}

        {/* Real 7-Day Shared Data Volume Graph */}
        <div>
          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 border-b border-[var(--border-hairline)] pb-2">
            {weekBuckets.map((bucket) => {
              const hasData = bucket.bytes > 0;
              const heightPct = hasData ? Math.max(18, Math.round((bucket.bytes / maxBytes) * 100)) : 4;
              const isSelected = activeDay?.key === bucket.key && hasData;
              return (
                <button
                  key={bucket.key}
                  type="button"
                  onClick={() => setSelectedDayKey(bucket.key)}
                  className="flex flex-col items-center justify-end h-full gap-1.5 focus:outline-none group"
                  title={`${bucket.label}: ${formatBytes(bucket.bytes)} (${bucket.send} files)`}
                >
                  <span
                    className={cn(
                      "font-mono text-[10px] font-semibold transition-colors",
                      isSelected ? "text-[#2563EB]" : "text-muted-foreground",
                    )}
                  >
                    {formatCompactBytes(bucket.bytes)}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className={cn(
                      "w-full max-w-[26px] rounded-t-md transition-all",
                      isSelected
                        ? "bg-[#2563EB]"
                        : hasData
                          ? "bg-[#2563EB]/45 group-hover:bg-[#2563EB]/75"
                          : "bg-[var(--border-hairline)]",
                    )}
                  />
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-2 text-center pt-2">
            {weekBuckets.map((bucket) => (
              <div key={bucket.key} className="leading-tight">
                <span className="block text-[11px] font-medium text-muted-foreground">
                  {bucket.label}
                </span>
                <span className="block font-mono text-[9.5px] text-muted-foreground/75">
                  {bucket.send > 0 ? `${bucket.send}f` : "—"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
};
