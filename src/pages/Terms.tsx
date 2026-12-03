import React from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

const Terms: React.FC = () => (
  <div className="min-h-screen bg-background app-shell">
    <Header />
    <main className="container max-w-3xl mx-auto px-4 pt-12 pb-24">
      <div className="surface-card p-6 sm:p-8 space-y-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB] font-semibold">
            Legal
          </p>
          <h1 className="text-3xl font-bold mt-1 text-foreground">Terms &amp; Conditions</h1>
          <p className="text-xs text-muted-foreground mt-1">Last updated: December 2026</p>
        </div>

        <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <p>
            By accessing or using SynkNode, you agree to operate within applicable laws and these service terms.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">1. Acceptable Use &amp; Safety</h2>
          <p>
            You may not transmit malware, unauthorized copyrighted works, or abusive content. SynkNode blocks high-risk executable types in cloud queues and displays safety warning banners for executable/script extensions (such as <code>.exe</code>, <code>.bat</code>, <code>.sh</code>, <code>.apk</code>, and <code>.dmg</code>) in P2P transfers, but senders and receivers remain responsible for files exchanged.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">2. Transfer &amp; Storage Limits</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Direct P2P Rooms:</strong> Up to <strong>5.0 GB per file</strong> (<code>5,368,709,120</code> bytes) with unlimited files per queue. Room manifests auto-expire after 24 hours. Transfers over 500 MB require a direct P2P connection (relayed TURN paths are restricted).
            </li>
            <li>
              <strong>SRGEC Drop Queue:</strong> Up to <strong>100 MB per file</strong>, <strong>5 GB per batch</strong>, and a <strong>50 GB rolling 24-hour allowance</strong> per sender. Undelivered items auto-expire within 72 hours.
            </li>
            <li>
              <strong>Local My Space:</strong> Up to <strong>2.0 GB</strong> stored locally inside your browser&apos;s IndexedDB (subject to your device&apos;s available disk quota).
            </li>
          </ul>

          <h2 className="text-foreground font-bold text-base pt-2">3. Device Usernames</h2>
          <p>
            Registered usernames must remain respectful and unique. System identifiers (such as <code>SRGEC</code> and <code>admin</code>) are reserved.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">4. Limitation of Liability</h2>
          <p>
            SynkNode is provided &ldquo;as is&rdquo; without warranties of any kind. SKAV TECH is not liable for data loss (including browser cache clearing of local My Space) or indirect damages arising from use of the service.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">5. Contact</h2>
          <p>
            For legal inquiries, contact{" "}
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

export default Terms;
