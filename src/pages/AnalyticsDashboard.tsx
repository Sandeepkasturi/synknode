import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/context/AuthContext";
import {
  ExecutiveAnalyticsData,
  ExecutiveFetchProgress,
  fetchExecutiveMetrics,
} from "@/lib/executiveAnalytics";
import { exportExecutiveAnalyticsPdf } from "@/lib/exportAnalyticsPdf";
import {
  ActivityTrendsSection,
} from "@/components/analytics/ActivityTrendsSection";
import { DirectionMetricsSection } from "@/components/analytics/DirectionMetricsSection";
import { EngagementRetentionSection } from "@/components/analytics/EngagementRetentionSection";
import { DatabaseLogsSection } from "@/components/analytics/DatabaseLogsSection";
import { FeedbackInboxSection } from "@/components/analytics/FeedbackInboxSection";
import { useAppSettings } from "@/context/AppSettingsContext";
import { Sparkles, Ban } from "lucide-react";

const AnalyticsDashboard: React.FC = () => {
  const { user, isLoading: authLoading, hasAnalyticsAccess, login, signOut } = useAuth();
  const { peekholeEnabled, updating: togglingPeekhole, setPeekholeEnabled } = useAppSettings();
  const [data, setData] = useState<ExecutiveAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ExecutiveFetchProgress>({
    stage: "Preparing telemetry…",
    loaded: 0,
    total: 1,
  });

  // Inline gate credentials when navigating directly to /dashboard
  const [username, setUsername] = useState("Sandeep");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchExecutiveMetrics({
        forceRefresh,
        onProgress: setProgress,
      });
      setData(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load analytics data";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasAnalyticsAccess) {
      void loadData(false);
    }
  }, [hasAnalyticsAccess, loadData]);

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      toast.error("Enter both username and password");
      return;
    }
    setSigningIn(true);
    const res = await login(username.trim(), password);
    setSigningIn(false);

    if (res.error) {
      toast.error(res.error.message || "Invalid credentials");
      return;
    }
    if (res.accessScope !== "analytics") {
      toast.error("This password opens Receiver mode only. Enter the analytics dashboard password.");
      return;
    }
    setPassword("");
    toast.success("Analytics Dashboard unlocked");
  };

  const handleExportPdf = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const filename = exportExecutiveAnalyticsPdf(data, user?.username || "Sandeep");
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExporting(false);
    }
  };

  const handleSetPeekhole = async (enabled: boolean) => {
    await setPeekholeEnabled(enabled, user?.username || "Sandeep");
    toast.success(
      enabled
        ? "Peekhole animations enabled across SynkNode."
        : "Peekhole animations disabled across SynkNode.",
    );
  };

  if (authLoading) return null;

  if (!hasAnalyticsAccess) {
    return (
      <div className="app-shell min-h-screen bg-background">
        <Header />
        <main className="app-workspace">
          <div className="mx-auto max-w-md glass-card p-6 sm:p-8 space-y-5">
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl primary-gradient text-primary-foreground flex items-center justify-center shadow-[var(--transfer-glow)]">
                <ShieldCheck className="h-7 w-7" />
              </div>
              <h1 className="text-2xl font-bold font-display">Executive Metrics Dashboard</h1>
              <p className="text-xs text-muted-foreground">
                {user
                  ? `Signed in as ${user.username} (Receiver mode). Enter the analytics profile password to view full telemetry, cohorts, and PDF export.`
                  : "Sign in with the Sandeep analytics profile to inspect 6-month telemetry, KPIs, guardrails, DAU/WAU/MAU, and cohorts."}
              </p>
            </div>

            <form onSubmit={handleDirectLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="dash-user" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Username
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="dash-user"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Sandeep"
                    className="pl-10 h-11"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dash-pw" className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Analytics Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="dash-pw"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter analytics password"
                    className="pl-10 pr-10 h-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={signingIn} className="w-full h-11 primary-gradient text-primary-foreground font-semibold">
                {signingIn ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" /> Verifying…
                  </>
                ) : (
                  <>
                    <BarChart3 className="h-4 w-4 mr-2" /> Open Metrics Dashboard
                  </>
                )}
              </Button>
            </form>

            <div className="pt-2 border-t border-border/50 text-center">
              <Button asChild variant="ghost" size="sm">
                <Link to="/?view=analytics">
                  <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Public Analytics
                </Link>
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const pctProgress = Math.min(100, Math.round((progress.loaded / Math.max(progress.total, 1)) * 100));

  return (
    <div className="app-shell min-h-screen bg-background">
      <Header />
      <main className="app-workspace space-y-6">
        {/* Top Executive Bar */}
        <div className="glass-card p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                <ShieldCheck className="w-3 h-3" /> {user?.username || "Sandeep"} · Executive Analytics
              </span>
              {data && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 text-success border border-success/20 px-2.5 py-0.5 text-[10px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                  {data.totalRecordsAnalyzed.toLocaleString()} live rows synced
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display mt-2">
              SynkNode Data &amp; Growth Dashboard
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              6-month real database telemetry · Direction KPIs, Guardrails, DAU/WAU/MAU, Retention, Churn &amp; Cohort Analysis
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData(true)}
              disabled={loading}
              className="rounded-full h-9"
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>

            <Button
              size="sm"
              onClick={handleExportPdf}
              disabled={!data || exporting}
              className="rounded-full h-9 primary-gradient text-primary-foreground shadow-[var(--transfer-glow)]"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5 mr-1.5" />
              )}
              {exporting ? "Generating PDF…" : "Export PDF"}
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => void signOut()}
              className="rounded-full h-9 text-muted-foreground"
            >
              <LogOut className="h-3.5 w-3.5 mr-1.5" />
              Sign Out
            </Button>
          </div>
        </div>

        {/* Executive Feature Toggle: Desktop Peekhole Mascots */}
        <section
          aria-label="Executive Feature Controls"
          className="surface-card p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-foreground">
                Peekhole Mascot Animation &amp; Portals
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                  peekholeEnabled
                    ? "bg-[#10B981]/15 text-[#10B981]"
                    : "bg-zinc-500/15 text-muted-foreground"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    peekholeEnabled ? "bg-[#10B981] animate-pulse" : "bg-zinc-400"
                  }`}
                />
                {peekholeEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Controls whether desktop loop portals and animated characters (Piggie, Piko, Mimi, Nori, Zed) appear across SynkNode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              disabled={togglingPeekhole || peekholeEnabled}
              onClick={() => void handleSetPeekhole(true)}
              className={`rounded-lg h-9 px-4 font-semibold ${
                peekholeEnabled
                  ? "bg-[#10B981] text-white opacity-90"
                  : "bg-[#2563EB] hover:bg-[#1D4ED8] text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Enable peekhole
            </Button>

            <Button
              type="button"
              size="sm"
              variant={peekholeEnabled ? "outline" : "secondary"}
              disabled={togglingPeekhole || !peekholeEnabled}
              onClick={() => void handleSetPeekhole(false)}
              className="rounded-lg h-9 px-4 font-semibold"
            >
              <Ban className="h-3.5 w-3.5 mr-1.5" />
              Disable peekhole
            </Button>
          </div>
        </section>

        {/* Executive Feedback Inbox */}
        <FeedbackInboxSection />

        {/* Loading Progress Banner */}
        {loading && !data && (
          <div className="glass-card p-8 max-w-xl mx-auto text-center space-y-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
            <div>
              <p className="text-sm font-semibold text-foreground">{progress.stage}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {progress.loaded > 0
                  ? `${progress.loaded.toLocaleString()} / ${progress.total.toLocaleString()} records loaded (${pctProgress}%)`
                  : "Querying Supabase tables & system heartbeat logs…"}
              </p>
            </div>
            <Progress value={pctProgress} className="h-2" />
          </div>
        )}

        {/* Error State */}
        {error && !data && !loading && (
          <div className="glass-card p-6 text-center space-y-3 border border-destructive/30">
            <p className="text-sm font-semibold text-destructive">{error}</p>
            <Button onClick={() => void loadData(true)} variant="outline" size="sm">
              Retry Loading Telemetry
            </Button>
          </div>
        )}

        {/* Complete Analytics Dashboard */}
        {data && (
          <div className="space-y-6">
            <ActivityTrendsSection data={data} />
            <DirectionMetricsSection data={data} />
            <EngagementRetentionSection data={data} />
            <DatabaseLogsSection data={data} />
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default AnalyticsDashboard;

