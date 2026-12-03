import React, { useEffect, useMemo, useState } from "react";
import { Edit3, Globe, Laptop, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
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
  receive: number;
}

export const ProfileDashboardSection: React.FC<ProfileDashboardSectionProps> = ({
  onOpenIdentityDialog,
}) => {
  const { identity, ipAddress, deviceLabel } = useDeviceIdentity();
  const { openScanner } = useScanner();
  const [activityMode, setActivityMode] = useState<"send" | "receive">("send");
  const [counts, setCounts] = useState({ total: 0, sent: 0, received: 0 });
  const [weekBuckets, setWeekBuckets] = useState<DayBucket[]>([]);

  useEffect(() => {
    let cancelled = false;

    const loadStats = async () => {
      const since = new Date(Date.now() - 6 * 24 * 3600 * 1000);
      since.setHours(0, 0, 0, 0);

      // Build 7-day rolling skeleton
      const skeleton: DayBucket[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(since.getTime() + i * 24 * 3600 * 1000);
        skeleton.push({
          key: d.toISOString().slice(0, 10),
          label: d.toLocaleDateString("en-US", { weekday: "short" }).toLowerCase(),
          send: 0,
          receive: 0,
        });
      }

      const username = identity?.username?.trim();
      if (!username) {
        if (!cancelled) {
          setCounts({ total: 0, sent: 0, received: 0 });
          setWeekBuckets(skeleton);
        }
        return;
      }

      const [{ data: recent }, { count: sentAll }, { count: recAll }] = await Promise.all([
        supabase
          .from("transfer_events")
          .select("status, created_at, sender_name")
          .ilike("sender_name", username)
          .gte("created_at", since.toISOString())
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("transfer_events")
          .select("id", { count: "exact", head: true })
          .ilike("sender_name", username)
          .eq("status", "uploaded"),
        supabase
          .from("transfer_events")
          .select("id", { count: "exact", head: true })
          .ilike("sender_name", username)
          .eq("status", "downloaded"),
      ]);

      if (cancelled) return;

      const sent = sentAll ?? 0;
      const received = recAll ?? 0;
      setCounts({ total: sent + received, sent, received });

      const map = new Map(skeleton.map((b) => [b.key, b]));
      for (const row of recent || []) {
        const k = row.created_at.slice(0, 10);
        const bucket = map.get(k);
        if (!bucket) continue;
        if (row.status === "downloaded") bucket.receive++;
        else if (row.status === "uploaded") bucket.send++;
      }
      setWeekBuckets(skeleton);
    };

    void loadStats();

    const channel = supabase
      .channel("profile-activity-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "transfer_events" }, () => {
        void loadStats();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "pending_transfers" }, () => {
        void loadStats();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [identity?.username]);

  const maxBar = useMemo(() => {
    const vals = weekBuckets.map((b) => (activityMode === "send" ? b.send : b.receive));
    return Math.max(1, ...vals);
  }, [weekBuckets, activityMode]);

  const peakKey = useMemo(() => {
    let best = "";
    let bestVal = -1;
    for (const b of weekBuckets) {
      const val = activityMode === "send" ? b.send : b.receive;
      if (val >= bestVal) {
        bestVal = val;
        best = b.key;
      }
    }
    return best;
  }, [weekBuckets, activityMode]);

  return (
    <section className="space-y-4">
      {/* Top Profile Identity Card (matches Screen 3 of reference) */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-6 relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-3 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            {identity?.syncedToDb ? "Registered Device" : "Local Device Profile"}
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
            online
          />
          <h2 className="mt-4 text-xl font-extrabold tracking-tight text-foreground">
            {identity?.username || "Unregistered Device"}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1">
              <Laptop className="h-3 w-3" /> {deviceLabel}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 font-mono">
              <Globe className="h-3 w-3" /> {ipAddress}
            </span>
          </p>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenIdentityDialog}
            className="mt-4 rounded-full h-9 px-4 text-xs font-semibold"
          >
            <Edit3 className="h-3.5 w-3.5 mr-1.5 text-blue-600" />
            {identity ? "Change Username & Check Availability" : "Register Unique Username"}
          </Button>
        </div>

        {/* 3-Column Stats Summary Card */}
        <div className="mt-6 grid grid-cols-3 rounded-2xl border border-border/80 bg-secondary/35 py-3.5 px-2 text-center">
          <div className="border-r border-border/70">
            <p className="text-[11px] text-muted-foreground">Total files</p>
            <strong className="mt-0.5 block text-lg font-extrabold text-foreground">{counts.total}</strong>
          </div>
          <div className="border-r border-border/70">
            <p className="text-[11px] text-muted-foreground">Send</p>
            <strong className="mt-0.5 block text-lg font-extrabold text-foreground">{counts.sent}</strong>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Receive</p>
            <strong className="mt-0.5 block text-lg font-extrabold text-foreground">{counts.received}</strong>
          </div>
        </div>
      </motion.div>

      {/* Activity Per Day Bar Chart Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-card p-6"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-foreground">Activity</h3>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-[#2563EB]" />
              {identity?.username ? `Per day for @${identity.username}` : "Register a username to view your activity"}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
            {(["send", "receive"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setActivityMode(m)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors",
                  activityMode === m
                    ? "bg-[#2563EB] text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 border-b border-[var(--border-hairline)] pb-2">
          {weekBuckets.map((bucket) => {
            const val = activityMode === "send" ? bucket.send : bucket.receive;
            const heightPct = val > 0 ? Math.max(22, Math.round((val / maxBar) * 100)) : 12;
            const isPeak = bucket.key === peakKey && val > 0;
            return (
              <div key={bucket.key} className="flex flex-col items-center justify-end h-full gap-2">
                <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                  {val > 0 ? val : ""}
                </span>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${heightPct}%` }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  className={cn(
                    "w-full max-w-[24px] rounded-t-md transition-all",
                    isPeak
                      ? "bg-[#2563EB]"
                      : val > 0
                        ? "bg-[#2563EB]/40"
                        : "bg-[var(--bg-subtle)]",
                  )}
                  title={`${bucket.label}: ${val}`}
                />
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-7 gap-2 text-center pt-2">
          {weekBuckets.map((bucket) => (
            <span key={bucket.key} className="text-[11px] font-medium text-muted-foreground">
              {bucket.label}
            </span>
          ))}
        </div>
      </motion.div>
    </section>
  );
};
