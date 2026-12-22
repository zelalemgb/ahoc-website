import config from '@payload-config';
import '@payloadcms/next/css';
import './ahoc-login.css';
import { StaffAuthRouteFrame } from '@/cms/StaffAuthRouteFrame';
import type { ServerFunctionClient } from 'payload';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import type { ReactNode } from 'react';
import { importMap } from './cms/importMap';
import {requestSiteKind} from '@/cms/site-host';
import {notFound} from 'next/navigation';
const serverFunction: ServerFunctionClient = async function (args) {
  'use server';
  if(await requestSiteKind()!=='staff')throw new Error('Not found');
  return handleServerFunctions({...args,config,importMap});
};
export default async function Layout({children}:{children:ReactNode}){
 if(await requestSiteKind()!=='staff')notFound();
 return <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}><StaffAuthRouteFrame/>{children}</RootLayout>;
}
