import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';
import { STAFF_COOKIE, verifyStageCookie } from './lib/admin/staging-session';

const intlMiddleware = createMiddleware(routing);

// Flip the whole public site to a holding page by setting COMING_SOON=true.
// /studio and /api are excluded by the matcher below, so the CMS and webhooks
// keep working while the site is hidden.
const COMING_SOON = process.env.COMING_SOON === 'true';

// Internal review: preview hosts always serve the real site so the team can see
// it, while the public domains stay behind the holding page. Both the DO app
// hostname and preview.<domain> qualify — the latter because the *.ondigitalocean.app
// host isn't reliably reachable for everyone, whereas the team can already reach
// our own domain. Unlisted rather than secret — fine for review, not for
// anything private.
const PREVIEW_HOST = /^preview\.|\.ondigitalocean\.app$/;

function isPreview(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  return PREVIEW_HOST.test(host.split(':')[0] ?? '');
}

export default async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isAdmin = path === '/admin' || path.startsWith('/admin/');
  const isApi = path === '/api' || path.startsWith('/api/');
  const isStudio = path === '/studio' || path.startsWith('/studio/');
  // Enable ONLY on a separate staging app. The public site retains its existing
  // behaviour; staging pages, CMS route and API endpoints fail closed.
  if (process.env.AHOC_STAFF_STAGE_LOCK === 'true' && !isAdmin) {
    if (!await verifyStageCookie(req.cookies.get(STAFF_COOKIE)?.value)) {
      if (isApi) return NextResponse.json({error: 'Authentication required'}, {status: 401});
      return NextResponse.redirect(new URL('/admin', req.url));
    }
  }
  if (isAdmin || isApi || isStudio) {
    const response = NextResponse.next();
    if (process.env.AHOC_STAFF_STAGE_LOCK === 'true') response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return response;
  }
  if (COMING_SOON && !isPreview(req) && !req.nextUrl.pathname.startsWith('/coming-soon')) {
    const url = req.nextUrl.clone();
    url.pathname = '/coming-soon';
    return NextResponse.rewrite(url);
  }
  const response = intlMiddleware(req);
  if (process.env.AHOC_STAFF_STAGE_LOCK === 'true') response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

export const config = {
  matcher: ['/((?!_next|_vercel|.*\\..*).*)'],
};
