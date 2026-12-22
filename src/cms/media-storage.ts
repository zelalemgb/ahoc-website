import type { Adapter } from '@payloadcms/plugin-cloud-storage/types';
import postgres from 'postgres';

let connection: ReturnType<typeof postgres> | undefined;
function sql() {
  const dbURL = process.env.AHOC_CMS_DATABASE_URL || process.env.DATABASE_URL;
  if (process.env.AHOC_STAFF_STAGE_LOCK !== 'true' || !dbURL) throw new Error('Staging media storage is not configured');
  connection ??= postgres(dbURL, { max: 2 });
  return connection;
}
async function ensureTable() {
  await sql()`create table if not exists ahoc_demo_media_bytes (filename text primary key, mime text not null, data bytea not null)`;
}


export async function storedMedia(filename:string){
  if(!filename||filename.length>255||/[\\/]/.test(filename))return null;
  try{const [row]=await sql()`select mime,data from ahoc_demo_media_bytes where filename=${filename}`;
  return row&&['image/jpeg','image/png','image/webp'].includes(row.mime)?{mime:String(row.mime),data:new Uint8Array(row.data)}:null;}catch{return null;}
}

export const databaseMediaAdapter: Adapter = () => ({
  name: 'ahoc-staging-postgres-media',
  async handleUpload({file}) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.mimeType) || file.filesize > 3 * 1024 * 1024) {
      throw new Error('Upload a JPEG, PNG or WebP image no larger than 3 MB.');
    }
    const buffer = file.buffer;
    if (!buffer?.length || buffer.length > 3 * 1024 * 1024) throw new Error('Invalid or oversized file');
    await ensureTable();
    // A new upload must never mutate bytes used by an already-published document.
    const inserted=await sql()`insert into ahoc_demo_media_bytes (filename,mime,data) values (${file.filename},${file.mimeType},${buffer}) on conflict (filename) do nothing returning filename`;
    if(!inserted.length){const [existing]=await sql()`select mime,data from ahoc_demo_media_bytes where filename=${file.filename}`;if(!existing||existing.mime!==file.mimeType||!Buffer.from(existing.data).equals(buffer))throw new Error('Upload as a new filename; existing image bytes are immutable.');}
  },
  async handleDelete() {
    // Keep immutable referenced bytes for restoration. They are included in the
    // content database backup and must be verified before public release.
  },
  async staticHandler(req, {params}) {
    if (!req.user) return new Response('Unauthorized', {status: 401});
    if (!params.filename || params.filename.length > 255 || /[\\/]/.test(params.filename)) return new Response('Not found',{status:404});
    const row = await storedMedia(params.filename);
    if(!row) return new Response('Not found',{status:404});
    return new Response(new Uint8Array(row.data), {headers:{'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  },
});
