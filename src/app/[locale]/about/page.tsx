import {setRequestLocale} from 'next-intl/server';
import {CmsPage} from '@/cms/page-view';
export default async function Page({params}:{params:Promise<{locale:string}>}){
 const {locale}=await params;setRequestLocale(locale);

 return <CmsPage slug="about" locale={locale} fallback={{title:'Addis House of Culture',eyebrow:'About'}}/>;
}
