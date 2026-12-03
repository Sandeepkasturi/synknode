import { useEffect, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { ThemeProvider } from "@/context/ThemeContext";
import { Analytics } from "@vercel/analytics/react";
import { AuthProvider } from "@/context/AuthContext";
import { AppSettingsProvider } from "@/context/AppSettingsContext";
import { DeviceProvider, useDeviceIdentity } from "@/context/DeviceContext";
import { ScannerProvider } from "@/context/ScannerContext";
import { sendVisitEvent } from "@/lib/servicenow";
import { trackVisit, runExpirationSweep } from "@/lib/analytics";
import { startKeepAlive } from "@/lib/keepalive";
import { DeviceIdentityDialog } from "@/components/device/DeviceIdentityDialog";
import { PortalPeekMascots } from "@/components/PortalPeekMascots";
import { WelcomeModal, WELCOME_STORAGE_KEY } from "@/components/WelcomeModal";
import Index from "./pages/Index";
import Features from "./pages/Features";
import About from "./pages/About";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import NotFound from "./pages/NotFound";
import MySpace from "./pages/MySpace";
import Share from "./pages/Share";
import AnalyticsDashboard from "./pages/AnalyticsDashboard";

const queryClient = new QueryClient();

const GlobalOverlays: React.FC = () => {
  const { identity, loading, onboardingOpen, setOnboardingOpen } = useDeviceIdentity();
  const [welcomeOpen, setWelcomeOpen] = useState(
    () => !localStorage.getItem(WELCOME_STORAGE_KEY),
  );

  useEffect(() => {
    const onOpenWelcome = () => setWelcomeOpen(true);
    window.addEventListener("synknode:open-welcome", onOpenWelcome);
    return () => window.removeEventListener("synknode:open-welcome", onOpenWelcome);
  }, []);

  return (
    <>
      <PortalPeekMascots onOpenWelcome={() => setWelcomeOpen(true)} />
      <WelcomeModal
        open={welcomeOpen}
        onOpenChange={setWelcomeOpen}
        hasRegisteredDevice={Boolean(identity)}
        onGetStarted={() => setOnboardingOpen(true)}
      />
      <DeviceIdentityDialog
        open={!loading && onboardingOpen && !welcomeOpen}
        onOpenChange={setOnboardingOpen}
      />
    </>
  );
};

const App = () => {
  useEffect(() => {
    sendVisitEvent();
    trackVisit();
    runExpirationSweep();
    const stopKeepAlive = startKeepAlive();
    const iv = setInterval(runExpirationSweep, 15 * 60 * 1000);
    return () => {
      clearInterval(iv);
      stopKeepAlive();
    };
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <AppSettingsProvider>
          <DeviceProvider>
            <ScannerProvider>
              <QueryClientProvider client={queryClient}>
                <TooltipProvider>
                  <Toaster richColors closeButton position="top-right" />
                  <GlobalOverlays />
                  <BrowserRouter>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/features" element={<Features />} />
                      <Route path="/about" element={<About />} />
                      <Route path="/privacy" element={<Privacy />} />
                      <Route path="/terms" element={<Terms />} />
                      <Route path="/space" element={<MySpace />} />
                      <Route path="/share" element={<Share />} />
                      <Route path="/incoming-shares" element={<Share />} />
                      <Route path="/dashboard" element={<AnalyticsDashboard />} />
                      <Route path="/direct" element={<Index />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </BrowserRouter>
                  <Analytics />
                </TooltipProvider>
              </QueryClientProvider>
            </ScannerProvider>
          </DeviceProvider>
        </AppSettingsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
