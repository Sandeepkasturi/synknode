import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  FolderOpen,
  Globe,
  Laptop,
  Radio,
  ScanLine,
  UserPlus,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Avatar3D } from "@/components/Avatar3D";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { DirectShareDialog } from "@/components/device/DirectShareDialog";
import { SenderForm } from "./sender/SenderForm";
import { ReceiverPanel } from "./receiver/ReceiverPanel";
import { SenderQueue } from "./sender/SenderQueue";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { cn } from "@/lib/utils";

export const MainTabs: React.FC = () => {
  const [params, setSearchParams] = useSearchParams();
  const roomFromUrl = params.get("room");
  const directionParam = params.get("direction");
  const [direction, setDirection] = useState<"send" | "receive">(() =>
    roomFromUrl || directionParam === "receive" ? "receive" : "send",
  );
  const [directOpen, setDirectOpen] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const [panelHighlight, setPanelHighlight] = useState(false);
  const workspacePanelRef = useRef<HTMLDivElement | null>(null);

  const { identity, registeredDevices, ipAddress } = useDeviceIdentity();
  const { openScanner } = useScanner();

  const navigateToDirection = (nextDir: "send" | "receive") => {
    setDirection(nextDir);
    const nextParams = new URLSearchParams(params);
    nextParams.set("view", "transfer");
    nextParams.set("direction", nextDir);
    setSearchParams(nextParams, { replace: true });
    setPanelHighlight(true);
    window.setTimeout(() => setPanelHighlight(false), 900);
    window.requestAnimationFrame(() => {
      workspacePanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  useEffect(() => {
    if (roomFromUrl || directionParam === "receive") {
      setDirection("receive");
    } else if (directionParam === "send") {
      setDirection("send");
    }
    if (params.get("code") || params.get("mode") === "send") {
      setDirectOpen(true);
    }
  }, [params, roomFromUrl, directionParam]);

  const otherUsers = registeredDevices.filter(
    (d) => !identity || d.username.toLowerCase() !== identity.username.toLowerCase(),
  );

  return (
    <div className="space-y-5 min-w-0">
      <DirectShareDialog open={directOpen} onOpenChange={setDirectOpen} />
      <DeviceIdentityDialog
        open={identityOpen}
        onOpenChange={setIdentityOpen}
        mode={identity ? "edit" : "onboarding"}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-5 items-start">
        {/* Left Column: Mode Switcher, Quick Tools, Nearby/Active Peers Radar */}
        <div className="space-y-4 min-w-0">
          {/* Restored Vivid Electric Blue Send & Magenta Receive Hero Cards */}
          <div className="grid grid-cols-2 gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => navigateToDirection("send")}
              className={cn(
                "hero-send-card relative overflow-hidden rounded-[22px] p-4 sm:p-5 text-center text-white transition-all min-w-0 hover:-translate-y-0.5 active:scale-[0.98]",
                direction === "send"
                  ? "ring-4 ring-blue-500/25"
                  : "opacity-85 hover:opacity-100",
              )}
            >
              <span className="pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full bg-white/15 blur-sm" />
              <span className="pointer-events-none absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-sky-300/20" />
              <div className="relative flex flex-col items-center gap-2.5 py-1">
                <span className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white text-[#2563EB] shadow-md">
                  <ArrowUp className="h-5 w-5 stroke-[2.5]" />
                </span>
                <div>
                  <p className="text-sm sm:text-base font-bold leading-tight">Send File</p>
                  <p className="mt-0.5 font-mono text-[10px] text-white/85">P2P 5GB · SRGEC</p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigateToDirection("receive")}
              className={cn(
                "hero-receive-card relative overflow-hidden rounded-[22px] p-4 sm:p-5 text-center text-white transition-all min-w-0 hover:-translate-y-0.5 active:scale-[0.98]",
                direction === "receive"
                  ? "ring-4 ring-pink-500/25"
                  : "opacity-85 hover:opacity-100",
              )}
            >
              <span className="pointer-events-none absolute -right-5 -top-5 h-24 w-24 rounded-full bg-white/15 blur-sm" />
              <span className="pointer-events-none absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-pink-200/20" />
              <div className="relative flex flex-col items-center gap-2.5 py-1">
                <span className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-white text-[#E11D97] shadow-md">
                  <ArrowDown className="h-5 w-5 stroke-[2.5]" />
                </span>
                <div>
                  <p className="text-sm sm:text-base font-bold leading-tight">Receive File</p>
                  <p className="mt-0.5 font-mono text-[10px] text-white/90 inline-flex items-center gap-1 justify-center">
                    <span className="p2p-dot" /> Room &amp; SRGEC
                  </p>
                </div>
              </div>
            </button>
          </div>

          {/* Quick Utility Actions */}
          <div className="grid grid-cols-2 gap-2.5 min-w-0">
            <button
              type="button"
              onClick={openScanner}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-foreground hover:bg-[var(--bg-subtle)] transition-colors min-w-0"
            >
              <ScanLine className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span className="truncate">Scan to Document</span>
            </button>

            <button
              type="button"
              onClick={() => setDirectOpen(true)}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-foreground hover:bg-[var(--bg-subtle)] transition-colors min-w-0"
            >
              <Laptop className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span className="truncate">Quick Pair Code</span>
            </button>

            <Link
              to="/space"
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-foreground hover:bg-[var(--bg-subtle)] transition-colors min-w-0"
            >
              <FolderOpen className="h-4 w-4 text-[#2563EB] shrink-0" />
              <span className="truncate">My Space (Local)</span>
            </Link>

            <Link
              to="/share"
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-semibold text-foreground hover:bg-[var(--bg-subtle)] transition-colors min-w-0"
            >
              <Globe className="h-4 w-4 text-[#10B981] shrink-0" />
              <span className="truncate">Share Inbox</span>
            </Link>
          </div>

          {/* Clean Scannable Nearby / Active Devices Radar (Replaces bulky avatar strip) */}
          <div className="surface-card p-4 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <Radio className="h-4 w-4 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-foreground truncate">Active Network Radar</h2>
                  <p className="font-mono text-[10.5px] text-muted-foreground truncate">
                    {identity ? `@${identity.username} · ${ipAddress}` : "Register device handle"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIdentityOpen(true)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:border-[#2563EB] transition-colors"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#2563EB]" />
                {identity ? "Switch" : "Register"}
              </button>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              {/* Current Device Row */}
              <button
                type="button"
                onClick={() => setIdentityOpen(true)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="p2p-dot" />
                  <Avatar3D
                    avatarId={identity?.avatarId}
                    name={identity?.username || "Device"}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {identity ? `@${identity.username}` : "Unregistered Device"}
                    </p>
                    <p className="font-mono text-[10px] text-muted-foreground truncate">
                      {ipAddress}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[10px] font-semibold text-[#10B981] shrink-0">
                  THIS DEVICE
                </span>
              </button>

              {otherUsers.length === 0 ? (
                <div className="px-3 py-4 text-center text-[11px] text-muted-foreground">
                  No other database peers observed yet.
                </div>
              ) : (
                otherUsers.slice(0, 6).map((dev) => (
                  <div
                    key={dev.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[var(--bg-surface)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="p2p-dot" />
                      <Avatar3D avatarId={dev.avatarId} name={dev.username} size="xs" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {dev.username}
                        </p>
                        <p className="font-mono text-[10px] text-muted-foreground truncate">
                          {dev.ipAddress || dev.deviceLabel || "Database peer"}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10.5px] text-muted-foreground shrink-0">
                      {dev.transferCount ? `${dev.transferCount} files` : "READY"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Workspace Column */}
        <div
          id="transfer-workspace-panel"
          ref={workspacePanelRef}
          className="space-y-4 min-w-0 scroll-mt-20"
        >
          <div
            className={cn(
              "surface-card p-4 sm:p-6 min-w-0 overflow-hidden transition-all duration-300",
              panelHighlight && "ring-2 ring-[#2563EB]/60",
            )}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {direction === "send" ? "Send Files" : "Receive Files"}
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {direction === "send"
                    ? "Stream up to 5.0 GB / file P2P directly or drop to the SRGEC queue."
                    : "Join a P2P room with direct-to-disk streaming or open the SRGEC queue."}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-foreground">
                <span className="p2p-dot" />
                {direction === "send" ? "TX READY" : "RX READY"}
              </span>
            </div>

            {direction === "send" ? <SenderForm /> : <ReceiverPanel />}
          </div>

          {/* Latest Activities */}
          <div className="surface-card p-4 sm:p-5 space-y-3 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">Latest activities</h2>
              <Link
                to="/?view=activity"
                className="text-xs font-semibold text-[#2563EB] hover:underline"
              >
                See all
              </Link>
            </div>
            <SenderQueue limit={3} />
          </div>
        </div>
      </div>
    </div>
  );
};
