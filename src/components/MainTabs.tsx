import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Building2,
  Laptop,
  ScanLine,
  UserPlus,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Avatar3D } from "@/components/Avatar3D";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { SenderForm } from "./sender/SenderForm";
import { ReceiverPanel } from "./receiver/ReceiverPanel";
import { SenderQueue } from "./sender/SenderQueue";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { cn } from "@/lib/utils";

export const MainTabs: React.FC = () => {
  const [params, setSearchParams] = useSearchParams();
  const directionParam = params.get("direction");
  const [direction, setDirection] = useState<"send" | "receive">(() =>
    directionParam === "receive" ? "receive" : "send",
  );
  const [identityOpen, setIdentityOpen] = useState(false);
  const [panelHighlight, setPanelHighlight] = useState(false);
  const workspacePanelRef = useRef<HTMLDivElement | null>(null);

  const { identity, deviceLabel } = useDeviceIdentity();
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
    if (directionParam === "receive") {
      setDirection("receive");
    } else if (directionParam === "send") {
      setDirection("send");
    }
  }, [directionParam]);

  return (
    <div className="space-y-5 min-w-0">
      <DeviceIdentityDialog
        open={identityOpen}
        onOpenChange={setIdentityOpen}
        mode={identity ? "edit" : "onboarding"}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Top-Left Block (Mobile first, Desktop col 1): Send / Receive Switcher, Scan to Document, Device Identity */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Electric Blue Send & Magenta Receive Hero Cards */}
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
                  <p className="mt-0.5 font-mono text-[10px] text-white/90">
                    To SRGEC · Unlimited
                  </p>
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
                    <span className="p2p-dot" /> SRGEC Room
                  </p>
                </div>
              </div>
            </button>
          </div>

          {/* Dedicated Scan to Document Action Card */}
          <button
            type="button"
            onClick={openScanner}
            className="w-full group surface-card p-4 flex items-center justify-between gap-3.5 text-left hover:border-[#2563EB] transition-all"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/10 text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white transition-colors">
                <ScanLine className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-foreground">Scan to Document</p>
                  <span className="hidden sm:inline-flex rounded-md bg-[#2563EB]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#2563EB] shrink-0">
                    SMART CROP
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                  Auto-align cards &amp; pages to PDF, DOCX, JPG, or PNG
                </p>
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-foreground group-hover:border-[#2563EB] group-hover:text-[#2563EB] transition-colors">
              Open <ArrowRight className="h-3 w-3" />
            </span>
          </button>

          {/* Compact Device Identity Strip (IP hidden, no radar) */}
          <div className="surface-card p-3.5 flex items-center justify-between gap-3 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar3D
                avatarId={identity?.avatarId}
                name={identity?.username || "Device"}
                size="sm"
                online={Boolean(identity)}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">
                  {identity ? `@${identity.username}` : "Unregistered Device"}
                </p>
                <p className="text-[10.5px] text-muted-foreground flex items-center gap-1 truncate">
                  <Laptop className="h-3 w-3 shrink-0" />
                  <span className="truncate">{deviceLabel}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIdentityOpen(true)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[11px] font-semibold text-foreground hover:border-[#2563EB] transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#2563EB]" />
              {identity ? "Switch" : "Register"}
            </button>
          </div>
        </div>

        {/* Main Workspace Panel (Mobile 2nd, Desktop col 2 spanning both rows) */}
        <div
          id="transfer-workspace-panel"
          ref={workspacePanelRef}
          className="lg:col-span-7 lg:row-span-2 min-w-0 scroll-mt-20"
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
                  {direction === "send" ? "Send Files to SRGEC" : "Receive Files (SRGEC)"}
                </h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {direction === "send"
                    ? "Drop unlimited files of unlimited size or scan physical documents straight to SRGEC."
                    : "Start the SRGEC staff receiver room to inspect and deliver incoming files."}
                </p>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase text-foreground">
                <Building2 className="h-3 w-3 text-[#2563EB]" />
                SRGEC · {direction === "send" ? "SEND" : "RECEIVE"}
              </span>
            </div>

            {direction === "send" ? <SenderForm /> : <ReceiverPanel />}
          </div>
        </div>

        {/* Bottom-Left Block (Mobile 3rd, Desktop col 1 below identity): Latest Activities */}
        <div className="lg:col-span-5 min-w-0">
          <div className="surface-card p-4 sm:p-5 space-y-3 min-w-0 overflow-hidden">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">Latest SRGEC activities</h2>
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
