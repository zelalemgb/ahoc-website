import 'server-only';
import { cmsReady } from '@/cms/content';
import { activeDesign, DEFAULT_REVISION } from '@/agent/design-release';
import { canonicalCSS } from '@/agent/design-tokens';

/** Only validated active values are rendered on ordinary staff/public pages.
 * The unapproved candidate stylesheet is restricted to /:locale/design-review. */
export async function DesignStyle({locale:_locale}:{locale:'en'|'am'}){
 let rev=DEFAULT_REVISION;
 if(cmsReady()){
   try{rev=await activeDesign();}catch{/* Fail closed to the safe built-in contract. */}
 }
 return <style id="ahoc-design" data-design-revision={rev.id} data-design-digest={rev.digest}>{canonicalCSS(rev.tokens)}</style>;
}
