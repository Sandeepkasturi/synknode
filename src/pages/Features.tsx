import React from "react";
import { motion } from "framer-motion";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import {
  BarChart3,
  Building2,
  Infinity as InfinityIcon,
  Lock,
  ScanLine,
  Shield,
  Smartphone,
  UserCheck,
} from "lucide-react";

const features = [
  {
    icon: Building2,
    title: "Dedicated SRGEC Transfer Queue",
    description:
      "Send files directly into SRGEC's organized delivery queue and let authorized SRGEC staff inspect, preview, and download in real time.",
  },
  {
    icon: InfinityIcon,
    title: "Unlimited Files & Unlimited Size",
    description:
      "No arbitrary file count caps, per-file MB walls, or 24-hour quota blocks — concurrent upload queuing handles large multi-file batches reliably.",
  },
  {
    icon: ScanLine,
    title: "Smart Scan to Document",
    description:
      "Capture papers, ID cards, or notes with automated edge/corner detection, perspective cropping, multi-slide decks, and export to PDF, DOCX, JPG, or PNG.",
  },
  {
    icon: UserCheck,
    title: "Unique Username Registry (IP Hidden)",
    description:
      "Claim a unique sender handle with live availability checks to track your SRGEC sends while keeping your IP address hidden from public visibility.",
  },
  {
    icon: BarChart3,
    title: "Real-Time Activity & Analytics",
    description:
      "Track real files shared to SRGEC from your Profile Activity section plus full live queue visibility without mock placeholders.",
  },
  {
    icon: Shield,
    title: "Malware Screening & Auto-Cleanup",
    description:
      "Automatic signature checks block risky executables (.exe, .bat, .sh, .apk, .dmg) before upload, and delivered files are cleaned immediately.",
  },
  {
    icon: Lock,
    title: "Encrypted Transit & Private Controls",
    description:
      "All file uploads and downloads travel over TLS with temporary signed URLs; no files remain on storage after receiver delivery.",
  },
  {
    icon: Smartphone,
    title: "Edge-to-Edge PWA App",
    description:
      "One-click full-screen PWA installation across Desktop, Android, and iOS with Adaptive Light (Crisp Alabaster) & Dark (Matte Obsidian) modes.",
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
            Built for Fast, Focused File Delivery
          </h1>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto">
            Unlimited uploads to SRGEC, smart document scanning, privacy-first sender handles, and instant cleanup after delivery.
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
