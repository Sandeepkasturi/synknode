import React, { useEffect, useState } from "react";
import { CheckCircle2, HeartHandshake, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { submitTransferRating } from "@/lib/transferRatings";

interface TransferRatingPromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  username: string;
  transferReference: string;
}

const ratingLabels = ["Poor", "Could be better", "Okay", "Good", "Excellent"];

export const TransferRatingPrompt: React.FC<TransferRatingPromptProps> = ({
  open,
  onOpenChange,
  username,
  transferReference,
}) => {
  const [rating, setRating] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setRating(null);
      setSubmitted(false);
    }
  }, [open, transferReference]);

  const handleSubmit = async () => {
    if (rating === null || saving) return;
    setSaving(true);
    const result = await submitTransferRating({
      username,
      rating,
      raterRole: "sender",
      transferReference,
    });
    setSaving(false);

    if (!result.ok) {
      toast.error(result.error || "Your rating could not be saved. Please try again.");
      return;
    }

    setSubmitted(true);
    toast.success("Thanks for rating your transfer!");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) onOpenChange(nextOpen);
      }}
    >
      <DialogContent
        className="w-[calc(100%-1.25rem)] max-w-md rounded-[2rem] border border-border/60 bg-card/95 p-5 backdrop-blur-xl sm:p-7"
        style={{ boxShadow: "0 24px 70px hsl(var(--foreground) / 0.18)" }}
      >
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />
        {submitted ? (
          <div className="relative space-y-4 py-4 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.4rem] bg-success/10 text-success shadow-[inset_3px_3px_8px_hsl(var(--foreground)/0.08),inset_-3px_-3px_8px_hsl(var(--background)/0.8)]">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <DialogHeader className="items-center text-center">
              <DialogTitle className="text-xl font-bold">Rating received</DialogTitle>
              <DialogDescription className="max-w-xs text-sm">
                Thank you, @{username}. Your feedback is saved and helps us improve file sharing.
              </DialogDescription>
            </DialogHeader>
            <Button className="w-full rounded-xl" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        ) : (
          <div className="relative space-y-5">
            <DialogHeader className="items-center text-center">
              <div
                className="mb-1 flex h-14 w-14 items-center justify-center rounded-[1.3rem] bg-primary/10 text-primary"
                style={{ boxShadow: "6px 6px 14px hsl(var(--foreground) / 0.08), -6px -6px 14px hsl(var(--background) / 0.8)" }}
              >
                <HeartHandshake className="h-7 w-7" aria-hidden="true" />
              </div>
              <DialogTitle className="text-xl font-bold sm:text-2xl">How was your upload?</DialogTitle>
              <DialogDescription className="max-w-xs text-sm">
                Your transfer finished. Tap a star to rate how sharing with SynkNode felt.
              </DialogDescription>
            </DialogHeader>

            <div
              className="rounded-[1.5rem] border border-border/50 bg-background/70 p-4 text-center"
              style={{ boxShadow: "inset 4px 4px 10px hsl(var(--foreground) / 0.06), inset -4px -4px 10px hsl(var(--background) / 0.9)" }}
            >
              <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground">
                RATING FOR <span className="text-foreground">@{username}</span>
              </p>
              <div role="group" aria-label="Rate this file transfer" className="flex justify-center gap-1.5 sm:gap-2">
                {ratingLabels.map((label, index) => {
                  const value = index + 1;
                  const selected = rating === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-label={`${value} star${value === 1 ? "" : "s"} — ${label}`}
                      aria-pressed={selected}
                      onClick={() => setRating(value)}
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:h-14 sm:w-14 ${selected ? "bg-primary/10 text-primary" : "bg-card text-muted-foreground hover:text-primary"}`}
                      style={{
                        boxShadow: selected
                          ? "inset 4px 4px 8px hsl(var(--foreground) / 0.1), inset -4px -4px 8px hsl(var(--background) / 0.9)"
                          : "5px 5px 12px hsl(var(--foreground) / 0.08), -5px -5px 12px hsl(var(--background) / 0.85)",
                      }}
                    >
                      <Star className={`h-6 w-6 ${selected ? "fill-current" : ""}`} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
              <p aria-live="polite" className="mt-3 min-h-5 text-xs font-medium text-muted-foreground">
                {rating === null ? "Choose a rating from 1 to 5" : `${rating} of 5 · ${ratingLabels[rating - 1]}`}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="h-11 flex-1 rounded-xl"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Not now
              </Button>
              <Button
                type="button"
                className="h-11 flex-1 rounded-xl primary-gradient font-semibold"
                onClick={() => void handleSubmit()}
                disabled={rating === null || saving}
              >
                {saving ? "Saving…" : "Send rating"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};