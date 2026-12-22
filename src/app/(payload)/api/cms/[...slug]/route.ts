import config from '@payload-config';
import '@payloadcms/next/css';
import { REST_DELETE,REST_GET,REST_OPTIONS,REST_PATCH,REST_POST,REST_PUT } from '@payloadcms/next/routes';
import {siteKind} from '@/cms/site-host-config';
type Handler=ReturnType<typeof REST_GET>;
function staffOnly(handler:Handler):Handler{
  return (req,args)=>{
    if(siteKind(req.headers.get('host'))!=='staff')return Promise.resolve(new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}}));
    return handler(req,args);
  };
}
export const GET=staffOnly(REST_GET(config));
export const POST=staffOnly(REST_POST(config));
export const DELETE=staffOnly(REST_DELETE(config));
export const PATCH=staffOnly(REST_PATCH(config));
export const PUT=staffOnly(REST_PUT(config));
export const OPTIONS=staffOnly(REST_OPTIONS(config));
