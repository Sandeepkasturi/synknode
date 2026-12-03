import React, { useState } from "react";
import { CheckCircle2, Loader2, MessageSquarePlus, Send, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { submitPlatformFeedback } from "@/lib/feedbackService";
import { cn } from "@/lib/utils";

const UI_OPTIONS = [
  "Clean & Modern",
  "Love Send/Receive Colors",
  "Dark & Light Mode Look Great",
  "Feels Slightly Crowded",
  "Needs Layout Improvements",
];

const ANIMATION_OPTIONS = [
  "Love Piggie & Mascots!",
  "Playful & Fun",
  "Slightly Distracting",
  "Prefer Minimal / No Mascots",
];

const FEATURE_OPTIONS = [
  "Direct P2P (5 GB)",
  "SRGEC Drop Queue",
  "Scan to Document",
  "My Space (Local Vault)",
  "Active Network Radar",
];

const SPEED_OPTIONS = [
  "Fast & Seamless",
  "Good Overall",
  "Occasionally Slow",
  "Connection / Firewall Trouble",
];

const DEVICE_OPTIONS = ["Desktop / Laptop", "Mobile Phone", "Both Desktop & Mobile"];

const WISHLIST_OPTIONS = [
  "More Mascot Characters",
  "Scheduled Transfers",
  "Encrypted Voice Notes",
  "Folder Compression",
  "Desktop Companion App",
  "Faster QR Pairing",
];

export const ProfileFeedbackSection: React.FC = () => {
  const { identity, deviceId } = useDeviceIdentity();
  const [overallRating, setOverallRating] = useState<number>(5);
  const [uiFeedback, setUiFeedback] = useState<string>(UI_OPTIONS[0]);
  const [animationFeedback, setAnimationFeedback] = useState<string>(ANIMATION_OPTIONS[0]);
  const [favoriteFeature, setFavoriteFeature] = useState<string>(FEATURE_OPTIONS[0]);
  const [speedReliability, setSpeedReliability] = useState<string>(SPEED_OPTIONS[0]);
  const [deviceContext, setDeviceContext] = useState<string>(DEVICE_OPTIONS[0]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  const toggleWishlist = (tag: string) => {
    setWishlist((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await submitPlatformFeedback({
      senderUsername: identity?.username || "Anonymous Device",
      deviceId,
      overallRating,
      uiFeedback,
      animationFeedback,
      favoriteFeature,
      speedReliability,
      deviceContext,
      suggestions,
      wishlist,
    });
    setSubmitting(false);

    if (!res.ok) {
      toast.error(res.error || "Please complete all feedback fields.");
      return;
    }

    setSubmittedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    setSuggestions("");
    toast.success("Feedback sent directly to Sandeep (Executive Admin)!");
  };

  if (submittedAt) {
    return (
      <section aria-label="User Feedback" className="surface-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#10B981]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-foreground">Feedback Delivered to Executive Inbox</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Sent as <span className="font-mono font-semibold text-foreground">@{identity?.username || "Anonymous"}</span> at {submittedAt}. Your input shapes upcoming UI, animations, and transfer features.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSubmittedAt(null)}
            className="rounded-lg shrink-0"
          >
            Send Another Response
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Feedback to Executive Admin" className="surface-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/12 text-[#2563EB]">
            <MessageSquarePlus className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-foreground">Feedback for SynkNode Team</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Share your thoughts on UI, peekhole animations, speed, and what you want next — delivered straight to the Executive Admin dashboard.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[10px] font-semibold text-muted-foreground">
          <Sparkles className="h-3 w-3 text-[#2563EB]" />
          From @{identity?.username || "guest"}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Overall Star Rating */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground block">
            1. Overall Experience Rating
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= overallRating;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setOverallRating(star)}
                  aria-label={`Rate ${star} out of 5`}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-all",
                    active
                      ? "border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Star className={cn("h-3.5 w-3.5", active && "fill-[#2563EB]")} />
                  {star}
                </button>
              );
            })}
            <span className="ml-1 font-mono text-xs text-muted-foreground">
              {overallRating}/5 selected
            </span>
          </div>
        </div>

        {/* 2. UI & Animations Split Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PillQuestion
            label="2. How do the UI layout & colors feel?"
            options={UI_OPTIONS}
            value={uiFeedback}
            onChange={setUiFeedback}
          />
          <PillQuestion
            label="3. Thoughts on peekhole characters & animations?"
            options={ANIMATION_OPTIONS}
            value={animationFeedback}
            onChange={setAnimationFeedback}
          />
          <PillQuestion
            label="4. Which feature is most useful to you?"
            options={FEATURE_OPTIONS}
            value={favoriteFeature}
            onChange={setFavoriteFeature}
          />
          <PillQuestion
            label="5. How are transfer speed & reliability?"
            options={SPEED_OPTIONS}
            value={speedReliability}
            onChange={setSpeedReliability}
          />
        </div>

        {/* 6. Primary Device + Feature Wishlist */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PillQuestion
            label="6. Which device do you use SynkNode on mostly?"
            options={DEVICE_OPTIONS}
            value={deviceContext}
            onChange={setDeviceContext}
          />

          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground block">
              7. Features you want prioritized next (optional)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WISHLIST_OPTIONS.map((item) => {
                const picked = wishlist.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleWishlist(item)}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                      picked
                        ? "border-[#10B981] bg-[#10B981]/12 text-[#10B981]"
                        : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {picked ? `✓ ${item}` : item}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 8. Open Suggestions */}
        <div className="space-y-2">
          <label htmlFor="profile-feedback-suggestions" className="text-xs font-semibold text-foreground block">
            8. Suggestions, UI bugs, animation ideas, or anything else for Sandeep
          </label>
          <Textarea
            id="profile-feedback-suggestions"
            value={suggestions}
            onChange={(e) => setSuggestions(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Tell us what works well, any glitch you spotted, or ideas for new mascots and features..."
            className="resize-none bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-muted-foreground">
            Sent privately to Executive Admin only — never shown publicly.
          </p>
          <Button
            type="submit"
            disabled={submitting}
            className="h-10 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold px-5"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Sending…
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" /> Send Feedback to Executive Admin
              </>
            )}
          </Button>
        </div>
      </form>
    </section>
  );
};

const PillQuestion: React.FC<{
  label: string;
  options: string[];
  value: string;
  onChange: (next: string) => void;
}> = ({ label, options, value, onChange }) => (
  <div className="space-y-2">
    <p className="text-xs font-semibold text-foreground">{label}</p>
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={cn(
              "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors text-left",
              active
                ? "border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] font-semibold"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-muted-foreground hover:text-foreground",
            )}
          >
            {opt}
          </button>
        );
      })}
    </div>
  </div>
);
