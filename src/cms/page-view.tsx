/* eslint-disable @next/next/no-img-element */
import { notFound } from 'next/navigation';
import { PageShell } from '@/components/layout/page-shell';
import { RichText } from '@payloadcms/richtext-lexical/react';
import { cmsFetch } from './content';
import { PAGE_BY_SLUG_QUERY,SITE_SETTINGS_QUERY } from './queries';
import { localText,type PageEntry,type SiteSettings } from './editorial-types';

export async function CmsPage({slug,locale,fallback}:{slug:string;locale:string;fallback?:{title:string;eyebrow:string}}){
 const [page,settings]=await Promise.all([
  cmsFetch<PageEntry|null>({query:PAGE_BY_SLUG_QUERY,params:{slug},fallback:null}),
  cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null})
 ]);
 if(!page){if(!fallback||settings?.contentInitialized)notFound();return <PageShell title={fallback.title} eyebrow={fallback.eyebrow}/>;}
 const lang=locale==='am'?'am':'en';const body=page.body?.[lang]??page.body?.en;
 return <PageShell title={localText(page.title,locale)} eyebrow={localText(page.eyebrow,locale)}>
  {page.image?.url&&<img className="mb-7 w-full object-cover" src={page.image.url} alt={page.image.alt??''}/>}
  {body?<div className="space-y-4"><RichText data={body}/></div>:undefined}
 </PageShell>;
}
