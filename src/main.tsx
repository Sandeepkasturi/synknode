import "./lib/polyfills";
import { createRoot } from "react-dom/client";
import "./lib/pwaInstall";
import App from "./App.tsx";
import "./index.css";
import { registerAppServiceWorker } from "./lib/pwa";
import { AppErrorBoundary, resetAppCacheAndReload } from "./components/AppErrorBoundary";
import { safeSessionGet, safeSessionSet } from "./lib/safeRuntime";

declare global {
  interface Window {
    __synknodeBooted?: boolean;
  }
}

window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  const key = "synknode_preload_recover";
  const last = Number(safeSessionGet(key) || "0");
  const now = Date.now();
  if (!last || now - last > 20000) {
    safeSessionSet(key, String(now));
    void resetAppCacheAndReload();
  }
});

registerAppServiceWorker();
createRoot(document.getElementById("root")!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);
window.__synknodeBooted = true;
