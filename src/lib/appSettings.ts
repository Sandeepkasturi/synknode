import { supabase } from "@/integrations/supabase/client";

export const PEEKHOLE_SETTING_KEY = "peekhole_enabled";
export const PEEKHOLE_STORAGE_KEY = "synknode_peekhole_enabled_v1";
export const ADMIN_CONTROLS_CHANNEL = "synknode-admin-controls";
export const PEEKHOLE_CHANGE_EVENT = "synknode:peekhole-setting-changed";

let appSettingsTableMissing = false;

export function parsePeekholeFlag(raw: unknown, fallback = true): boolean {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "string") {
    if (raw === "true") return true;
    if (raw === "false") return false;
  }
  if (raw && typeof raw === "object" && "enabled" in raw) {
    return Boolean((raw as { enabled: unknown }).enabled);
  }
  return fallback;
}

export function readStoredPeekholeEnabled(defaultValue = true): boolean {
  try {
    const raw = localStorage.getItem(PEEKHOLE_STORAGE_KEY);
    if (raw === null) return defaultValue;
    return parsePeekholeFlag(raw, defaultValue);
  } catch {
    return defaultValue;
  }
}

export function writeStoredPeekholeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(PEEKHOLE_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage quota / private mode failures
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(PEEKHOLE_CHANGE_EVENT, { detail: { enabled } }),
    );
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const bc = new BroadcastChannel(ADMIN_CONTROLS_CHANNEL);
      bc.postMessage({ type: "peekhole_toggle", enabled });
      bc.close();
    } catch {
      // Ignore BroadcastChannel errors
    }
  }
}

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code || "";
  const msg = (err.message || "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

export async function fetchPeekholeSetting(): Promise<{
  enabled: boolean;
  remoteSynced: boolean;
}> {
  const localVal = readStoredPeekholeEnabled(true);
  if (appSettingsTableMissing) {
    return { enabled: localVal, remoteSynced: false };
  }

  try {
    const { data, error } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", PEEKHOLE_SETTING_KEY)
      .maybeSingle();

    if (error) {
      if (isMissingRelationError(error)) {
        appSettingsTableMissing = true;
      }
      return { enabled: localVal, remoteSynced: false };
    }

    if (data && data.value !== undefined) {
      const enabled = parsePeekholeFlag(data.value, true);
      writeStoredPeekholeEnabled(enabled);
      return { enabled, remoteSynced: true };
    }
    return { enabled: localVal, remoteSynced: true };
  } catch {
    return { enabled: localVal, remoteSynced: false };
  }
}

export async function persistPeekholeSetting(
  enabled: boolean,
  updatedBy = "Sandeep",
): Promise<{ enabled: boolean; remoteSynced: boolean }> {
  writeStoredPeekholeEnabled(enabled);

  // Also broadcast ephemerally via Supabase Realtime so connected desktop tabs update live
  try {
    const ch = supabase.channel(ADMIN_CONTROLS_CHANNEL);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void ch.send({
          type: "broadcast",
          event: "peekhole_toggle",
          payload: { enabled, updatedBy, updatedAt: new Date().toISOString() },
        });
        window.setTimeout(() => {
          void supabase.removeChannel(ch);
        }, 400);
      }
    });
  } catch {
    // Non-fatal
  }

  if (appSettingsTableMissing) {
    return { enabled, remoteSynced: false };
  }

  try {
    const { error } = await supabase.from("app_settings").upsert(
      {
        key: PEEKHOLE_SETTING_KEY,
        value: enabled,
        updated_by: updatedBy,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );

    if (error) {
      if (isMissingRelationError(error)) {
        appSettingsTableMissing = true;
      }
      return { enabled, remoteSynced: false };
    }
    return { enabled, remoteSynced: true };
  } catch {
    return { enabled, remoteSynced: false };
  }
}
