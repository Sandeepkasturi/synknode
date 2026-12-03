import React from "react";
import { Laptop, ShieldCheck, Wifi } from "lucide-react";
import { Avatar3D } from "@/components/Avatar3D";
import type { P2PConnectionKind, P2PPeerProfile, P2PTransferStats } from "@/lib/p2pTransfer";
import { cn } from "@/lib/utils";

interface ConnectedPeerCardProps {
  peer: P2PPeerProfile;
  connectionKind: P2PConnectionKind;
  state: P2PTransferStats["state"];
}

/**
 * Displays live connected sender or receiver identity, device context,
 * and tunnel routing mode (Direct P2P vs TURN Relay) inside active P2P rooms.
 */
export const ConnectedPeerCard: React.FC<ConnectedPeerCardProps> = ({
  peer,
  connectionKind,
  state,
}) => {
  const isRelay = connectionKind === "relay";
  const isOnline = state === "connected" || state === "transferring" || state === "completed";

  return (
    <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/[0.06] px-3.5 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar3D
          avatarId={peer.avatarId}
          name={peer.username}
          size="sm"
          online={isOnline}
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="p2p-dot" />
            <p className="text-xs font-bold text-foreground truncate">
              @{peer.username}
            </p>
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              · {peer.role === "sender" ? "Sender" : "Receiver"}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
            <Laptop className="h-3 w-3 shrink-0" />
            <span className="truncate">{peer.deviceLabel || "Connected Browser Peer"}</span>
          </p>
        </div>
      </div>

      <span
        className={cn(
          "shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold",
          isRelay
            ? "bg-[#F59E0B]/15 text-[#F59E0B]"
            : "bg-[#10B981]/15 text-[#10B981]",
        )}
      >
        {isRelay ? <Wifi className="h-3 w-3" /> : <ShieldCheck className="h-3 w-3" />}
        {isRelay ? "Relay" : "Direct P2P"}
      </span>
    </div>
  );
};
