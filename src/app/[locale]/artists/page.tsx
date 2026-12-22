/* eslint-disable @next/next/no-img-element */
import {setRequestLocale,getTranslations} from 'next-intl/server';
import {PageShell} from '@/components/layout/page-shell';
import {ARTISTS} from '@/lib/artists';
import {cmsFetch} from '@/cms/content';
import {ARTISTS_QUERY,SITE_SETTINGS_QUERY} from '@/cms/queries';
import {localText,type ArtistEntry,type SiteSettings} from '@/cms/editorial-types';
import {RichText} from '@payloadcms/richtext-lexical/react';
export default async function ArtistsPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;setRequestLocale(locale);const lang=locale==='am'?'am':'en';
 const [t,settings,records]=await Promise.all([getTranslations('artists'),cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null}),cmsFetch<ArtistEntry[]>({query:ARTISTS_QUERY,fallback:[]})]);
 const cards=settings?.contentInitialized||records.length?records.map(r=>({id:r._id,name:localText(r.title,locale),img:r.image?.url,alt:r.image?.alt,bio:r.bio?.[lang]??r.bio?.en})):ARTISTS.map(name=>({id:name,name,img:undefined,alt:undefined,bio:undefined}));
 return <PageShell eyebrow={t('eyebrow')} title={t('title')} wide><p className="max-w-prose">{t('intro')}</p>
 <ul className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3">{cards.map(c=><li key={c.id}>
  <div className="mb-3.5 aspect-[3/4] bg-paper-2 overflow-hidden">{c.img&&<img alt={c.alt??c.name} src={c.img} loading="lazy" className="w-full h-full object-cover"/>}</div>
  <h2 className="text-base font-extrabold tracking-[0.01em] text-ink">{c.name}</h2>
  {c.bio&&<div className="mt-2 text-sm"><RichText data={c.bio}/></div>}
 </li>)}</ul></PageShell>;
}
