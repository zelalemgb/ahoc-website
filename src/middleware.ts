import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
const intl=createMiddleware(routing);
const isStage=process.env.AHOC_STAFF_STAGE_LOCK==='true';
export default function middleware(req:NextRequest){
 const path=req.nextUrl.pathname;
 if(path==='/admin'||path.startsWith('/admin/')||path==='/cms'||path.startsWith('/cms/')||path==='/studio'||path.startsWith('/studio/')||path==='/api/cms'||path.startsWith('/api/cms/')) {
  const res=NextResponse.next();if(isStage)res.headers.set('X-Robots-Tag','noindex, nofollow');return res;
 }
 if(path.startsWith('/api/'))return isStage?NextResponse.json({error:'Legacy API disabled on staff preview'},{status:403}):NextResponse.next();
 if(process.env.COMING_SOON==='true'&&!/^preview\.|\.ondigitalocean\.app$/.test(req.headers.get('host')??'')&&!path.startsWith('/coming-soon')){const url=req.nextUrl.clone();url.pathname='/coming-soon';return NextResponse.rewrite(url);}
 const res=intl(req);if(isStage)res.headers.set('X-Robots-Tag','noindex, nofollow');return res;
}
export const config={matcher:['/((?!_next|_vercel|.*\\..*).*)']};
