import { setRequestLocale, getTranslations } from 'next-intl/server';
import { PageShell } from '@/components/layout/page-shell';
import { Link } from '@/i18n/navigation';
import { sanityFetch } from '@/sanity/lib/fetch';
import { EVENTS_ON_VIEW_QUERY, EVENTS_UPCOMING_QUERY, EVENTS_PAST_QUERY } from '@/sanity/lib/queries';
import type { Image } from 'sanity';
import { urlForImage } from '@/sanity/lib/image';

type Item = {_id:string;title?:{en?:string;am?:string};slug?:{current?:string};startDate?:string;endDate?:string;image?:Image};
export default async function WhatsOnPage({params}:{params:Promise<{locale:string}>}) {
  const {locale}=await params; setRequestLocale(locale);
  const t=await getTranslations('nav');
  const [on,upcoming,past]=await Promise.all([EVENTS_ON_VIEW_QUERY,EVENTS_UPCOMING_QUERY,EVENTS_PAST_QUERY].map(query=>sanityFetch<Item[]>({query,fallback:[]})));
  const am=locale==='am';
  return <PageShell eyebrow={am?'የዝግጅት መርሐ ግብር':'Calendar'} title={t('whatsOn')} wide>
    {[[am?'አሁን በመካሄድ ላይ':'On view',on],[am?'መጪ ዝግጅቶች':'Upcoming',upcoming],[am?'ያለፉ ዝግጅቶች':'Past events',past]].map(([label,items])=>(
      <section key={String(label)} className="mb-14"><h2 className="text-2xl font-bold mb-4">{String(label)}</h2>
        {(items as Item[]).length===0?<p>{am?'የታተመ መርሐ ግብር የለም።':'No published events.'}</p>:<div className="grid gap-6 md:grid-cols-3">{(items as Item[]).map(item=>(
          <article key={item._id} className="border-b pb-5">
            {item.image?.asset&&<img className="w-full aspect-[4/3] object-cover mb-3" src={urlForImage(item.image).width(800).url()} alt=""/>}
            <h3 className="font-bold text-lg">{item.slug?.current?<Link href={'/whats-on/'+item.slug.current}>{item.title?.[am?'am':'en']??item.title?.en??''}</Link>:item.title?.[am?'am':'en']}</h3>
            {item.startDate&&<p className="text-sm">{new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'Africa/Addis_Ababa'}).format(new Date(item.startDate))}</p>}
          </article>))}</div>}
      </section>))}
  </PageShell>
}
