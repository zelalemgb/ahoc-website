import {setRequestLocale} from 'next-intl/server';
import {CmsPage} from '@/cms/page-view';
export default async function Page({params}:{params:Promise<{locale:string;slug:string}>}) {
 const {locale,slug}=await params;setRequestLocale(locale);return <CmsPage slug={slug} locale={locale}/>;
}
