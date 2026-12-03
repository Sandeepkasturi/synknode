import React, { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { QueueProvider } from "@/context/QueueContext";
import { MainTabs } from "@/components/MainTabs";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { AnalyticsBar } from "@/components/AnalyticsBar";
import { SenderQueue } from "@/components/sender/SenderQueue";
import { ProfileDashboardSection } from "@/components/device/ProfileDashboardSection";
import { ProfileFeedbackSection } from "@/components/feedback/ProfileFeedbackSection";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/BrandMark";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import { usePwaInstall } from "@/lib/pwaInstall";
import { toast } from "sonner";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { InstallPrompt } from "@/components/InstallPrompt";
import { Download, Moon, Sun, Info, Sparkles, Shield, FileText, BarChart3, Lock, LogOut } from "lucide-react";

const Index: React.FC = () => {
  const [params] = useSearchParams();
  const view = params.get("view") || "transfer";
  const { theme, toggleTheme } = useTheme();
  const { user, hasAnalyticsAccess, signOut } = useAuth();
  const { canOneClickInstall, isInstalled, platform, instructions, triggerInstall } = usePwaInstall();
  const [showLogin, setShowLogin] = useState(false);
  const [showEditIdentity, setShowEditIdentity] = useState(false);

  const handleSettingsInstall = async () => {
    const res = await triggerInstall();
    if (res === "accepted") {
      toast.success("SynkNode app installed to your device!");
    } else if (res === "instructions") {
      toast.info(instructions);
    }
  };

  return (
    <QueueProvider>
      <div className="app-shell min-h-screen bg-background">
        <Header />
        <LoginDialog open={showLogin} onOpenChange={setShowLogin} />
        <DeviceIdentityDialog
          open={showEditIdentity}
          onOpenChange={setShowEditIdentity}
          mode="edit"
        />

        <main className={`app-workspace ${view === "transfer" ? "transfer-workspace" : ""}`}>
          <InstallPrompt />
          <div className={view === "transfer" ? "" : "hidden"}>
            <MainTabs />
          </div>

          {view === "activity" && (
            <>
              <div className="workspace-heading">
                <h1>Transfer Activity</h1>
                <p>Live files awaiting delivery and completed transfers to SRGEC.</p>
              </div>
              <SenderQueue searchable />
            </>
          )}

          {view === "analytics" && (
            <>
              <div className="workspace-heading flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1>Transfer Analytics</h1>
                  <p>Live platform totals and 7–90 day transfer activity.</p>
                </div>
                {hasAnalyticsAccess ? (
                  <Button
                    asChild
                    className="rounded-full primary-gradient text-primary-foreground shadow-[var(--transfer-glow)]"
                  >
                    <Link to="/dashboard">
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Executive Metrics Dashboard
                    </Link>
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setShowLogin(true)} className="rounded-full">
                    <Lock className="h-4 w-4 mr-2 text-primary" />
                    Executive Dashboard Login
                  </Button>
                )}
              </div>
              <AnalyticsBar />
            </>
          )}

          {view === "settings" && (
            <>
              <div className="workspace-heading">
                <h1>Profile &amp; Settings</h1>
                <p>Manage your registered username, real SRGEC send activity, appearance, and feedback.</p>
              </div>

              <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] items-start">
                <ProfileDashboardSection onOpenIdentityDialog={() => setShowEditIdentity(true)} />

                <div className="space-y-3">
                  <div className="settings-row">
                    <span className="flex items-center gap-3 text-sm font-medium">
                      {theme === "dark" ? (
                        <Moon className="h-4 w-4 text-primary" />
                      ) : (
                        <Sun className="h-4 w-4 text-primary" />
                      )}
                      Appearance
                    </span>
                    <Button variant="outline" onClick={toggleTheme} className="rounded-full h-9">
                      {theme === "dark" ? "Dark theme" : "Light theme"}
                    </Button>
                  </div>

                  {!isInstalled && (
                    <div className="settings-row flex-wrap gap-3">
                      <span className="flex items-center gap-3 text-sm font-medium">
                        <Download className="h-4 w-4 text-[#10B981]" />
                        <span>
                          SynkNode App (PWA)
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            {canOneClickInstall
                              ? "Ready for 1-click full-screen installation"
                              : platform === "ios"
                                ? "Use Safari Share → Add to Home Screen"
                                : "Install as a standalone full-screen app"}
                          </span>
                        </span>
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleSettingsInstall()}
                        className="rounded-full h-9 bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
                      >
                        <Download className="h-3.5 w-3.5 mr-1.5" />
                        {canOneClickInstall ? "Install App" : "How to Install"}
                      </Button>
                    </div>
                  )}

                  <div className="settings-row flex-wrap gap-3">
                    <span className="flex items-center gap-3 text-sm font-medium">
                      <BarChart3 className="h-4 w-4 text-primary" />
                      <span>
                        Executive Analytics &amp; Access
                        {user && (
                          <span className="block text-[11px] font-normal text-muted-foreground">
                            Signed in as {user.username} ({hasAnalyticsAccess ? "Analytics Admin" : "Receiver"})
                          </span>
                        )}
                      </span>
                    </span>
                    <div className="flex items-center gap-2">
                      {hasAnalyticsAccess ? (
                        <Button asChild size="sm" className="rounded-full primary-gradient text-primary-foreground">
                          <Link to="/dashboard">Open Dashboard</Link>
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowLogin(true)}
                          className="rounded-full h-9"
                        >
                          {user ? "Analytics Login" : "Sign in"}
                        </Button>
                      )}
                      {user && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => signOut()}
                          className="rounded-full h-9 text-muted-foreground"
                        >
                          <LogOut className="h-3.5 w-3.5 mr-1" /> Sign out
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { to: "/features", label: "Features", icon: Sparkles },
                      { to: "/about", label: "About", icon: Info },
                      { to: "/privacy", label: "Privacy", icon: Shield },
                      { to: "/terms", label: "Terms", icon: FileText },
                    ].map(({ to, label, icon: Icon }) => (
                      <Button
                        asChild
                        key={to}
                        variant="ghost"
                        className="settings-row justify-between h-auto font-medium hover:bg-primary/5"
                      >
                        <Link to={to} className="flex items-center justify-between w-full">
                          <span className="flex items-center gap-3">
                            <Icon className="h-4 w-4 text-primary" />
                            {label}
                          </span>
                          <span className="text-muted-foreground">›</span>
                        </Link>
                      </Button>
                    ))}
                  </div>

                  <div className="glass-card p-5 flex items-center gap-4">
                    <BrandMark animated={false} />
                    <div>
                      <p className="text-sm font-semibold">SynkNode</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Secure, instant file transfer — built by{" "}
                        <span className="text-primary font-medium">Sandeep Kasturi</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <ProfileFeedbackSection />
              </div>
            </>
          )}
        </main>
        <Footer />
      </div>
    </QueueProvider>
  );
};

export default Index;
