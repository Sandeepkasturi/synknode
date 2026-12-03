import React from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

const Privacy: React.FC = () => (
  <div className="min-h-screen bg-background app-shell">
    <Header />
    <main className="container max-w-3xl mx-auto px-4 pt-12 pb-24">
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB] font-semibold">
            Privacy Policy
          </p>
          <h1 className="text-3xl font-bold mt-1 text-foreground">Privacy by Architecture</h1>
          <p className="text-xs text-muted-foreground mt-1">Last updated: December 2026</p>
        </div>

        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>
            SynkNode is engineered so your file contents stay private. We do not sell, index, inspect, or retain uploaded files after delivery.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">1. SRGEC Drop Queue</h2>
          <p>
            Files sent to SRGEC are held temporarily in encrypted storage only until picked up by an authorized SRGEC receiver, and are permanently removed right upon delivery (or purged automatically within 72 hours).
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">2. Scan to Document Camera Processing</h2>
          <p>
            Smart corner detection, edge outlining, perspective cropping, and PDF/DOCX/JPG/PNG packaging execute 100% locally inside your browser. No camera frames ever leave your device unless you choose to submit the final document to SRGEC.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">3. Device Usernames &amp; Hidden IP Privacy</h2>
          <p>
            When you register a unique username, only your handle and device label are saved to organize your SRGEC transfers and prevent collisions. Your IP address is never displayed publicly across profiles, sender headers, or directories.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">4. Contact</h2>
          <p>
            Questions or data removal inquiries? Reach us at{" "}
            <a className="text-[#2563EB] hover:underline font-medium" href="mailto:skavtech.in@gmail.com">
              skavtech.in@gmail.com
            </a>.
          </p>
        </div>
      </div>
    </main>
    <Footer />
  </div>
);

export default Privacy;
