import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  ADMIN_CONTROLS_CHANNEL,
  fetchPeekholeSetting,
  parsePeekholeFlag,
  PEEKHOLE_CHANGE_EVENT,
  PEEKHOLE_SETTING_KEY,
  PEEKHOLE_STORAGE_KEY,
  persistPeekholeSetting,
  readStoredPeekholeEnabled,
  writeStoredPeekholeEnabled,
} from "@/lib/appSettings";

interface AppSettingsContextValue {
  peekholeEnabled: boolean;
  remoteSynced: boolean;
  updating: boolean;
  setPeekholeEnabled: (enabled: boolean, updatedBy?: string) => Promise<{ remoteSynced: boolean }>;
  refreshSettings: () => Promise<void>;
}

const AppSettingsContext = createContext<AppSettingsContextValue | undefined>(undefined);

export const AppSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [peekholeEnabled, setPeekholeState] = useState<boolean>(() =>
    readStoredPeekholeEnabled(true),
  );
  const [remoteSynced, setRemoteSynced] = useState<boolean>(false);
  const [updating, setUpdating] = useState<boolean>(false);

  const refreshSettings = useCallback(async () => {
    const res = await fetchPeekholeSetting();
    setPeekholeState(res.enabled);
    setRemoteSynced(res.remoteSynced);
  }, []);

  useEffect(() => {
    void refreshSettings();

    const onCustomEvent = (evt: Event) => {
      const detail = (evt as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setPeekholeState(detail.enabled);
      }
    };
    window.addEventListener(PEEKHOLE_CHANGE_EVENT, onCustomEvent);

    const onStorage = (evt: StorageEvent) => {
      if (evt.key === PEEKHOLE_STORAGE_KEY && evt.newValue !== null) {
        setPeekholeState(parsePeekholeFlag(evt.newValue, true));
      }
    };
    window.addEventListener("storage", onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel(ADMIN_CONTROLS_CHANNEL);
        bc.onmessage = (msg) => {
          if (msg.data?.type === "peekhole_toggle" && typeof msg.data.enabled === "boolean") {
            setPeekholeState(msg.data.enabled);
            try {
              localStorage.setItem(PEEKHOLE_STORAGE_KEY, msg.data.enabled ? "true" : "false");
            } catch {
              // ignore
            }
          }
        };
      } catch {
        bc = null;
      }
    }

    // Subscribe to both DB table updates & live Supabase broadcast control channel
    const channel = supabase
      .channel(`${ADMIN_CONTROLS_CHANNEL}-listener`)
      .on("broadcast", { event: "peekhole_toggle" }, (payload) => {
        const next = payload.payload?.enabled;
        if (typeof next === "boolean") {
          setPeekholeState(next);
          writeStoredPeekholeEnabled(next);
        }
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_settings",
          filter: `key=eq.${PEEKHOLE_SETTING_KEY}`,
        },
        (payload) => {
          const row = payload.new as { value?: unknown } | undefined;
          if (row && row.value !== undefined) {
            const next = parsePeekholeFlag(row.value, true);
            setPeekholeState(next);
            writeStoredPeekholeEnabled(next);
          }
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener(PEEKHOLE_CHANGE_EVENT, onCustomEvent);
      window.removeEventListener("storage", onStorage);
      bc?.close();
      void supabase.removeChannel(channel);
    };
  }, [refreshSettings]);

  const setPeekholeEnabled = useCallback(async (enabled: boolean, updatedBy = "Sandeep") => {
    setUpdating(true);
    setPeekholeState(enabled);
    const res = await persistPeekholeSetting(enabled, updatedBy);
    setRemoteSynced(res.remoteSynced);
    setUpdating(false);
    return { remoteSynced: res.remoteSynced };
  }, []);

  return (
    <AppSettingsContext.Provider
      value={{
        peekholeEnabled,
        remoteSynced,
        updating,
        setPeekholeEnabled,
        refreshSettings,
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
};

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    return {
      peekholeEnabled: true,
      remoteSynced: false,
      updating: false,
      setPeekholeEnabled: async () => ({ remoteSynced: false }),
      refreshSettings: async () => {},
    };
  }
  return ctx;
}
