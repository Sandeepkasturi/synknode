import React from "react";
import { motion } from "framer-motion";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Github, Globe, Mail, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.png";

const About: React.FC = () => {
  return (
    <div className="min-h-screen bg-background relative selection:bg-primary/20 app-shell">
      <Header />
      <main className="container max-w-2xl mx-auto px-4 pt-12 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-8"
        >
          {/* Brand */}
          <div className="text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-[var(--border-hairline)] shadow-sm mx-auto">
              <img src={logo} alt="SynkNode" className="w-full h-full object-cover" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">
              About SynkNode
            </h1>
            <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
              Industrial-precision peer-to-peer file streaming, smart document scanning, and local browser vault — built by SKAV TECH.
            </p>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.dispatchEvent(new CustomEvent("synknode:open-welcome"))}
                className="rounded-lg text-xs"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5 text-[#2563EB]" />
                View What&apos;s New
              </Button>
            </div>
          </div>

          {/* Architecture Story */}
          <div className="surface-card p-6 space-y-4">
            <h2 className="font-bold text-lg text-foreground">Architecture &amp; Purpose</h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              SynkNode eliminates bloated upload wait times and account friction. Using ephemeral Supabase Realtime Broadcast signaling and 4-channel parallel WebRTC DataChannels, files move directly browser-to-browser at up to 5 GB per file with zero file bytes persisted on our database.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              For campus classrooms and asynchronous delivery to SRGEC staff, SynkNode pairs direct P2P rooms with an organized FIFO Drop Queue, a built-in computer-vision Scan-to-Document studio (PDF, DOCX, JPG, PNG), and a strictly local IndexedDB My Space vault.
            </p>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Max P2P File", value: "5.0 GB" },
              { label: "P2P Channels", value: "4× Parallel" },
              { label: "Local My Space", value: "2.0 GB" },
              { label: "SRGEC Queue", value: "72h Auto-Clean" },
            ].map((spec) => (
              <div
                key={spec.label}
                className="surface-card p-4 text-center"
              >
                <p className="font-mono text-base font-bold text-[#2563EB]">{spec.value}</p>
                <p className="text-[11px] text-muted-foreground mt-1">{spec.label}</p>
              </div>
            ))}
          </div>

          {/* Creator */}
          <div className="surface-card p-6 space-y-4">
            <h2 className="font-bold text-lg text-foreground">Built by</h2>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center">
                <span className="font-mono text-base font-bold text-[#2563EB]">SK</span>
              </div>
              <div>
                <p className="font-semibold text-foreground">Sandeep Kasturi</p>
                <p className="text-xs text-muted-foreground">SKAV TECH · Full-stack Developer</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {[
                { icon: Globe, href: "https://skavtechs.vercel.app", label: "Website" },
                { icon: Github, href: "https://github.com/sandeepkasturi", label: "GitHub" },
                { icon: Mail, href: "mailto:skavtech.in@gmail.com", label: "Email" },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-xs text-muted-foreground hover:text-foreground border border-[var(--border-hairline)] transition-colors"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </a>
              ))}
            </div>
          </div>
        </motion.div>
      </main>
      <Footer />
    </div>
  );
};

export default About;
