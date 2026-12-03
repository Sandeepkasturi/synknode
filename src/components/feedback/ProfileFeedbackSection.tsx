import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Send,
  Star,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDeviceIdentity } from "@/context/DeviceContext";
import { submitPlatformFeedback } from "@/lib/feedbackService";
import { cn } from "@/lib/utils";

const UI_SUGGESTIONS = [
  "Clean & Minimal",
  "Love Send & Receive Colors",
  "Feels Easy to Navigate",
  "Needs Layout Improvements",
];

const ANIMATION_SUGGESTIONS = [
  "Love Mascot Peekholes",
  "Fun & Playful",
  "Prefer Minimal / Quiet",
];

const FEATURE_SUGGESTIONS = [
  "Send to SRGEC",
  "Receive (SRGEC)",
  "Scan to Document",
  "Unlimited File Upload",
  "Activity & Analytics",
];

const SPEED_SUGGESTIONS = [
  "Fast & Seamless",
  "Good Overall",
  "Could Be Faster",
];

const DEVICE_SUGGESTIONS = ["Desktop / Laptop", "Mobile Phone", "Both Desktop & Mobile"];

export const ProfileFeedbackSection: React.FC = () => {
  const { identity, deviceId } = useDeviceIdentity();

  // Hidden / collapsed by default — opens when user clicks the trigger card
  const [isOpen, setIsOpen] = useState(false);

  // Zero predefined selections — all user-actionable inputs start empty
  const [overallRating, setOverallRating] = useState<number>(0);
  const [uiFeedback, setUiFeedback] = useState<string>("");
  const [animationFeedback, setAnimationFeedback] = useState<string>("");
  const [favoriteFeature, setFavoriteFeature] = useState<string>("");
  const [speedReliability, setSpeedReliability] = useState<string>("");
  const [deviceContext, setDeviceContext] = useState<string>("");
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [wishlistDraft, setWishlistDraft] = useState<string>("");
  const [suggestions, setSuggestions] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);

  const resetForm = () => {
    setOverallRating(0);
    setUiFeedback("");
    setAnimationFeedback("");
    setFavoriteFeature("");
    setSpeedReliability("");
    setDeviceContext("");
    setWishlist([]);
    setWishlistDraft("");
    setSuggestions("");
  };

  const addWishlistItem = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (!wishlist.some((w) => w.toLowerCase() === clean.toLowerCase())) {
      setWishlist((prev) => [...prev, clean]);
    }
    setWishlistDraft("");
  };

  const removeWishlistItem = (item: string) => {
    setWishlist((prev) => prev.filter((w) => w !== item));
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
      deviceContext: deviceContext || "Not specified",
      suggestions,
      wishlist,
    });
    setSubmitting(false);

    if (!res.ok) {
      toast.error(res.error || "Please enter your feedback responses before submitting.");
      return;
    }

    setSubmittedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    resetForm();
    toast.success("Feedback sent directly to Executive Admin!");
  };

  return (
    <section aria-label="Feedback to Executive Admin" className="surface-card overflow-hidden">
      {/* Always-visible clickable trigger row — opens/hides the feedback form */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full p-5 sm:p-6 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-subtle)]/60 transition-colors"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/12 text-[#2563EB]">
            <MessageSquarePlus className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-foreground">
              Feedback for SynkNode Team
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {submittedAt
                ? `Last response sent at ${submittedAt} — click to write another`
                : isOpen
                  ? "Fill in your own feedback below — nothing is pre-selected."
                  : "Click here to open the feedback form and share your own thoughts."}
            </p>
          </div>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-foreground">
          {isOpen ? (
            <>
              Hide <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Open Feedback <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-[var(--border-hairline)] p-5 sm:p-6 space-y-5">
          {submittedAt ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-[#10B981]/30 bg-[#10B981]/5 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Feedback Delivered to Executive Inbox
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Sent as{" "}
                    <span className="font-mono font-semibold text-foreground">
                      @{identity?.username || "Anonymous"}
                    </span>{" "}
                    at {submittedAt}.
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
                Write Another Response
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* 1. User-Selectable Star Rating (starts unselected at 0) */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  1. Overall Experience Rating <span className="text-destructive">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= overallRating;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setOverallRating((prev) => (prev === star ? 0 : star))}
                        aria-label={`Rate ${star} out of 5`}
                        aria-pressed={overallRating === star}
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
                    {overallRating > 0 ? `${overallRating}/5 chosen` : "Tap a rating"}
                  </span>
                </div>
              </div>

              {/* 2–5. Actionable Inputs with Optional Quick-Fill Chips (none preselected) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <ActionableFeedbackField
                  id="fb-ui"
                  label="2. How do the UI layout & theme feel?"
                  required
                  placeholder="Write your view on UI, layout, or colors..."
                  suggestions={UI_SUGGESTIONS}
                  value={uiFeedback}
                  onChange={setUiFeedback}
                />
                <ActionableFeedbackField
                  id="fb-anim"
                  label="3. Thoughts on animations & portal mascots?"
                  required
                  placeholder="Share how animations feel on your screen..."
                  suggestions={ANIMATION_SUGGESTIONS}
                  value={animationFeedback}
                  onChange={setAnimationFeedback}
                />
                <ActionableFeedbackField
                  id="fb-feature"
                  label="4. Which feature helps you most?"
                  required
                  placeholder="e.g. Scan to Document, Send to SRGEC..."
                  suggestions={FEATURE_SUGGESTIONS}
                  value={favoriteFeature}
                  onChange={setFavoriteFeature}
                />
                <ActionableFeedbackField
                  id="fb-speed"
                  label="5. Upload speed & reliability experience?"
                  required
                  placeholder="How smoothly did your files upload?"
                  suggestions={SPEED_SUGGESTIONS}
                  value={speedReliability}
                  onChange={setSpeedReliability}
                />
              </div>

              {/* 6. Primary Device + Custom Feature Requests */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <ActionableFeedbackField
                  id="fb-device"
                  label="6. Device you use SynkNode on (optional)"
                  placeholder="e.g. Windows Laptop, Android Phone..."
                  suggestions={DEVICE_SUGGESTIONS}
                  value={deviceContext}
                  onChange={setDeviceContext}
                />

                <div className="space-y-2">
                  <label htmlFor="fb-wishlist-input" className="text-xs font-semibold text-foreground block">
                    7. Features you want us to build next (optional)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      id="fb-wishlist-input"
                      value={wishlistDraft}
                      onChange={(e) => setWishlistDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addWishlistItem(wishlistDraft);
                        }
                      }}
                      placeholder="Type a feature idea and press Add..."
                      className="h-9 text-xs bg-[var(--bg-subtle)]"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!wishlistDraft.trim()}
                      onClick={() => addWishlistItem(wishlistDraft)}
                      className="h-9 px-3 text-xs shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add
                    </Button>
                  </div>
                  {wishlist.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {wishlist.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-medium text-[#10B981]"
                        >
                          {item}
                          <button
                            type="button"
                            onClick={() => removeWishlistItem(item)}
                            aria-label={`Remove ${item}`}
                            className="hover:text-foreground"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 8. Open Suggestions */}
              <div className="space-y-2">
                <label htmlFor="profile-feedback-suggestions" className="text-xs font-semibold text-foreground block">
                  8. Additional notes, bugs, or requests (optional)
                </label>
                <Textarea
                  id="profile-feedback-suggestions"
                  value={suggestions}
                  onChange={(e) => setSuggestions(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Write any details, UI bugs, or improvements directly for Sandeep..."
                  className="resize-none bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetForm}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Clear All Fields
                </Button>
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
          )}
        </div>
      )}
    </section>
  );
};

const ActionableFeedbackField: React.FC<{
  id: string;
  label: string;
  required?: boolean;
  placeholder: string;
  suggestions: string[];
  value: string;
  onChange: (next: string) => void;
}> = ({ id, label, required, placeholder, suggestions, value, onChange }) => (
  <div className="space-y-2">
    <label htmlFor={id} className="text-xs font-semibold text-foreground block">
      {label} {required && <span className="text-destructive">*</span>}
    </label>
    <Input
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={160}
      className="h-9 text-xs bg-[var(--bg-subtle)]"
    />
    <div className="flex flex-wrap gap-1.5">
      {suggestions.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(active ? "" : opt)}
            className={cn(
              "rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors text-left",
              active
                ? "border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] font-semibold"
                : "border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 text-muted-foreground hover:text-foreground",
            )}
          >
            {opt}
          </button>
        );
      })}
    </div>
  </div>
);
