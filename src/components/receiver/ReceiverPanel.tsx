import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useReceiverPeer } from "@/hooks/useReceiverPeer";
import { LiveQueue } from "./LiveQueue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  FolderDown,
  Lock,
  LogIn,
  Power,
  QrCode,
  Radio,
  Settings,
  Share2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useQueue } from "@/context/QueueContext";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { ManageReceiversDialog } from "@/components/auth/ManageReceiversDialog";
import { QRScannerDialog } from "@/components/scanner/QRScannerDialog";
import { ConnectedPeerCard } from "@/components/p2p/ConnectedPeerCard";
import {
  joinP2PRoomReceiver,
  parseRoomQrPayload,
  type FileSystemDirectoryHandleLike,
  type P2PFileManifest,
  type P2PSessionHandle,
  type P2PTransferStats,
} from "@/lib/p2pTransfer";
import { cn } from "@/lib/utils";

type ReceiveMode = "p2p" | "srgec";

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const ReceiverPanel: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const roomFromUrl = searchParams.get("room") || "";
  const [receiveMode, setReceiveMode] = useState<ReceiveMode>(roomFromUrl ? "p2p" : "srgec");
  const { identity, deviceLabel } = useDeviceIdentity();

  // P2P Room receiver state
  const [roomInput, setRoomInput] = useState(roomFromUrl);
  const [qrScanOpen, setQrScanOpen] = useState(false);
  const [p2pManifest, setP2PManifest] = useState<P2PFileManifest[]>([]);
  const [p2pSender, setP2PSender] = useState("");
  const [p2pStats, setP2PStats] = useState<P2PTransferStats | null>(null);
  const p2pRef = useRef<P2PSessionHandle | null>(null);

  useEffect(() => {
    if (roomFromUrl) {
      setReceiveMode("p2p");
      setRoomInput(roomFromUrl);
    }
  }, [roomFromUrl]);

  useEffect(() => {
    return () => {
      p2pRef.current?.stop();
    };
  }, []);

  const joinRoom = async (useFolderPicker: boolean, overrideCode?: string) => {
    const code = (overrideCode ?? roomInput).trim().replace(/^#/, "").toUpperCase();
    if (!code) {
      toast.error("Enter the room code (e.g. SN-8492AB) or scan a QR code");
      return;
    }

    let dirHandle: FileSystemDirectoryHandleLike | null = null;
    if (useFolderPicker && "showDirectoryPicker" in window) {
      try {
        const picker = (window as unknown as { showDirectoryPicker: () => Promise<FileSystemDirectoryHandleLike> })
          .showDirectoryPicker;
        dirHandle = await picker();
      } catch {
        toast.info("Folder selection cancelled");
        return;
      }
    }

    p2pRef.current?.stop();
    setP2PManifest([]);
    setP2PSender("");
    setP2PStats({
      state: "connecting",
      connectionKind: "unknown",
      currentFileIndex: 0,
      currentFileName: "",
      totalFiles: 0,
      totalBytes: 0,
      transferredBytes: 0,
      speedBytesPerSec: 0,
      etaSeconds: 0,
    });

    p2pRef.current = joinP2PRoomReceiver({
      roomCode: code,
      receiverProfile: {
        username: identity?.username || "Receiver",
        avatarId: identity?.avatarId,
        deviceLabel,
        role: "receiver",
      },
      directoryHandle: dirHandle,
      onManifest: (files, senderName) => {
        setP2PManifest(files);
        setP2PSender(senderName);
      },
      onStats: (stats) => {
        setP2PStats(stats);
        if (stats.state === "completed") {
          toast.success(`Received ${stats.totalFiles} file(s) via P2P!`);
        } else if (stats.state === "error" && stats.errorMessage) {
          toast.error(stats.errorMessage);
        }
      },
    });
  };

  const handleRoomQrScanned = (rawText: string) => {
    const parsed = parseRoomQrPayload(rawText);
    if (!parsed) {
      toast.error("Unrecognized SynkNode QR code.");
      return;
    }

    if (parsed.pairCode) {
      const next = new URLSearchParams(searchParams);
      next.set("code", parsed.pairCode);
      setSearchParams(next);
      toast.success(`Quick Pair code ${parsed.pairCode} detected!`);
      return;
    }

    if (parsed.roomCode) {
      if (parsed.hashKey) {
        window.location.hash = `key=${encodeURIComponent(parsed.hashKey)}`;
      }
      setRoomInput(parsed.roomCode);
      setReceiveMode("p2p");
      toast.success(`Joined room #${parsed.roomCode} from QR`);
      void joinRoom(false, parsed.roomCode);
    }
  };

  // Existing SRGEC staff receiver state
  const { isReceiver, startReceiver, stopReceiver, receiverCode } = useReceiverPeer();
  const { queue } = useQueue();
  const bytes = queue.reduce((s, e) => s + e.files.reduce((n, f) => n + f.size, 0), 0);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText("SRGEC");
      toast.success("Receiver code copied");
    } catch {
      toast.error("Unable to copy code");
    }
  };
  const shareCode = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "SynkNode",
          text: "Send files to SRGEC",
          url: window.location.origin,
        });
      } else {
        await copyCode();
      }
    } catch {
      /* Share cancelled */
    }
  };
  const { user, isPrimaryAdmin, signOut } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const [showManageReceivers, setShowManageReceivers] = useState(false);

  const handleStartReceiver = () => {
    if (!user) {
      setShowLogin(true);
      return;
    }
    startReceiver();
  };

  const hasDirectoryPicker = typeof window !== "undefined" && "showDirectoryPicker" in window;
  const riskyIncoming = p2pManifest.filter((f) => f.securityIssue !== null);

  return (
    <div className="space-y-4">
      <LoginDialog open={showLogin} onOpenChange={setShowLogin} />
      <ManageReceiversDialog open={showManageReceivers} onOpenChange={setShowManageReceivers} />
      <QRScannerDialog open={qrScanOpen} onOpenChange={setQrScanOpen} onDetected={handleRoomQrScanned} />

      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          onClick={() => setReceiveMode("p2p")}
          className={cn(
            "rounded-lg py-2 px-3 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
            receiveMode === "p2p"
              ? "bg-[var(--bg-surface)] text-foreground border border-[var(--border-hairline)] shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span className="p2p-dot" />
          Join P2P Room
        </button>
        <button
          type="button"
          onClick={() => setReceiveMode("srgec")}
          className={cn(
            "rounded-lg py-2 px-3 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5",
            receiveMode === "srgec"
              ? "bg-[var(--bg-surface)] text-foreground border border-[var(--border-hairline)] shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
          SRGEC Staff Room
        </button>
      </div>

      {receiveMode === "p2p" ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="p2p-room-input" className="text-xs font-semibold text-foreground">
                Enter Room Code (or Scan Sender QR)
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQrScanOpen(true)}
                className="h-8 rounded-lg px-2.5 text-xs font-semibold text-[#2563EB]"
              >
                <QrCode className="h-3.5 w-3.5 mr-1.5" />
                Scan QR Code
              </Button>
            </div>
            <Input
              id="p2p-room-input"
              value={roomInput}
              onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
              placeholder="SN-XXXXXX"
              className="h-11 rounded-lg bg-[var(--bg-surface)] font-mono tracking-wider uppercase"
            />
            <div className="flex flex-wrap gap-2">
              {hasDirectoryPicker && (
                <Button
                  type="button"
                  onClick={() => void joinRoom(true)}
                  className="flex-1 h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                >
                  <FolderDown className="h-4 w-4 mr-1.5" />
                  Pick Folder &amp; Stream to Disk
                </Button>
              )}
              <Button
                type="button"
                variant={hasDirectoryPicker ? "outline" : "default"}
                onClick={() => void joinRoom(false)}
                className={cn(
                  "h-10 rounded-lg text-xs font-semibold",
                  !hasDirectoryPicker && "flex-1 bg-[#2563EB] hover:bg-[#1D4ED8] text-white",
                )}
              >
                <Radio className="h-4 w-4 mr-1.5" />
                Browser Download
              </Button>
              {p2pStats && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    p2pRef.current?.stop();
                    setP2PStats(null);
                  }}
                  className="h-10 rounded-lg text-xs text-destructive"
                >
                  Disconnect
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {hasDirectoryPicker
                ? "Direct-to-disk streaming writes 100+ files (up to 5 GB each) straight to your chosen folder without RAM spikes."
                : "Your browser will save incoming files automatically as each finishes."}
            </p>
          </div>

          {riskyIncoming.length > 0 && (
            <div className="rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-3 text-xs text-[#B45309] dark:text-[#FBBF24] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Safety Warning: {riskyIncoming.length} file(s) ({riskyIncoming.map((f) => f.name).join(", ")}) are executable/script types. Verify sender @{p2pSender} before opening.
              </span>
            </div>
          )}

          {p2pStats && (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
              {(p2pStats.connectedPeer || p2pSender) && (
                <ConnectedPeerCard
                  peer={
                    p2pStats.connectedPeer || {
                      username: p2pSender,
                      role: "sender",
                    }
                  }
                  connectionKind={p2pStats.connectionKind}
                  state={p2pStats.state}
                />
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#10B981]">
                  <span className="p2p-dot" />
                  {p2pStats.state === "completed"
                    ? "P2P Completed"
                    : p2pStats.state === "transferring"
                      ? `Streaming ${p2pStats.currentFileName}`
                      : p2pStats.state === "connected"
                        ? `P2P Ready · From @${p2pSender || "Sender"}`
                        : "Connecting to P2P room…"}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {(p2pStats.speedBytesPerSec / (1024 * 1024)).toFixed(1)} MB/s
                </span>
              </div>
              <Progress
                value={
                  p2pStats.totalBytes > 0
                    ? Math.round((p2pStats.transferredBytes / p2pStats.totalBytes) * 100)
                    : 0
                }
                className="h-2"
              />
              <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                <span>
                  {formatSize(p2pStats.transferredBytes)} / {formatSize(p2pStats.totalBytes)}
                </span>
                <span>{p2pManifest.length} file(s)</span>
              </div>
              {p2pStats.state === "completed" && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#10B981]">
                  <CheckCircle2 className="h-4 w-4" />
                  All incoming files saved cleanly.
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-3 items-center justify-between p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <div className="flex items-center gap-3">
              {isReceiver ? (
                <div className="p-2 rounded-lg bg-[#10B981]/15 text-[#10B981]">
                  <Wifi className="h-4 w-4" />
                </div>
              ) : (
                <div className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                  {user ? (
                    <WifiOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Lock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
              )}
              <div>
                <p className="font-bold text-sm text-foreground">
                  {isReceiver ? "Receiving Live" : "Receiver Inactive"}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {isReceiver
                    ? `Room Code: ${receiverCode}`
                    : user
                      ? "Start receiver mode to inspect and download files"
                      : "Authorized staff sign-in required"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isPrimaryAdmin && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowManageReceivers(true)}
                  className="text-xs text-[#2563EB] rounded-lg"
                >
                  <Settings className="h-3.5 w-3.5 mr-1" />
                  Manage
                </Button>
              )}

              {user && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => signOut()}
                  className="text-xs text-muted-foreground rounded-lg"
                >
                  Sign Out
                </Button>
              )}

              <Button
                onClick={isReceiver ? stopReceiver : handleStartReceiver}
                variant={isReceiver ? "destructive" : "default"}
                size="sm"
                className={
                  !isReceiver
                    ? "rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                    : "rounded-lg"
                }
              >
                {isReceiver ? (
                  <>
                    <Power className="h-3.5 w-3.5 mr-1" /> Stop
                  </>
                ) : (
                  <>
                    {user ? <Radio className="h-3.5 w-3.5 mr-1" /> : <LogIn className="h-3.5 w-3.5 mr-1" />}
                    {user ? "Start Room" : "Login"}
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="receiver-code-panel">
            <div>
              <p className="text-xs text-muted-foreground">Your receiver code</p>
              <div className="flex items-center gap-2 mt-1">
                <span className="receiver-code">SRGEC</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={copyCode}
                  aria-label="Copy receiver code"
                  title="Copy code"
                  className="rounded-lg"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">Share this code with senders.</p>
            </div>
            <div className="receiver-code-actions">
              <Button variant="outline" size="sm" onClick={copyCode} className="rounded-lg">
                <Copy className="h-3.5 w-3.5 mr-1.5" />
                Copy code
              </Button>
              <Button variant="outline" size="sm" onClick={shareCode} className="rounded-lg">
                <Share2 className="h-3.5 w-3.5 mr-1.5" />
                Share
              </Button>
            </div>
          </div>

          {isReceiver && (
            <div className="receiver-stats">
              <div>
                <strong>{queue.reduce((s, e) => s + e.files.length, 0)}</strong>
                <p>Incoming files</p>
              </div>
              <div>
                <strong>{queue.length}</strong>
                <p>Senders</p>
              </div>
              <div>
                <strong>
                  {bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`}
                </strong>
                <p>Total size</p>
              </div>
            </div>
          )}

          <div className="border-t border-[var(--border-hairline)] pt-4">
            <LiveQueue />
          </div>
        </>
      )}
    </div>
  );
};
