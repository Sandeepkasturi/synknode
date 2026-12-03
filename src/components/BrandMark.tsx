import React from "react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  animated?: boolean;
}

/**
 * High-clarity vector emblem matching SynkNode's dark squircle badge with
 * two interlocked white loops and the central Electric Cobalt node.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ className, animated = false }) => (
  <div
    className={cn(
      "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[7px] overflow-hidden shadow-sm",
      className,
    )}
    aria-hidden="true"
  >
    <svg viewBox="0 0 100 100" className="h-full w-full" fill="none">
      <rect x="0" y="0" width="100" height="100" rx="19" fill="#0B0C0F" />
      <rect
        x="20.5"
        y="20.5"
        width="34.5"
        height="34.5"
        rx="6.5"
        stroke="#FFFFFF"
        strokeWidth="5.6"
      />
      <rect
        x="45"
        y="45"
        width="34.5"
        height="34.5"
        rx="6.5"
        stroke="#FFFFFF"
        strokeWidth="5.6"
      />
      <rect x="35.8" y="35.8" width="28.4" height="28.4" rx="4.5" fill="#0B0C0F" />
      <rect x="39.8" y="39.8" width="20.4" height="20.4" rx="2.8" fill="#2466EF">
        {animated && (
          <animate attributeName="opacity" values="0.88;1;0.88" dur="2.6s" repeatCount="indefinite" />
        )}
      </rect>
    </svg>
  </div>
);
