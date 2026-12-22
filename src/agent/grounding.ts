/** Semantic targets describe visible site controls, never internal database details. */
export type SiteLocale='en'|'am';
export type VisibleText={key:string;label:string;value:{en?:string;am?:string};visible:boolean};
export const targetLabels:Record<string,string>={
 'home.featured.emptyTitle':'Homepage hero headline (when no event is featured)',
 'home.featured.emptyBlurb':'Homepage hero description (when no event is featured)',
 'home.featured.onView':'Homepage hero eyebrow / on-view label',
 'home.featured.more':'Homepage hero featured event button',
 'home.planVisit':'Homepage hero plan-your-visit button',
 'home.whatsOn.title':'Homepage events section heading',
 'home.whatsOn.empty':'Homepage events empty-state message',
 'home.statement.body':'Homepage mission statement',
 'home.statement.kicker':'Homepage mission section label',
 'home.spaces.title':'Homepage spaces section heading',
 'home.visit.title':'Homepage visit section heading',
 'home.visit.hours':'Homepage weekday opening hours',
 'home.visit.hoursWeekend':'Homepage weekend opening hours',
};
export function pageContext(raw?:string){
 if(raw==='/coming-soon')return {locale:'en' as SiteLocale,section:'holding',page:'/coming-soon'};
 const m=raw?.match(/^\/(en|am)(?:\/([a-z0-9-]+)(?:\/[a-z0-9-]+)?)?$/);
 const locale:SiteLocale=m?.[1]==='am'?'am':'en';
 const slug=m?.[2]??'';
 const section:Record<string,string>={'whats-on':'calendar',news:'stories'};
 return {locale,section:section[slug]??(slug||'home'),page:m?raw!:'/'+locale};
}
export type Grounding={page:ReturnType<typeof pageContext>;visibleText:VisibleText[];featuredEvent:unknown;settings:Record<string,unknown>};
type HistoryTurn={prompt?:string|null;reply?:string|null};
type ExactResult={reply:string;draft:null;settings:null;textEdit:{key:string;locale:SiteLocale;value:string}|null};
const noEdit=(reply:string):ExactResult=>({reply,draft:null,settings:null,textEdit:null});
const clean=(s:string)=>s.trim().replace(/^(["“‘'])(.*)(["”’'])$/s,'$2').trim();
const fold=(s:string)=>clean(s).toLocaleLowerCase().replace(/[.?!]+$/,'').trim();
const editRequest=/^(?:please\s+)?(?:change|replace|update|set|edit|rename)\s+(?:the\s+)?(.+?)\s+(?:to|with)\s+(.+)$/i;
function targetKey(s:string){
 const target=fold(s).replace(/^(?:the\s+)?(?:home\s*page\s+|home\s+)?/,'');
 if(/^(?:hero(?:\s+card)?(?:\s+(?:text|heading|headline|title))?|main\s+(?:hero\s+)?(?:headline|heading|title)|homepage headline)$/.test(target))return 'home.featured.emptyTitle';
 if(/^hero(?:\s+card)?\s+(?:description|subtitle|subheading|blurb|body|paragraph)$/.test(target))return 'home.featured.emptyBlurb';
 if(/^hero(?:\s+card)?\s+(?:eyebrow|label|kicker)$/.test(target))return 'home.featured.onView';
 if(/^(?:hero|homepage)\s+(?:visit\s+)?(?:button|cta)(?:\s+(?:label|text))?$/.test(target))return 'home.planVisit';
 if(/^(?:mission|mission statement|our mission)(?:\s+text)?$/.test(target))return 'home.statement.body';
 return null;
}
/** Fast, free, conservative exact edits. Everything nuanced goes to the model.
 * A bare reply only clarifies an unresolved prior question, never replaces text by itself.
 */
export function resolveExactEdit(prompt:string,ctx:Grounding,history:HistoryTurn[]):ExactResult|null{
 let match=prompt.trim().match(editRequest);
 let suppliedOld:string|undefined;
 if(!match){
   const prev=history.at(-1);
   if(!prev?.prompt||!prev.reply||!/(?:exact[^.]{0,70}(?:key|text)|which[^.]{0,70}(?:text|headline)|identify[^.]{0,70}(?:key|text))/i.test(prev.reply)||prompt.trim().length>110)return null;
   match=history.slice(-4).reverse().map(t=>t.prompt?.trim().match(editRequest)).find(Boolean)??null;
   if(!match)return null;
   suppliedOld=fold(prompt);
 }
 const target=match[1]!,replacement=clean(match[2]!);
 // Don't interpret multi-step commands, conditional requests, formatting or questions as literal copy.
 if(!replacement||replacement.length>160||/[\n\r<>]/.test(replacement)||/\b(?:and (?:then|also|change|update|publish|make|add|remove)|if |unless |without |or |in both languages|on mobile)\b/i.test(replacement)||/\?$/.test(replacement))return null;
 let locale=ctx.page.locale;
 let t=target;
 if(/\benglish\b/i.test(t)){locale='en';t=t.replace(/\benglish\b/ig,'').trim();}
 if(/\bamharic\b/i.test(t)){locale='am';t=t.replace(/\bamharic\b/ig,'').trim();}
 let key=targetKey(t);
 if(key?.startsWith('home.featured')&&ctx.page.section==='holding')return noEdit('This is the separate public holding page, not the homepage hero. Its copy is not editable through the homepage fields. No change was made.');
 if(key?.startsWith('home.featured')&&ctx.page.section!=='home'&&!/\bhome\s*page\b/i.test(t))return noEdit('You are viewing a different page. Do you mean its heading, or the homepage hero?');
 if(!key){
   const hits=ctx.visibleText.filter(r=>r.visible&&r.key.startsWith(ctx.page.section+'.')&&fold(r.value[locale]??r.value.en??'')===fold(t));
   if(hits.length===1)key=hits[0]!.key;
 }
 if(!key)return null;
 const row=ctx.visibleText.find(r=>r.key===key);
 if(!row||!row.visible){
   if(key.startsWith('home.featured')&&ctx.settings.showHero===false)return noEdit('The homepage hero is currently turned off. Should I turn it back on, or are you editing a different section?');
   if(key.startsWith('home.featured.empty')&&ctx.featuredEvent)
     return noEdit('The hero currently displays a featured event, rather than a standalone headline. I can help you change that event or prepare a design change for a separate hero headline. Which would you prefer?');
   return null;
 }
 const existing=row.value[locale]??row.value.en??'';
 if(suppliedOld!==undefined&&suppliedOld!==fold(existing))return null;
 if(fold(existing)===fold(replacement)&&existing===replacement)return noEdit('That text already says “'+replacement+'”. No change is needed.');
 const label=key==='home.featured.emptyTitle'?'hero headline':key==='home.featured.emptyBlurb'?'hero description':row.label;
 return {reply:'I’ll change the '+(locale==='am'?'Amharic':'English')+' '+label+' from “'+existing+'” to “'+replacement+'”. Review the draft in the preview before publishing.',draft:null,settings:null,textEdit:{key,locale,value:replacement}};
}
