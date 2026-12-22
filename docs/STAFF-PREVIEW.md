# AHOC private staff preview (Payload CMS)

The /admin route redirects to the self-hosted Payload CMS at /cms. Use a separate DigitalOcean App Platform application attached to its dedicated PostgreSQL database. Keep public main and the live site unchanged.

## Deployment
- Node 22.23.5+ in the supported Node 22 series (or supported 24/26).
- npm ci and npm run build; start the isolated app with npm run start:stage.
- AHOC_STAFF_STAGE_LOCK=true, COMING_SOON=false, DATABASE_URL bound to the isolated database only; AHOC_ADMIN_SESSION_SECRET (or PAYLOAD_SECRET) is a strong server-only value. Configure AHOC_ADMIN_DEMO_PASSWORD in staging only; on an empty database the CMS seeds preview@ahoc.local as publisher.
- start:stage applies the checked-in Payload schema migration before running Next.js. Never run the staging migration against the production ticketing database.
- Media files are stored in staging PostgreSQL, capped at 3 MB each. This is a temporary evaluation solution, not a production media backend. Budget and configure durable object storage before expanding uploads.
- The site preview requires the same staff account as the CMS; published pages use Payload Local API only. Edits and uploads do not require a separate SaaS login. Drafts remain unpublished; preview renders the current staging-published revision. The staging site has no production publish connection.
- Owners administer individual accounts; editors draft; publishers can publish. The initial shared publisher is for a demonstration only, not a permanent staff identity.
- Legacy payment and ticket APIs are disabled on staging. The coding agent provider selector and $10 allocation are UI placeholders; no API keys, agent calls, credit balances or actual production publishing are enabled yet.

## Test before sharing
Anonymous access cannot view private site or media; bad credentials are rejected; staff login works; event, story and hero draft/publish/restore work; page preview updates; permissions enforce owner/publisher/edit roles; media survives a service restart. Do not present the agent or public launch as enabled.
