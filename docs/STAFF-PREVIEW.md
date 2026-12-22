# Staff workspace preview

The new route is `/admin`. It uses the existing website and Sanity Studio. It is **not** a production identity system or an enabled agent service.

1. Use a separate staging deployment/hostname and Sanity staging dataset; register staging origin in Sanity CORS. Keep the public holding page and production data unchanged. Do not configure staging with payment or production database credentials.
2. Configure AHOC_ADMIN_DEMO_USER, AHOC_ADMIN_DEMO_PASSWORD (random strong value), and AHOC_ADMIN_SESSION_SECRET (at least 32 random characters) **only in staging**. Without those variables the route cannot sign in. Do not commit secret values.
3. Staff sign in to the demo workspace; Sanity Studio still requires its own authorized account. Embed Studio or open it in a separate tab. The site preview renders **published staging content**, not unpublished draft state. Refresh after publishing. For public use replace demo login with individual authenticated accounts, roles, revocation, brute-force controls and audit history.
4. In Site Settings, set the homepage hero image and optional homepage events/spaces and Stories navigation switches. Create Events and News/Stories using existing schemas. Approval and access follow Studio's configured roles. Verify all toggles and create/edit/remove a fictional event and story in staging prior to public publish.
5. Agent chat is deliberately disabled until a separate isolated runner, limited provider credentials, user-scoped authenticated API, credit enforcement and approved preview deployment flow exist. No provider calls or charges are made by the current implementation.

Development: `npm ci`, `npm run typecheck`, `npm run dev` then visit `http://localhost:3000/admin`. Agent credentials are not needed for ordinary CMS use. Test login with invalid credential, correct demo login, logout, expired or altered session, private staging access, and both locales.
