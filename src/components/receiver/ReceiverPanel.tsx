import React, { useState } from "react";
import { useReceiverPeer } from "@/hooks/useReceiverPeer";
import { LiveQueue } from "./LiveQueue";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Copy,
  Lock,
  LogIn,
  Power,
  Radio,
  Settings,
  Share2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useQueue } from "@/context/QueueContext";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { ManageReceiversDialog } from "@/components/auth/ManageReceiversDialog";

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const ReceiverPanel: React.FC = () => {
  const { isReceiver, startReceiver, stopReceiver, receiverCode } = useReceiverPeer();
  const { queue } = useQueue();
  const bytes = queue.reduce((s, e) => s + e.files.reduce((n, f) => n + f.size, 0), 0);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText("SRGEC");
      toast.success("SRGEC receiver code copied");
    } catch {
      toast.error("Unable to copy code");
    }
  };

  const shareCode = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "SynkNode · SRGEC",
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

  return (
    <div className="space-y-4">
      <LoginDialog open={showLogin} onOpenChange={setShowLogin} />
      <ManageReceiversDialog open={showManageReceivers} onOpenChange={setShowManageReceivers} />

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
            <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#2563EB]" />
              {isReceiver ? "SRGEC Receiver Live" : "SRGEC Receiver Inactive"}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {isReceiver
                ? `Room Code: ${receiverCode}`
                : user
                  ? "Start SRGEC receiver mode to inspect and download incoming files"
                  : "Authorized SRGEC staff sign-in required"}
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
                {user ? "Start SRGEC Room" : "Staff Login"}
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="receiver-code-panel">
        <div>
          <p className="text-xs text-muted-foreground">SRGEC receiver code</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="receiver-code">SRGEC</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={copyCode}
              aria-label="Copy SRGEC receiver code"
              title="Copy code"
              className="rounded-lg"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            All senders deliver directly to SRGEC.
          </p>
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
            <strong>{formatSize(bytes)}</strong>
            <p>Total size</p>
          </div>
        </div>
      )}

      <div className="border-t border-[var(--border-hairline)] pt-4">
        <LiveQueue />
      </div>
    </div>
  );
};
