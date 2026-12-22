# Isolated editor polish UAT — Dec 22, 2026

Base: local guarded preview transition commit `b7ec7331aaf38087f00a5b85cef1b64b7342293e`. New local checkout and branch `editor-save-revert-contrast`; no deployed or hosted changes. Existing earlier fixtures and sessions were not intentionally touched.

## Changes

- `src/cms/EmbeddedEditorState.tsx`: uses the native Payload successful document-save state to navigate from a stale create form to the exact persisted record and locale. Captures repeated Save Draft clicks synchronously during create, retaining native permissions and validation; when native request processing finishes without success, the guard permits retry. Tracks the native, explicitly confirmed Revert to Published modal and refreshes only when the native unpublished version count confirms success. The saving marker now also covers the confirmed revert and create redirect. Exposes only same-origin route identity/revision/state to the section host, not credentials or field values.
- `src/cms/SectionEditor.tsx`: synchronizes the section host's selected record, full editor URL, status notice and content list on native editor save/revert; the original native form remains mounted through same-document updates. The create heading becomes “Editing saved record” and the full editor link points to the actual ID and locale. Existing clean/dirty/saving departure guard remains.
- `src/components/layout/header.tsx`: replace semi-transparent sticky header and backdrop blur with a fully opaque paper-colored backing and explicit ink foreground, preserving sticky layout/nav/brand asset.

## Verification — actual localhost workspace, not offline harness

Installed Node 24.22.3, existing dependency copy, installed PostgreSQL 16 and Chrome, existing cached font bytes; no new package downloads or installations. Typecheck (`tsc --noEmit`), webpack production build and `git diff --check` passed. Separate loopback-only synthetic fixture 127.0.0.1:18088 with PostgreSQL 127.0.0.1:55439. Unchanged local-only mock provider, public launch disabled. Browser automation used its own synthetic test context and the existing local demo configuration, not staff's signed-in browser/profile.

`tests/editor-polish-local.cjs`:

1. Native Events Create new, fill fictional title and slug, click Save Draft twice in one browser event task. Exactly one POST to /api/cms/events with draft=true. Native form navigated to saved ID; section host label/link and list refreshed automatically.
2. Edit that saved event and Save Draft. Same ID persisted, subsequent update did not create again. Count increased by one, record remained draft. Event writes all draft=true.
3. Open seeded English Homepage Events kicker. Save fictional text draft, open native Revert confirmation, cancel: draft and form preserved.
4. Confirm native Revert on the same record. The form automatically displayed original seeded text, same ID and English locale; content list refreshed. API readback confirmed the draft equaled the original baseline and published English and Amharic text remained identical to before. Native revert necessarily restores the existing published snapshot; no new content or change was published.
5. Separate read-only browser check on the same unchanged build: mobile 390px viewport, footer really overlapped underneath sticky header, image loaded, fully opaque #F6F1E7 header and #231317 wordmark computed contrast 15.85:1. Desktop preview after scrolling to footer: same opaque surface, logo loaded, 15.85:1. No changes to the footer itself.
6. No Publish controls clicked or agent/design/release mutation requests; no provider call.

Tests 1–4 passed repeatedly, including in the fresh fixture after the Mac disconnected/reconnected. The early contrast attempt had a test-only viewport/timing/parser failure (default 800px outer viewport, escape in color parser, smooth-scroll delay), not a claimed pass. Corrected harness with 1480px outer viewport, explicit numeric parsing and instant scroll verified both mobile and desktop contrast separately on the same product build. The complete product three-file diff stayed unchanged between those runs. Contrast can be rerun with `AHOC_POLISH_TEST_ONLY=LOCAL_SYNTHETIC_18088 AHOC_POLISH_CONTRAST_ONLY=1 node tests/editor-polish-local.cjs`; omit the second environment variable for the CMS workflows plus contrast. Test records are clearly labelled fictional, private drafts in the disposable database; no permanent deletion.

## Limits

- Create/retry verified on Events; other native create types, real network failures and media upload need separate regression for the new marker changes. Confirmed/cancelled revert verified on seeded site text; no real staff data or production credentials. The revert test checks unchanged locale values, not clinical/provider or publish behavior. Logo backing remains opaque and wordmark contrast was measured; bespoke future uploaded logo artwork needs its own brand/accessibility review.
- Actual authenticated workspace was exercised by automated Chrome only, not an independent staff retest. No real-model behavior tested. Existing independent offline harness results remain separate.
- No deploy, push, hosted staging change, Publish, new credentials, download or installation. The Mac disconnected and old temporary fixture processes stopped externally; only this isolated 18088 test fixture was restarted with fictional data. Earlier source and other local review checkouts were not edited or restarted.
