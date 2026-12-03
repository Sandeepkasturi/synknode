import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Download,
  FileIcon,
  HardDrive,
  Laptop,
  Loader2,
  ScanLine,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar3D } from "@/components/Avatar3D";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { useSenderPeer } from "@/hooks/useSenderPeer";
import {
  USER_SPACE_QUOTA_BYTES,
  fitsQuota,
} from "@/lib/quota";
import {
  deleteUserFile,
  formatBytes,
  getBrowserStorageEstimate,
  getUserFileBlob,
  listUserFiles,
  saveToUserSpace,
  type UserFile,
} from "@/lib/userSpace";
import { setOutbox } from "@/lib/shareInbox";
import { validateTransferBatch } from "@/lib/transferLimits";

const MySpace: React.FC = () => {
  const { identity, deviceId, deviceLabel, checkUsername, saveDeviceUsername } = useDeviceIdentity();
  const { openScanner, pendingScanFiles, consumePendingScanFiles } = useScanner();
  const { sendFiles, transferProgress } = useSenderPeer();
  const navigate = useNavigate();

  const [files, setFiles] = useState<UserFile[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [senderName, setSenderName] = useState(
    () => identity?.username || localStorage.getItem("sender_name") || "",
  );
  const [browserEst, setBrowserEst] = useState<{ usage: number; quota: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (identity?.username && !senderName) {
      setSenderName(identity.username);
    }
  }, [identity?.username, senderName]);

  const refresh = useCallback(async () => {
    try {
      const [list, est] = await Promise.all([listUserFiles(), getBrowserStorageEstimate()]);
      setFiles(list);
      setBrowserEst(est);
    } catch {
      toast.error("Could not read local My Space storage");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const uploadToLocalSpace = useCallback(
    async (incoming: File[]) => {
      if (!incoming.length) return;
      const usedNow = files.reduce((s, f) => s + f.file_size, 0);
      const totalIncoming = incoming.reduce((s, f) => s + f.size, 0);
      if (!fitsQuota(usedNow, totalIncoming)) {
        toast.error("Not enough space in your 2 GB local My Space.");
        return;
      }

      setBusy("upload");
      let savedCount = 0;
      for (const f of incoming) {
        try {
          await saveToUserSpace(deviceId, f);
          savedCount++;
        } catch (err) {
          toast.error(err instanceof Error ? err.message : `Could not save ${f.name}`);
        }
      }
      setBusy(null);
      await refresh();
      if (savedCount > 0) {
        toast.success(`${savedCount} file(s) saved locally to this device`);
      }
    },
    [deviceId, files, refresh],
  );

  // If user scanned a document and attached it while on /space, store it right into local My Space
  useEffect(() => {
    if (pendingScanFiles.length === 0) return;
    const scanned = consumePendingScanFiles();
    if (scanned.length > 0) {
      void uploadToLocalSpace(scanned);
    }
  }, [pendingScanFiles, consumePendingScanFiles, uploadToLocalSpace]);

  const used = files.reduce((s, f) => s + f.file_size, 0);
  const chosen = files.filter((f) => selected.has(f.id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const sendToSynkNode = async () => {
    const clean = senderName.trim();
    if (!clean) {
      toast.error("Enter your unique username before sending");
      return;
    }
    if (chosen.length === 0) return;

    setBusy("send");
    try {
      const localFiles = await Promise.all(chosen.map(getUserFileBlob));
      const validation = validateTransferBatch(localFiles);
      if (!validation.valid) {
        validation.errors.forEach((msg) => toast.error(msg));
        setBusy(null);
        return;
      }

      if (!identity || identity.username.toLowerCase() !== clean.toLowerCase()) {
        const avail = await checkUsername(clean);
        if (!avail.available) {
          toast.error(avail.reason, {
            description: avail.suggestions.length
              ? `Try: ${avail.suggestions.map((s) => `@${s}`).join(", ")}`
              : undefined,
          });
          setBusy(null);
          return;
        }
        await saveDeviceUsername({ username: clean });
      }

      const ok = await sendFiles(localFiles, clean);
      if (ok) {
        toast.success(`Sent ${localFiles.length} local file(s) to SRGEC`);
        setSelected(new Set());
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send files");
    } finally {
      setBusy(null);
    }
  };

  const sendToDevice = async () => {
    if (chosen.length === 0) return;
    setBusy("device");
    try {
      setOutbox(await Promise.all(chosen.map(getUserFileBlob)));
      navigate("/direct?mode=send");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not prepare files");
      setBusy(null);
    }
  };

  const downloadLocal = async (f: UserFile) => {
    try {
      const file = await getUserFileBlob(f);
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.file_name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not read local file");
    }
  };

  return (
    <div className="app-shell min-h-screen bg-background">
      <Header />
      <main className="app-workspace space-y-5 max-w-4xl">
        {/* Header Card */}
        <div className="glass-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar3D
              avatarId={identity?.avatarId}
              name={identity?.username || deviceLabel}
              size="md"
              online={Boolean(identity)}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">My Space</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3 w-3" /> Local Browser Storage
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Stored privately on this device ({deviceLabel}) — never uploaded to SynkNode servers until you send.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={openScanner}
              className="rounded-full h-10 text-xs font-semibold"
            >
              <ScanLine className="h-4 w-4 mr-1.5 text-blue-600" />
              Scan to Space
            </Button>
            <Button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy === "upload"}
              className="rounded-full h-10 primary-gradient text-white text-xs font-semibold shadow-[var(--transfer-glow)]"
            >
              {busy === "upload" ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
              ) : (
                <Upload className="h-4 w-4 mr-1.5" />
              )}
              Add Local Files
            </Button>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void uploadToLocalSpace(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />

        {/* Local Quota Gauge Card */}
        <div className="glass-card p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold flex items-center gap-2 text-foreground">
              <HardDrive className="h-4 w-4 text-blue-600" />
              {formatBytes(used)} stored locally
            </span>
            <span className="text-muted-foreground">
              {formatBytes(USER_SPACE_QUOTA_BYTES)} local vault limit
              {browserEst ? ` · ${formatBytes(browserEst.quota)} browser capacity` : ""}
            </span>
          </div>
          <Progress value={Math.min(100, (used / USER_SPACE_QUOTA_BYTES) * 100)} className="h-2.5" />
        </div>

        {/* Selected Files Direct Send Panel */}
        {chosen.length > 0 && (
          <div className="glass-card p-5 border-blue-500/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-foreground">
                {chosen.length} file{chosen.length > 1 ? "s" : ""} selected (
                {formatBytes(chosen.reduce((s, f) => s + f.file_size, 0))})
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelected(new Set())}
                className="h-7 rounded-full text-xs text-muted-foreground"
              >
                Clear selection
              </Button>
            </div>

            <Input
              placeholder="Your unique sender username"
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className="h-11 rounded-2xl bg-card"
            />

            {transferProgress.active && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground truncate">
                    {transferProgress.currentFile || "Sending to SynkNode…"}
                  </span>
                  <span className="font-bold text-blue-600">{transferProgress.progress}%</span>
                </div>
                <Progress value={transferProgress.progress} className="h-2" />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                type="button"
                onClick={sendToSynkNode}
                disabled={!!busy || transferProgress.active}
                className="h-11 rounded-full primary-gradient text-white font-semibold"
              >
                {busy === "send" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> Sending…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-1.5" /> Send to SynkNode (SRGEC)
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={sendToDevice}
                disabled={!!busy || transferProgress.active}
                className="h-11 rounded-full font-semibold"
              >
                <Laptop className="h-4 w-4 mr-1.5 text-[#2563EB]" />
                Send to PC / Device
              </Button>
            </div>
          </div>
        )}

        {/* Stored Local Files List */}
        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              Saved Files on This Device ({files.length})
            </h2>
            {files.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setSelected(
                    selected.size === files.length ? new Set() : new Set(files.map((f) => f.id)),
                  )
                }
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                {selected.size === files.length ? "Deselect all" : "Select all"}
              </button>
            )}
          </div>

          <ul className="space-y-2">
            {files.length === 0 && (
              <li className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                No files saved locally yet. Add files or scan documents here to keep them ready on your device and send anytime.
              </li>
            )}
            {files.map((f) => (
              <li
                key={f.id}
                className="flex items-center gap-3 rounded-2xl border border-border/70 bg-secondary/35 p-3 hover:border-blue-500/35 transition-colors"
              >
                <Checkbox
                  checked={selected.has(f.id)}
                  onCheckedChange={() => toggle(f.id)}
                  aria-label={`Select ${f.file_name}`}
                />
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <FileIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{f.file_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatBytes(f.file_size)} · Stored locally ·{" "}
                    {new Date(f.created_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => void downloadLocal(f)}
                  aria-label="Save copy"
                  title="Download to device"
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="rounded-full text-destructive hover:bg-destructive/10"
                  onClick={async () => {
                    await deleteUserFile(f);
                    setSelected((prev) => {
                      const next = new Set(prev);
                      next.delete(f.id);
                      return next;
                    });
                    void refresh();
                    toast.info("Removed from local My Space");
                  }}
                  aria-label="Delete"
                  title="Remove from local My Space"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default MySpace;
