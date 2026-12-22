import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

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

export default function middleware(req: NextRequest) {
  if (COMING_SOON && !isPreview(req) && !req.nextUrl.pathname.startsWith('/coming-soon')) {
    const url = req.nextUrl.clone();
    url.pathname = '/coming-soon';
    return NextResponse.rewrite(url);
  }
  return intlMiddleware(req);
}

export const config = {
  matcher: ['/((?!api|studio|admin(?:/|$)|_next|_vercel|.*\\..*).*)'],
};
