import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Laptop,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AVATAR_OPTIONS, Avatar3D } from "@/components/Avatar3D";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { safeLocalGet } from "@/lib/safeRuntime";
import type { UsernameAvailabilityResult } from "@/lib/deviceRegistry";
import { cn } from "@/lib/utils";

interface DeviceIdentityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: "onboarding" | "edit";
}

export const DeviceIdentityDialog: React.FC<DeviceIdentityDialogProps> = ({
  open,
  onOpenChange,
  mode,
}) => {
  const {
    deviceId,
    identity,
    deviceLabel,
    checkUsername,
    saveDeviceUsername,
    dismissOnboardingForSession,
  } = useDeviceIdentity();

  const isFirstTime = mode ? mode === "onboarding" : !identity;

  const [username, setUsername] = useState("");
  const [avatarId, setAvatarId] = useState("avatar-1");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [availability, setAvailability] = useState<UsernameAvailabilityResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const legacyName = safeLocalGet("sender_name") || "";
    setUsername(identity?.username || legacyName);
    setAvatarId(identity?.avatarId || "avatar-1");
    setAvailability(null);
  }, [open, identity]);

  // Debounced live availability lookup as user types
  useEffect(() => {
    if (!open) return;
    const trimmed = username.trim();
    if (!trimmed) {
      setAvailability(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setChecking(true);
      try {
        const res = await checkUsername(trimmed);
        setAvailability(res);
      } finally {
        setChecking(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [username, open, checkUsername]);

  const handleManualCheck = async () => {
    if (!username.trim()) {
      toast.error("Enter a username to check availability");
      return;
    }
    setChecking(true);
    const res = await checkUsername(username.trim());
    setAvailability(res);
    setChecking(false);

    if (res.available) {
      toast.success(`"${res.normalized}" is available!`);
    } else {
      toast.error(res.reason);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error("Please enter a unique username");
      return;
    }
    setSaving(true);
    const res = await saveDeviceUsername({ username: username.trim(), avatarId });
    setSaving(false);

    if (res.ok) {
      toast.success(
        isFirstTime
          ? `Device registered as @${username.trim()}`
          : `Username updated to @${username.trim()}`,
      );
      onOpenChange(false);
    } else {
      toast.error(res.reason || "Could not save username");
      if (res.suggestions?.length) {
        setAvailability((prev) =>
          prev
            ? { ...prev, available: false, reason: res.reason || prev.reason, suggestions: res.suggestions || [] }
            : null,
        );
      }
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !identity) {
      dismissOnboardingForSession();
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[460px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0 overflow-hidden shadow-xl">
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-5">
          <div className="flex items-center gap-4">
            <Avatar3D avatarId={avatarId} name={username || "Device"} size="lg" shape="squircle" online />
            <DialogHeader className="text-left space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider w-fit text-[#2563EB]">
                <Sparkles className="h-3 w-3" />
                {isFirstTime ? "Register Device" : "Device Handle"}
              </div>
              <DialogTitle className="text-lg font-bold text-foreground">
                {isFirstTime ? "Claim your unique username" : "Update username or avatar"}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {isFirstTime
                  ? "Claim a unique username to organize your SRGEC transfers across sessions."
                  : "Check availability among registered users and switch anytime."}
              </DialogDescription>
            </DialogHeader>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6">
          {/* Device + IP info pill */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-border/70 bg-secondary/40 p-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Laptop className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground">Device</p>
                <p className="truncate font-semibold text-foreground">{deviceLabel}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-muted-foreground">Network Privacy</p>
                <p className="truncate text-[11px] font-semibold text-foreground">IP Hidden</p>
              </div>
            </div>
          </div>

          {/* 3D Character Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">Choose 3D Character</span>
              <span className="text-[11px] text-muted-foreground font-mono">ID: {deviceId.slice(0, 11)}…</span>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map((opt) => {
                const active = avatarId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAvatarId(opt.id)}
                    className={cn(
                      "group relative flex flex-col items-center rounded-2xl p-1 transition-all",
                      active
                        ? "ring-2 ring-blue-500 bg-blue-500/10 scale-105 shadow-md"
                        : "hover:bg-secondary/70 opacity-80 hover:opacity-100",
                    )}
                    title={`Select ${opt.label}`}
                    aria-label={`Select 3D avatar ${opt.label}`}
                  >
                    <img
                      src={opt.src}
                      alt={opt.label}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Username + Availability Check */}
          <div className="space-y-2">
            <label htmlFor="device-username-input" className="text-xs font-semibold text-foreground">
              Unique Username
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="device-username-input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Choose a unique username"
                  maxLength={28}
                  className="h-11 rounded-2xl pr-9 bg-background/80"
                  autoFocus
                />
                {checking ? (
                  <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-muted-foreground" />
                ) : availability ? (
                  availability.available ? (
                    <CheckCircle2 className="absolute right-3 top-3.5 h-4 w-4 text-emerald-500" />
                  ) : (
                    <XCircle className="absolute right-3 top-3.5 h-4 w-4 text-destructive" />
                  )
                ) : null}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={handleManualCheck}
                disabled={checking || !username.trim()}
                className="h-11 rounded-2xl px-3.5 shrink-0"
              >
                <Search className="h-4 w-4 mr-1.5" />
                Check
              </Button>
            </div>

            {/* Availability feedback & clickable suggestions */}
            {availability && (
              <div
                className={cn(
                  "rounded-2xl border px-3.5 py-2.5 text-xs",
                  availability.available
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-destructive/25 bg-destructive/10 text-destructive",
                )}
              >
                <p className="font-medium flex items-center gap-1.5">
                  {availability.available ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{availability.reason}</span>
                </p>

                {!availability.available && availability.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-muted-foreground">Try available:</span>
                    {availability.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setUsername(sug)}
                        className="rounded-full bg-background/90 px-2.5 py-0.5 text-[11px] font-semibold text-foreground border border-border hover:border-blue-500 hover:text-blue-600 transition-colors"
                      >
                        @{sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {isFirstTime && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  dismissOnboardingForSession();
                  onOpenChange(false);
                }}
                className="rounded-2xl h-11"
              >
                Later
              </Button>
            )}
            <Button
              type="submit"
              disabled={saving || checking || !username.trim() || availability?.available === false}
              className="flex-1 h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Saving device…
                </>
              ) : (
                <>
                  {isFirstTime ? <UserCheck className="h-4 w-4 mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                  {isFirstTime ? "Save Device & Username" : "Update Username"}
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
