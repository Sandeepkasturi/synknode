import { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "@/lib/pwaInstall";
import { safeLocalGet, safeLocalSet } from "@/lib/safeRuntime";

const DISMISSED_KEY = "synknode-install-prompt-dismissed";

export function InstallPrompt() {
  const [dismissed, setDismissed] = useState(() => safeLocalGet(DISMISSED_KEY) === "true");
  const {
    canOneClickInstall,
    isInstalled,
    platform,
    instructionsOpen,
    instructions,
    triggerInstall,
  } = usePwaInstall();

  const dismiss = () => {
    safeLocalSet(DISMISSED_KEY, "true");
    setDismissed(true);
  };

  const install = async () => {
    const res = await triggerInstall();
    if (res === "accepted") {
      toast.success("SynkNode installed to your device!");
    }
  };

  if (dismissed || isInstalled) return null;

  const description =
    platform === "android"
      ? "Install SynkNode as a full-screen app for instant one-tap file transfers to SRGEC."
      : platform === "ios"
        ? "Add SynkNode to your Home Screen for full-screen access."
        : "Install SynkNode directly to your device for instant full-screen transfers.";

  return (
    <aside className="install-prompt glass-card" aria-label="Install SynkNode">
      <div className="install-prompt-icon" aria-hidden="true">
        <Smartphone />
      </div>
      <div className="install-prompt-copy">
        <p className="install-prompt-title">Install SynkNode App</p>
        <p className="install-prompt-description">{description}</p>
        {instructionsOpen && <p className="install-prompt-instructions">{instructions}</p>}
        <Button size="sm" onClick={() => void install()} className="install-prompt-action">
          <Download aria-hidden="true" />
          {canOneClickInstall
            ? "Install App"
            : platform === "ios"
              ? "Add to Home Screen"
              : "Install / Instructions"}
        </Button>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="install-prompt-close"
        aria-label="Dismiss install prompt"
        onClick={dismiss}
      >
        <X aria-hidden="true" />
      </Button>
    </aside>
  );
}
