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
            SynkNode is engineered so your file contents stay private. We do not sell, index, inspect, or retain files after delivery.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">1. Direct P2P Room Transfers</h2>
          <p>
            In Direct P2P mode, files stream directly from sender browser to receiver browser over DTLS 1.3-encrypted WebRTC DataChannels. Only lightweight room manifests (room code, filenames, byte sizes, and 24-hour expiry) are stored in PostgreSQL; SDP/ICE signaling travels ephemerally in memory via Realtime Broadcast, and optional encryption keys stay inside the URL <code>#hash</code>.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">2. Local My Space (On-Device Storage)</h2>
          <p>
            Files stored in <strong>My Space</strong> remain strictly inside your own browser&apos;s IndexedDB on your device. They are never uploaded to SynkNode servers unless you explicitly select and send them to a P2P room or the SRGEC queue.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">3. SRGEC Drop Queue</h2>
          <p>
            Files sent through the SRGEC Drop Queue are temporarily held in encrypted storage and automatically deleted immediately upon receiver download (or purged automatically after 72 hours).
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">4. Scan to Document Camera Processing</h2>
          <p>
            Smart edge detection, corner alignment, perspective cropping, and PDF/DOCX/JPG/PNG generation occur 100% locally in your browser memory. No raw camera frames leave your device unless you submit the resulting document.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">5. Device Username, IP &amp; Analytics</h2>
          <p>
            When you register a unique device username, your chosen handle, device label, and detected IP address are saved locally and in the device registry solely to prevent username collisions and organize active queues. We also log anonymized transfer metadata and visit counts for platform reliability.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">6. Contact</h2>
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
