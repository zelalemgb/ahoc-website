import {setRequestLocale,getTranslations} from 'next-intl/server';
import {CmsPage} from '@/cms/page-view';
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;setRequestLocale(locale);
 const t=await getTranslations('nav');
 return <CmsPage slug="visit" locale={locale} fallback={{title:t('visit'),eyebrow:'Plan your visit'}}/>;
}
