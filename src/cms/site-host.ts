import 'server-only';
import {headers} from 'next/headers';
import {siteKind,type SiteKind} from './site-host-config';
export {siteHosts,siteKind} from './site-host-config';
export async function requestSiteKind():Promise<SiteKind>{return siteKind((await headers()).get('host'));}
