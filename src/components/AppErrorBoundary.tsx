import React from "react";
import { RefreshCw, RotateCcw } from "lucide-react";

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Unregisters service workers, clears cached HTML/assets, and performs a clean reload.
 */
export async function resetAppCacheAndReload(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // Best-effort cache cleanup
  }
  window.location.replace(`${window.location.pathname}${window.location.search}`);
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message = error instanceof Error ? error.message : String(error || "Unexpected application error");
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error("SynkNode UI error caught by boundary:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg-canvas,#FAFAFA)] px-5 py-10 text-[var(--text-primary,#09090B)]"
      >
        <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline,#E4E4E7)] bg-[var(--bg-surface,#FFFFFF)] p-6 shadow-xl space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-wider text-[#2563EB] font-semibold">
              SynkNode Recovery
            </p>
            <h1 className="text-lg font-bold leading-snug">Unable to display this screen cleanly</h1>
            <p className="text-sm text-[var(--text-secondary,#52525B)]">
              A mobile script or cached version failed to load cleanly. Reload to restore SynkNode.
            </p>
          </div>

          {this.state.errorMessage && (
            <pre className="max-h-24 overflow-auto rounded-lg border border-[var(--border-hairline,#E4E4E7)] bg-[var(--bg-subtle,#F4F4F5)] p-2.5 text-[11px] font-mono text-[var(--text-secondary,#52525B)]">
              {this.state.errorMessage}
            </pre>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <RefreshCw className="h-4 w-4" />
              Reload App
            </button>
            <button
              type="button"
              onClick={() => void resetAppCacheAndReload()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--border-hairline,#E4E4E7)] bg-[var(--bg-subtle,#F4F4F5)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary,#09090B)] hover:opacity-90"
            >
              <RotateCcw className="h-4 w-4" />
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
