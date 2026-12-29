import { supabase } from "@/integrations/supabase/client";

export type TransferRaterRole = "sender" | "receiver";

export interface TransferRatingInput {
  username: string;
  rating: number;
  raterRole: TransferRaterRole;
  transferReference?: string | null;
}

export interface TransferRatingRecord {
  id: string;
  username: string;
  rating: number;
  rater_role: TransferRaterRole;
  transfer_reference: string | null;
  created_at: string;
}

export interface TransferRatingSummary {
  totalRatings: number;
  averageRating: number;
  distribution: Array<{ rating: number; count: number }>;
  recent: TransferRatingRecord[];
}

export function validateTransferRating(username: string, rating: number): string | null {
  const trimmedUsername = username.trim();
  if (!trimmedUsername || trimmedUsername.length > 64) {
    return "A username between 1 and 64 characters is required.";
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return "Choose a star rating from 1 to 5.";
  }
  return null;
}

export async function submitTransferRating(
  input: TransferRatingInput,
): Promise<{ ok: boolean; error?: string }> {
  const validationError = validateTransferRating(input.username, input.rating);
  if (validationError) return { ok: false, error: validationError };

  const { error } = await supabase.from("transfer_ratings").insert({
    username: input.username.trim(),
    rating: input.rating,
    rater_role: input.raterRole,
    transfer_reference: input.transferReference || null,
  });

  if (error) return { ok: false, error: "Your rating could not be saved. Please try again." };
  return { ok: true };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function normalizeTransferRatingSummary(value: unknown): TransferRatingSummary {
  const payload = asRecord(value);
  const distribution = Array.isArray(payload?.distribution)
    ? payload.distribution.flatMap((item) => {
        const row = asRecord(item);
        const rating = Number(row?.rating);
        const count = Number(row?.count);
        return Number.isInteger(rating) && rating >= 1 && rating <= 5 && Number.isFinite(count)
          ? [{ rating, count }]
          : [];
      })
    : [];

  const recent = Array.isArray(payload?.recent)
    ? payload.recent.flatMap((item) => {
        const row = asRecord(item);
        if (!row || typeof row.id !== "string" || typeof row.username !== "string") return [];
        const rating = Number(row.rating);
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) return [];
        return [{
          id: row.id,
          username: row.username,
          rating,
          rater_role: row.rater_role === "receiver" ? "receiver" as const : "sender" as const,
          transfer_reference: typeof row.transfer_reference === "string" ? row.transfer_reference : null,
          created_at: typeof row.created_at === "string" ? row.created_at : "",
        }];
      })
    : [];

  const totalRatings = Number(payload?.total_ratings);
  const averageRating = Number(payload?.average_rating);
  return {
    totalRatings: Number.isFinite(totalRatings) ? totalRatings : 0,
    averageRating: Number.isFinite(averageRating) ? averageRating : 0,
    distribution,
    recent,
  };
}

export async function fetchTransferRatingSummary(): Promise<TransferRatingSummary> {
  const { data, error } = await supabase.rpc("get_transfer_rating_dashboard");
  if (error) throw new Error("Ratings are only available to signed-in Executive Admin accounts.");
  return normalizeTransferRatingSummary(data);
}