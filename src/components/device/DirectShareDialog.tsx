import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Laptop,
  Loader2,
  Radio,
  Send,
  Upload,
  Wifi,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  hostDirect,
  makePairCode,
  sendDirect,
  type IncomingProgress,
} from "@/lib/directTransfer";
import { takeOutbox } from "@/lib/shareInbox";
import { cn } from "@/lib/utils";

interface DirectShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: "send" | "receive";
}

export const DirectShareDialog: React.FC<DirectShareDialogProps> = ({
  open,
  onOpenChange,
  initialMode = "receive",
}) => {
  const [mode, setMode] = useState<"receive" | "send">(initialMode);
  const [pairCode, setPairCode] = useState(() => makePairCode());
  const [peerConnected, setPeerConnected] = useState(false);
  const [incoming, setIncoming] = useState<IncomingProgress[]>([]);

  // Send side
  const [targetCode, setTargetCode] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusLabel, setStatusLabel] = useState("");

  const hostStopRef = useRef<(() => void) | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      hostStopRef.current?.();
      hostStopRef.current = null;
      setPeerConnected(false);
      return;
    }

    const outbox = takeOutbox();
    if (outbox.length > 0) {
      setFiles(outbox);
      setMode("send");
    } else {
      setMode(initialMode);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || mode !== "receive") {
      hostStopRef.current?.();
      hostStopRef.current = null;
      return;
    }

    const code = pairCode;
    const handle = hostDirect(
      code,
      (item) => {
        setIncoming((prev) => {
          const exists = prev.some((p) => p.id === item.id);
          return exists ? prev.map((p) => (p.id === item.id ? item : p)) : [...prev, item];
        });
        if (item.file) {
          const url = URL.createObjectURL(item.file);
          const a = document.createElement("a");
          a.href = url;
          a.download = item.file.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          toast.success(`Received ${item.file.name}`);
        }
      },
      (connected) => setPeerConnected(connected),
    );
    hostStopRef.current = handle.stop;

    return () => {
      handle.stop();
      hostStopRef.current = null;
    };
  }, [open, mode, pairCode]);

  const handleSendDirect = async () => {
    const clean = targetCode.trim().toUpperCase();
    if (clean.length < 4) {
      toast.error("Enter the 6-character device pair code");
      return;
    }
    if (files.length === 0) {
      toast.error("Select at least one file");
      return;
    }

    setSending(true);
    setProgress(0);
    setStatusLabel("Connecting directly…");
    try {
      await sendDirect(clean, files, (sent, total, name) => {
        setProgress(total ? Math.round((sent / total) * 100) : 100);
        setStatusLabel(`Sending ${name}…`);
      });
      toast.success(`Sent ${files.length} file(s) directly to ${clean}`);
      setFiles([]);
      setProgress(100);
      setStatusLabel("Delivered directly!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Direct transfer failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-[28px] p-0 overflow-hidden border-border/60 bg-card shadow-2xl">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Laptop className="h-4 w-4" />
            </span>
            <DialogHeader className="text-left">
              <DialogTitle className="text-base font-bold text-foreground">Quick Pair Code</DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Direct peer-to-peer WebRTC transfer with a 6-character code
              </DialogDescription>
            </DialogHeader>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onOpenChange(false)}
            className="rounded-lg"
            aria-label="Close direct share"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 rounded-full bg-secondary p-1">
            {(["receive", "send"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                className={cn(
                  "h-9 rounded-full text-xs font-semibold transition-all",
                  mode === tab
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab === "receive" ? "Receive on This Device" : "Send to Another Device"}
              </button>
            ))}
          </div>

          {mode === "receive" ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto w-fit rounded-3xl bg-white p-4 shadow-md border border-border/50">
                <QRCodeSVG
                  value={`${window.location.origin}/direct?code=${pairCode}`}
                  size={136}
                  bgColor="#ffffff"
                  fgColor="#111827"
                />
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Pair Code for This Device</p>
                <div className="flex items-center justify-center gap-2">
                  <span className="font-mono text-2xl font-extrabold tracking-[0.22em] text-blue-600">
                    {pairCode}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="rounded-full"
                    onClick={async () => {
                      await navigator.clipboard.writeText(pairCode);
                      toast.success("Pair code copied");
                    }}
                    aria-label="Copy pair code"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold",
                    peerConnected
                      ? "bg-emerald-500/15 text-emerald-600"
                      : "bg-blue-500/10 text-blue-600",
                  )}
                >
                  <Wifi className="h-3.5 w-3.5" />
                  {peerConnected ? "Peer connected!" : "Waiting for sender…"}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-xs"
                  onClick={() => setPairCode(makePairCode())}
                >
                  New Code
                </Button>
              </div>

              {incoming.length > 0 && (
                <div className="space-y-2 text-left max-h-40 overflow-y-auto">
                  {incoming.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-border/70 bg-secondary/40 p-2.5 text-xs flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium">{item.name}</span>
                      {item.file ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                      ) : (
                        <span className="font-mono text-muted-foreground">
                          {item.size ? Math.round((item.received / item.size) * 100) : 0}%
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="direct-pair-code" className="text-xs font-semibold">
                  Receiver Pair Code
                </label>
                <Input
                  id="direct-pair-code"
                  value={targetCode}
                  onChange={(e) => setTargetCode(e.target.value.toUpperCase())}
                  placeholder="Enter 6-character code (e.g. A7K9P2)"
                  maxLength={8}
                  className="h-11 rounded-2xl font-mono tracking-widest uppercase"
                />
              </div>

              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  setFiles(Array.from(e.target.files || []));
                  e.target.value = "";
                }}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border border-dashed border-blue-500/40 bg-blue-500/5 p-4 text-center hover:bg-blue-500/10 transition-colors"
              >
                <Upload className="mx-auto h-6 w-6 text-blue-600 mb-1.5" />
                <p className="text-xs font-semibold">
                  {files.length > 0
                    ? `${files.length} file(s) selected`
                    : "Choose files for direct device transfer"}
                </p>
              </button>

              {sending && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground truncate">{statusLabel}</span>
                    <span className="font-semibold text-blue-600">{progress}%</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </div>
              )}

              <Button
                type="button"
                disabled={sending || !targetCode.trim() || files.length === 0}
                onClick={() => void handleSendDirect()}
                className="w-full h-11 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold"
              >
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Sending directly…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send Directly
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
