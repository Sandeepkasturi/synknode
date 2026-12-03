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
import { useAuth } from "@/context/AuthContext";
import { usePwaInstall } from "@/lib/pwaInstall";
import { toast } from "sonner";
import { LoginDialog } from "@/components/auth/LoginDialog";
import { InstallPrompt } from "@/components/InstallPrompt";
import { Download, BarChart3, Lock, LogOut } from "lucide-react";

const Index: React.FC = () => {
  const [params] = useSearchParams();
  const view = params.get("view") || "transfer";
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
                <h1>Profile</h1>
                <p>Your registered handle, shared SRGEC data activity, and executive feedback.</p>
              </div>

              <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr] items-start">
                <ProfileDashboardSection onOpenIdentityDialog={() => setShowEditIdentity(true)} />

                <div className="space-y-4">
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

                  <ProfileFeedbackSection />
                </div>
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
