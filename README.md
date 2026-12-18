# EduBucket — Aplikasi Bucket Storage untuk Institusi Pendidikan

Aplikasi penyimpanan berbasis cloud dengan **7 bucket** dan **28 folder** terstruktur,
dilengkapi unggah **drag & drop / tombol**, **pencarian dokumen**, validasi format,
pratinjau, unduh, hapus, statistik, dan pengujian otomatis end-to-end.

## Stack Teknologi

| Komponen | Teknologi | Versi |
|---|---|---|
| Runtime & package manager | Bun | 1.4.5 |
| Framework fullstack | Next.js (App Router, Turbopack) | **16.4.6** |
| UI | React (sama dengan `package.json`) | **19.3.1** |
| Styling | Tailwind CSS | **4.3.5** |
| Object storage | Storage engine lokal kompatibel Supabase / Supabase Storage REST | — |
| Metadata | JSON store atomik (mode lokal) / PostgreSQL 18 (skema `deploy/supabase-schema.sql`) | — |
| Pengujian | Node test runner + Playwright (Chromium) | — |

> Catatan: arsitektur memakai Next.js fullstack (frontend + API routes dalam satu
> aplikasi) sesuai keputusan praktikum; NestJS tidak digunakan. Skema PostgreSQL 18
> dan adapter Supabase tetap disertakan untuk mode produksi.

## Menjalankan

```bash
bun install
bun run build
bun run start          # http://0.0.0.0:3000
```

### Menjalankan di mesin tanpa Node.js

Bun sudah mencukupi sebagai runtime sekaligus package manager. Node.js tidak
perlu dipasang dan tidak perlu ada di `PATH`.

- `bun install` memasang semua dependensi, termasuk `next`, `react`, dan
  `tailwindcss`.
- `bun run build`, `bun run start`, dan `bun run dev` memakai Bun sebagai
  runtime Next.js.
- Skrip JavaScript di `scripts/` (`test-api.mjs`, `screenshots.mjs`) dipanggil
  lewat `bun run ...`, jadi tidak ada perintah `node` atau `npm` yang dijalankan.
- Untuk menjalankan server hanya di komputer sendiri, ganti host ke loopback:
  `bunx next start -H 127.0.0.1 -p 3000`.
- Skrip Python (`generate:samples`, `laporan`) memakai Python 3. Di Windows,
  `python3` bisa berupa alias Microsoft Store. Jika Python tidak terpasang,
  lewati langkah tersebut; file contoh sudah tersedia di `sample-files/`.

## Pengujian (server harus aktif)

Jalankan server lebih dulu (`bun run start`), lalu di terminal lain:

```bash
bun run generate:samples   # buat 28 dokumen contoh (PDF/DOCX/XLSX/JPG)
bun run test:api           # 24 skenario uji API → scripts/test-results.json
bun run screenshots        # uji UI + screenshot bukti → laporan/screenshots/
bun run laporan            # susun laporan DOCX + PDF → laporan/*.docx, *.pdf
```

Catatan: `test:api` mencatat jumlah file awal lebih dulu, lalu memeriksa bahwa
28 file baru masuk (SRC-08) dan tiap bucket bertambah 4 file (STA-01). Jadi uji
tetap 25/25 PASS meskipun penyimpanan sudah berisi file lain. Setiap menjalankan
uji, 28 file contoh baru ikut ditambahkan ke penyimpanan.

Hasil pengujian tercatat di `scripts/test-results.json` dan dirangkum pada laporan DOCX/PDF di folder `laporan/`.

## Struktur Bucket

| Bucket | Folder |
|---|---|
| `bucket-akademik` | Data_Mahasiswa, Data_Nilai, Kartu_Rencana_Studi, Transkrip_Nilai |
| `bucket-dosen` | Data_Dosen, RPS, Materi_Pengajaran, Penelitian_Dosen |
| `bucket-materi` | Modul_Kuliah, Slide_Presentasi, Bank_Soal, Referensi_Jurnal |
| `bucket-administrasi` | Surat_Menyurat, Keuangan, Kepegawaian, Sarana_Prasarana |
| `bucket-arsip` | Arsip_Wisuda, Arsip_Akreditasi, Arsip_Kurikulum, Arsip_Kerjasama |
| `bucket-riset` *(tambahan)* | Proposal_Penelitian, Laporan_Penelitian, Publikasi_Ilmiah, Data_Penelitian |
| `bucket-kemahasiswaan` *(tambahan)* | Kegiatan_Mahasiswa, Beasiswa, Organisasi_Mahasiswa, Prestasi_Mahasiswa |

## API REST

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/health` | Status server, jumlah bucket/file |
| GET | `/api/buckets` | Daftar 7 bucket + folder + statistik |
| GET | `/api/files?bucket=&folder=&q=&ext=&sort=` | Daftar / cari file |
| POST | `/api/upload` | Unggah multipart (`bucket`, `folder`, `files[]`) |
| GET | `/api/search?q=&bucket=&folder=&ext=&sort=` | Pencarian + relevansi + waktu proses |
| GET | `/api/download/{id}?inline=1` | Unduh / pratinjau file (verifikasi SHA-256) |
| GET/DELETE | `/api/files/{id}` | Metadata / hapus file |
| GET | `/api/stats` | Statistik penyimpanan |
| GET | `/api/activity` | Log aktivitas |

Validasi unggahan: format **PDF/DOCX/XLSX/JPG**, maks **25 MB**, file kosong ditolak,
bucket & folder harus terdaftar. Object disimpan sebagai `storage/<bucket>/<folder>/<uuid>.<ext>`
dengan checksum SHA-256.

## Deployment

Lihat **[deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md)** — VPS + Nginx + systemd,
Docker Compose (+ PostgreSQL 18), Supabase, Vercel, atau **Railway** (satu service
untuk web + API; konfigurasi di `railway.json` + `deploy/Dockerfile`; tambahkan volume
`/app/storage` dan `/app/data` atau pakai `STORAGE_BACKEND=supabase`).

## Struktur Project

```
src/app/            halaman (dashboard, bucket, pencarian, sampah, profil, bantuan) + API routes
src/lib/            storage engine, metadata DB, definisi bucket, backend Supabase
src/components/     UI (explorer bucket, pencarian global, ikon SVG inline)
scripts/            generator dokumen contoh, uji API, screenshot, penyusun laporan
deploy/             Dockerfile, docker-compose, Nginx, systemd, skema SQL, panduan
laporan/            diagram arsitektur, screenshot bukti, laporan DOCX
storage/ & data/    object storage & metadata (runtime)
```
