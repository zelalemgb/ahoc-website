import { setRequestLocale, getTranslations } from 'next-intl/server';
import { PageShell } from '@/components/layout/page-shell';
import { Link } from '@/i18n/navigation';
import { sanityFetch } from '@/sanity/lib/fetch';
import { NEWS_QUERY } from '@/sanity/lib/queries';
import { urlForImage } from '@/sanity/lib/image';
import type { Image } from 'sanity';
type Story={_id:string;title?:{en?:string;am?:string};slug?:{current?:string};excerpt?:{en?:string;am?:string};publishedAt?:string;coverImage?:Image};
export default async function NewsPage({params}:{params:Promise<{locale:string}>}) {
 const {locale}=await params;setRequestLocale(locale); const t=await getTranslations('nav');
 const stories=await sanityFetch<Story[]>({query:NEWS_QUERY,fallback:[]});const lang=locale==='am'?'am':'en';
 return <PageShell eyebrow={lang==='am'?'ከቡድናችን':'From the team'} title={t('news')} wide>
 {stories.length===0?<p>{lang==='am'?'የታተሙ ጽሑፎች የሉም።':'No stories published yet.'}</p>:<div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">{stories.map(story=><article key={story._id} className="border-b pb-6">
 {story.coverImage?.asset&&<img src={urlForImage(story.coverImage).width(800).url()} alt="" className="w-full aspect-[4/3] object-cover mb-4"/>}
 <h2 className="font-bold text-xl">{story.slug?.current?<Link href={'/news/'+story.slug.current}>{story.title?.[lang]??story.title?.en}</Link>:story.title?.[lang]}</h2>
 <p className="mt-2">{story.excerpt?.[lang]??story.excerpt?.en}</p>
 </article>)}</div>}
 </PageShell>
}
