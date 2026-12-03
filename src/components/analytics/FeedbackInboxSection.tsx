import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Inbox, RefreshCw, Sparkles, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  EXECUTIVE_INBOX_CHANNEL,
  FEEDBACK_UPDATED_EVENT,
  fetchExecutiveFeedback,
  markFeedbackAsRead,
  type PlatformFeedbackRecord,
} from "@/lib/feedbackService";
import { cn } from "@/lib/utils";

export const FeedbackInboxSection: React.FC = () => {
  const [items, setItems] = useState<PlatformFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [remoteLoaded, setRemoteLoaded] = useState(false);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    const res = await fetchExecutiveFeedback();
    setItems(res.items);
    setRemoteLoaded(res.remoteLoaded);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadFeedback();

    const onLocalUpdate = () => {
      void loadFeedback();
    };
    window.addEventListener(FEEDBACK_UPDATED_EVENT, onLocalUpdate);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        bc = new BroadcastChannel(EXECUTIVE_INBOX_CHANNEL);
        bc.onmessage = () => void loadFeedback();
      } catch {
        bc = null;
      }
    }

    const ch = supabase
      .channel(`${EXECUTIVE_INBOX_CHANNEL}-dashboard`)
      .on("broadcast", { event: "new_feedback" }, () => void loadFeedback())
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "platform_feedback" },
        () => void loadFeedback(),
      )
      .subscribe();

    return () => {
      window.removeEventListener(FEEDBACK_UPDATED_EVENT, onLocalUpdate);
      bc?.close();
      void supabase.removeChannel(ch);
    };
  }, [loadFeedback]);

  const metrics = useMemo(() => {
    const total = items.length;
    const unread = items.filter((i) => !i.is_read).length;
    const avgRating =
      total > 0
        ? (items.reduce((acc, i) => acc + Number(i.overall_rating || 0), 0) / total).toFixed(1)
        : "—";
    const positiveAnim =
      total > 0
        ? Math.round(
            (items.filter(
              (i) =>
                i.animation_feedback.toLowerCase().includes("love") ||
                i.animation_feedback.toLowerCase().includes("fun"),
            ).length /
              total) *
              100,
          )
        : 0;
    return { total, unread, avgRating, positiveAnim };
  }, [items]);

  const handleMarkRead = async (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, is_read: true } : item)));
    await markFeedbackAsRead(id);
  };

  return (
    <section aria-label="Executive User Feedback Inbox" className="surface-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB]/12 text-[#2563EB]">
            <Inbox className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground">
                User Feedback Inbox (UI, Animations &amp; Experience)
              </h2>
              {metrics.unread > 0 && (
                <span className="rounded-full bg-[#2563EB] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                  {metrics.unread} NEW
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Responses sent from user Profile pages · {remoteLoaded ? "Live Database + Realtime Sync" : "Realtime Local/Broadcast Sync"}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadFeedback()}
          disabled={loading}
          className="rounded-lg h-8 text-xs"
        >
          <RefreshCw className={cn("h-3.5 w-3.5 mr-1.5", loading && "animate-spin")} />
          Refresh Inbox
        </Button>
      </div>

      {/* Quick Feedback KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          <p className="text-[11px] text-muted-foreground">Responses</p>
          <p className="font-mono text-lg font-bold text-foreground mt-0.5">{metrics.total}</p>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          <p className="text-[11px] text-muted-foreground">Avg Rating</p>
          <p className="font-mono text-lg font-bold text-foreground mt-0.5 flex items-center gap-1">
            {metrics.avgRating} <Star className="h-4 w-4 text-[#F59E0B] fill-[#F59E0B]" />
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          <p className="text-[11px] text-muted-foreground">Mascot Approval</p>
          <p className="font-mono text-lg font-bold text-[#10B981] mt-0.5">
            {metrics.total > 0 ? `${metrics.positiveAnim}%` : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          <p className="text-[11px] text-muted-foreground">Unread</p>
          <p className="font-mono text-lg font-bold text-[#2563EB] mt-0.5">{metrics.unread}</p>
        </div>
      </div>

      {/* Responses List */}
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-hairline)] p-8 text-center">
          <Sparkles className="h-6 w-6 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">No user feedback submitted yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Submissions from the Profile page&apos;s Feedback section will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "rounded-xl border p-4 space-y-2.5 transition-colors",
                item.is_read
                  ? "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50"
                  : "border-[#2563EB]/45 bg-[#2563EB]/[0.04]",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-foreground">
                    @{item.sender_username}
                  </span>
                  <span className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                    {item.device_context}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F59E0B]">
                    {item.overall_rating}/5 ★
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {new Date(item.created_at).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {!item.is_read && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleMarkRead(item.id)}
                      className="h-6 px-2 text-[10px] text-[#2563EB] hover:bg-[#2563EB]/10"
                    >
                      <Check className="h-3 w-3 mr-1" /> Mark Read
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
                <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2.5 py-1.5">
                  <span className="text-muted-foreground block text-[10px]">UI &amp; Colors</span>
                  <span className="font-semibold text-foreground">{item.ui_feedback}</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2.5 py-1.5">
                  <span className="text-muted-foreground block text-[10px]">Animations</span>
                  <span className="font-semibold text-foreground">{item.animation_feedback}</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2.5 py-1.5">
                  <span className="text-muted-foreground block text-[10px]">Favorite Feature</span>
                  <span className="font-semibold text-foreground">{item.favorite_feature}</span>
                </div>
                <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-2.5 py-1.5">
                  <span className="text-muted-foreground block text-[10px]">Speed &amp; Reliability</span>
                  <span className="font-semibold text-foreground">{item.speed_reliability}</span>
                </div>
              </div>

              {item.extra?.wishlist && item.extra.wishlist.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {item.extra.wishlist.map((wish) => (
                    <span
                      key={wish}
                      className="rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-[10px] font-medium text-[#10B981]"
                    >
                      + {wish}
                    </span>
                  ))}
                </div>
              )}

              {item.suggestions && (
                <p className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-3 py-2 text-xs text-foreground leading-relaxed">
                  “{item.suggestions}”
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
