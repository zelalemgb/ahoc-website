# AHOC staff workspace: isolated implementation and acceptance

**Scope:** December 22, 2026. Base: the staging build at commit `435d4fa5`. All changes and verification were isolated from DigitalOcean, using a disposable localhost PostgreSQL database and Chromium. No hosted content, draft, candidate, domain, configuration or deployment was changed. No production credentials or real provider requests were used.

## A. Section-based CMS

**Implemented:** The Manage content view now groups actual saved records by website section (homepage hero, mission, events, spaces, visit information, individual pages, artists, stories, navigation, footer, search/common text and media). All 103 imported bilingual text keys map exactly once. Each section loads its actual images, saved values and relevant switches; draft and published values are distinguished. Staff open the original native Payload form beside the record list with English/Amharic selection and original draft, preview, publication, version and trash controls. Reading content does not write or reseed it. No schema migration or new content store. Use Refresh content after saving to refresh the section list.

**Evidence:** New dedicated browser UAT passed seven scenarios: seeded homepage image and headline, native Save Draft and separate published text, private preview and explicit synthetic publication, other locale preserved, Amharic load, settings saved privately, existing spaces/artists/pages/media browsing and event creation form. The original full browser regression subsequently passed on the combined branch; see below.

## B. Nontechnical design workflow

**Implemented:** The ordinary design prompt is routed to a structured visual-design response instead of requiring staff to operate a code patch. A single response can propose multiple supported settings. The server validates the exact published baseline, allowlisted values, ranges, uniqueness and responsive minimum/maximum; only a validated revision can render. It opens a private website preview automatically without a manual validator. Progress and failures are surfaced in the workspace, with no technical patch shown. Earlier saved design revisions remain reopenable. An obvious unsupported combined layout/palette request is rejected before calling the model; no partial text change, no charge. Other unsupported or invalid model outputs cannot become candidates. Explicit four-view review and confirmation remain mandatory for publication. The earlier isolated Codex proposal API remains available for compatibility, but arbitrary code is not executed in the staff website.

**Evidence:** Simulated model response for “Make the hero have a larger headline and reduce the mobile padding to 24px” resulted in actual rendered 68px maximum hero headline and 24px mobile padding. No manual validate/open clicks, and the published design stayed unchanged. Mixed text/two-column/palette request returned a clear refusal and preserved both existing unpublished candidate and published text. An out-of-range model setting was refused. Reopened saved candidate, reviewed four exact EN/AM desktop/mobile renders, confirmed publish in **disposable test data only**, and verified ordinary local website rendered the new revision while content stayed intact. No automatic publication. Chat history survived reload.

The preview now tracks client-side navigation inside the iframe as well as full page loads. Read-only browser check verified switching the preview from English to Amharic and back updates the composer context.

## C. Media regression

First rerun hit “No files were uploaded” when automation set the browser file input before verifying Payload had accepted it. The test now waits for the selected-file UI before submitting; if the selection did not register, it reselects once without submitting twice. Subsequent browser run successfully uploaded an actual image using the native form and verified retrieved bytes against the original. The regression also passed a separate image upload, replacement in a private global draft and reviewed synthetic publication. No immutable-media behavior or storage code was changed. The initial automation failure was observable, but its precise browser/hydration timing cause was not independently proven; a hosted upload failure has not been reproduced.

## D. Regression evidence

- Production build and TypeScript passed; unit tests passed for original key mapping, semantic grounding, numeric stylesheet safety, structured multi-setting validation, out-of-range/unknown/duplicate rejection and explicit unsupported request matching.
- Full local chat and CMS regression: 27 passed scenarios on the combined implementation, including draft persistence and preview, locale preservation, section records, media integrity, stale agent draft protection, event/story listing/detail, validation, recoverable trash/restore and anonymous staff-preview denial.
- Dedicated section editor: seven passed scenarios. Additional read-only language context: two passed scenarios.

## E. Limitations and hosted observations

This is not a real-provider acceptance test; provider responses were simulated and no real paid API requests or newly configured provider credentials were used. The browser, CMS, database, validation, preview and local publishing mechanisms were real. Supported direct visual changes are limited to the existing 16 numeric settings (spacing, size, width, typography and related presentation). Arbitrary two-column layouts, custom palettes, arbitrary new features or combined design/content publication are not implemented in this release. They must not be shown as successful. The preview does not establish general accessibility or mobile quality.

The user’s separate hosted acceptance notes are in [STAGING-UAT-2026-12-22.md](STAGING-UAT-2026-12-22.md). Other open issues from that session: native create/save flow can invite duplicate retries; event detail did not show date or venue; revert form may stay stale until reload; mobile navigation control and header/footer logo contrast need design review; full multi-type content changes are not yet supported. The iframe locale context mismatch and draft/published distinction have been addressed in the isolated work. The user's existing staging candidate and data remain untouched.

## F. Independent local browser sandbox

From a fresh checkout of the frozen test branch, run `bash scripts/start-local-staff-preview.sh` with compatible Node.js and PostgreSQL 17 installed. The script refuses a conflicting database or app port, seeds only a new temporary database, binds only localhost, uses a fake API key with a network-intercepting simulated provider, disables public launch, and leaves hosted services untouched. Keep the terminal open. Open **http://127.0.0.1:18082/admin**; email **preview@ahoc.local**, password **Local-Preview-Test-AHOC** (isolated demo credentials only).

Try:
1. Manage content → Homepage · Hero → edit the existing headline. Save Draft, Preview, then return to studio. Compare the draft with published text using Refresh content.
2. Chat: “Change the hero text to Stay tuned” (direct grounded local edit).
3. Chat: “Make the hero have a larger headline and reduce the mobile padding to 24px” (simulated model proposal, real automatic preview and review).
4. Chat: “Change the hero text to Stay tuned and use a two-column layout and custom palette” (server refusal, no credit spent, existing saved candidate retained).
5. Close the design preview without publishing.

The interactive simulator is intentionally restricted to known exercises and advises when an unfamiliar design request is entered. This sandbox tests product mechanics, not general real-model intelligence. Never reuse the hosted API key or point this fixture at hosted data. Ctrl+C stops only local processes; temporary data is retained for recovery.
