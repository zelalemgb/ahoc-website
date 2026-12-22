import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import {cmsUser} from '@/cms/content';
import {requestSiteKind} from '@/cms/site-host';
import {PREVIEW_COOKIE} from '@/agent/preview';
import {DESIGN_PREVIEW_COOKIE,previewDesign} from '@/agent/design-release';
import {canonicalCSS} from '@/agent/design-tokens';
import HomePage from '../page';
export const dynamic='force-dynamic';

/** Dedicated internal route: no ordinary public/staff navigation receives
 * unapproved styles, and no public host can read a design preview cookie. */
export default async function DesignReview({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{viewport?:string|string[]}>}){
 const {locale}=await params;const {viewport}=await searchParams;
 if((viewport!=='desktop'&&viewport!=='mobile')||(locale!=='en'&&locale!=='am')||await requestSiteKind()!=='staff')notFound();
 const user=await cmsUser(),jar=await cookies(),nonce=jar.get(DESIGN_PREVIEW_COOKIE)?.value;
 if(!user||!['publisher','owner'].includes(user.role)||!nonce||jar.has(PREVIEW_COOKIE))notFound();
 const candidate=await previewDesign(String(user.id),nonce,locale,viewport);
 if(!candidate)notFound();
 return <>
   <style id="ahoc-design-candidate" data-design-candidate="true" data-design-viewport={viewport} data-design-revision={candidate.id} data-design-digest={candidate.digest}>{canonicalCSS(candidate.tokens)}</style>
   <HomePage params={params}/>
 </>;
}
