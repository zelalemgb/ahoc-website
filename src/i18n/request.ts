import { getRequestConfig } from 'next-intl/server';
import { routing,isValidLocale } from './routing';
import { cmsMessages } from '@/cms/copy';

export default getRequestConfig(async ({ requestLocale }) => {
 const requested=await requestLocale;
 const locale=isValidLocale(requested)?requested:routing.defaultLocale;
 const original=(await import(`../messages/${locale}.json`)).default;
 return {locale,messages:await cmsMessages(original,locale)};
});
