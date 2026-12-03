import React from "react";
import { Building2 } from "lucide-react";
import avatar1 from "@/assets/avatars/avatar-1.jpg";
import avatar2 from "@/assets/avatars/avatar-2.jpg";
import avatar3 from "@/assets/avatars/avatar-3.jpg";
import avatar4 from "@/assets/avatars/avatar-4.jpg";
import avatar5 from "@/assets/avatars/avatar-5.jpg";
import avatar6 from "@/assets/avatars/avatar-6.jpg";
import { cn } from "@/lib/utils";

export interface AvatarOption {
  id: string;
  label: string;
  src: string;
  bgClass: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: "avatar-1", label: "Character 1", src: avatar1, bgClass: "bg-[#FF8A7A]/20" },
  { id: "avatar-2", label: "Character 2", src: avatar2, bgClass: "bg-[#C084FC]/20" },
  { id: "avatar-3", label: "Character 3", src: avatar3, bgClass: "bg-[#6EE7B7]/20" },
  { id: "avatar-4", label: "Character 4", src: avatar4, bgClass: "bg-[#7DD3FC]/20" },
  { id: "avatar-5", label: "Character 5", src: avatar5, bgClass: "bg-[#FDBA74]/20" },
  { id: "avatar-6", label: "Character 6", src: avatar6, bgClass: "bg-[#F9A8D4]/20" },
];

export function resolveAvatarSrc(avatarId?: string | null, seedName?: string | null): string {
  if (avatarId) {
    const found = AVATAR_OPTIONS.find((a) => a.id === avatarId);
    if (found) return found.src;
  }
  const seed = (seedName || "synknode").trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_OPTIONS[hash % AVATAR_OPTIONS.length].src;
}

interface Avatar3DProps {
  avatarId?: string | null;
  name?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  shape?: "circle" | "squircle";
  className?: string;
  online?: boolean;
  isReceiverHub?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<Avatar3DProps["size"]>, string> = {
  xs: "w-8 h-8",
  sm: "w-10 h-10",
  md: "w-12 h-12",
  lg: "w-16 h-16",
  xl: "w-24 h-24",
};

export const Avatar3D: React.FC<Avatar3DProps> = ({
  avatarId,
  name,
  size = "md",
  shape = "circle",
  className,
  online = false,
  isReceiverHub = false,
}) => {
  const radius = shape === "circle" ? "rounded-full" : "rounded-[24px]";

  if (isReceiverHub) {
    return (
      <div
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden border border-[var(--border-hairline)] bg-[#10B981] text-white",
          SIZE_CLASSES[size],
          radius,
          className,
        )}
      >
        <Building2 className={size === "xl" ? "h-10 w-10" : size === "lg" ? "h-7 w-7" : "h-5 w-5"} />
        {online && (
          <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400" />
        )}
      </div>
    );
  }

  const src = resolveAvatarSrc(avatarId, name);
  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden shadow-sm ring-2 ring-white/85 dark:ring-white/15 transition-transform duration-300",
        SIZE_CLASSES[size],
        radius,
        className,
      )}
    >
      <img
        src={src}
        alt={name ? `${name} avatar` : "Character avatar"}
        className="h-full w-full object-cover select-none"
        draggable={false}
      />
      {online && (
        <span className="absolute bottom-0.5 right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400 shadow-sm" />
      )}
    </div>
  );
};
