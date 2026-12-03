import React from "react";
import { motion } from "framer-motion";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import {
  FolderLock,
  HardDrive,
  Lock,
  Radio,
  ScanLine,
  Shield,
  UserCheck,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: Radio,
    title: "4-Channel Direct P2P Streaming",
    description:
      "Stripes file chunks across 4 parallel unordered WebRTC DataChannels with 64–128 KB framing and high-watermark buffering for full ISP line speeds.",
  },
  {
    icon: HardDrive,
    title: "Up to 5 GB Per File · Unlimited Queue",
    description:
      "Sequential multiplexing streams 100+ files up to 5.0 GB each over a single peer connection with zero cloud storage required for P2P bytes.",
  },
  {
    icon: Zap,
    title: "Direct-to-Disk Folder Writing",
    description:
      "Using the File System Access API, receivers pick a destination folder once and stream multi-gigabyte files directly to disk without RAM bloat.",
  },
  {
    icon: ScanLine,
    title: "Smart Scan to Document",
    description:
      "Capture papers, ID cards, or notes with real-time edge outlining, 4-corner perspective warp, multi-slide decks, and export to PDF, DOCX, JPG, or PNG.",
  },
  {
    icon: FolderLock,
    title: "Local My Space (2 GB On-Device)",
    description:
      "Store private files strictly inside your own browser's IndexedDB on your device — never uploaded to SynkNode servers until you choose to send.",
  },
  {
    icon: UserCheck,
    title: "Device & Unique Username Registry",
    description:
      "Register your device with a unique handle and IP profile, check availability among registered users in real time, and see live network peers.",
  },
  {
    icon: Lock,
    title: "DTLS 1.3 + Key-in-URL Protection",
    description:
      "WebRTC encrypts all streams in transit via DTLS 1.3 while ephemeral #hash keys never leave your browser to Vercel or Supabase servers.",
  },
  {
    icon: Shield,
    title: "SRGEC Queue & Safety Checks",
    description:
      "Fallback SRGEC Drop Queue (100 MB/file, 72h auto-expiry) plus automatic warnings for risky executable extensions (.exe, .bat, .sh, .apk, .dmg).",
  },
];

const Features: React.FC = () => {
  return (
    <div className="min-h-screen bg-background relative selection:bg-primary/20 app-shell">
      <Header />
      <main className="container max-w-4xl mx-auto px-4 pt-12 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="text-center mb-10"
        >
          <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB] font-semibold mb-2">
            Capabilities
          </p>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Built for High-Trust File Transfer
          </h1>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto">
            Zero-storage 4-channel P2P streaming, smart document scanning, local device vault, and organized SRGEC room delivery.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {features.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.3 }}
              className="surface-card p-5 hover:border-[#2563EB]/50 transition-colors"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center flex-shrink-0">
                  <feature.icon className="h-5 w-5 text-[#2563EB]" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-foreground mb-1">{feature.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{feature.description}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Features;
