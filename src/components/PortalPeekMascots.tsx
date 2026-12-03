import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAppSettings } from "@/context/AppSettingsContext";
import waveHiGif from "@/assets/mascots/mascot-wave-hi.gif";
import teaseWinkGif from "@/assets/mascots/mascot-tease-wink.gif";
import peekabooGif from "@/assets/mascots/mascot-peekaboo.gif";
import beckonCoolGif from "@/assets/mascots/mascot-beckon-cool.gif";
import pigWaveGif from "@/assets/mascots/mascot-pig-wave.gif";
import pigSassyGif from "@/assets/mascots/mascot-pig-sassy.gif";

interface PortalPeekMascotsProps {
  onOpenWelcome?: () => void;
}

const MASCOT_GIFS = [
  { id: "pig-wave", src: pigWaveGif, label: "Piggie waving hi" },
  { id: "wave-hi", src: waveHiGif, label: "Piko waving hi" },
  { id: "pig-sassy", src: pigSassyGif, label: "Piggie sassy wink" },
  { id: "tease-wink", src: teaseWinkGif, label: "Mimi teasing wink" },
  { id: "peekaboo", src: peekabooGif, label: "Nori playing peekaboo" },
  { id: "beckon-cool", src: beckonCoolGif, label: "Zed winking peace sign" },
] as const;

function pickRandomIndex(length: number, excludeIndex?: number): number {
  if (length <= 1) return 0;
  let next = Math.floor(Math.random() * length);
  if (excludeIndex !== undefined && next === excludeIndex) {
    next = (next + 1 + Math.floor(Math.random() * (length - 1))) % length;
  }
  return next;
}

/**
 * Desktop-only (`lg:block`, >= 1024px) portal loop circles controlled globally
 * by the Executive Admin Dashboard (`peekholeEnabled`).
 *
 * When disabled by Executive Admin, returns `null` with no background timers or DOM.
 */
export const PortalPeekMascots: React.FC<PortalPeekMascotsProps> = ({ onOpenWelcome }) => {
  const { peekholeEnabled } = useAppSettings();
  const [activeHole, setActiveHole] = useState<1 | 2>(() => (Math.random() < 0.5 ? 1 : 2));
  const [gifIndex, setGifIndex] = useState<number>(() => pickRandomIndex(MASCOT_GIFS.length));
  const [bonkedHole, setBonkedHole] = useState<1 | 2 | null>(null);

  useEffect(() => {
    if (!peekholeEnabled) return;
    MASCOT_GIFS.forEach((m) => {
      const preload = new Image();
      preload.src = m.src;
    });
  }, [peekholeEnabled]);

  const advanceRandomMascot = useCallback((currentHole: 1 | 2) => {
    setActiveHole(currentHole === 1 ? 2 : 1);
    setGifIndex((prev) => pickRandomIndex(MASCOT_GIFS.length, prev));
    setBonkedHole(null);
  }, []);

  useEffect(() => {
    if (!peekholeEnabled) return;
    const cycle = window.setInterval(() => {
      setActiveHole((prevHole) => (prevHole === 1 ? 2 : 1));
      setGifIndex((prev) => pickRandomIndex(MASCOT_GIFS.length, prev));
      setBonkedHole(null);
    }, 4600);

    return () => window.clearInterval(cycle);
  }, [peekholeEnabled]);

  if (!peekholeEnabled) return null;

  const handleBonk = (hole: 1 | 2) => {
    setBonkedHole(hole);
    window.setTimeout(() => {
      advanceRandomMascot(hole);
    }, 240);
  };

  const currentMascot = MASCOT_GIFS[gifIndex % MASCOT_GIFS.length];

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 hidden overflow-hidden lg:block"
      aria-hidden="true"
    >
      {/* Portal #1 (Top-Left Magenta/Violet Desktop Ring) */}
      <div className="absolute top-[104px] left-2 xl:left-5">
        <PortalSlot
          ringClass="portal-ring--magenta"
          active={activeHole === 1}
          bonked={bonkedHole === 1}
          mascot={currentMascot}
          onBonk={() => handleBonk(1)}
        />
      </div>

      {/* Portal #2 (Bottom-Right Electric Blue/Cyan Desktop Ring) */}
      <div className="absolute bottom-5 right-2 xl:right-5">
        <PortalSlot
          ringClass="portal-ring--blue"
          active={activeHole === 2}
          bonked={bonkedHole === 2}
          mascot={currentMascot}
          onBonk={() => handleBonk(2)}
          onDoubleTap={onOpenWelcome}
        />
      </div>
    </div>
  );
};

interface PortalSlotProps {
  ringClass: string;
  active: boolean;
  bonked: boolean;
  mascot: (typeof MASCOT_GIFS)[number];
  onBonk: () => void;
  onDoubleTap?: () => void;
}

const PortalSlot: React.FC<PortalSlotProps> = ({
  ringClass,
  active,
  bonked,
  mascot,
  onBonk,
  onDoubleTap,
}) => {
  return (
    <div className="relative h-[156px] w-[104px] xl:h-[168px] xl:w-[114px]">
      {/* Layer 1: Dark Burrow Interior + Back Loop Ring */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-[104px] w-[104px] xl:h-[114px] xl:w-[114px] drop-shadow-md">
        <div className="absolute inset-[13px] rounded-full bg-zinc-950/95 shadow-[inset_0_8px_16px_rgba(0,0,0,0.9)]" />
        <div className={`portal-ring ${ringClass} absolute inset-0 rounded-full`} />
      </div>

      {/* Layer 2: Chute locked to inner hole width so characters stay neatly contained */}
      <div
        className="absolute inset-x-[13px] top-0 bottom-[13px] flex items-end justify-center overflow-hidden"
        style={{
          borderBottomLeftRadius: "9999px",
          borderBottomRightRadius: "9999px",
        }}
      >
        <AnimatePresence mode="wait">
          {active && (
            <motion.button
              key={mascot.id}
              type="button"
              onClick={onBonk}
              onDoubleClick={onDoubleTap}
              title="Tap me!"
              initial={{ y: "105%", scale: 0.9 }}
              animate={
                bonked
                  ? { y: "100%", scaleY: 0.56, scaleX: 1.12, rotate: 4 }
                  : {
                      y: ["104%", "-5%", "1%", "0%", "0%", "104%"],
                      scale: [0.9, 1.03, 0.99, 1, 1, 0.92],
                      rotate: [-2, 1.5, -1, 0, 0, 2],
                    }
              }
              exit={{ y: "105%", opacity: 0.85, transition: { duration: 0.14 } }}
              transition={{
                duration: bonked ? 0.2 : 4.5,
                times: bonked ? undefined : [0, 0.12, 0.2, 0.28, 0.88, 1],
                ease: "easeInOut",
              }}
              className="pointer-events-auto relative z-20 flex items-end justify-center w-full h-[112px] xl:h-[124px] cursor-pointer focus:outline-none bg-transparent border-0 p-0 origin-bottom"
            >
              <img
                src={mascot.src}
                alt={mascot.label}
                decoding="sync"
                className="w-full h-full object-contain object-bottom select-none pointer-events-none"
                draggable={false}
              />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Layer 3: Hollow Front Lower Crescent Lip Overlapping Character Waist */}
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-30 h-[104px] w-[104px] xl:h-[114px] xl:w-[114px]"
        style={{ clipPath: "polygon(0 52%, 100% 52%, 100% 100%, 0 100%)" }}
      >
        <div className={`portal-ring ${ringClass} absolute inset-0 rounded-full`} />
      </div>
    </div>
  );
};
