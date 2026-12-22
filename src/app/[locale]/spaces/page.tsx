/* eslint-disable @next/next/no-img-element */
import { setRequestLocale,getTranslations } from 'next-intl/server';
import { PageShell } from '@/components/layout/page-shell';
import { cmsFetch } from '@/cms/content';
import { SITE_SETTINGS_QUERY,SPACES_QUERY } from '@/cms/queries';
import { localText,type SiteSettings,type SpaceEntry } from '@/cms/editorial-types';
const ORIGINAL=[{key:'gallery',img:'/images/space-gallery.jpg'},{key:'auditorium',img:'/images/space-audiovisual.jpg'},{key:'library',img:'/images/space-library.jpg'},{key:'cafe',img:'/images/space-cafe.jpg'}] as const;
export default async function SpacesPage({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;setRequestLocale(locale);
 const [t,nav,names,settings,records]=await Promise.all([getTranslations('spaces'),getTranslations('nav'),getTranslations('home.spaces.items'),cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null}),cmsFetch<SpaceEntry[]>({query:SPACES_QUERY,fallback:[]})]);
 const cards=settings?.contentInitialized||records.length?records.map(r=>({id:r._id,title:localText(r.title,locale),description:localText(r.description,locale),img:r.image?.url,alt:r.image?.alt})):ORIGINAL.map(r=>({id:r.key,title:names(r.key),description:t(`items.${r.key}`),img:r.img,alt:''}));
 return <PageShell eyebrow={t('eyebrow')} title={nav('spaces')} wide><p className="max-w-prose">{t('intro')}</p>
   <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2">{cards.map(c=><section key={c.id}>
    <div className="mb-4 aspect-[4/3] overflow-hidden bg-paper-2">{c.img&&<img alt={c.alt??''} src={c.img} loading="lazy" decoding="async" className="h-full w-full object-cover"/>}</div>
    <h2 className="font-display text-[26px] font-normal leading-[1.02] tracking-tight text-ink">{c.title}</h2>
    <p className="mt-2 max-w-prose text-[15.5px]">{c.description}</p>
   </section>)}</div></PageShell>;
}
