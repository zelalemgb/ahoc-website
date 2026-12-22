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

export const databaseMediaAdapter: Adapter = () => ({
  name: 'ahoc-staging-postgres-media',
  async handleUpload({file}) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.mimeType) || file.filesize > 3 * 1024 * 1024) {
      throw new Error('Upload a JPEG, PNG or WebP image no larger than 3 MB.');
    }
    const buffer = file.buffer;
    if (!buffer?.length || buffer.length > 3 * 1024 * 1024) throw new Error('Invalid or oversized file');
    await ensureTable();
    await sql()`insert into ahoc_demo_media_bytes (filename,mime,data) values (${file.filename},${file.mimeType},${buffer}) on conflict (filename) do update set mime=excluded.mime,data=excluded.data`;
  },
  async handleDelete() {
    // Keep referenced bytes for restoration; permanent media deletion is disabled
    // in the staging CMS. Production media will use versioned object storage.
  },
  async staticHandler(req, {params}) {
    if (!req.user) return new Response('Unauthorized', {status: 401});
    if (!params.filename || params.filename.length > 255 || /[\\/]/.test(params.filename)) return new Response('Not found',{status:404});
    await ensureTable();
    const [row] = await sql()`select mime,data from ahoc_demo_media_bytes where filename=${params.filename}`;
    if(!row) return new Response('Not found',{status:404});
    return new Response(new Uint8Array(row.data), {headers:{'Content-Type':row.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  },
});
