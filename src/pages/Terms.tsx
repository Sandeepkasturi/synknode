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
            You may not transmit malware, unauthorized copyrighted works, or abusive content. SynkNode blocks high-risk executable and script file types automatically before upload.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">2. SRGEC Transfer Capacity &amp; Retention</h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Unlimited Uploads:</strong> Send unlimited files with unlimited file sizes directly to SRGEC, subject to device memory and network stability.
            </li>
            <li>
              <strong>Automatic Cleanup:</strong> Files are deleted immediately after SRGEC receiver download, and undelivered items expire within 72 hours.
            </li>
          </ul>

          <h2 className="text-foreground font-bold text-base pt-2">3. Device Usernames</h2>
          <p>
            Registered usernames must remain respectful and unique. System identifiers (such as <code>SRGEC</code> and <code>admin</code>) are reserved.
          </p>

          <h2 className="text-foreground font-bold text-base pt-2">4. Limitation of Liability</h2>
          <p>
            SynkNode is provided &ldquo;as is&rdquo; without warranties of any kind. SKAV TECH is not liable for interrupted transfers or indirect damages arising from use of the service.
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
