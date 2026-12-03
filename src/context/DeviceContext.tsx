import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  checkUsernameAvailability,
  detectDeviceIpAddress,
  detectDeviceLabel,
  getOrCreateDeviceId,
  listRegisteredDevices,
  persistDeviceIdentityLocally,
  readStoredDeviceIdentity,
  registerDeviceIdentity,
  type DeviceIdentity,
  type RegisteredDeviceSummary,
  type UsernameAvailabilityResult,
} from "@/lib/deviceRegistry";

interface DeviceContextType {
  deviceId: string;
  identity: DeviceIdentity | null;
  ipAddress: string;
  deviceLabel: string;
  loading: boolean;
  needsOnboarding: boolean;
  onboardingOpen: boolean;
  setOnboardingOpen: (open: boolean) => void;
  dismissOnboardingForSession: () => void;
  registeredDevices: RegisteredDeviceSummary[];
  refreshRegisteredDevices: () => Promise<void>;
  checkUsername: (candidate: string) => Promise<UsernameAvailabilityResult>;
  saveDeviceUsername: (params: { username: string; avatarId?: string }) => Promise<{
    ok: boolean;
    reason?: string;
    suggestions?: string[];
  }>;
}

const DeviceContext = createContext<DeviceContextType | undefined>(undefined);
const SESSION_DISMISS_KEY = "synknode_onboarding_dismissed_v1";

export const DeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [deviceId] = useState<string>(() => getOrCreateDeviceId());
  const [identity, setIdentity] = useState<DeviceIdentity | null>(null);
  const [ipAddress, setIpAddress] = useState<string>("Detecting…");
  const [deviceLabel] = useState<string>(() => detectDeviceLabel());
  const [loading, setLoading] = useState(true);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [registeredDevices, setRegisteredDevices] = useState<RegisteredDeviceSummary[]>([]);

  const refreshRegisteredDevices = useCallback(async () => {
    const list = await listRegisteredDevices(18);
    setRegisteredDevices(list);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const [stored, detectedIp] = await Promise.all([
        readStoredDeviceIdentity(),
        detectDeviceIpAddress(),
      ]);

      if (cancelled) return;
      setIpAddress(detectedIp);

      if (stored) {
        setIdentity(stored);
        // Refresh IP & last_seen_at in background if IP changed or never synced
        if (stored.ipAddress !== detectedIp || !stored.syncedToDb) {
          const updated: DeviceIdentity = { ...stored, ipAddress: detectedIp, deviceLabel };
          setIdentity(updated);
          void persistDeviceIdentityLocally(updated);
          void registerDeviceIdentity({
            username: stored.username,
            avatarId: stored.avatarId,
            ipAddress: detectedIp,
            deviceId: stored.deviceId,
          }).then((res) => {
            if (!cancelled && res.ok && res.identity) {
              setIdentity(res.identity);
              void refreshRegisteredDevices();
            }
          });
        }
      } else {
        // First time (or returning legacy user without registered device entry) — prompt to claim unique username
        if (!sessionStorage.getItem(SESSION_DISMISS_KEY)) {
          setOnboardingOpen(true);
        }
      }

      setLoading(false);
      await refreshRegisteredDevices();
    };

    void bootstrap();

    const channel = supabase
      .channel("registered-devices-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "registered_devices" }, () => {
        void refreshRegisteredDevices();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "pending_transfers" }, () => {
        void refreshRegisteredDevices();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "transfer_events" }, () => {
        void refreshRegisteredDevices();
      })
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [deviceLabel, refreshRegisteredDevices]);

  const dismissOnboardingForSession = useCallback(() => {
    sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    setOnboardingOpen(false);
  }, []);

  const checkUsername = useCallback(
    async (candidate: string) => checkUsernameAvailability(candidate, deviceId),
    [deviceId],
  );

  const saveDeviceUsername = useCallback(
    async ({ username, avatarId }: { username: string; avatarId?: string }) => {
      const freshIp = ipAddress === "Detecting…" ? await detectDeviceIpAddress() : ipAddress;
      const result = await registerDeviceIdentity({
        username,
        avatarId: avatarId || identity?.avatarId || "avatar-1",
        ipAddress: freshIp,
        deviceId,
      });

      if (result.ok && result.identity) {
        setIdentity(result.identity);
        setOnboardingOpen(false);
        sessionStorage.removeItem(SESSION_DISMISS_KEY);
        await refreshRegisteredDevices();
        return { ok: true };
      }

      return { ok: false, reason: result.reason, suggestions: result.suggestions };
    },
    [deviceId, identity?.avatarId, ipAddress, refreshRegisteredDevices],
  );

  return (
    <DeviceContext.Provider
      value={{
        deviceId,
        identity,
        ipAddress,
        deviceLabel,
        loading,
        needsOnboarding: !loading && !identity,
        onboardingOpen,
        setOnboardingOpen,
        dismissOnboardingForSession,
        registeredDevices,
        refreshRegisteredDevices,
        checkUsername,
        saveDeviceUsername,
      }}
    >
      {children}
    </DeviceContext.Provider>
  );
};

export const useDeviceIdentity = () => {
  const ctx = useContext(DeviceContext);
  if (!ctx) throw new Error("useDeviceIdentity must be used within DeviceProvider");
  return ctx;
};
