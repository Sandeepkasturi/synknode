import React, { useState, useCallback, useEffect, useRef } from "react";
import { useDropzone } from "react-dropzone";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CloudUpload,
  Copy,
  File,
  Globe,
  ListChecks,
  LockKeyhole,
  Plus,
  Radio,
  ScanLine,
  Send,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useSenderPeer } from "@/hooks/useSenderPeer";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { Avatar3D } from "@/components/Avatar3D";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { ConnectedPeerCard } from "@/components/p2p/ConnectedPeerCard";
import {
  buildRoomShareUrl,
  checkRoomCreationRateLimit,
  generateRoomCode,
  generateUrlHashKey,
  registerP2PRoomManifest,
  startP2PSenderRoom,
  type P2PSessionHandle,
  type P2PTransferStats,
} from "@/lib/p2pTransfer";
import { P2P_LIMITS, validateP2PBatch } from "@/lib/transferLimits";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import {
  getFileSecurityIssue,
  registerUserForHour,
  validateFiles,
} from "@/utils/fileTransfer.utils";
import { SenderFeedbackCampaign } from "@/components/feedback/SenderFeedbackCampaign";
import { cn } from "@/lib/utils";

type SendChannelMode = "p2p" | "srgec";

const CircularProgressRing: React.FC<{ percent: number }> = ({ percent }) => {
  const r = 16;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <svg className="h-11 w-11 -rotate-90" viewBox="0 0 40 40">
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          className="text-secondary"
        />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke="#2563EB"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-bold text-foreground">{clamped}%</span>
    </div>
  );
};

