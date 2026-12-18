# Panduan Deployment EduBucket ke Cloud Server

Aplikasi telah berjalan di server cloud sandbox pada port **3000** (`next start -H 0.0.0.0`)
dan dapat diakses publik melalui URL preview yang disediakan platform.
Panduan ini untuk memindahkan aplikasi ke cloud server milik Anda sendiri (VPS, Docker, atau Supabase).

---

## Opsi A — VPS (Ubuntu 22.04/24.04) + Nginx + systemd

```bash
# 1. Pasang Node 20+ dan Bun
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs nginx
npm install -g bun

# 2. Tempatkan project pada direktori web server
sudo mkdir -p /var/www/bucket-storage
sudo rsync -av --exclude node_modules --exclude .next ./ /var/www/bucket-storage/
cd /var/www/bucket-storage

# 3. Konfigurasi environment & dependensi
cp .env.example .env          # sesuaikan bila perlu
bun install
bun run build                 # build produksi Next.js 16

# 4. Jalankan sebagai service (auto-restart, aktif saat boot)
sudo cp deploy/edubucket.service /etc/systemd/system/
sudo chown -R www-data:www-data /var/www/bucket-storage
sudo systemctl daemon-reload
sudo systemctl enable --now edubucket

# 5. Konfigurasikan Nginx sebagai reverse proxy publik
sudo cp deploy/nginx.conf /etc/nginx/sites-available/edubucket
sudo ln -s /etc/nginx/sites-available/edubucket /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# 6. (Disarankan) HTTPS dengan domain
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d domain-anda.ac.id

# 7. Verifikasi
curl -s http://127.0.0.1:3000/api/health
curl -s http://domain-anda.ac.id/api/health
```

Aplikasi kini dapat diakses publik: `http(s)://domain-anda.ac.id`.

## Opsi B — Docker Compose (aplikasi + Nginx + PostgreSQL 18)

```bash
docker compose -f deploy/docker-compose.yml up -d --build
# aplikasi  : http://IP-SERVER  (Nginx port 80 → Next.js 3000)
# health    : curl http://IP-SERVER/api/health

# dengan PostgreSQL 18 untuk metadata mode produksi:
docker compose -f deploy/docker-compose.yml --profile production-db up -d
# skema deploy/supabase-schema.sql otomatis dijalankan saat inisialisasi
```

Volume `edubucket-storage` dan `edubucket-data` menjaga file & metadata tetap ada
meskipun container diperbarui.

## Opsi C — Supabase (storage cloud terkelola)

1. Buat project di https://supabase.com (region terdekat, mis. Singapore).
2. Jalankan `deploy/supabase-schema.sql` pada **SQL Editor** — membuat 7 bucket
   Storage (`edu-bucket-*`), tabel metadata PostgreSQL, indeks pencarian `pg_trgm`,
   dan kebijakan RLS.
3. Isi `.env`:
   ```env
   STORAGE_BACKEND=supabase
   SUPABASE_URL=https://PROJECT_REF.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Settings → API
   SUPABASE_BUCKET_PREFIX=edu
   ```
4. `bun run build && bun run start`. Adapter `src/lib/backends/supabase.ts`
   meneruskan operasi put/get/remove ke REST API Supabase Storage v1 dengan
   struktur object path `{prefix}-{bucket}/{folder}/{id}.{ext}` — identik dengan
   mode lokal, sehingga seluruh fitur (unggah, cari, unduh, hapus) tetap sama.

## Opsi D — Vercel (frontend + API serverless)

`vercel deploy` — cocok untuk UI, namun penyimpanan lokal tidak persisten di
serverless; **wajib** memakai `STORAGE_BACKEND=supabase` (Opsi C) agar file
tersimpan permanen.

---

## Opsi E — Railway (satu service: web + API)

Aplikasi ini adalah Next.js fullstack: halaman web (`src/app/**/page.tsx`) dan API
(`src/app/api/**/route.ts`) berjalan dalam **satu proses**. Di Railway cukup buat
**satu service** dari repo ini; keduanya ikut ter-deploy. Tidak perlu service kedua
untuk API.

Konfigurasi sudah tersedia di root repo:

- `railway.json` — builder Dockerfile (`deploy/Dockerfile`), healthcheck `/api/health`.
- `deploy/Dockerfile` — build `BUILD_STANDALONE=1`, runtime `node server.js` yang membaca
  variabel `PORT` dari Railway secara otomatis.
- `.dockerignore` — mengecualikan `node_modules`, `.next`, `storage`, `data`, `sample-files`
  agar build cepat dan tidak membawa data lokal.

Langkah:

1. Push repo ke GitHub, lalu di Railway pilih **New Project → Deploy from GitHub repo**.
2. Railway membaca `railway.json` dan memakai `deploy/Dockerfile`. Tidak perlu ubah
   start command.
3. **Penyimpanan persisten (wajib untuk mode lokal):** buka service → *Settings → Volumes*,
   tambahkan volume dengan mount path `/app/storage` dan volume kedua `/app/data`
   (atau satu volume `/app` bila hanya ingin satu). Tanpa volume, file dan metadata
   hilang setiap redeploy/restart.
4. Alternatif tanpa volume: pakai Supabase Storage (Opsi C) dan set variabel
   `STORAGE_BACKEND=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `SUPABASE_BUCKET_PREFIX=edu` di tab *Variables*.
5. Di tab *Settings → Networking* klik **Generate Domain** agar aplikasi dapat diakses
   publik. Healthcheck Railway memakai `/api/health`.
6. Verifikasi: `curl https://<domain-railway>/api/health` → `"status":"ok"`, lalu buka
   `https://<domain-railway>/` dan uji unggah satu file, redeploy, lalu cek file masih ada
   (jika memakai volume).

Catatan: jangan pakai `next start` lewat Nixpacks karena build standalone dan
`PORT` dinamis sudah diatur di Dockerfile. Satu service Railway = web + API sekaligus.

## Checklist verifikasi pasca-deploy (sesuai ketentuan praktikum)

| No | Pemeriksaan | Perintah / Aksi |
|----|-------------|-----------------|
| 1 | Seluruh file project terunggah | `ls /var/www/bucket-storage` (src, public, deploy, scripts, package.json) |
| 2 | Web server terkonfigurasi | `nginx -t`, `systemctl status edubucket nginx` |
| 3 | Aplikasi berjalan | `curl http://127.0.0.1:3000/api/health` → `status: ok` |
| 4 | Akses publik | buka `http(s)://IP-atau-domain/` dari jaringan luar |
| 5 | 7 bucket & 28 folder | `curl /api/buckets` |
| 6 | Unggah ≥3 file/bucket | UI drag-drop / tombol, atau `bun run test:api` |
| 7 | Pencarian sesuai kata kunci | UI `/pencarian`, atau `curl "/api/search?q=transkrip"` |
