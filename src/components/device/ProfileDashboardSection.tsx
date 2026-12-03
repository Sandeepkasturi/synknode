import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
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
}

interface SharedFileItem {
  id: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
  state: "in_queue" | "delivered";
}

const formatBytes = (bytes: number) => {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const ProfileDashboardSection: React.FC<ProfileDashboardSectionProps> = ({
  onOpenIdentityDialog,
}) => {
  const { identity, deviceLabel } = useDeviceIdentity();
  const { openScanner } = useScanner();

  const [counts, setCounts] = useState({ sent: 0, totalBytes: 0, pending: 0 });
  const [weekBuckets, setWeekBuckets] = useState<DayBucket[]>([]);
  const [sharedFiles, setSharedFiles] = useState<SharedFileItem[]>([]);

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
        });
      }

      const username = identity?.username?.trim();
      if (!username) {
        if (!cancelled) {
          setCounts({ sent: 0, totalBytes: 0, pending: 0 });
          setWeekBuckets(skeleton);
          setSharedFiles([]);
        }
        return;
      }

      const [
        { data: uploadedRows },
        { data: pendingRows },
        { count: uploadedCount },
        { count: pendingCount },
      ] = await Promise.all([
        supabase
          .from("transfer_events")
          .select("id, file_name, file_size, created_at")
          .ilike("sender_name", username)
          .eq("status", "uploaded")
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("pending_transfers")
          .select("id, file_name, file_size, downloaded, created_at")
          .ilike("sender_name", username)
          .order("created_at", { ascending: false })
          .limit(50),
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
        if (bucket) bucket.send++;
      }
      setWeekBuckets(skeleton);

      // Build real SRGEC shared file log (preferring pending status where row exists, otherwise delivered)
      const pendingKeySet = new Set(
        (pendingRows || [])
          .filter((r) => r.downloaded === false)
          .map((r) => `${r.file_name}|${r.file_size}`),
      );

      const recentList: SharedFileItem[] = [];
      if (sentRows.length > 0) {
        for (const r of sentRows.slice(0, 8)) {
          const isQueued = pendingKeySet.has(`${r.file_name || "file"}|${r.file_size || 0}`);
          recentList.push({
            id: r.id,
            fileName: r.file_name || "Shared file",
            fileSize: Number(r.file_size || 0),
            createdAt: r.created_at,
            state: isQueued ? "in_queue" : "delivered",
          });
        }
      } else if (pendingRows && pendingRows.length > 0) {
        for (const r of pendingRows.slice(0, 8)) {
          recentList.push({
            id: r.id,
            fileName: r.file_name,
            fileSize: Number(r.file_size || 0),
            createdAt: r.created_at,
            state: r.downloaded ? "delivered" : "in_queue",
          });
        }
      }
      setSharedFiles(recentList);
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

  const maxBar = useMemo(() => {
    return Math.max(1, ...weekBuckets.map((b) => b.send));
  }, [weekBuckets]);

  const peakKey = useMemo(() => {
    let best = "";
    let bestVal = -1;
    for (const b of weekBuckets) {
      if (b.send > bestVal) {
        bestVal = b.send;
        best = b.key;
      }
    }
    return best;
  }, [weekBuckets]);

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

        {/* Real Send-to-SRGEC Summary Stats (no mock data, no receive metrics) */}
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

      {/* Real Activity Section (Send Tab Only — SRGEC Uploads Only) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="glass-card p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground">Activity</h3>
            <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
              <Building2 className="h-3 w-3 text-[#2563EB]" />
              {identity?.username
                ? `Files shared by @${identity.username} to SRGEC (last 7 days)`
                : "Register a username to track your files shared to SRGEC"}
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Profile activity direction"
            className="flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1"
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

        {/* Real 7-day SRGEC Send Chart */}
        <div>
          <div className="grid grid-cols-7 gap-2 items-end h-32 pt-3 border-b border-[var(--border-hairline)] pb-2">
            {weekBuckets.map((bucket) => {
              const val = bucket.send;
              const heightPct = val > 0 ? Math.max(18, Math.round((val / maxBar) * 100)) : 4;
              const isPeak = bucket.key === peakKey && val > 0;
              return (
                <div key={bucket.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-muted-foreground">
                    {val > 0 ? val : "0"}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                    className={cn(
                      "w-full max-w-[24px] rounded-t-md transition-all",
                      isPeak
                        ? "bg-[#2563EB]"
                        : val > 0
                          ? "bg-[#2563EB]/45"
                          : "bg-[var(--border-hairline)]",
                    )}
                    title={`${bucket.label}: ${val} file(s) sent to SRGEC`}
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
        </div>

        {/* Real Recent Files Shared to SRGEC */}
        <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-foreground">Files Shared to SRGEC</p>
            <span className="font-mono text-[10px] text-muted-foreground">
              {sharedFiles.length > 0 ? `Latest ${sharedFiles.length}` : "Live DB"}
            </span>
          </div>

          {sharedFiles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] py-5 px-4 text-center text-xs text-muted-foreground">
              {identity?.username
                ? `No files shared to SRGEC under @${identity.username} yet.`
                : "Register your username to see your real SRGEC upload history."}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {sharedFiles.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[#2563EB]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-foreground">{file.fileName}</p>
                      <p className="font-mono text-[10px] text-muted-foreground">
                        {formatBytes(file.fileSize)} ·{" "}
                        {new Date(file.createdAt).toLocaleDateString([], {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold shrink-0",
                      file.state === "in_queue"
                        ? "bg-[#2563EB]/10 text-[#2563EB]"
                        : "bg-[#10B981]/12 text-[#10B981]",
                    )}
                  >
                    {file.state === "in_queue" ? (
                      <>
                        <Clock className="h-2.5 w-2.5" /> In Queue
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-2.5 w-2.5" /> Delivered
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </section>
  );
};
