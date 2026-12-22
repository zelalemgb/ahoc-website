/* eslint-disable @next/next/no-img-element */
import { notFound } from 'next/navigation';
import {RichText} from '@payloadcms/richtext-lexical/react';
import type { RichData } from '@/cms/editorial-types';
import { setRequestLocale,getTranslations } from 'next-intl/server';
import type { Image } from '@/cms/types';
import { cmsFetch } from '@/cms/content';
import { EVENT_TICKETING_QUERY } from '@/cms/queries';
import { urlForImage } from '@/cms/types';
import { getSoldCounts, remaining } from '@/lib/tickets/availability';
import { TicketPicker, type TicketTypeView } from '@/components/tickets/ticket-picker';

// Live availability comes from the DB, so render per-request.
export const dynamic = 'force-dynamic';

type LocaleStr = { en?: string; am?: string };
type TT = { _key: string; name?: LocaleStr; price?: number; currency?: string; capacity?: number };
type EventDoc = {
  _id: string;
  title?: LocaleStr;
  startDate?: string;
  endDate?: string;
  space?:{title?:LocaleStr};
  summary?: LocaleStr;
  body?:{en?:RichData;am?:RichData};
  image?: Image;
  ticketTypes?: TT[];
};

export default async function EventPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);const c=await getTranslations('calendar');

  const event = await cmsFetch<EventDoc | null>({
    query: EVENT_TICKETING_QUERY,
    params: { slug },
    fallback: null,
  });
  if (!event) notFound();

  const l = locale as 'en' | 'am';
  const sold = process.env.AHOC_STAFF_STAGE_LOCK !== 'true' && event.ticketTypes?.length ? await getSoldCounts(event._id) : {};
  const title = event.title?.[l] ?? event.title?.en ?? '';
  const venue=event.space?.title?.[l]??event.space?.title?.en;
  const start=event.startDate&&Number.isFinite(Date.parse(event.startDate))?new Date(event.startDate):null;
  const end=event.endDate&&Number.isFinite(Date.parse(event.endDate))?new Date(event.endDate):null;
  const dates=new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Addis_Ababa'});

  const ticketTypes: TicketTypeView[] = (process.env.AHOC_STAFF_STAGE_LOCK === 'true' ? [] : event.ticketTypes ?? []).map((t) => ({
    key: t._key,
    name: t.name?.[l] ?? t.name?.en ?? 'Ticket',
    price: t.price ?? 0,
    currency: t.currency ?? 'ETB',
    remaining: remaining(t.capacity, sold[t._key] ?? 0),
  }));

  return (
    <div className="mx-auto max-w-shell px-5 py-16 sm:px-10">
      <div className="grid gap-10 lg:grid-cols-[1.3fr_0.7fr]">
        <div>
          {event.image ? (
            <div className="mb-8 aspect-video overflow-hidden rounded-sm bg-paper-2">
              <img
                alt=""
                className="h-full w-full object-cover"
                src={urlForImage(event.image).width(1200).height(675).url()}
              />
            </div>
          ) : null}
          <h1 className="font-display text-[clamp(32px,4.5vw,56px)] leading-[0.98]">{title}</h1>
          {(start||venue)&&<dl className="mt-5 grid gap-3 border-y border-line py-4 text-sm text-ink/80" aria-label={c('dateTime')}>
            {start&&<div><dt className="font-bold text-ink">{c('dateTime')}</dt><dd className="mt-1"><time dateTime={event.startDate}>{dates.format(start)}</time>{end&&end>start&&<> – <time dateTime={event.endDate}>{dates.format(end)}</time></>}<span className="ml-1 text-xs text-ink/60">({c('addisTime')})</span></dd></div>}
            {venue&&<div><dt className="font-bold text-ink">{c('venue')}</dt><dd className="mt-1">{venue}</dd></div>}
          </dl>}
          {event.summary ? (
            <p className="mt-4 max-w-prose text-lg text-ink/70">
              {event.summary[l] ?? event.summary.en}
            </p>
          ) : null}
          {(event.body?.[l]??event.body?.en)&&<div className="mt-6 space-y-4"><RichText data={(event.body?.[l]??event.body?.en)!}/></div>}
        </div>
        <aside>
          {ticketTypes.length ? (
            <TicketPicker slug={slug} ticketTypes={ticketTypes} />
          ) : (
            <p className="text-ink/60">{c('ticketsUnavailable')}</p>
          )}
        </aside>
      </div>
    </div>
  );
}
