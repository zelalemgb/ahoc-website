/* eslint-disable @next/next/no-img-element */
import { getLocale,getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { SectionHead } from './section-head';
import { cmsFetch } from '@/cms/content';
import { SITE_SETTINGS_QUERY,SPACES_QUERY } from '@/cms/queries';
import { localText,type SiteSettings,type SpaceEntry } from '@/cms/editorial-types';

const ORIGINAL=[
 {key:'gallery',am:'ጋለሪ',img:'/images/space-gallery.jpg'},
 {key:'auditorium',am:'አዳራሽ',img:'/images/space-audiovisual.jpg'},
 {key:'library',am:'ቤተ-መጻሕፍትና የስጦታ ሱቅ',img:'/images/space-library.jpg'},
 {key:'cafe',am:'ካፌና ባር',img:'/images/space-cafe.jpg'}
] as const;
export async function Spaces(){
 const [locale,t,settings,records]=await Promise.all([getLocale(),getTranslations('home.spaces'),cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null}),cmsFetch<SpaceEntry[]>({query:SPACES_QUERY,fallback:[]})]);
 const cards=settings?.contentInitialized||records.length?records.filter(r=>r.showOnHome!==false).map(r=>({id:r._id,title:localText(r.title,locale),am:r.amharicLabel,caption:localText(r.caption,locale),img:r.image?.url,alt:r.image?.alt})):
 ORIGINAL.map(r=>({id:r.key,title:t(`items.${r.key}`),am:r.am,caption:r.key==='cafe'?t('caption.cafe'):'',img:r.img,alt:''}));
 return <section data-ahoc-design="section" className="px-5 py-[clamp(56px,8vw,110px)] sm:px-10"><div className="mx-auto max-w-shell">
   <SectionHead kicker={t('kicker')} title={t('title')} link={{href:'/spaces',label:t('viewAll')}}/>
   <div data-ahoc-design="spaces-grid" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{cards.map(c=><Link key={c.id} href="/spaces" className="group block">
     <div className="mb-3.5 aspect-[3/4] overflow-hidden bg-paper-2">{c.img&&<img alt={c.alt??''} src={c.img} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"/>}</div>
     <h3 className="text-base font-extrabold tracking-[0.01em]">{c.title}</h3>
     {c.am&&<small lang="am" className="mt-0.5 block font-ethiopic text-[13px] text-ink/50">{c.am}</small>}
     {c.caption&&<small className="mt-0.5 block text-[13px] text-maroon">{c.caption}</small>}
   </Link>)}</div></div></section>;
}
