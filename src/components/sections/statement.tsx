/* eslint-disable @next/next/no-img-element */
import { getTranslations } from 'next-intl/server';
import {cmsFetch} from '@/cms/content';
import {SITE_SETTINGS_QUERY} from '@/cms/queries';
import type {SiteSettings} from '@/cms/editorial-types';

/**
 * The single brand-heavy moment: a full-width maroon block with a big
 * statement (V&A-style energy), one gold-highlighted word, and an image.
 */
export async function Statement() {
  const [t,settings]=await Promise.all([getTranslations('home.statement'),cmsFetch<SiteSettings|null>({query:SITE_SETTINGS_QUERY,fallback:null})]);

  return (
    <section className="bg-maroon text-paper">
      <div data-ahoc-design="section" className="mx-auto grid max-w-shell items-center gap-[clamp(30px,5vw,70px)] px-5 py-[clamp(56px,8vw,110px)] sm:px-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <div className="mb-5 text-xs font-extrabold uppercase tracking-[0.2em] text-gold">
            {t('kicker')}
          </div>
          <h2 className="font-display text-[clamp(30px,4vw,54px)] font-normal leading-none tracking-tight">
            {t.rich('body', {
              gold: (chunks) => <span className="text-gold">{chunks}</span>,
            })}
          </h2>
          <div lang="am" className="mt-5 font-ethiopic text-xl text-paper/70">
            {t('amharic')}
          </div>
        </div>
        <div className="hidden aspect-[4/5] overflow-hidden lg:block">
          {(settings?.statementImage?.url||!settings?.contentInitialized)&&<img
            alt={settings?.statementImage?.alt??""}
            className="h-full w-full object-cover"
            src={settings?.statementImage?.url??"/images/statement.jpg"}
            loading="lazy"
            decoding="async"
          />}
        </div>
      </div>
    </section>
  );
}
