// Backend Supabase Storage (mode produksi).
// Diaktifkan dengan STORAGE_BACKEND=supabase + kredensial pada .env.
// Menggunakan REST API Supabase Storage v1 (tanpa SDK tambahan).
// Object path: {prefix}-{bucket}/{folder}/{storedName}
// Bucket Supabase dibuat lewat deploy/supabase-schema.sql.

const URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "";
const PREFIX = process.env.SUPABASE_BUCKET_PREFIX || "edu";

function objectUrl(bucket: string, folder: string, storedName: string) {
  return `${URL}/storage/v1/object/${PREFIX}-${bucket}/${folder}/${storedName}`;
}

const headers = () => ({
  Authorization: `Bearer ${KEY}`,
  apikey: KEY,
});

export const supabaseBackend = {
  async put(bucket: string, folder: string, storedName: string, data: Buffer, mime: string) {
    const res = await fetch(objectUrl(bucket, folder, storedName), {
      method: "POST",
      headers: { ...headers(), "Content-Type": mime, "x-upsert": "true" },
      body: new Uint8Array(data),
    });
    if (!res.ok) throw new Error(`Supabase put gagal: ${res.status} ${await res.text()}`);
  },

  async get(bucket: string, folder: string, storedName: string): Promise<Buffer> {
    const res = await fetch(objectUrl(bucket, folder, storedName), { headers: headers() });
    if (!res.ok) throw new Error(`Supabase get gagal: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  },

  async remove(bucket: string, folder: string, storedName: string) {
    const res = await fetch(objectUrl(bucket, folder, storedName), {
      method: "DELETE",
      headers: headers(),
    });
    if (!res.ok && res.status !== 404) throw new Error(`Supabase delete gagal: ${res.status}`);
  },
};
