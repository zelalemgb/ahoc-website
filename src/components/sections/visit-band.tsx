import {getTranslations} from 'next-intl/server';
import {cmsFetch} from '@/cms/content';
import {SITE_SETTINGS_QUERY} from '@/cms/queries';
import type {SiteSettings} from '@/cms/editorial-types';
import { ButtonLink } from '@/components/ui/button';

/** Light "Plan your visit" band with the key logistics + CTAs. */
export async function VisitBand() {
  const [t,settings]=await Promise.all([getTranslations('home.visit'),cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null})]);

  // PLACEHOLDER: the brief cites "[palace museum website]" without a URL.
  const PALACE_MUSEUM_URL = settings?.palaceMuseumUrl||'#';

  const info = [
    // Weekday and weekend hours differ, so this cell carries two lines.
    { b: t('hoursLabel'), v: [t('hours'), t('hoursWeekend')] },
    { b: t('whereLabel'), v: [t('where')] },
    { b: t('admissionLabel'), v: [t('admission')] },
  ];

  return (
    <section className="border-y border-line bg-paper-2 px-5 py-[clamp(40px,5vw,64px)] sm:px-10">
      <div className="mx-auto flex max-w-shell flex-wrap items-center justify-between gap-8">
        <div>
          <h2 className="font-display text-[clamp(26px,3.2vw,40px)] font-normal leading-none tracking-tight">
            {t('title')}
          </h2>
          <div className="mt-4 flex flex-wrap gap-10 text-sm">
            {info.map((i) => (
              <div key={i.b}>
                <b className="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-maroon">
                  {i.b}
                </b>
                {i.v.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-4 text-[13px] text-ink/60">
            <a
              href={PALACE_MUSEUM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-maroon"
            >
              {t('admissionNote')} →
            </a>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/visit">{t('directions')}</ButtonLink>
        </div>
      </div>
    </section>
  );
}
