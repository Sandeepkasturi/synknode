import { supabase } from "@/integrations/supabase/client";
import { quotaSupabase } from "@/integrations/supabase/quotaClient";
import { LIMITS } from "@/lib/transferLimits";

export const USER_SPACE_QUOTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB local browser storage target
export const TRANSFER_RETENTION_HOURS = 72; // uploads are removed 3 days after upload

export const fitsQuota = (usedBytes: number, incomingBytes: number) =>
  usedBytes + incomingBytes <= USER_SPACE_QUOTA_BYTES;

export const isTransferExpired = (createdAt: Date, now: Date = new Date()) =>
  now.getTime() - createdAt.getTime() > TRANSFER_RETENTION_HOURS * 60 * 60 * 1000;

export interface DailyQuotaCheckResult {
  allowed: boolean;
  usedBytes: number;
  availableBytes: number;
  limitBytes: number;
  source: "rpc" | "transfer_events" | "local";
}

/**
 * Verifies the sender's rolling 24-hour transfer allowance (default 50 GB).
 * Tries the server RPC first, then cleanly falls back to querying `transfer_events`
 * if the RPC has not been deployed to the Supabase schema cache yet.
 */
export async function verifySenderDailyQuota(
  senderName: string,
  newBytes: number,
  dailyLimitGb: number = LIMITS.DEFAULT_DAILY_LIMIT_GB,
): Promise<DailyQuotaCheckResult> {
  const cleanName = senderName.trim();
  const limitBytes = dailyLimitGb * 1024 * 1024 * 1024;

  // 1. Try atomic Supabase RPC
  try {
    const { data, error } = await quotaSupabase.rpc("check_sender_daily_quota", {
      p_sender_name: cleanName,
      p_new_bytes: newBytes,
      p_daily_limit_gb: dailyLimitGb,
    });

    if (!error && data && typeof data === "object" && !Array.isArray(data) && "allowed" in data) {
      const usedBytes = Number((data as Record<string, unknown>).used_bytes || 0);
      const availableBytes = Number(
        (data as Record<string, unknown>).available_bytes ?? Math.max(0, limitBytes - usedBytes),
      );
      return {
        allowed: (data as Record<string, unknown>).allowed === true,
        usedBytes,
        availableBytes,
        limitBytes,
        source: "rpc",
      };
    }
  } catch {
    // Fall through to transfer_events query
  }

  // 2. Fallback: query real transfer_events over the rolling 24-hour window
  try {
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("transfer_events")
      .select("file_size")
      .eq("sender_name", cleanName)
      .gte("created_at", sinceIso);

    if (!error && Array.isArray(data)) {
      const usedBytes = data.reduce((sum, row) => sum + Number(row.file_size || 0), 0);
      const availableBytes = Math.max(0, limitBytes - usedBytes);
      return {
        allowed: usedBytes + newBytes <= limitBytes,
        usedBytes,
        availableBytes,
        limitBytes,
        source: "transfer_events",
      };
    }
  } catch {
    // Fall through to batch cap check
  }

  // 3. Last-resort offline/network resilience: enforce batch cap locally
  return {
    allowed: newBytes <= limitBytes,
    usedBytes: 0,
    availableBytes: limitBytes,
    limitBytes,
    source: "local",
  };
}
