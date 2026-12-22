import { setRequestLocale,getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { RichText } from '@payloadcms/richtext-lexical/react';
import type { ComponentProps } from 'react';
type RichData=ComponentProps<typeof RichText>['data'];
import { PageShell } from '@/components/layout/page-shell';
import { cmsFetch } from '@/cms/content';
import { NEWS_BY_SLUG_QUERY } from '@/cms/queries';
import { urlForImage } from '@/cms/types';
import type { Image } from '@/cms/types';
type Story={title?:{en?:string;am?:string};excerpt?:{en?:string;am?:string};publishedAt?:string;coverImage?:Image;body?:{en?:RichData;am?:RichData}};
export default async function StoryPage({params}:{params:Promise<{locale:string;slug:string}>}) {
 const {locale,slug}=await params;setRequestLocale(locale);const c=await getTranslations('stories');
 const story=await cmsFetch<Story|null>({query:NEWS_BY_SLUG_QUERY,params:{slug},fallback:null});
 if(!story) notFound();const lang=locale==='am'?'am':'en';
 return <PageShell eyebrow={c('detailEyebrow')} title={story.title?.[lang]??story.title?.en??''}>
 {story.coverImage?.asset&&<img src={urlForImage(story.coverImage).width(1200).url()} alt="" className="w-full mb-6"/>}
 {story.excerpt?.[lang]&&<p className="text-xl mb-6">{story.excerpt[lang]}</p>}
 {(story.body?.[lang]??story.body?.en)&&<div className="space-y-4"><RichText data={(story.body?.[lang]??story.body?.en)!}/></div>}
 </PageShell>
}
