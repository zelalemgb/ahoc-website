import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound, redirect } from 'next/navigation';
import {cookies} from 'next/headers';
import {previewTarget,manualPreviewTarget,PREVIEW_COOKIE} from '@/agent/preview';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Archivo, Archivo_Black, Noto_Sans_Ethiopic } from 'next/font/google';
import { routing, isValidLocale } from '@/i18n/routing';
import { Header } from '@/components/layout/header';
import { cmsUser, cmsReady, cmsFetch } from '@/cms/content';
import { SITE_SETTINGS_QUERY,PAGES_QUERY } from '@/cms/queries';
import type {SiteSettings,PageEntry} from '@/cms/editorial-types';
import { Footer } from '@/components/layout/footer';
import {requestSiteKind} from '@/cms/site-host';
import {publicSiteIsLive} from '@/cms/public-site';
import { DesignStyle } from '@/components/DesignStyle';

const sans = Archivo({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const display = Archivo_Black({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-display',
  display: 'swap',
});

const ethiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],
  weight: ['500', '700'],
  variable: '--font-ethiopic',
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://addishouseofculture.com';

  return {
    metadataBase: new URL(base),
    title: {
      default: `${t('siteName')} — ${t('tagline')}`,
      template: `%s · ${t('siteName')}`,
    },
    description: t('description'),
    openGraph: {
      title: t('siteName'),
      description: t('description'),
      type: 'website',
      locale,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const kind=await requestSiteKind();
  if(kind==='unknown')notFound();
  if(kind==='public' && (!cmsReady()||!await publicSiteIsLive()))redirect('/coming-soon');
  if(kind==='staff' && (!cmsReady()||!await cmsUser()))redirect('/cms/login');
  if (!isValidLocale(locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const user=kind==='staff'?await cmsUser():null;
  const manual=user?await manualPreviewTarget(String(user.id)):null;
  const previewJob=user&&!manual&&await previewTarget(String(user.id))?(await cookies()).get(PREVIEW_COOKIE)?.value:undefined;
  const [settings,pages]=await Promise.all([cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null}),cmsFetch<PageEntry[]>({query:PAGES_QUERY,fallback:[]})]);

  return (
    <html
      lang={locale}
      className={`${sans.variable} ${display.variable} ${ethiopic.variable}`}
    >
      <body className="flex min-h-screen flex-col" data-ahoc-preview-job={previewJob}>
        <DesignStyle locale={locale}/>
        {manual&&<div className="bg-maroon text-white text-sm px-5 py-2" role="status">Private CMS draft preview · Saved changes only · Not published</div>}
        <NextIntlClientProvider>
          <Header settings={settings} pages={pages}/>
          <main className="flex-1">{children}</main>
          <Footer settings={settings}/>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
