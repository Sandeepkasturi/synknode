import React from "react";
import {
  Building2,
  Infinity as InfinityIcon,
  ScanLine,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Zap,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/BrandMark";
import { safeLocalSet } from "@/lib/safeRuntime";

export const WELCOME_STORAGE_KEY = "synknode_welcome_seen_v5";

interface WelcomeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGetStarted?: () => void;
  hasRegisteredDevice?: boolean;
}

const HIGHLIGHTS = [
  {
    icon: Building2,
    accent: "text-[#2563EB]",
    title: "Focused SRGEC Send & Receive Workflow",
    desc: "One clean workspace built around SRGEC delivery — send files immediately as a registered sender or manage incoming queues as SRGEC staff.",
  },
  {
    icon: InfinityIcon,
    accent: "text-[#10B981]",
    title: "Unlimited Files & Unlimited Size",
    desc: "Stage as many files as you need with zero per-file MB or batch GB caps, backed by concurrent multi-file uploads.",
  },
  {
    icon: ScanLine,
    accent: "text-[#2563EB]",
    title: "Smart Scan to Document",
    desc: "Open the camera scanner to detect paper/card corners accurately, perspective-crop slides, and export directly as PDF, DOCX, JPG, or PNG.",
  },
  {
    icon: UserCheck,
    accent: "text-[#10B981]",
    title: "Private Registered Usernames",
    desc: "Claim a unique sender handle with live availability checks while keeping your network IP address hidden across the platform.",
  },
  {
    icon: ShieldCheck,
    accent: "text-[#F59E0B]",
    title: "Clean Fullscreen PWA & Auto-Cleanup",
    desc: "Safety checks block dangerous executables automatically, delivered files are cleared immediately, and installs full-screen as a native-style app.",
  },
];

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  onOpenChange,
  onGetStarted,
  hasRegisteredDevice = true,
}) => {
  const closeAndRemember = () => {
    safeLocalSet(WELCOME_STORAGE_KEY, "true");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) safeLocalSet(WELCOME_STORAGE_KEY, "true");
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[540px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 overflow-hidden shadow-2xl max-h-[90svh] flex flex-col">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-5 pr-14">
          <div className="flex items-center gap-3.5">
            <BrandMark />
            <DialogHeader className="text-left space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] w-fit">
                <Sparkles className="h-3 w-3" /> What&apos;s New in SynkNode
              </div>
              <DialogTitle className="text-lg sm:text-xl font-bold text-foreground">
                Streamlined SRGEC Transfers &amp; Unlimited Uploads
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Simpler workflows, unlimited upload capacity, smart document scanning, and privacy-first profiles.
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-3">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3.5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  <Icon className={`h-4 w-4 ${item.accent}`} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[11px] text-muted-foreground flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-[#10B981]" />
            Instant SRGEC delivery · Auto-cleaned
          </span>
          <div className="flex items-center gap-2 ml-auto">
            {!hasRegisteredDevice && onGetStarted ? (
              <Button
                type="button"
                onClick={() => {
                  closeAndRemember();
                  onGetStarted();
                }}
                className="rounded-lg h-9 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                Get Started &amp; Register Username
              </Button>
            ) : (
              <Button
                type="button"
                onClick={closeAndRemember}
                className="rounded-lg h-9 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                Explore SynkNode
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
