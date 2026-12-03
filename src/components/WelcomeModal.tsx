import React from "react";
import {
  FolderLock,
  Radio,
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

export const WELCOME_STORAGE_KEY = "synknode_welcome_seen_v4";

interface WelcomeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGetStarted?: () => void;
  hasRegisteredDevice?: boolean;
}

const HIGHLIGHTS = [
  {
    icon: Radio,
    accent: "text-[#10B981]",
    title: "4-Channel Direct P2P (Up to 5 GB / File)",
    desc: "Stream 100+ files directly browser-to-browser with direct-to-disk folder saving (showDirectoryPicker), zero server byte storage, and URL #hash E2EE keys.",
  },
  {
    icon: ScanLine,
    accent: "text-[#2563EB]",
    title: "Smart Scan to Document",
    desc: "Tap the QR/Scan icon to capture cards, notes, or documents with live edge outlining, corner alignment, multi-slide deck, and export to PDF, DOCX, JPG, or PNG.",
  },
  {
    icon: FolderLock,
    accent: "text-[#2563EB]",
    title: "Local My Space (2 GB On-Device)",
    desc: "Keep private files inside your own browser storage (IndexedDB) with zero cloud uploads until you choose to send them to SRGEC or a P2P room.",
  },
  {
    icon: UserCheck,
    accent: "text-[#10B981]",
    title: "Unique Device Handle & Live Radar",
    desc: "Register your device with a unique username and IP profile, check handle availability in real time, and view live active network peers.",
  },
  {
    icon: ShieldCheck,
    accent: "text-[#F59E0B]",
    title: "Industrial Precision + Portal Mascots",
    desc: "Crisp Alabaster & Matte Obsidian modes with high-contrast Electric Blue Send & Magenta Receive cards, plus playful portal loop characters.",
  },
];

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  open,
  onOpenChange,
  onGetStarted,
  hasRegisteredDevice = true,
}) => {
  const closeAndRemember = () => {
    localStorage.setItem(WELCOME_STORAGE_KEY, "true");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) localStorage.setItem(WELCOME_STORAGE_KEY, "true");
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-[540px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 overflow-hidden shadow-2xl max-h-[90svh] flex flex-col">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-5">
          <div className="flex items-center gap-3.5">
            <BrandMark />
            <DialogHeader className="text-left space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] w-fit">
                <Sparkles className="h-3 w-3" /> What&apos;s New in SynkNode
              </div>
              <DialogTitle className="text-lg sm:text-xl font-bold text-foreground">
                Faster P2P Streaming, Smart Scanning &amp; Local Vault
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Here is everything upgraded across SynkNode to keep your transfers fast, organized, and private.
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
            Zero file bytes stored on P2P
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
