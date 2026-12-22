import { cmsFetch } from '@/cms/content';
import { SITE_SETTINGS_QUERY } from '@/cms/queries';
import type {SiteSettings} from '@/cms/editorial-types';
import { setRequestLocale } from 'next-intl/server';
import { Hero } from '@/components/sections/hero';
import { WhatsOn } from '@/components/sections/whats-on';
import { Statement } from '@/components/sections/statement';
import { Spaces } from '@/components/sections/spaces';
import { VisitBand } from '@/components/sections/visit-band';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await cmsFetch<SiteSettings | null>({query: SITE_SETTINGS_QUERY, fallback: null});

 const blocks={
   events:settings?.showHomeEvents!==false?<WhatsOn key="events"/>:null,
   mission:settings?.showStatement!==false?<Statement key="mission"/>:null,
   spaces:settings?.showHomeSpaces!==false?<Spaces key="spaces"/>:null,
 };
 const order: Array<keyof typeof blocks>=settings?.homeSectionOrder==='mission-first'?['mission','events','spaces']:settings?.homeSectionOrder==='spaces-first'?['spaces','events','mission']:['events','mission','spaces'];
 return <>{settings?.showHero!==false&&<Hero/>}{order.map(k=>blocks[k])}{settings?.showVisit!==false&&<VisitBand/>}</>;
}
