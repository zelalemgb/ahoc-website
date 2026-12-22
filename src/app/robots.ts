import type { MetadataRoute } from 'next';
import {requestSiteKind} from '@/cms/site-host';
import {publicSiteIsLive} from '@/cms/public-site';

const base=process.env.NEXT_PUBLIC_SITE_URL??'https://addishouseofculture.com';
export const dynamic='force-dynamic';
export default async function robots():Promise<MetadataRoute.Robots>{
 const kind=await requestSiteKind();
 if(kind==='staff'||kind==='unknown'||kind==='public'&&!await publicSiteIsLive())return {rules:{userAgent:'*',disallow:'/'}};
 return {rules:{userAgent:'*',allow:'/',disallow:['/studio','/cms','/admin','/api/cms']},sitemap:`${base}/sitemap.xml`};
}
