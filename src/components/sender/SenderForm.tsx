import React, { useState, useCallback, useEffect, useRef } from "react";
import { useDropzone } from "react-dropzone";
import {
  CheckCircle2,
  CloudUpload,
  File,
  ListChecks,
  Plus,
  Send,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSenderPeer } from "@/hooks/useSenderPeer";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { Avatar3D } from "@/components/Avatar3D";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { SenderFeedbackCampaign } from "@/components/feedback/SenderFeedbackCampaign";
import { TransferRatingPrompt } from "@/components/feedback/TransferRatingPrompt";
import { registerUserForHour, validateFiles } from "@/utils/fileTransfer.utils";
import { createUuid, safeLocalGet, safeLocalSet } from "@/lib/safeRuntime";
import { cn } from "@/lib/utils";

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
  const { identity, checkUsername, saveDeviceUsername } = useDeviceIdentity();
  const { pendingScanFiles, consumePendingScanFiles } = useScanner();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [name, setName] = useState<string>(
    () => identity?.username || safeLocalGet("sender_name") || "",
  );
  const [checkingName, setCheckingName] = useState(false);
  const [completedTransfers, setCompletedTransfers] = useState(0);
  const [identityDialogOpen, setIdentityDialogOpen] = useState(false);
  const { sendFiles, transferProgress, cancelTransfer } = useSenderPeer();
  const [receipt, setReceipt] = useState<{ files: File[]; date: Date } | null>(null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [ratingPrompt, setRatingPrompt] = useState<{ username: string; transferReference: string } | null>(null);
  const activeTransferRef = useRef<{ username: string; transferReference: string } | null>(null);
  const handledTransferRef = useRef<string | null>(null);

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
    const completedTransfer = activeTransferRef.current;
    if (!completedTransfer || completedTransfer.transferReference === handledTransferRef.current) return;
    handledTransferRef.current = completedTransfer.transferReference;
    setReceipt({ files: selectedFiles, date: new Date() });
    setSelectedFiles([]);
    setCompletedTransfers((count) => count + 1);
    setRatingPrompt(completedTransfer);
    setRatingOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transferProgress.status]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const validFiles = await validateFiles(acceptedFiles);
    if (validFiles.length === 0) return;

    setSelectedFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}|${f.size}|${f.lastModified}`));
      const fresh = validFiles.filter(
        (f) => !seen.has(`${f.name}|${f.size}|${f.lastModified}`),
      );
      const skipped = validFiles.length - fresh.length;
      if (fresh.length > 0) toast.success(`${fresh.length} file(s) ready to send`);
      if (skipped > 0) toast.info(`${skipped} file(s) already added`);
      return [...prev, ...fresh];
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: true,
    noClick: false,
  });

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      toast.error("Please enter your username first");
      return;
    }
    if (selectedFiles.length === 0) {
      toast.error("Please choose files to send to SRGEC");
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

    if (!registerUserForHour(cleanName)) {
      return;
    }

    safeLocalSet("sender_name", cleanName);

    const transfer = { username: cleanName, transferReference: createUuid() };
    activeTransferRef.current = transfer;
    try {
      const succeeded = await sendFiles(selectedFiles, cleanName);
      if (!succeeded && activeTransferRef.current?.transferReference === transfer.transferReference) {
        activeTransferRef.current = null;
      }
    } catch (error) {
      if (activeTransferRef.current?.transferReference === transfer.transferReference) {
        activeTransferRef.current = null;
      }
      console.error("Send failed:", error);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const totalSize = selectedFiles.reduce((sum, f) => sum + f.size, 0);
  const busy = transferProgress.active && transferProgress.status !== "completed";

  return (
    <div className="space-y-4">
      <TransferRatingPrompt
        open={ratingOpen}
        onOpenChange={setRatingOpen}
        username={ratingPrompt?.username || ""}
        transferReference={ratingPrompt?.transferReference || ""}
      />
      <DeviceIdentityDialog
        open={identityDialogOpen}
        onOpenChange={setIdentityDialogOpen}
        mode={identity ? "edit" : "onboarding"}
      />
      <SenderFeedbackCampaign completedTransfers={completedTransfers} />

      {busy ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar3D avatarId={identity?.avatarId} name={name || "Device"} size="sm" online />
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">@{name} → SRGEC</p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {transferProgress.status === "connecting" ? "Preparing upload…" : "Sending files"}
                </p>
              </div>
            </div>
            <span className="font-mono text-lg font-bold text-[#2563EB]">
              {transferProgress.progress}%
            </span>
          </div>

          <div className="grid grid-cols-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-3 px-2 text-center">
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Files</p>
              <strong className="mt-0.5 block font-mono text-sm font-bold">
                {transferProgress.batch
                  ? `${transferProgress.batch.completedCount} / ${transferProgress.items.length || selectedFiles.length}`
                  : `0 / ${selectedFiles.length}`}
              </strong>
            </div>
            <div className="border-r border-[var(--border-hairline)]">
              <p className="text-[10.5px] text-muted-foreground">Total</p>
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
              <h3 className="text-xs font-semibold text-muted-foreground">Uploading</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={cancelTransfer}
                className="h-7 rounded-lg text-xs text-destructive"
              >
                Cancel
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
          <h2 className="mt-4 text-xl font-bold text-foreground">Sent to SRGEC</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Delivered as <span className="font-mono font-semibold text-foreground">@{name}</span>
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
              <p>Sent</p>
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
              Send more
            </Button>
            <Button asChild variant="outline" className="rounded-lg h-10">
              <Link to="/?view=activity">
                <ListChecks className="h-4 w-4 mr-1.5" />
                Activity
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Compact 1-Row Sender Field (straight to the point) */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIdentityDialogOpen(true)}
              title="Change 3D avatar or check username availability"
              aria-label="Edit sender avatar or handle"
              className="shrink-0 rounded-xl transition-transform hover:scale-105"
            >
              <Avatar3D
                avatarId={identity?.avatarId}
                name={name || "Device"}
                size="sm"
                online={Boolean(identity)}
              />
            </button>

            <div className="relative flex-1 min-w-0">
              <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="sender-name"
                aria-label="Sender username"
                placeholder="Your username"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-9 h-11 rounded-xl bg-[var(--bg-subtle)]/70 border-[var(--border-hairline)] text-sm font-medium"
                disabled={busy}
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIdentityDialogOpen(true)}
              className="h-11 px-3.5 rounded-xl text-xs font-semibold shrink-0"
            >
              <UserCheck className="h-3.5 w-3.5 sm:mr-1.5 text-[#2563EB]" />
              <span className="hidden sm:inline">{identity ? "Handle" : "Claim"}</span>
            </Button>
          </div>

          {/* Focused Minimal Tactile Dropzone */}
          <div
            {...getRootProps()}
            className={cn(
              "file-dropzone py-9 sm:py-11 transition-all",
              isDragActive && "is-dragging",
            )}
          >
            <input {...getInputProps()} aria-label="Select files to send to SRGEC" disabled={busy} />
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563EB]/10 text-[#2563EB]">
              <CloudUpload className="h-6 w-6" />
            </div>
            <p className="text-sm sm:text-base font-bold text-foreground">
              {selectedFiles.length > 0 ? "Add more files" : "Tap to browse or drop files"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Any file format · Unlimited files &amp; size
            </p>
          </div>

          {/* Selected Files Queue */}
          {selectedFiles.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-foreground">
                  {selectedFiles.length} {selectedFiles.length === 1 ? "file" : "files"} · {formatFileSize(totalSize)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={open}
                    className="h-7 px-2 text-xs font-semibold text-[#2563EB] rounded-lg"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedFiles([])}
                    className="text-destructive h-7 px-2 rounded-lg text-xs"
                  >
                    Clear
                  </Button>
                </div>
              </div>

              <div className="selected-file-grid mt-0">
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
                      type="button"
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
            </div>
          )}

          {/* Direct Send CTA */}
          <Button
            type="button"
            onClick={handleSend}
            disabled={selectedFiles.length === 0 || !name.trim() || checkingName}
            className="w-full h-12 rounded-xl text-sm font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm disabled:opacity-45 transition-all"
          >
            <Send className="h-4 w-4 mr-2" />
            {checkingName
              ? "Verifying username…"
              : selectedFiles.length > 0
                ? `Send ${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"} to SRGEC (${formatFileSize(totalSize)})`
                : "Select files to send to SRGEC"}
          </Button>
        </div>
      )}
    </div>
  );
};
