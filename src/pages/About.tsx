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
              High-trust file delivery and smart document scanning tailored for SRGEC — built by SKAV TECH.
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
              SynkNode removes unnecessary friction from campus and team file delivery. Senders simply enter or claim a unique username, drag or scan unlimited files of any size, and push straight into the SRGEC delivery queue.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Equipped with an integrated computer-vision Scan-to-Document workflow (PDF, DOCX, JPG, PNG), malware file-header checks, automatic cleanup after download, and privacy-first profiles where IPs stay hidden.
            </p>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "File Count", value: "Unlimited" },
              { label: "File Size", value: "Unlimited" },
              { label: "Scan Output", value: "PDF / DOCX" },
              { label: "SRGEC Queue", value: "Auto-Clean" },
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
