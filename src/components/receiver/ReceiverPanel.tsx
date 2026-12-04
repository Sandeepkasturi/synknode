import React, { useState } from "react";
import { useReceiverPeer } from "@/hooks/useReceiverPeer";
import { LiveQueue } from "./LiveQueue";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Copy,
  Lock,
  LogIn,
  LogOut,
  Power,
  Radio,
  Settings,
  Share2,
  Wifi,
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

      {!isReceiver ? (
        /* Uniform Design matching Send (Dropzone) View */
        <div className="space-y-3.5">
          {/* Compact 1-Row SRGEC Code & Staff Status Bar (matches Send username strip height) */}
          <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3.5 h-11 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span className="text-xs font-medium text-muted-foreground truncate">
                {user ? `Staff: @${user.username}` : "Receiver Code:"}
              </span>
              {!user && (
                <span className="font-mono text-xs font-bold text-[#2563EB]">SRGEC</span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isPrimaryAdmin && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowManageReceivers(true)}
                  className="h-8 px-2.5 text-xs text-[#2563EB] rounded-lg"
                >
                  <Settings className="h-3.5 w-3.5 mr-1" />
                  Manage
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={copyCode}
                className="h-8 px-2.5 text-xs text-foreground rounded-lg"
                title="Copy SRGEC code"
              >
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copy
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={shareCode}
                className="h-8 px-2.5 text-xs text-foreground rounded-lg hidden sm:inline-flex"
                title="Share link"
              >
                <Share2 className="h-3.5 w-3.5 mr-1" />
                Share
              </Button>
              {user && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => signOut()}
                  className="h-8 px-2.5 text-xs text-muted-foreground rounded-lg"
                >
                  <LogOut className="h-3.5 w-3.5 sm:mr-1" />
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              )}
            </div>
          </div>

          {/* Center Uniform Framed Staff Login / Room Zone (matches Send Dropzone visual box) */}
          <div
            onClick={handleStartReceiver}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleStartReceiver();
              }
            }}
            className="file-dropzone py-9 sm:py-11 transition-all"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E11D97]/10 text-[#E11D97]">
              {user ? <Radio className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
            </div>
            <p className="text-sm sm:text-base font-bold text-foreground">
              {user ? "Start SRGEC Receiver Room" : "SRGEC Staff Login"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {user
                ? "Room ready · Activate live queue to preview & deliver files"
                : "Sign in with authorized staff credentials to receive files"}
            </p>
          </div>

          {/* Uniform Full-Width Primary CTA (matches Send CTA button) */}
          <Button
            type="button"
            onClick={handleStartReceiver}
            className="w-full h-12 rounded-xl text-sm font-bold bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-sm transition-all"
          >
            {user ? (
              <>
                <Radio className="h-4 w-4 mr-2" />
                Start SRGEC Room
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4 mr-2" />
                Staff Login to Receive
              </>
            )}
          </Button>
        </div>
      ) : (
        /* Live Active Receiver Queue State */
        <>
          <div className="flex flex-wrap gap-3 items-center justify-between p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-[#10B981]/15 text-[#10B981]">
                <Wifi className="h-4 w-4" />
              </div>
              <div>
                <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
                  SRGEC Receiver Live
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  Room Code: {receiverCode}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={copyCode} className="rounded-lg h-8 text-xs">
                <Copy className="h-3.5 w-3.5 mr-1" />
                Copy
              </Button>
              <Button variant="outline" size="sm" onClick={shareCode} className="rounded-lg h-8 text-xs">
                <Share2 className="h-3.5 w-3.5 mr-1" />
                Share
              </Button>
              {isPrimaryAdmin && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowManageReceivers(true)}
                  className="text-xs text-[#2563EB] rounded-lg h-8"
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
                  className="text-xs text-muted-foreground rounded-lg h-8"
                >
                  Sign Out
                </Button>
              )}
              <Button
                onClick={stopReceiver}
                variant="destructive"
                size="sm"
                className="rounded-lg h-8 text-xs"
              >
                <Power className="h-3.5 w-3.5 mr-1" /> Stop
              </Button>
            </div>
          </div>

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

          <div className="border-t border-[var(--border-hairline)] pt-4">
            <LiveQueue />
          </div>
        </>
      )}
    </div>
  );
};
