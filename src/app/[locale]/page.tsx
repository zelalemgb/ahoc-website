import { sanityFetch } from '@/sanity/lib/fetch';
import { SITE_SETTINGS_QUERY } from '@/sanity/lib/queries';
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
  const settings = await sanityFetch<{showHomeEvents?: boolean; showHomeSpaces?: boolean} | null>({query: SITE_SETTINGS_QUERY, fallback: null});

  return (
    <>
      <Hero />
      {settings?.showHomeEvents !== false && <WhatsOn />}
      <Statement />
      {settings?.showHomeSpaces !== false && <Spaces />}
      <VisitBand />
    </>
  );
}
