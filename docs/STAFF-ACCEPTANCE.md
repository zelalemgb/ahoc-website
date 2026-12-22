# AHOC staff acceptance and regression checks

Run only in an isolated disposable PostgreSQL database, never against real staff or public content.

## Workflow

- The studio opens full-screen; Manage content opens native CMS. Resize the split on desktop or switch panels on mobile.
- The agent receives the active preview page and language, visible semantic labels, existing text and bounded server-owned chat history. A simple explicit hero replacement resolves against the actual homepage target without a paid request. If an event is featured, the agent must not silently edit hidden fallback copy. A bare clarification retains the earlier requested replacement.
- Save Draft stores the private revision. Preview opens the saved revision at its actual website route and language. Publish makes it visible on the ordinary website. A new unpublished record must not appear through public routes.
- Chat proposals automatically render a saved private draft. Explicit staff approval publishes the exact revision. A newer manual edit invalidates an older agent proposal.
- Manual previews are query-bound to an authenticated staff-host request, not a site-wide switch. Public viewing remains published-only.
- Images are database-backed; uploads are capped at 3 MB. Upload a new asset and replace the relation rather than mutating bytes of published media.
- Payments, authentication, infrastructure and arbitrary code execution remain protected.

## Repeat the tests

1. node --experimental-strip-types tests/grounding.test.mts
2. npm run build
3. Supply AHOC_LOCAL_PG_BIN, AHOC_LOCAL_PG_CLIENT and CHROMIUM paths; run bash scripts/test-chat-local.sh.
4. In a fresh disposable fixture run bash scripts/test-release-local.sh for public launch and design boundaries.

These suites use real database persistence and browser forms with a mocked provider. They check imported homepage data, drafts, localized publication, media, content creation, recovery, invalid input and permission behavior. No live staff allowance is spent. Hosted smoke testing should not publish synthetic test content.
