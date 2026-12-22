import createMiddleware from 'next-intl/middleware';
import { NextResponse, NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { siteKind } from './cms/site-host-config';
import {MANUAL_PREVIEW_HEADER,MANUAL_PREVIEW_PARAM,parseManualPreview} from './cms/manual-preview';
const intl=createMiddleware(routing);

const staffPath=(path:string)=>['/admin','/cms','/studio','/api/cms'].some(p=>path===p||path.startsWith(p+'/'));
const staticPath=(path:string)=>path.startsWith('/_next/static/')||path==='/logo-mark.png'||path.startsWith('/images/')||path==='/favicon.ico';
function noindex(res:NextResponse){res.headers.set('X-Robots-Tag','noindex, nofollow');return res;}
function missing(){return new NextResponse('Not found',{status:404,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});}
export default function middleware(req:NextRequest){
 const path=req.nextUrl.pathname;
 let decoded:string;
 try{decoded=decodeURIComponent(path);}catch{return missing();}
 // Reject ambiguous encoding and traversal before routing protected endpoint names.
 if(/[%\\\x00-\x1f]/.test(decoded)||decoded.includes('//')||/(?:^|\/)\.{1,2}(?:\/|$)/.test(decoded))return missing();
 const kind=siteKind(req.headers.get('host'));
 if(kind==='unknown')return missing();
 if(kind==='public'){
   // Only intentionally public routes. Never forward a public-host request to
   // CMS APIs / UI / server actions or legacy payment/auth/order endpoints.
   if(!['GET','HEAD'].includes(req.method)||staffPath(decoded)||decoded==='/_next/image'||/^\/(?:en|am)\/tickets(?:\/|$)/.test(decoded)||/^\/tickets(?:\/|$)/.test(decoded))return missing();
   if(decoded.startsWith('/api/'))return /^\/api\/public-media\/[1-9]\d*$/.test(decoded)?NextResponse.next():missing();
   if(staticPath(decoded)||['/coming-soon','/robots.txt','/sitemap.xml'].includes(decoded))return NextResponse.next();
   // Public pages perform a database-backed, fail-closed launch check, and
   // render published content only. Do not cache host/user-specific HTML.
   const res=intl(req);res.headers.set('Cache-Control','private, no-store');return res;
 }
 if(kind==='staff'){
   if(staffPath(decoded))return noindex(NextResponse.next());
   if(decoded.startsWith('/api/'))return noindex(NextResponse.json({error:'Legacy API disabled on staff workspace'},{status:403}));
   if(staticPath(decoded)||decoded==='/_next/image'||['/coming-soon','/robots.txt','/sitemap.xml'].includes(decoded))return noindex(NextResponse.next());
   // Query-bound manual preview only on the staff host; remove any forged incoming internal header.
   const requestHeaders=new Headers(req.headers);requestHeaders.delete(MANUAL_PREVIEW_HEADER);
   const preview=req.nextUrl.searchParams.get(MANUAL_PREVIEW_PARAM);
   if(parseManualPreview(preview))requestHeaders.set(MANUAL_PREVIEW_HEADER,preview!);
   const staffReq=new NextRequest(req,{headers:requestHeaders});
   const res=noindex(intl(staffReq));res.headers.set('Cache-Control','private, no-store');return res;
 }
 // The old public application is unchanged when the new CMS mode is off.
 if(staffPath(decoded))return NextResponse.next();
 if(decoded.startsWith('/api/')||staticPath(decoded)||decoded==='/_next/image'||['/robots.txt','/sitemap.xml'].includes(decoded))return NextResponse.next();
 if(process.env.COMING_SOON==='true'&&!/^preview\.|\.ondigitalocean\.app$/.test(req.headers.get('host')??'')&&!decoded.startsWith('/coming-soon')){const url=req.nextUrl.clone();url.pathname='/coming-soon';return NextResponse.rewrite(url);}
 return intl(req);
}
// Do not exclude dotted paths: an image filename or encoded spelling must not
// create a bypass around the CMS/API hostname boundary.
export const config={matcher:['/((?!_next/static).*)']};
