import { useCallback, useEffect, useState } from "react";

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredInstallPrompt: InstallPromptEvent | null = null;
const installListeners = new Set<(event: InstallPromptEvent | null) => void>();

export function detectInstallPlatform(): "ios" | "android" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export function isAppInstalledStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

// Register earliest possible global listener so browser beforeinstallprompt is never missed
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as InstallPromptEvent;
    installListeners.forEach((fn) => fn(deferredInstallPrompt));
  });
}

export function getInstallInstructions(platform: "ios" | "android" | "desktop"): string {
  if (platform === "ios") {
    return "In Safari, tap the Share button at the bottom and choose Add to Home Screen.";
  }
  if (platform === "android") {
    return "Open your browser menu (⋮) and tap Install app or Add to Home screen.";
  }
  return "Click the Install icon in your browser's address bar or choose Install SynkNode from the browser menu.";
}

export function usePwaInstall() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(deferredInstallPrompt);
  const [installed, setInstalled] = useState<boolean>(() => isAppInstalledStandalone());
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const platform = detectInstallPlatform();

  useEffect(() => {
    const onPrompt = (ev: InstallPromptEvent | null) => setInstallEvent(ev);
    const onInstalled = () => {
      deferredInstallPrompt = null;
      setInstallEvent(null);
      setInstalled(true);
    };
    installListeners.add(onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      installListeners.delete(onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<"accepted" | "dismissed" | "instructions"> => {
    const activeEvent = installEvent || deferredInstallPrompt;
    if (!activeEvent) {
      setInstructionsOpen((prev) => !prev);
      return "instructions";
    }
    try {
      await activeEvent.prompt();
      const choice = await activeEvent.userChoice;
      deferredInstallPrompt = null;
      setInstallEvent(null);
      if (choice?.outcome === "accepted") {
        setInstalled(true);
        return "accepted";
      }
      return "dismissed";
    } catch {
      setInstructionsOpen(true);
      return "instructions";
    }
  }, [installEvent]);

  return {
    canOneClickInstall: Boolean(installEvent || deferredInstallPrompt),
    isInstalled: installed,
    platform,
    instructionsOpen,
    setInstructionsOpen,
    instructions: getInstallInstructions(platform),
    triggerInstall,
  };
}
