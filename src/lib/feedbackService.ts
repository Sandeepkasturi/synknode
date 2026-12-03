import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

export const FEEDBACK_STORAGE_KEY = "synknode_platform_feedback_v1";
export const EXECUTIVE_INBOX_CHANNEL = "synknode-executive-inbox";
export const FEEDBACK_UPDATED_EVENT = "synknode:feedback-inbox-updated";

export interface PlatformFeedbackSubmission {
  senderUsername: string;
  deviceId?: string | null;
  overallRating: number;
  uiFeedback: string;
  animationFeedback: string;
  favoriteFeature: string;
  speedReliability: string;
  deviceContext: string;
  suggestions: string;
  wishlist: string[];
}

export interface PlatformFeedbackRecord {
  id: string;
  sender_username: string;
  device_id: string | null;
  overall_rating: number;
  ui_feedback: string;
  animation_feedback: string;
  favorite_feature: string;
  speed_reliability: string;
  device_context: string;
  suggestions: string | null;
  extra: { wishlist?: string[] } | null;
  is_read: boolean;
  created_at: string;
}

let feedbackTableMissing = false;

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

export function validateFeedbackSubmission(input: PlatformFeedbackSubmission): string | null {
  if (!Number.isInteger(input.overallRating) || input.overallRating < 1 || input.overallRating > 5) {
    return "Please select an overall star rating (1 to 5).";
  }
  if (!input.uiFeedback.trim()) return "Please choose an option for UI & Layout.";
  if (!input.animationFeedback.trim()) return "Please choose an option for Animations & Mascots.";
  if (!input.favoriteFeature.trim()) return "Please select your most used feature.";
  if (!input.speedReliability.trim()) return "Please rate transfer speed & reliability.";
  if (input.suggestions.trim().length > 1000) return "Suggestions must be 1000 characters or fewer.";
  return null;
}

export function readLocalFeedbackInbox(): PlatformFeedbackRecord[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PlatformFeedbackRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function mergeFeedbackRecords(
  remoteRows: PlatformFeedbackRecord[],
  localRows: PlatformFeedbackRecord[],
): PlatformFeedbackRecord[] {
  const byId = new Map<string, PlatformFeedbackRecord>();
  for (const r of localRows) byId.set(r.id, r);
  for (const r of remoteRows) byId.set(r.id, r);
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function saveLocalFeedbackRecord(record: PlatformFeedbackRecord): void {
  try {
    const existing = readLocalFeedbackInbox();
    const merged = mergeFeedbackRecords([record], existing).slice(0, 200);
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage limits
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(FEEDBACK_UPDATED_EVENT, { detail: record }));
  }
  if (typeof BroadcastChannel !== "undefined") {
    try {
      const bc = new BroadcastChannel(EXECUTIVE_INBOX_CHANNEL);
      bc.postMessage({ type: "new_feedback", record });
      bc.close();
    } catch {
      // ignore
    }
  }
}

export async function submitPlatformFeedback(
  input: PlatformFeedbackSubmission,
): Promise<{ ok: boolean; error?: string; remoteSaved: boolean; record?: PlatformFeedbackRecord }> {
  const validationError = validateFeedbackSubmission(input);
  if (validationError) {
    return { ok: false, error: validationError, remoteSaved: false };
  }

  const fallbackId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `fb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const record: PlatformFeedbackRecord = {
    id: fallbackId,
    sender_username: input.senderUsername.trim() || "Guest User",
    device_id: input.deviceId || null,
    overall_rating: input.overallRating,
    ui_feedback: input.uiFeedback,
    animation_feedback: input.animationFeedback,
    favorite_feature: input.favoriteFeature,
    speed_reliability: input.speedReliability,
    device_context: input.deviceContext || "Desktop",
    suggestions: input.suggestions.trim() || null,
    extra: { wishlist: input.wishlist },
    is_read: false,
    created_at: new Date().toISOString(),
  };

  saveLocalFeedbackRecord(record);

  // Realtime broadcast so open Executive Dashboard sessions see feedback immediately
  try {
    const ch = supabase.channel(EXECUTIVE_INBOX_CHANNEL);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        void ch.send({
          type: "broadcast",
          event: "new_feedback",
          payload: record,
        });
        window.setTimeout(() => {
          void supabase.removeChannel(ch);
        }, 400);
      }
    });
  } catch {
    // Non-fatal
  }

  if (feedbackTableMissing) {
    return { ok: true, remoteSaved: false, record };
  }

  try {
    const { data, error } = await supabase
      .from("platform_feedback")
      .insert({
        id: record.id,
        sender_username: record.sender_username,
        device_id: record.device_id,
        overall_rating: record.overall_rating,
        ui_feedback: record.ui_feedback,
        animation_feedback: record.animation_feedback,
        favorite_feature: record.favorite_feature,
        speed_reliability: record.speed_reliability,
        device_context: record.device_context,
        suggestions: record.suggestions,
        extra: record.extra as unknown as Json,
        is_read: false,
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingRelationError(error)) {
        feedbackTableMissing = true;
      }
      return { ok: true, remoteSaved: false, record };
    }

    const saved = data as unknown as PlatformFeedbackRecord;
    saveLocalFeedbackRecord(saved);
    return { ok: true, remoteSaved: true, record: saved };
  } catch {
    return { ok: true, remoteSaved: false, record };
  }
}

export async function fetchExecutiveFeedback(): Promise<{
  items: PlatformFeedbackRecord[];
  remoteLoaded: boolean;
}> {
  const localRows = readLocalFeedbackInbox();
  if (feedbackTableMissing) {
    return { items: localRows, remoteLoaded: false };
  }

  try {
    const { data, error } = await supabase
      .from("platform_feedback")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      if (isMissingRelationError(error)) {
        feedbackTableMissing = true;
      }
      return { items: localRows, remoteLoaded: false };
    }

    const remoteRows = (data || []) as unknown as PlatformFeedbackRecord[];
    return {
      items: mergeFeedbackRecords(remoteRows, localRows),
      remoteLoaded: true,
    };
  } catch {
    return { items: localRows, remoteLoaded: false };
  }
}

export async function markFeedbackAsRead(id: string): Promise<void> {
  try {
    const updated = readLocalFeedbackInbox().map((item) =>
      item.id === id ? { ...item, is_read: true } : item,
    );
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }

  if (feedbackTableMissing) return;
  try {
    await supabase.from("platform_feedback").update({ is_read: true }).eq("id", id);
  } catch {
    // non-fatal
  }
}
