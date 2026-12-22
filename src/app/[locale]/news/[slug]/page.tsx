import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PortableText, type PortableTextBlock } from '@portabletext/react';
import { PageShell } from '@/components/layout/page-shell';
import { sanityFetch } from '@/sanity/lib/fetch';
import { NEWS_BY_SLUG_QUERY } from '@/sanity/lib/queries';
import { urlForImage } from '@/sanity/lib/image';
import type { Image } from 'sanity';
type Story={title?:{en?:string;am?:string};excerpt?:{en?:string;am?:string};publishedAt?:string;coverImage?:Image;body?:PortableTextBlock[]};
export default async function StoryPage({params}:{params:Promise<{locale:string;slug:string}>}) {
 const {locale,slug}=await params;setRequestLocale(locale);
 const story=await sanityFetch<Story|null>({query:NEWS_BY_SLUG_QUERY,params:{slug},fallback:null});
 if(!story) notFound();const lang=locale==='am'?'am':'en';
 return <PageShell eyebrow={lang==='am'?'ጽሑፎች':'Stories'} title={story.title?.[lang]??story.title?.en??''}>
 {story.coverImage?.asset&&<img src={urlForImage(story.coverImage).width(1200).url()} alt="" className="w-full mb-6"/>}
 {story.excerpt?.[lang]&&<p className="text-xl mb-6">{story.excerpt[lang]}</p>}
 {story.body?.length&&<div className="space-y-4"><PortableText value={story.body}/></div>}
 </PageShell>
}
