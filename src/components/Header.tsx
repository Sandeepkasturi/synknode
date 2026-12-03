import React from "react";
import {
  ChartNoAxesColumn,
  Download,
  ListChecks,
  Moon,
  QrCode,
  ScanLine,
  Send,
  Sparkles,
  Sun,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { useScanner } from "@/context/ScannerContext";
import { usePwaInstall } from "@/lib/pwaInstall";
import { Avatar3D } from "@/components/Avatar3D";
import { BrandMark } from "@/components/BrandMark";

export const Header: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { hasAnalyticsAccess } = useAuth();
  const { identity, setOnboardingOpen } = useDeviceIdentity();
  const { openScanner } = useScanner();
  const { canOneClickInstall, isInstalled, triggerInstall } = usePwaInstall();
  const { pathname, search } = useLocation();

  const handleHeaderInstall = async () => {
    const res = await triggerInstall();
    if (res === "accepted") {
      toast.success("SynkNode app installed!");
    }
  };
  const view = new URLSearchParams(search).get("view") || "transfer";

  const nav = [
    { to: "/", label: "Transfer", icon: Send, key: "transfer" },
    { to: "/?view=activity", label: "Activity", icon: ListChecks, key: "activity" },
    {
      to: hasAnalyticsAccess ? "/dashboard" : "/?view=analytics",
      label: "Analytics",
      icon: ChartNoAxesColumn,
      key: "analytics",
    },
    { to: "/?view=settings", label: "Profile", icon: UserCircle2, key: "settings" },
  ];

  const links = (mobile = false) =>
    nav.map((item) => {
      const Icon = item.icon;
      const active =
        (item.key === "analytics" && pathname === "/dashboard") ||
        (pathname === "/" && view === item.key);
      return (
        <Button
          key={item.key}
          asChild
          variant="ghost"
          className={`${mobile ? "bottom-nav-link" : "rail-link"} ${active ? "is-active" : ""}`}
        >
          <Link to={item.to} aria-current={active ? "page" : undefined}>
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        </Button>
      );
    });

  return (
    <>
      <header className="app-header">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 min-w-0" aria-label="SynkNode home">
            <BrandMark />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold leading-tight tracking-tight truncate text-foreground">
                SynkNode
              </p>
              <p className="brand-caption truncate">
                {identity ? `@${identity.username}` : "register-device"}
              </p>
            </div>
          </Link>
        </div>

        <nav className="desktop-navigation" aria-label="Primary navigation">
          {links()}
        </nav>

        <div className="desktop-header-actions hidden md:flex items-center gap-2">
          {!isInstalled && canOneClickInstall && (
            <button
              type="button"
              onClick={() => void handleHeaderInstall()}
              className="header-action-square"
              aria-label="Install SynkNode App"
              title="Install SynkNode App (1-Click)"
            >
              <Download className="h-4 w-4 text-[#10B981]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("synknode:open-welcome"))}
            className="header-action-square"
            aria-label="What's New in SynkNode"
            title="What's New & Capabilities"
          >
            <Sparkles className="h-4 w-4 text-[#2563EB]" />
          </button>

          <button
            type="button"
            onClick={openScanner}
            className="header-action-square"
            aria-label="Scan to Document"
            title="Scan to Document"
          >
            <ScanLine className="h-4 w-4 text-[#2563EB]" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="header-action-square"
            aria-label="Toggle theme"
            title={theme === "dark" ? "Switch to Crisp Alabaster (Light)" : "Switch to Matte Obsidian (Dark)"}
          >
            {theme === "dark" ? (
              <Moon className="h-4 w-4 text-foreground" />
            ) : (
              <Sun className="h-4 w-4 text-foreground" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            className="flex items-center gap-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-1 pr-2.5 py-1 hover:bg-[var(--bg-subtle)] transition-colors"
            title="Device username & availability"
          >
            <Avatar3D
              avatarId={identity?.avatarId}
              name={identity?.username || "Device"}
              size="xs"
              online={Boolean(identity)}
            />
            <span className="font-mono text-xs font-medium max-w-[96px] truncate">
              {identity ? `@${identity.username}` : "Register"}
            </span>
          </button>
        </div>

        <div className="mobile-topbar-actions">
          {!isInstalled && canOneClickInstall && (
            <button
              type="button"
              className="header-action-square"
              aria-label="Install SynkNode App"
              onClick={() => void handleHeaderInstall()}
            >
              <Download className="h-4 w-4 text-[#10B981]" />
            </button>
          )}
          <button
            type="button"
            className="header-action-square"
            aria-label="Scan to Document"
            onClick={openScanner}
          >
            <QrCode className="h-4 w-4 text-[#2563EB]" />
          </button>
          <button
            type="button"
            className="header-action-square"
            aria-label="Toggle theme"
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setOnboardingOpen(true)}
            aria-label="Device profile & username"
            className="rounded-full"
          >
            <Avatar3D
              avatarId={identity?.avatarId}
              name={identity?.username || "Device"}
              size="xs"
              online={Boolean(identity)}
            />
          </button>
        </div>
      </header>

      <nav className="bottom-navigation" aria-label="Mobile primary navigation">
        {links(true)}
      </nav>
    </>
  );
};
