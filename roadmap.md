# Redesign roadmap

- [x] Lock visual direction and approve implementation plan
- [x] Add new SynkNode brand mark and motion language
- [x] Apply Charcoal & Ember tokens and selected typography
- [x] Rebuild navigation, home bento workspace, analytics, transfer panel, and footer
- [x] Verify desktop and mobile layouts
- [x] Align secondary pages with the new application shell

## Sender feedback campaign

- [x] Add sender-only feedback announcement and survey
- [x] Collect demographic and product feedback safely
- [x] Run campaign from October 1–10, 2026
- [ ] Deliver a consolidated insights email after the campaign — blocked until a sender email domain is connected
- [x] Verify submission, visibility, and responsive layout

## Vercel build fix (Oct 2)
- [x] Regenerate pnpm-lock.yaml so Vercel's frozen-lockfile install passes (drizzle-kit, drizzle-orm, postgres were missing)

## Device-specific interface (Oct 6)
- [x] Match supplied dark desktop workspace and compact mobile transfer designs
- [x] Adapt sender, upload completion, receiver queue and navigation without changing transfer behavior
- [x] Verify desktop and mobile interactions

## Receiver download cleanup (Oct 14)
- [x] Permanently delete downloaded files from storage and the database after successful receiver download
- [x] Verify cleanup and preserve efficient delivery

## Android sharing and install guidance (Nov 14)
- [x] Restore Android shared-file intake and show actionable receive errors
- [x] Prompt visitors to install SynkNode with platform-specific guidance
- [ ] Verify share intake limits, preview routes, and current build diagnostics

## Warm responsive UI repair (Nov 16)
- [ ] Identify and fix the desktop layout collapse while preserving app workflows
- [ ] Match the supplied mobile reference and adapt its hierarchy for desktop
- [ ] Apply the requested warm, light palette across desktop and mobile
- [ ] Verify key screens at desktop and mobile sizes

## Selected security findings (Dec 2)
- [x] Restrict role checks to signed-in users and their own account
- [ ] Protect receiver login, transfer records, file storage, and visitor analytics with a server-mediated access flow — waiting for approval because this replaces current public access paths
- [ ] Re-scan and update only the findings selected for this request

## Admin controls and platform feedback (Dec 3)
- [ ] Apply settings and feedback tables with public submission/read-only settings and admin-only management
- [ ] Assign Executive Admin access to the requested signed-in account
- [ ] Verify access rules and realtime publication

## Transfer success ratings (Dec 29)
- [ ] Ask the sender for a 1–5-star rating after a successful upload
- [ ] Save the rating with the sender username and show totals, average, distribution, and recent entries in the Executive Dashboard
- [ ] Verify sender submission, admin-only visibility, and mobile/desktop presentation