export const SenderForm: React.FC = () => {
  const { identity, deviceId, ipAddress, checkUsername, saveDeviceUsername } = useDeviceIdentity();
  const { openScanner, pendingScanFiles, consumePendingScanFiles } = useScanner();

  const [sendMode, setSendMode] = useState<SendChannelMode>("p2p");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [name, setName] = useState<string>(
    () => identity?.username || localStorage.getItem("sender_name") || "",
  );
  const [checkingName, setCheckingName] = useState(false);
  const [completedTransfers, setCompletedTransfers] = useState(0);
  const [identityDialogOpen, setIdentityDialogOpen] = useState(false);
  const { sendFiles, transferProgress, cancelTransfer } = useSenderPeer();
  const [receipt, setReceipt] = useState<{ files: File[]; date: Date } | null>(null);

  // P2P Room state
  const [p2pRoomCode, setP2PRoomCode] = useState<string | null>(null);
  const [p2pShareUrl, setP2PShareUrl] = useState<string | null>(null);
  const [p2pStats, setP2PStats] = useState<P2PTransferStats | null>(null);
  const p2pSessionRef = useRef<P2PSessionHandle | null>(null);

  useEffect(() => {
    return () => {
      p2pSessionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (identity?.username) {
      setName(identity.username);
    }
  }, [identity?.username]);

  useEffect(() => {
    if (pendingScanFiles.length === 0) return;
    const scanned = consumePendingScanFiles();
    if (scanned.length > 0) {
      setSelectedFiles((prev) => [...prev, ...scanned]);
      setReceipt(null);
    }
  }, [pendingScanFiles, consumePendingScanFiles]);

  useEffect(() => {
    if (transferProgress.status !== "completed") return;
    setReceipt({ files: selectedFiles, date: new Date() });
    setSelectedFiles([]);
    setCompletedTransfers((count) => count + 1);
  }, [transferProgress.status]);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (sendMode === "p2p") {
        const check = validateP2PBatch(acceptedFiles);
        if (!check.valid) {
          check.errors.forEach((m) => toast.error(m));
          return;
        }
        setSelectedFiles((prev) => {
          const seen = new Set(prev.map((f) => `${f.name}|${f.size}|${f.lastModified}`));
          const fresh = acceptedFiles.filter(
            (f) => !seen.has(`${f.name}|${f.size}|${f.lastModified}`),
          );
          if (fresh.length > 0) toast.success(`${fresh.length} file(s) staged for P2P`);
          return [...prev, ...fresh];
        });
        return;
      }

      const validFiles = await validateFiles(acceptedFiles);
      if (validFiles.length === 0) return;

      setSelectedFiles((prev) => {
        const seen = new Set(prev.map((f) => `${f.name}|${f.size}|${f.lastModified}`));
        const fresh = validFiles.filter(
          (f) => !seen.has(`${f.name}|${f.size}|${f.lastModified}`),
        );
        const skipped = validFiles.length - fresh.length;
        if (fresh.length > 0) toast.success(`${fresh.length} file(s) added`);
        if (skipped > 0) toast.info(`${skipped} file(s) already in your list`);
        return [...prev, ...fresh];
      });
    },
    [sendMode],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: true,
    noClick: false,
  });

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const stopP2PRoom = () => {
    p2pSessionRef.current?.stop();
    p2pSessionRef.current = null;
    setP2PRoomCode(null);
    setP2PShareUrl(null);
    setP2PStats(null);
  };

  const handleStartP2PRoom = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("Please enter or register your unique username");
      return;
    }
    const validation = validateP2PBatch(selectedFiles);
    if (!validation.valid) {
      validation.errors.forEach((m) => toast.error(m));
      return;
    }
    if (!checkRoomCreationRateLimit()) {
      toast.error("Hourly P2P room creation limit reached. Try again shortly.");
      return;
    }

    setCheckingName(true);
    const avail = await checkUsername(cleanName);
    if (!avail.available) {
      setCheckingName(false);
      toast.error(avail.reason, {
        description: avail.suggestions.length
          ? `Available: ${avail.suggestions.map((s) => `@${s}`).join(", ")}`
          : undefined,
      });
      return;
    }
    if (!identity || identity.username.toLowerCase() !== cleanName.toLowerCase()) {
      await saveDeviceUsername({ username: cleanName });
    }
    setCheckingName(false);

    const code = generateRoomCode();
    const key = generateUrlHashKey();
    const url = buildRoomShareUrl(code, key);

    await registerP2PRoomManifest({
      roomCode: code,
      senderName: cleanName,
      deviceId,
      files: selectedFiles,
    });

    p2pSessionRef.current?.stop();
    setP2PRoomCode(code);
    setP2PShareUrl(url);
    p2pSessionRef.current = startP2PSenderRoom({
      roomCode: code,
      senderName: cleanName,
      senderProfile: {
        username: cleanName,
        avatarId: identity?.avatarId,
        deviceLabel: identity?.deviceLabel,
        role: "sender",
      },
      files: selectedFiles,
      onStats: (stats) => {
        setP2PStats(stats);
        if (stats.state === "completed") {
          toast.success(`P2P transfer complete (${stats.totalFiles} files)`);
          setCompletedTransfers((c) => c + 1);
        } else if (stats.state === "error" && stats.errorMessage) {
          toast.error(stats.errorMessage);
        }
      },
    });
  };

  const handleSend = async () => {
    if (sendMode === "p2p") {
      await handleStartP2PRoom();
      return;
    }

    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("Please enter or register your unique username");
      return;
    }
    if (selectedFiles.length === 0) {
      toast.error("Please select or scan files to send");
      return;
    }

    setCheckingName(true);
    const avail = await checkUsername(cleanName);
    if (!avail.available) {
      setCheckingName(false);
      toast.error(avail.reason, {
        description: avail.suggestions.length
          ? `Available suggestions: ${avail.suggestions.map((s) => `@${s}`).join(", ")}`
          : undefined,
      });
      return;
    }

    if (!identity || identity.username.toLowerCase() !== cleanName.toLowerCase()) {
      await saveDeviceUsername({ username: cleanName });
    }
    setCheckingName(false);

    if (!registerUserForHour(cleanName)) {
      return;
    }

    localStorage.setItem("sender_name", cleanName);

    try {
      await sendFiles(selectedFiles, cleanName);
    } catch (error) {
      console.error("Send failed:", error);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  };

  const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const riskyCount = selectedFiles.filter((f) => getFileSecurityIssue(f) !== null).length;
  const busy = transferProgress.active && transferProgress.status !== "completed";

  return (
    <div className="space-y-4">
      <DeviceIdentityDialog
        open={identityDialogOpen}
        onOpenChange={setIdentityDialogOpen}
        mode={identity ? "edit" : "onboarding"}
      />
      <SenderFeedbackCampaign completedTransfers={completedTransfers} />

      {/* Channel Mode Switcher: P2P Direct (5GB/file) vs SRGEC Cloud Drop */}
      {!busy && !p2pRoomCode && !receipt && (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => setSendMode("p2p")}
            className={cn(
              "rounded-lg py-2 px-3 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
              sendMode === "p2p"
                ? "bg-[var(--bg-surface)] text-foreground border border-[var(--border-hairline)] shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="p2p-dot" />
            Direct P2P (5GB/file)
          </button>
          <button
            type="button"
            onClick={() => setSendMode("srgec")}
            className={cn(
              "rounded-lg py-2 px-3 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
              sendMode === "srgec"
                ? "bg-[var(--bg-surface)] text-foreground border border-[var(--border-hairline)] shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
            SRGEC Drop Queue
          </button>
        </div>
      )}

      {/* Active 4-Channel P2P Room Card */}
      {p2pRoomCode && p2pShareUrl ? (
        <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold",
                  p2pStats?.state === "connected" ||
                    p2pStats?.state === "transferring" ||
                    p2pStats?.state === "completed"
                    ? "bg-[#10B981]/15 text-[#10B981]"
                    : p2pStats?.state === "error"
                      ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                      : "bg-[#2563EB]/10 text-[#2563EB]",
                )}
              >
                <Radio className="h-3.5 w-3.5" />
                {p2pStats?.state === "completed"
                  ? "P2P Completed"
                  : p2pStats?.state === "transferring"
                    ? "P2P Streaming · 4 Channels"
                    : p2pStats?.state === "connected"
                      ? "P2P Ready"
                      : p2pStats?.state === "error"
                        ? "Relay Restricted"
                        : "Waiting for Receiver"}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={stopP2PRoom}
              className="h-8 rounded-lg text-xs text-destructive"
            >
              Close Room
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-white p-2.5 shrink-0">
              <QRCodeSVG value={p2pShareUrl} size={112} bgColor="#FFFFFF" fgColor="#09090B" />
            </div>
            <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
              <p className="text-xs text-muted-foreground">Room Code &amp; E2EE Share Link</p>
              <p className="font-mono text-2xl font-bold tracking-wider text-foreground">
                #{p2pRoomCode}
              </p>
              <p className="font-mono text-[10px] text-muted-foreground truncate">
                Key stays in URL #hash · Zero server byte storage
              </p>
              <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(p2pShareUrl);
                    toast.success("Encrypted P2P link copied");
                  }}
                  className="h-8 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs"
                >
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                  Copy Share Link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await navigator.clipboard.writeText(p2pRoomCode);
                    toast.success("Room code copied");
                  }}
                  className="h-8 rounded-lg font-mono text-xs"
                >
                  Copy #{p2pRoomCode}
                </Button>
              </div>
            </div>
          </div>

          {p2pStats?.connectedPeer && (
            <ConnectedPeerCard
              peer={p2pStats.connectedPeer}
              connectionKind={p2pStats.connectionKind}
              state={p2pStats.state}
            />
          )}

          {/* 3-Column P2P Telemetry Strip */}
          <div className="grid grid-cols-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-3 px-2 text-center">
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Queue</p>
              <strong className="mt-0.5 block font-mono text-xs sm:text-sm font-bold">
                {(p2pStats?.currentFileIndex ?? 0) + 1} / {selectedFiles.length}
              </strong>
            </div>
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Transferred</p>
              <strong className="mt-0.5 block font-mono text-xs sm:text-sm font-bold">
                {formatFileSize(p2pStats?.transferredBytes ?? 0)} / {formatFileSize(totalSize)}
              </strong>
            </div>
            <div>
              <p className="text-[10.5px] text-muted-foreground">Speed</p>
              <strong className="mt-0.5 block font-mono text-xs sm:text-sm font-bold">
                {((p2pStats?.speedBytesPerSec ?? 0) / (1024 * 1024)).toFixed(1)} MB/s
              </strong>
            </div>
          </div>

          <Progress
            value={totalSize > 0 ? Math.round(((p2pStats?.transferredBytes ?? 0) / totalSize) * 100) : 0}
            className="h-2"
          />

          {p2pStats?.errorMessage && (
            <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#B45309] dark:text-[#FBBF24] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{p2pStats.errorMessage}</span>
            </div>
          )}
        </div>
      ) : busy ? (
        /* SRGEC Upload Telemetry View */
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar3D avatarId={identity?.avatarId} name={name || "Device"} size="md" online />
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">@{name} → SRGEC</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {transferProgress.status === "connecting" ? "Waking queue…" : "Uploading"}
                </p>
              </div>
            </div>
            <span className="font-mono text-lg font-bold text-[#2563EB]">
              {transferProgress.progress}%
            </span>
          </div>

          <div className="grid grid-cols-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-3 px-2 text-center">
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Items</p>
              <strong className="mt-0.5 block font-mono text-sm font-bold">
                {transferProgress.batch
                  ? `${transferProgress.batch.completedCount} / ${transferProgress.items.length || selectedFiles.length}`
                  : `0 / ${selectedFiles.length}`}
              </strong>
            </div>
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Size</p>
              <strong className="mt-0.5 block font-mono text-sm font-bold">
                {transferProgress.batch
                  ? formatFileSize(transferProgress.batch.totalBytes)
                  : formatFileSize(totalSize)}
              </strong>
            </div>
            <div>
              <p className="text-[10.5px] text-muted-foreground">Speed</p>
              <strong className="mt-0.5 block font-mono text-sm font-bold">
                {transferProgress.batch
                  ? `${(transferProgress.batch.averageSpeedBytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`
                  : "0.0 MB/s"}
              </strong>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                File details
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={cancelTransfer}
                className="h-7 rounded-lg text-xs text-destructive"
              >
                Cancel upload
              </Button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {(transferProgress.items.length > 0
                ? transferProgress.items
                : selectedFiles.map((f) => ({
                    fileId: f.name,
                    fileName: f.name,
                    fileSize: f.size,
                    uploadedBytes: 0,
                    progressPercent: 0,
                  }))
              ).map((item) => (
                <div
                  key={item.fileId}
                  className="flex items-center gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
                >
                  <span className="file-type-icon">
                    <File />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-foreground">{item.fileName}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      {formatFileSize(item.uploadedBytes)} / {formatFileSize(item.fileSize)}
                    </p>
                  </div>
                  <CircularProgressRing percent={item.progressPercent} />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : receipt ? (
        <div className="completion-view">
          <CheckCircle2 className="completion-icon" />
          <h2 className="mt-4 text-xl font-bold text-foreground">Transfer complete</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Delivered to SRGEC as <span className="font-mono font-semibold text-foreground">@{name}</span>
          </p>
          <div className="receipt-details">
            <div>
              <p>Files</p>
              <strong>
                {receipt.files.length} · {formatFileSize(receipt.files.reduce((sum, f) => sum + f.size, 0))}
              </strong>
            </div>
            <div>
              <p>Destination</p>
              <strong>SRGEC</strong>
            </div>
            <div>
              <p>Sent at</p>
              <strong>
                {receipt.date.toLocaleString([], {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </strong>
            </div>
          </div>
          <div className="completion-actions">
            <Button
              onClick={() => setReceipt(null)}
              disabled={transferProgress.active}
              className="rounded-lg h-10 bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
            >
              <Send className="h-4 w-4 mr-1.5" />
              Send more files
            </Button>
            <Button asChild variant="outline" className="rounded-lg h-10">
              <Link to="/?view=activity">
                <ListChecks className="h-4 w-4 mr-1.5" />
                View Activity
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Sender Identity Strip */}
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <Avatar3D
                  avatarId={identity?.avatarId}
                  name={name || "Device"}
                  size="sm"
                  online={Boolean(identity)}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-foreground truncate">
                    {identity ? `@${identity.username}` : "Sender Identity"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground flex items-center gap-1 min-w-0">
                    <Globe className="h-3 w-3 shrink-0" />
                    <span className="font-mono truncate">{ipAddress}</span>
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIdentityDialogOpen(true)}
                className="rounded-lg h-8 px-3 text-[11px] font-semibold shrink-0 whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5 mr-1 text-[#2563EB]" />
                {identity ? "Change" : "Register"}
              </Button>
            </div>

            <div className="grid gap-2.5 grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="relative min-w-0">
                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="sender-name"
                  placeholder="Enter unique username"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-9 h-10 rounded-lg bg-[var(--bg-surface)] w-full text-sm"
                  disabled={busy}
                />
              </div>
              <div className="destination-panel py-2 px-3 min-w-0 bg-[var(--bg-surface)]">
                {sendMode === "p2p" ? (
                  <Radio className="h-4 w-4 shrink-0 text-[#10B981]" />
                ) : (
                  <Building2 className="h-4 w-4 shrink-0 text-[#2563EB]" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold truncate">
                    {sendMode === "p2p" ? "Direct P2P Room" : "To: SRGEC"}
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground truncate">
                    {sendMode === "p2p" ? "MAX 5.0 GB / FILE" : "MAX 100 MB / FILE"}
                  </p>
                </div>
                <span className="secure-badge shrink-0 whitespace-nowrap">
                  <ShieldCheck /> {sendMode === "p2p" ? "E2EE" : "Verified"}
                </span>
              </div>
            </div>
          </div>

          {/* Industrial Precision Tactile Dropzone */}
          <div {...getRootProps()} className={cn("file-dropzone", isDragActive && "is-dragging")}>
            <input {...getInputProps()} aria-label="Select files" disabled={busy} />
            <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[#2563EB]">
              <CloudUpload className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-foreground">Drop files here or click to browse</p>
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {sendMode === "p2p"
                ? `MAX ${(P2P_LIMITS.MAX_FILE_SIZE_BYTES / (1024 ** 3)).toFixed(1)} GB / FILE · UNLIMITED QUEUE`
                : "100 MB / FILE · UP TO 5 GB BATCH"}
            </p>
            <div className="file-type-badges" aria-label="Supported file types">
              <span>PDF</span>
              <span>DOCX</span>
              <span>ZIP</span>
              <span>MEDIA</span>
              <span>ALL</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2">
            <span className="text-xs text-muted-foreground">Scan physical documents or ID cards</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={openScanner}
              className="rounded-lg h-8 text-xs font-semibold text-[#2563EB] shrink-0"
            >
              <ScanLine className="h-3.5 w-3.5 mr-1.5" />
              Scan to Document
            </Button>
          </div>

          {riskyCount > 0 && (
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#B45309] dark:text-[#FBBF24] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                {riskyCount} executable/script file(s) flagged — receivers will see a safety warning before saving.
              </span>
            </div>
          )}

          {selectedFiles.length > 0 && (
            <>
              <div className="selected-summary">
                <span className="font-mono text-xs font-semibold">
                  {selectedFiles.length} FILE(S) · {formatFileSize(totalSize)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedFiles([])}
                  className="text-destructive h-7 rounded-lg text-xs"
                >
                  Clear all
                </Button>
              </div>
              <div className="selected-file-grid">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${file.lastModified}-${index}`}
                    className="selected-file"
                  >
                    <span className="file-type-icon">
                      <File />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{file.name}</p>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 rounded-lg"
                      onClick={() => removeFile(index)}
                      aria-label={`Remove ${file.name}`}
                      title="Remove file"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="send-action-row">
            <div>
              {selectedFiles.length > 0 && (
                <div className="flex items-center gap-3">
                  <p className="font-mono text-xs text-muted-foreground">
                    {selectedFiles.length} items · {formatFileSize(totalSize)}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={open}
                    className="h-7 px-2 text-xs font-semibold text-[#2563EB] rounded-lg"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add more
                  </Button>
                </div>
              )}
            </div>
            <Button
              type="button"
              onClick={handleSend}
              disabled={selectedFiles.length === 0 || !name.trim() || checkingName}
              className="send-action"
            >
              {sendMode === "p2p" ? (
                <>
                  <Radio className="h-4 w-4 mr-2" />
                  {checkingName
                    ? "Verifying…"
                    : selectedFiles.length
                      ? `Create P2P Room (${selectedFiles.length})`
                      : "Create P2P Room"}
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  {checkingName
                    ? "Verifying…"
                    : selectedFiles.length
                      ? `Send ${selectedFiles.length} to SRGEC`
                      : "Send Files"}
                </>
              )}
            </Button>
          </div>

          <div className="transfer-safety">
            <span>
              <LockKeyhole /> DTLS 1.3 + E2EE
            </span>
            <span>
              <ShieldCheck /> File safety warnings
            </span>
            <span>
              <CheckCircle2 /> Zero byte persistence
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
