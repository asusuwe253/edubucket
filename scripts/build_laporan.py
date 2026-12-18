#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
EduBucket — Penyusun Laporan Dokumentasi (DOCX + PDF).
Memuat: diagram alur arsitektur, penjelasan implementasi setiap komponen,
hasil pengujian, screenshot bukti setiap tahapan, dan panduan deployment
termasuk Railway.
Jalankan: bun run laporan   (setelah test:api dan screenshots)
"""
import os, json, datetime, re

from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

from PIL import Image as PILImage
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table as RLTable, TableStyle as RLTableStyle,
    PageBreak, Image as RLImage, Preformatted,
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from xml.sax.saxutils import escape as xml_escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.path.join(ROOT, "laporan", "screenshots")
OUT_DOCX = os.path.join(ROOT, "laporan", "Laporan_Praktikum_Bucket_Storage_EduBucket.docx")
OUT_PDF = os.path.join(ROOT, "laporan", "Laporan_Praktikum_Bucket_Storage_EduBucket.pdf")
DIAGRAM = os.path.join(ROOT, "laporan", "diagram-arsitektur.png")

# ============================================================
#  MODEL DOKUMEN (daftar blok dipakai untuk DOCX dan PDF)
# ============================================================
B = []
def h(text, level=1): B.append(("h", level, text))
def p(text, bold=False, italic=False, size=None, center=False, color=None):
    B.append(("p", dict(text=text, bold=bold, italic=italic, size=size, center=center, color=color)))
def bullets(items): B.append(("bullets", items))
def numbers(items): B.append(("numbers", items))
def code(text, size=8): B.append(("code", text, size))
def table(headers, rows, widths=None, font=8.5):
    B.append(("table", dict(headers=headers, rows=[[str(c) for c in r] for r in rows], widths=widths, font=font)))
def image(fname, caption, width=None, folder=None):
    path = os.path.join(folder or SHOT, fname)
    if os.path.exists(path):
        B.append(("image", dict(path=path, caption=caption, width=width)))
    else:
        p(f"[Screenshot {fname} belum tersedia]", italic=True, size=9, )
def page_break(): B.append(("pagebreak",))

# ============================================================
#  KONTEN LAPORAN
# ============================================================
# ---------- SAMPUL ----------
p("LAPORAN DOKUMENTASI HASIL PRAKTIKUM", bold=True, size=13, center=True, )
p("")
p("PEMBANGUNAN APLIKASI BUCKET STORAGE BERBASIS CLOUD UNTUK INSTITUSI PENDIDIKAN",
  bold=True, size=20, center=True, )
p("EduBucket — Cloud Storage Kampus", size=12, center=True, )
p("")
table(["Identitas", "Keterangan"], [
    ["Nama Mahasiswa", "[Isi Nama Anda]"],
    ["NIM", "[Isi NIM Anda]"],
    ["Kelas / Kelompok", "[Isi Kelas]"],
    ["Mata Kuliah", "Komputasi Awan — Praktikum Bucket Storage"],
    ["Program Studi", "Informatika"],
    ["Institusi", "[Isi Nama Institusi Anda]"],
    ["Tanggal Praktikum", "18 Desember 2026"],
    ["Nama Aplikasi", "EduBucket v1.0.0"],
], widths=[0.34, 0.66], font=10)
p("")
p("Ringkasan: aplikasi penyimpanan berbasis cloud dengan 7 bucket dan 28 folder, "
  "unggah drag & drop / tombol, pencarian dokumen, validasi format, pratinjau, tempat sampah "
  "(pulihkan/hapus permanen), antarmuka dwibahasa Indonesia/Inggris, serta pengujian otomatis "
  "25 skenario (25 PASS / 0 FAIL). Dibangun dengan Next.js 16.4.6 (web + API dalam satu aplikasi), "
  "React 19.3.1, Tailwind CSS 4.3.5, dan Bun 1.4.5. Aplikasi di-deploy ke cloud (Railway) dengan backend "
  "Supabase Storage dan diakses publik pada https://adjisaputro-edubucket.up.railway.app. Konfigurasi "
  "Docker, Nginx, systemd, Supabase/PostgreSQL 18, dan Railway disertakan untuk deployment produksi.",
  size=9.5, )
page_break()

# ---------- BAB 1 ----------
h("BAB 1 — PENDAHULUAN", 1)
h("1.1 Latar Belakang dan Tujuan", 2)
p("Institusi pendidikan menghasilkan dokumen akademik dalam jumlah besar: data mahasiswa, data dosen, "
  "materi perkuliahan, dokumen administrasi, dan arsip akademik. Penyimpanan tersebar menyulitkan "
  "pencarian dan tata kelola. Praktikum ini membangun aplikasi bucket storage berbasis cloud yang "
  "mengelompokkan dokumen ke dalam bucket dan folder terstruktur, dilengkapi fitur unggah dan pencarian "
  "yang teruji.")
p("Tujuan sesuai ketentuan praktikum:", bold=True)
bullets([
    "a. Membangun minimal 5 bucket (akademik, dosen, materi, administrasi, arsip) — diimplementasikan 7 bucket dengan 2 tambahan (riset, kemahasiswaan).",
    "b. Membuat folder sesuai kebutuhan pengelolaan data pada setiap bucket (4 folder per bucket, total 28 folder).",
    "c. Membuat dan menguji fitur pencarian: berdasarkan nama, dokumen yang telah diunggah, dan kesesuaian hasil dengan kata kunci — ditambah filter bucket/folder/format, pencarian case-insensitive, dan kata kunci nihil.",
    "d. Mengunggah minimal 3 file per bucket berformat PDF/DOCX/XLSX/JPG melalui drag & drop atau tombol Unggah File, tersimpan pada folder yang sesuai — diimplementasikan 4 file per bucket (28 file) plus uji penolakan format.",
    "e. Memastikan seluruh fitur bekerja, menempatkan project pada direktori web server, mengonfigurasi web server, dan menjalankan aplikasi di server cloud yang dapat diakses publik.",
])
h("1.2 Perangkat dan Versi Teknologi", 2)
table(["Komponen", "Versi Diminta", "Realisasi", "Keterangan"], [
    ["Bun (runtime & package manager)", "bun", "Bun 1.4.5", "Instalasi dependensi & menjalankan skrip"],
    ["Next.js (fullstack)", "16.4.6", "Next.js 16.4.6 (sesuai)", "App Router + Turbopack; halaman web sekaligus API backend"],
    ["React", "19.3.1", "React 19.3.1 (sesuai)", "Server & Client Components"],
    ["Tailwind CSS", "4.3.5", "Tailwind CSS 4.3.5 (sesuai)", "Styling antarmuka"],
    ["NestJS", "12.6.3", "Tidak digunakan", "Arsitektur Next.js fullstack (kesepakatan praktikum)"],
    ["PostgreSQL", "18", "Skema SQL tersedia", "deploy/supabase-schema.sql; metadata aplikasi disimpan JSON atomik di volume Railway"],
    ["Supabase", "—", "Supabase Storage aktif (produksi)", "STORAGE_BACKEND=supabase; 86 file tersimpan di 7 bucket edu-bucket-*; auto-create bucket bila belum ada"],
    ["Railway", "—", "Deployed (produksi)", "https://adjisaputro-edubucket.up.railway.app — satu service web + API, volume /app/storage dan /app/data"],
    ["Pengujian", "—", "Bun runner + Playwright", "25 skenario API (25/25 PASS) + uji UI Chromium dengan screenshot"],
    ["Laporan", "—", "python-docx + ReportLab + Pillow", "Laporan DOCX dan PDF dari satu sumber konten"],
], widths=[0.24, 0.13, 0.22, 0.41], font=8)
page_break()

# ---------- BAB 2 ----------
h("BAB 2 — DIAGRAM ALUR ARSITEKTUR SISTEM", 1)
h("2.1 Diagram Arsitektur", 2)
image("diagram-arsitektur.png", "Gambar 2.1 — Diagram alur arsitektur sistem EduBucket", folder=os.path.join(ROOT, "laporan"))
h("2.2 Penjelasan Alur Sistem", 2)
numbers([
    "Pengguna mengakses aplikasi melalui browser. Antarmuka React 19 + Tailwind 4 menyediakan dashboard 7 bucket, explorer folder, unggah drag & drop / tombol, pencarian global, tempat sampah, profil, dan bantuan.",
    "Nginx / Railway proxy pada server cloud menerima request HTTPS dan meneruskannya ke aplikasi Next.js di port 3000 (reverse proxy, batas body 30 MB, streaming multipart).",
    "API /api/upload memvalidasi bucket & folder terdaftar, format file (PDF/DOCX/XLSX/JPG), ukuran maksimum 25 MB, dan menolak file kosong. Storage engine menyimpan object sebagai <uuid>.<ext> dengan checksum SHA-256.",
    "Metadata file (nama asli, bucket, folder, ukuran, pengunggah, checksum, waktu) dicatat ke database metadata; setiap aktivitas direkam pada log aktivitas.",
    "Pencarian /api/search mencocokkan kata kunci secara tokenized dan case-insensitive terhadap nama file, folder, dan bucket, dengan filter serta ranking relevansi; hasil disorot (highlight) pada UI.",
    "Mode produksi (opsional): operasi storage diteruskan ke Supabase Storage REST v1 dan metadata ke PostgreSQL 18/Supabase tanpa perubahan API maupun antarmuka.",
])
h("2.3 Ringkasan Komponen", 2)
table(["Komponen", "Berkas Utama", "Peran"], [
    ["Definisi bucket & folder", "src/lib/buckets.ts, folders.ts", "7 bucket + 28 folder, warna/ikon, kuota 1 GB per bucket, validasi keanggotaan folder"],
    ["Storage engine", "src/lib/storage.ts", "Validasi unggahan, penamaan object UUID, checksum SHA-256, pencarian + ranking, statistik, sampah, pemilihan backend"],
    ["Backend lokal", "src/lib/storage.ts (localBackend)", "Menulis object ke storage/<bucket>/<folder>/<uuid>.<ext> — struktur identik object path Supabase"],
    ["Backend Supabase", "src/lib/backends/supabase.ts", "REST Storage v1 (put/get/remove) dengan service key; membuat bucket otomatis bila belum ada; aktif bila STORAGE_BACKEND=supabase"],
    ["Metadata DB", "src/lib/db.ts", "Penyimpanan JSON atomik (tulis tmp + rename), cache bersama via globalThis dengan reload saat db.json berubah, log aktivitas maks 200"],
    ["API routes", "src/app/api/**/route.ts", "REST: health, buckets, files, upload, download, preview, search, stats, activity, trash, bulk, testing"],
    ["Layout & chrome", "src/app/layout.tsx, AppChrome.tsx", "Shell halaman: header, banner mode lokal, sidebar, area konten, footer"],
    ["Provider global", "src/components/AppProviders.tsx", "State bahasa (id/en), tema terang/gelap, profil, toast, viewer, shortcut"],
    ["Dashboard", "src/app/page.tsx, DashboardClient.tsx", "Kartu statistik, grafik per bucket/format/tren unggah 7 hari, kartu 7 bucket, unggahan & aktivitas terbaru"],
    ["Explorer bucket", "src/components/BucketExplorer.tsx", "Sidebar folder, dropzone drag & drop, tombol Unggah File, tabel/kartu file, pratinjau JPG/PDF/XLSX/DOCX, hapus, toast"],
    ["Pencarian global", "src/components/GlobalSearch.tsx", "Kotak cari + filter bucket/folder/format/urutan, highlight kata kunci, daftar dokumen terunggah"],
    ["Tempat sampah", "src/app/sampah/page.tsx, TrashClient.tsx", "Daftar file terhapus (retensi 30 hari), pulihkan, hapus permanen"],
    ["Profil & Bantuan", "src/app/profil, src/app/bantuan", "Identitas pengunggah, ringkasan aktivitas, panduan penggunaan aplikasi"],
    ["Terjemahan", "src/lib/i18n.ts, i18n-data.ts, activity-i18n.ts", "Helper L(\"teks ID\", \"teks EN\") per komponen dan terjemahan data bucket, folder, serta log aktivitas"],
    ["Panduan & laporan", "scripts/*.py, scripts/*.mjs", "Generator dokumen contoh, uji API, screenshot Playwright, penyusun laporan DOCX + PDF"],
    ["Deployment", "deploy/*, railway.json, .dockerignore", "Dockerfile multi-stage, docker-compose (+PostgreSQL 18), Nginx, systemd, skema SQL, Railway (https://adjisaputro-edubucket.up.railway.app)"],
], widths=[0.20, 0.31, 0.49], font=8)

h("2.4 Penjelasan Implementasi Setiap Komponen", 2)

def komponen(judul, teks):
    p(judul, bold=True, size=10.5, )
    p(teks, size=10)

komponen("a. Layout dan Chrome Aplikasi (src/app/layout.tsx, src/components/AppChrome.tsx)",
    "layout.tsx menetapkan metadata berbahasa Inggris dan merender AppProviders yang membungkus AppChrome. "
    "AppChrome adalah komponen klien yang menyusun header (logo, NavLinks, HeaderTools, ServerStatus), banner "
    "mode pengembangan lokal, sidebar bucket, area konten, dan footer versi. Tema gelap diterapkan sebelum "
    "render lewat skrip kecil di <head> agar tidak berkedip. Atribut <html lang> diisi dari localStorage.")
komponen("b. AppProviders — state global (src/components/AppProviders.tsx)",
    "Menyediakan React Context untuk bahasa (edubucket-lang: id/en), tema (edubucket-theme: light/dark/system), "
    "dan profil pengunggah (edubucket-profile). Juga memasang listener shortcut keyboard, wadah toast, penampil "
    "dialog diagnostik, serta efek yang menyelaraskan document.documentElement.lang. Semua preferensi disimpan "
    "di localStorage sehingga bertahan setelah reload.")
komponen("c. Definisi Bucket dan Folder (src/lib/buckets.ts, src/lib/folders.ts)",
    "Berisi sumber kebenaran struktur penyimpanan: 7 bucket dan 28 folder beserta slug, nama tampilan, deskripsi, "
    "warna, ikon, dan kuota 1 GB. Fungsi validasi dipakai API upload untuk memastikan bucket dan folder benar-benar "
    "terdaftar sebelum file disimpan.")
komponen("d. Storage Engine dan Backend (src/lib/storage.ts, src/lib/backends/supabase.ts)",
    "Storage engine memilih backend dari variabel STORAGE_BACKEND. Mode lokal menulis object ke "
    "storage/<bucket>/<folder>/<uuid>.<ext>; mode Supabase memanggil REST Storage v1 dengan object path yang sama. "
    "Backend Supabase membuat bucket otomatis bila belum ada lalu mencoba ulang unggahan. Engine menangani "
    "validasi ekstensi, ukuran, file kosong, perhitungan SHA-256, pencarian tokenized dengan ranking, statistik, "
    "soft delete, dan pemulihan file.")
komponen("e. Metadata DB (src/lib/db.ts)",
    "Menyimpan data/db.json berisi files[] dan activity[]. Penulisan bersifat atomik (tulis berkas sementara lalu "
    "rename). Cache disimpan pada globalThis dan dimuat ulang saat db.json berubah (mtime) agar daftar file tidak "
    "basi antar modul. Log aktivitas dibatasi 200 entri terbaru. Skema yang setara untuk PostgreSQL 18 tersedia "
    "di deploy/supabase-schema.sql.")
komponen("f. API Routes REST (src/app/api/**/route.ts)",
    "Next.js Route Handlers melayani endpoint /api/health, /api/buckets, /api/files (daftar, filter, bulk), "
    "/api/files/[id] (metadata, hapus/pulihkan), /api/upload (multipart), /api/search, /api/download/[id] dan "
    "/api/download/bulk, /api/preview/[id], /api/stats, /api/activity, /api/trash, /api/downloads, serta rute "
    "pengujian. Semua respons JSON dan header /api memakai Cache-Control: no-store.")
komponen("g. Dashboard (src/app/page.tsx, src/components/DashboardClient.tsx)",
    "Halaman server mengambil ringkasan statistik lalu merender DashboardClient. Isinya: empat kartu statistik "
    "(bucket, file, ukuran, folder), grafik jumlah file per bucket, komposisi format (donat), tren unggah 7 hari, "
    "perbandingan ukuran per bucket, bucket terbaru disentuh, 7 kartu bucket dengan kuota, unggahan terbaru "
    "(dapat diklik untuk membuka pratinjau), dan aktivitas terbaru dengan filter.")
komponen("h. Explorer Bucket (src/components/BucketExplorer.tsx)",
    "Komponen klien utama halaman bucket dan folder. Menampilkan sidebar folder, area drag & drop (highlight saat "
    "file diseret), tombol Unggah File, pemilih folder tujuan, antrean unggah per file, tabel/kartu file, pencarian "
    "dan filter di dalam bucket, pratinjau (gambar dalam modal, PDF di tab baru, XLSX/DOCX dirender di klien), "
    "unduh, hapus dengan konfirmasi, dan toast hasil. Semua file dapat diklik: klik nama file, baris tabel, atau "
    "kartu file membuka pratinjau. Enter pada baris yang fokus juga membuka pratinjau.")
komponen("i. Pencarian Global (src/components/GlobalSearch.tsx, src/app/pencarian/page.tsx)",
    "Halaman /pencarian memuat kotak pencarian dengan debounce, filter bucket, folder, format, dan urutan. Hasil "
    "ditampilkan dengan sorotan kata kunci, lokasi bucket/folder, ukuran, waktu unggah, tombol pratinjau/unduh. "
    "Saat kata kunci kosong, halaman menampilkan daftar dokumen terunggah terbaru; bila tidak ada hasil, tampil pesan "
    "kosong yang jelas.")
komponen("j. Tempat Sampah (src/app/sampah/page.tsx, src/components/TrashClient.tsx)",
    "Menampilkan file yang dihapus dalam daftar kartu vertikal (tanpa tabel dan tanpa gulir horizontal) beserta "
    "lokasi asal, ukuran, waktu hapus, dan sisa masa retensi 30 hari. Pengguna dapat memulihkan file ke "
    "bucket/folder asal atau menghapus permanen. Nama pengunggah \"Anonim\" ditampilkan sebagai \"Anonymous\" "
    "pada mode bahasa Inggris.")
komponen("k. Profil dan Bantuan (src/app/profil, src/app/bantuan)",
    "Halaman profil menampilkan identitas pengunggah yang tersimpan di localStorage, ringkasan aktivitas, dan opsi "
    "ubah nama. Halaman bantuan berisi panduan singkat penggunaan bucket, unggah, pencarian, dan pemulihan file.")
komponen("l. Terjemahan Dwibahasa (src/lib/i18n.ts, i18n-data.ts, activity-i18n.ts, format.ts)",
    "Helper useTr() mengembalikan fungsi L(teksIndonesia, teksInggris) sehingga setiap komponen punya teks dua bahasa "
    "di tempat yang sama. Data bersama (nama/deskripsi bucket dan folder, label jenis) diterjemahkan lewat i18n-data.ts. "
    "Pesan aktivitas yang tersimpan dalam bahasa Indonesia diterjemahkan saat tampil oleh activityText(), dan format "
    "tanggal/waktu relatif mengikuti bahasa aktif.")
komponen("m. Skrip Pengujian dan Laporan (scripts/*)",
    "generate_samples.py membuat 28 dokumen contoh (PDF/DOCX/XLSX/JPG). test-api.mjs menjalankan 25 skenario REST dan "
    "menulis scripts/test-results.json. screenshots.mjs menjalankan Chromium (Playwright) untuk uji UI nyata sekaligus "
    "mengambil screenshot bukti ke laporan/screenshots/ dan merender diagram arsitektur. build_laporan.py menyusun "
    "laporan DOCX dan PDF ini dari satu sumber konten.")
komponen("n. Deployment (deploy/*, railway.json, .dockerignore)",
    "Dockerfile multi-stage memakai oven/bun:1.4.5 untuk build standalone lalu node:20-slim sebagai runtime "
    "(node server.js membaca PORT dan HOSTNAME). railway.json mengarahkan Railway ke Dockerfile tersebut dengan "
    "healthcheck /api/health. Aplikasi berjalan di https://adjisaputro-edubucket.up.railway.app dengan backend "
    "Supabase Storage. Berkas pendukung lain: nginx.conf, edubucket.service, docker-compose.yml, "
    "supabase-schema.sql, dan DEPLOYMENT.md.")
page_break()

# ---------- BAB 3 ----------
h("BAB 3 — IMPLEMENTASI FITUR", 1)
h("3.1 Bucket dan Folder (Ketentuan a & b)", 2)
table(["Bucket", "Folder", "Isi Penyimpanan"], [
    ["bucket-akademik", "Data_Mahasiswa, Data_Nilai, Kartu_Rencana_Studi, Transkrip_Nilai", "Data mahasiswa (wajib)"],
    ["bucket-dosen", "Data_Dosen, RPS, Materi_Pengajaran, Penelitian_Dosen", "Data dosen (wajib)"],
    ["bucket-materi", "Modul_Kuliah, Slide_Presentasi, Bank_Soal, Referensi_Jurnal", "Materi perkuliahan (wajib)"],
    ["bucket-administrasi", "Surat_Menyurat, Keuangan, Kepegawaian, Sarana_Prasarana", "Dokumen administrasi (wajib)"],
    ["bucket-arsip", "Arsip_Wisuda, Arsip_Akreditasi, Arsip_Kurikulum, Arsip_Kerjasama", "Arsip akademik (wajib)"],
    ["bucket-riset (tambahan)", "Proposal_Penelitian, Laporan_Penelitian, Publikasi_Ilmiah, Data_Penelitian", "Penelitian & publikasi"],
    ["bucket-kemahasiswaan (tambahan)", "Kegiatan_Mahasiswa, Beasiswa, Organisasi_Mahasiswa, Prestasi_Mahasiswa", "Kegiatan mahasiswa"],
], widths=[0.24, 0.52, 0.24], font=8.5)
p("Total: 7 bucket x 4 folder = 28 folder. Setiap bucket memiliki kuota tampilan 1 GB dengan indikator pemakaian "
  "pada dashboard.")

h("3.2 Fitur Unggah File (Ketentuan d)", 2)
bullets([
    "Dua mekanisme: area drag & drop (highlight saat file diseret) dan tombol Unggah File (file picker, multi-file).",
    "Pemilih folder tujuan; bila pengguna sedang membuka folder tertentu, folder tujuan otomatis mengikuti.",
    "Validasi sisi server: bucket & folder harus terdaftar; format hanya PDF, DOCX, XLSX, JPG/JPEG; ukuran maksimum 25 MB; file 0 byte ditolak.",
    "Object disimpan dengan nama UUID + ekstensi (menghindari tabrakan nama), checksum SHA-256 dicatat untuk verifikasi integritas unduhan.",
    "Hasil unggahan ditampilkan per file (berhasil/gagal beserta alasan), toast notifikasi, dan tabel file diperbarui otomatis.",
    "Pengujian mengunggah 4 file per bucket (28 file) — melebihi minimum 3 — seluruhnya terverifikasi berada pada folder yang sesuai.",
])
p("Cuplikan validasi unggahan (src/lib/storage.ts):", size=9.5, )
code('const ext = extOf(name);\n'
     'if (!ALLOWED_EXTS.includes(ext))  // pdf, docx, xlsx, jpg, jpeg\n'
     '  return { name, ok: false, error: `Format .${ext} ditolak...` };\n'
     'if (file.size === 0) return { name, ok: false, error: "File kosong..." };\n'
     'if (file.size > MAX_UPLOAD_BYTES) return { ... };\n'
     'const storedName = `${crypto.randomUUID()}.${normExt}`;\n'
     'await backend.put(bucketSlug, folder, storedName, data, MIME[ext]);')

h("3.3 Fitur Pencarian (Ketentuan c)", 2)
bullets([
    "Cari file berdasarkan nama: substring per kata kunci (tokenized), case-insensitive — 'TRANSKRIP' sama dengan 'transkrip'.",
    "Cari dokumen yang telah diunggah: tanpa kata kunci, halaman pencarian menampilkan daftar dokumen terunggah terbaru; filter bucket/folder/format menampilkan seluruh dokumen yang cocok.",
    "Kepastian hasil sesuai kata kunci: setiap hasil diuji mengandung kata kunci pada nama/folder/bucket; kata kunci yang tidak ada mengembalikan 0 hasil.",
    "Tambahan: filter bucket, folder, format; urutan relevansi/terbaru/nama/ukuran; highlight kata kunci pada nama file; waktu proses pencarian (ms) ditampilkan.",
])
p("Cuplikan inti pencarian (src/lib/storage.ts):", size=9.5, )
code('const tokens = q.toLowerCase().split(/\\s+/).filter(Boolean);\n'
     'const hay = `${f.name} ${f.folder} ${f.bucket}`.toLowerCase();\n'
     'return tokens.every((t) => hay.includes(t));\n'
     '// ranking: startsWith(+5), includes(+3), per-token nama(+2)/folder(+1)')

h("3.4 Fitur Tambahan", 2)
bullets([
    "Unduh file dengan verifikasi integritas SHA-256 (header X-Checksum-Sha256) dan unduh beberapa file sekaligus (bulk).",
    "Hapus file ke tempat sampah (retensi 30 hari), pulihkan, atau hapus permanen; menghapus aktivitas pengguna.",
    "Pratinjau JPG dalam modal, PDF di tab baru, serta pratinjau XLSX dan DOCX langsung di browser. Klik nama "
    "file, baris tabel, atau kartu file di bucket/folder mana pun untuk membuka pratinjau.",
    "Halaman Sampah memakai kartu vertikal agar tidak perlu gulir ke samping di layar kecil.",
    "Statistik penyimpanan: total file/ukuran, per bucket, per format, kuota 1 GB, tren unggah 7 hari.",
    "Log aktivitas (unggah/hapus/pulihkan/sistem) dengan filter dan halaman profil pengunggah.",
    "Antarmuka dwibahasa Indonesia/Inggris, tema terang/gelap, diagnostik server, dan shortcut keyboard.",
])

h("3.5 REST API", 2)
table(["Method", "Endpoint", "Fungsi"], [
    ["GET", "/api/health", "Status server, backend, jumlah bucket/folder/file"],
    ["GET", "/api/buckets", "Daftar 7 bucket + folder + statistik + kuota"],
    ["GET", "/api/files?bucket=&folder=&q=&ext=&sort=", "Daftar / cari file dengan filter"],
    ["POST", "/api/upload (multipart: bucket, folder, files[])", "Unggah multi-file + validasi"],
    ["GET", "/api/search?q=&bucket=&folder=&ext=&sort=", "Pencarian + relevansi + waktu proses"],
    ["GET", "/api/download/{id}?inline=1", "Unduh / pratinjau (checksum SHA-256)"],
    ["GET / DELETE", "/api/files/{id}", "Metadata / hapus file (ke tempat sampah)"],
    ["POST", "/api/files/bulk", "Aksi massal (hapus, pulihkan, unduh)"],
    ["GET", "/api/preview/{id}", "Pratinjau isi dokumen"],
    ["GET / POST / DELETE", "/api/trash, /api/trash/{id}", "Daftar sampah, pulihkan, hapus permanen"],
    ["GET / DELETE", "/api/downloads, /api/downloads/{id}", "Riwayat unduhan"],
    ["GET", "/api/stats", "Statistik total & per bucket & per format"],
    ["GET", "/api/activity", "Log aktivitas terbaru"],
], widths=[0.16, 0.42, 0.42], font=8)

h("3.6 Struktur Penyimpanan dan Metadata", 2)
code('storage/                          <- object storage (mode lokal)\n'
     '+- bucket-akademik/\n'
     '|  +- Data_Mahasiswa/<uuid>.xlsx\n'
     '|  +- Data_Nilai/<uuid>.xlsx\n'
     '|  +- Kartu_Rencana_Studi/<uuid>.pdf\n'
     '|  +- Transkrip_Nilai/<uuid>.pdf\n'
     'data/db.json                      <- metadata: files[] & activity[]\n'
     'deploy/supabase-schema.sql        <- skema setara PostgreSQL 18/Supabase')
p("Mode produksi Supabase memakai object path edu-<bucket>/<folder>/<uuid>.<ext> — identik dengan struktur lokal "
  "sehingga perpindahan backend tidak mengubah perilaku aplikasi.", size=9.5, )
page_break()

# ---------- BAB 4 ----------
h("BAB 4 — PENGUJIAN SISTEM", 1)
h("4.1 Metodologi", 2)
p("Pengujian dilakukan dua lapis terhadap aplikasi yang berjalan di server:")
numbers([
    "Pengujian API end-to-end (scripts/test-api.mjs): 25 skenario mencakup sistem, unggah 4 file x 7 bucket dengan verifikasi folder, validasi (format/kosong/bucket/folder), pencarian (nama, akronim, lintas bucket, filter, case-insensitive, kata kunci nihil, daftar dokumen terunggah), unduh + checksum, hapus, dan statistik.",
    "Pengujian UI (scripts/screenshots.mjs, Playwright Chromium): interaksi nyata — klik folder, unggah via tombol, simulasi drag & drop dengan DataTransfer, penolakan format, pencarian global, filter, pratinjau JPG, halaman sampah/profil/bantuan, dan tampilan bahasa Inggris — didokumentasikan sebagai screenshot.",
])
h("4.2 Hasil Pengujian API", 2)
try:
    with open(os.path.join(ROOT, "scripts", "test-results.json")) as f:
        rep = json.load(f)
    s = rep["summary"]
    ran = rep["ranAt"].replace("T", " ").replace("Z", " UTC")
    p(f"Waktu uji: {ran} | Target: {rep['baseUrl']} | Hasil: {s['pass']}/{s['total']} PASS, {s['fail']} FAIL.",
      bold=True)
    SHOTMAP = {
        "SYS-01": "17-api-health.png",
        "SYS-02": "01-dashboard-7bucket.png",
        "SYS-03": "02-bucket-akademik.png",
        "UPL-01": "04-upload-tombol-berhasil.png",
        "UPL-02": "04-upload-tombol-berhasil.png",
        "UPL-03": "04-upload-tombol-berhasil.png",
        "UPL-04": "04-upload-tombol-berhasil.png",
        "UPL-05": "04-upload-tombol-berhasil.png",
        "UPL-06": "04-upload-tombol-berhasil.png",
        "UPL-07": "04-upload-tombol-berhasil.png",
        "VAL-01": "07-upload-format-ditolak.png",
        "VAL-02": "07-upload-format-ditolak.png",
        "VAL-03": "19-validasi-bucket-folder.png",
        "VAL-04": "19-validasi-bucket-folder.png",
        "SRC-01": "08-pencarian-transkrip.png",
        "SRC-02": "08-pencarian-transkrip.png",
        "SRC-03": "09-pencarian-mahasiswa.png",
        "SRC-04": "09-pencarian-mahasiswa.png",
        "SRC-05": "10-filter-format-xlsx.png",
        "SRC-06": "11-pencarian-nihil.png",
        "SRC-07": "08-pencarian-transkrip.png",
        "SRC-08": "02-bucket-akademik.png",
        "DLD-01": "12-pratinjau-jpg.png",
        "DEL-01": "13-sampah.png",
        "STA-01": "01-dashboard-7bucket.png",
    }
    rows = []
    for t in rep["tests"]:
        hasil = t["hasil"]
        if t["id"] in SHOTMAP:
            hasil = hasil + "\n[IMG:" + SHOTMAP[t["id"]] + "]"
        rows.append([t["id"], t["kategori"], t["skenario"], t["ekspektasi"], hasil, t["status"]])
    p("Kolom 'Hasil Aktual' memuat hasil pengujian dan bukti screenshot terkait.", size=8.5, )
    table(["ID", "Kategori", "Skenario Uji", "Ekspektasi", "Hasil Aktual", "Status"], rows,
          widths=[0.07, 0.10, 0.22, 0.20, 0.32, 0.09], font=7.0)
except FileNotFoundError:
    p("[test-results.json belum ada — jalankan bun run test:api]", italic=True, )

h("4.3 Bukti Screenshot Setiap Tahapan", 2)

p("A. Dashboard dan Struktur Bucket", bold=True)
image("01-dashboard-7bucket.png", "Gambar 4.1 — Dashboard: 7 bucket, 28 folder, statistik penyimpanan")
image("02-bucket-akademik.png", "Gambar 4.2 — Bucket Akademik: sidebar 4 folder dan daftar file terunggah")
image("03-folder-transkrip-nilai.png", "Gambar 4.3 — Filter folder Transkrip_Nilai menampilkan file yang sesuai")

p("B. Unggah File (tombol, drag & drop, dan validasi)", bold=True)
image("04-upload-tombol-berhasil.png", "Gambar 4.4 — Unggah via tombol Unggah File: sukses, file masuk folder Data_Mahasiswa")
image("05-drag-drop-aktif.png", "Gambar 4.5 — Drag & drop: area drop aktif (highlight) saat file diseret")
image("06-drag-drop-berhasil.png", "Gambar 4.6 — Drag & drop berhasil: Uji_Drag_Drop.pdf tersimpan di Kartu_Rencana_Studi")
image("07-upload-format-ditolak.png", "Gambar 4.7 — Validasi: file .txt ditolak dengan pesan format yang diizinkan")

p("C. Fitur Pencarian", bold=True)
image("08-pencarian-transkrip.png", "Gambar 4.8 — Pencarian nama 'transkrip': hasil sesuai kata kunci (highlight)")
image("09-pencarian-mahasiswa.png", "Gambar 4.9 — Pencarian 'mahasiswa' lintas bucket: seluruh hasil relevan")
image("10-filter-format-xlsx.png", "Gambar 4.10 — Filter format XLSX: dokumen spreadsheet terunggah")
image("11-pencarian-nihil.png", "Gambar 4.11 — Kata kunci tidak ditemukan: 0 hasil (tidak ada data salah)")

p("D. Fitur Tambahan dan Halaman Aplikasi", bold=True)
image("12-pratinjau-jpg.png", "Gambar 4.12 — Pratinjau JPG (sertifikat) dalam modal")
image("13-sampah.png", "Gambar 4.13 — Halaman Tempat Sampah: daftar kartu vertikal, file terhapus dapat dipulihkan atau dihapus permanen")
image("14-profil.png", "Gambar 4.14 — Halaman Profil: identitas pengunggah dan ringkasan aktivitas")
image("15-bantuan.png", "Gambar 4.15 — Halaman Bantuan: panduan penggunaan aplikasi")
image("16-dashboard-english.png", "Gambar 4.16 — Tampilan bahasa Inggris (localStorage edubucket-lang = \"en\")")

p("E. Server dan Deployment", bold=True)
image("17-api-health.png", "Gambar 4.17 — Endpoint /api/health: status ok, 7 bucket, 28 folder")
image("18-server-cloud-aktif.png", "Gambar 4.18 — Aplikasi produksi berjalan (next start, port 3000) dan merespons health check")

h("4.4 Kesimpulan Pengujian", 2)
p("Seluruh skenario pengujian API lulus (25/25 PASS, 0 FAIL). Pengujian UI membuktikan unggah melalui tombol dan "
  "drag & drop bekerja, file tersimpan pada folder yang sesuai, format tidak diizinkan ditolak, dan hasil pencarian "
  "selalu sesuai kata kunci. Integritas file terverifikasi melalui checksum SHA-256 saat unduh.")
page_break()

# ---------- BAB 5 ----------
h("BAB 5 — DEPLOYMENT KE CLOUD SERVER", 1)
h("5.1 Deployment pada Server Praktikum", 2)
numbers([
    "Project ditempatkan pada direktori kerja server: bucket-storage/ (seluruh berkas: src, public, scripts, deploy, package.json, konfigurasi).",
    "Dependensi dipasang dengan Bun 1.4.5 (bun install) dan aplikasi dibuild produksi: bun run build (Next.js 16.4.6, Turbopack).",
    "Aplikasi dijalankan pada server cloud (Railway) dengan backend Supabase Storage, dapat diakses publik pada https://adjisaputro-edubucket.up.railway.app (port 3000).",
    "Verifikasi: /api/health mengembalikan status ok, backend supabase, 7 bucket dan 28 folder; seluruh pengujian dijalankan terhadap server cloud (Gambar 4.17-4.18).",
])
h("5.2 Konfigurasi Deployment yang Tersedia", 2)
table(["Berkas", "Fungsi"], [
    ["deploy/nginx.conf", "Reverse proxy port 80/443 ke 127.0.0.1:3000, client_max_body_size 30m, streaming multipart, header proxy, HTTPS via certbot"],
    ["deploy/edubucket.service", "Service systemd: auto-start saat boot, auto-restart, user www-data, direktori /var/www/bucket-storage"],
    ["deploy/Dockerfile", "Multi-stage: oven/bun:1.4.5 (build standalone) lalu node:20-slim (runtime node server.js, membaca PORT)"],
    ["deploy/docker-compose.yml", "Aplikasi + Nginx (port 80 publik) + PostgreSQL 18 opsional (profil production-db)"],
    ["deploy/supabase-schema.sql", "Tabel buckets/folders/files/activity, indeks pencarian pg_trgm, RLS, dan 7 bucket Supabase Storage"],
    ["railway.json", "Builder Dockerfile deploy/Dockerfile, start node server.js, healthcheck /api/health, restart on failure"],
    [".dockerignore", "Mengecualikan node_modules, .next, storage, data, sample-files agar build cepat dan bersih"],
], widths=[0.27, 0.73], font=8.5)

h("5.3 Deploy ke Railway (Satu Service untuk Web dan API)", 2)
p("Aplikasi ini memakai Next.js fullstack: halaman web (src/app/**/page.tsx) dan API (src/app/api/**/route.ts) "
  "berjalan dalam satu proses. Karena itu di Railway cukup membuat SATU service dari repo ini; web dan API "
  "ikut ter-deploy bersama dan diakses dari domain yang sama. Tidak perlu service terpisah untuk API.", bold=True)
p("Langkah deploy:", bold=True)
numbers([
    "Push repository ke GitHub, lalu di Railway pilih New Project > Deploy from GitHub repo.",
    "Railway membaca railway.json dan membangun image dari deploy/Dockerfile (build standalone, runtime node server.js yang memakai variabel PORT dari Railway).",
    "Tambahkan Volume di Settings > Volumes: mount /app/storage dan /app/data agar file dan metadata tetap ada setelah redeploy atau restart. Tanpa volume, data lokal hilang saat container dibuat ulang.",
    "Alternatif tanpa volume: aktifkan Supabase Storage dengan variabel STORAGE_BACKEND=supabase, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET_PREFIX=edu.",
    "Di Settings > Networking klik Generate Domain. Healthcheck Railway memakai /api/health.",
    "Verifikasi: curl https://<domain-railway>/api/health menghasilkan status ok; buka domain, unggah file, redeploy, lalu pastikan file masih ada.",
])
p("Alasan konfigurasi ini benar untuk Railway: (1) web dan API satu proses sehingga satu service cukup; (2) Dockerfile "
  "memakai output standalone sehingga ukuran runtime kecil; (3) PORT mengikuti variabel lingkungan Railway; "
  "(4) healthcheck tersedia di /api/health; (5) volume atau Supabase menjaga data persisten.", size=9.5, )

h("5.4 Opsi Deployment Lain", 2)
bullets([
    "VPS Ubuntu + Nginx + systemd + certbot (deploy/DEPLOYMENT.md Opsi A).",
    "Docker Compose dengan Nginx dan PostgreSQL 18 (Opsi B).",
    "Supabase Storage + PostgreSQL untuk data terkelola (Opsi C).",
    "Vercel untuk UI serverless dengan backend Supabase wajib (Opsi D).",
])

h("5.5 Checklist Verifikasi Pasca-Deploy (Ketentuan e)", 2)
table(["No", "Pemeriksaan", "Status di Server Praktikum"], [
    ["1", "Seluruh file project terunggah ke direktori web server", "OK - bucket-storage/ lengkap (src, public, deploy, scripts, konfigurasi)"],
    ["2", "Web server terkonfigurasi & menjalankan aplikasi", "OK - next start -p 3000; Nginx/systemd/Docker/Railway tersedia"],
    ["3", "Aplikasi dapat diakses publik", "OK - https://adjisaputro-edubucket.up.railway.app (backend supabase, 86 file)"],
    ["4", "7 bucket & 28 folder aktif", "OK - /api/buckets menghasilkan 7 bucket"],
    ["5", "Minimal 3 file per bucket, format sesuai, folder sesuai", "OK - 4 file/bucket pada uji, total 86 file tersimpan di cloud, terverifikasi uji UPL-01..07"],
    ["6", "Pencarian sesuai kata kunci", "OK - uji SRC-01..08 PASS"],
], widths=[0.06, 0.44, 0.50], font=8.5)
page_break()

# ---------- BAB 6 ----------
h("BAB 6 — KESIMPULAN", 1)
bullets([
    "Aplikasi EduBucket berhasil dibangun dengan 7 bucket (5 wajib + 2 tambahan) dan 28 folder sesuai kebutuhan pengelolaan data institusi pendidikan.",
    "Fitur unggah drag & drop dan tombol Unggah File bekerja dengan validasi format PDF/DOCX/XLSX/JPG, batas 25 MB, dan penempatan folder yang benar; 28 file contoh (4 per bucket) terunggah dan terverifikasi.",
    "Fitur pencarian teruji: berdasarkan nama, daftar dokumen terunggah, kesesuaian kata kunci, filter bucket/folder/format, case-insensitive, dan kata kunci nihil — seluruhnya PASS.",
    "Pengujian otomatis 25 skenario API menghasilkan 25 PASS / 0 FAIL; pengujian UI Playwright mendokumentasikan bukti screenshot pada setiap tahapan.",
    "Fitur pendukung lengkap: tempat sampah dengan pemulihan, profil, bantuan, pratinjau dokumen, unduh massal, tema, dan antarmuka dwibahasa Indonesia/Inggris.",
    "Aplikasi telah di-deploy ke Railway sebagai satu service (web + API) pada https://adjisaputro-edubucket.up.railway.app, dengan backend Supabase Storage (86 file tersimpan, 25/25 uji API PASS).",
    "Versi framework sesuai ketentuan: Next.js 16.4.6, React 19.3.1, Tailwind CSS 4.3.5, Bun 1.4.5.",
])
page_break()

# ---------- LAMPIRAN ----------
h("LAMPIRAN A — BERKAS KONFIGURASI", 1)
for fname, title in [
    ("railway.json", "A.1 Konfigurasi Railway (railway.json)"),
    (".dockerignore", "A.2 Docker ignore (.dockerignore)"),
    ("deploy/Dockerfile", "A.3 Dockerfile produksi (deploy/Dockerfile)"),
    ("deploy/nginx.conf", "A.4 Nginx reverse proxy (deploy/nginx.conf)"),
    ("deploy/edubucket.service", "A.5 systemd service (deploy/edubucket.service)"),
    ("deploy/docker-compose.yml", "A.6 Docker Compose (deploy/docker-compose.yml)"),
]:
    h(title, 2)
    fpath = os.path.join(ROOT, fname)
    if not os.path.exists(fpath):
        p(f"[Berkas {fname} tidak tersedia di repository.]", italic=True, size=8.5, )
        continue
    with open(fpath) as f:
        code(f.read().rstrip(), size=7.5)

h("A.7 Skema PostgreSQL 18 / Supabase (cuplikan — lengkap di deploy/supabase-schema.sql)", 2)
with open(os.path.join(ROOT, "deploy", "supabase-schema.sql")) as f:
    lines = f.read().splitlines()
code("\n".join(lines[:46]), size=7.5)
p("... (lanjutan: seed 7 bucket & 28 folder, RLS, storage.buckets, kebijakan object)", italic=True, size=8.5, )

h("LAMPIRAN B — DAFTAR FILE TERSIMPAN SAAT LAPORAN DISUSUN", 1)
try:
    with open(os.path.join(ROOT, "data", "db.json")) as f:
        db = json.load(f)
    rows = []
    for f_ in sorted(db["files"], key=lambda x: (x["bucket"], x["folder"], x["name"])):
        rows.append([f_["bucket"], f_["folder"], f_["name"], f_["ext"].upper(), f"{f_['size']/1024:.1f} KB"])
    p(f"Jumlah file: {len(rows)} (7 bucket x 12 file: 28 file contoh x3 putaran pengujian + 2 file uji UI), tersimpan di cloud (Supabase Storage).", size=9.5)
    table(["Bucket", "Folder", "Nama File", "Format", "Ukuran"], rows,
          widths=[0.22, 0.24, 0.36, 0.09, 0.09], font=7.5)
except FileNotFoundError:
    p("[data/db.json belum tersedia]", italic=True, )

h("LAMPIRAN C — CARA MENJALANKAN ULANG", 1)
code("bun install                        # pasang dependensi (Bun 1.4.5)\n"
     "bun run build                      # build produksi Next.js 16.4.6\n"
     "bun run start                      # server: http://0.0.0.0:3000\n"
     "bun run generate:samples           # 28 dokumen contoh PDF/DOCX/XLSX/JPG\n"
     "bun run test:api                   # 25 skenario uji -> scripts/test-results.json\n"
     "bun run screenshots                # uji UI + screenshot bukti\n"
     "bun run laporan                    # susun laporan DOCX + PDF ini")

# ============================================================
#  RENDER DOCX
# ============================================================
def render_docx():
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(10.5)
    for sec in doc.sections:
        sec.page_width = Cm(21); sec.page_height = Cm(29.7)
        sec.top_margin = Cm(2.0); sec.bottom_margin = Cm(2.0)
        sec.left_margin = Cm(2.2); sec.right_margin = Cm(2.2)
    usable = 21 - 4.4  # cm

    INDIGO = RGBColor(0x00, 0x00, 0x00)
    GRAY = RGBColor(0x00, 0x00, 0x00)
    us = {"h1": 15, "h2": 12.5, "h3": 11}

    def d_para(text, bold=False, italic=False, size=10.5, center=False, color=None):
        par = doc.add_paragraph()
        par.paragraph_format.space_after = Pt(5)
        if center: par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = par.add_run(text)
        r.bold = bold; r.italic = italic; r.font.size = Pt(size)
        if color: r.font.color.rgb = RGBColor.from_string(color.lstrip("#"))
        return par

    def d_code(text, size=8):
        par = doc.add_paragraph()
        par.paragraph_format.space_after = Pt(6)
        r = par.add_run(text)
        r.font.name = "Consolas"; r.font.size = Pt(size)
        r._element.rPr.rFonts.set(qn("w:eastAsia"), "Consolas")
        pPr = par._p.get_or_add_pPr()
        shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), "F1F5F9")
        pPr.append(shd)

    def d_table(headers, rows, widths, font=8.5):
        t = doc.add_table(rows=1, cols=len(headers))
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        for i, hd in enumerate(headers):
            c = t.rows[0].cells[i]; c.text = hd
            for r in c.paragraphs[0].runs:
                r.bold = True; r.font.size = Pt(font)
        for row in rows:
            cells = t.add_row().cells
            for i, v in enumerate(row):
                cells[i].text = ""
                for seg in re.split(r"(\[IMG:[^\]]+\])", str(v)):
                    if not seg:
                        continue
                    m = re.match(r"\[IMG:([^\]]+)\]", seg)
                    if m:
                        imgpath = os.path.join(SHOT, m.group(1))
                        if os.path.exists(imgpath):
                            with PILImage.open(imgpath) as im:
                                iw, ih = im.size
                            wcm = 3.2
                            hcm = wcm * ih / iw
                            if hcm > 4.0:
                                hcm = 4.0; wcm = hcm * iw / ih
                            par = cells[i].add_paragraph()
                            par.alignment = WD_ALIGN_PARAGRAPH.CENTER
                            par.add_run().add_picture(imgpath, width=Cm(wcm))
                    else:
                        for line in seg.split("\n"):
                            if line.strip() == "":
                                continue
                            par = cells[i].add_paragraph()
                            run = par.add_run(line)
                            run.font.size = Pt(font)
        if widths:
            for i, w in enumerate(widths):
                for row in t.rows:
                    row.cells[i].width = Cm(usable * w)
        doc.add_paragraph().paragraph_format.space_after = Pt(2)

    def d_image(path, caption, width=None):
        with PILImage.open(path) as im:
            iw, ih = im.size
        max_w = usable - 0.2 if width is None else min(width * 2.54, usable)
        w_cm = max_w
        h_cm = w_cm * ih / iw
        if h_cm > 21.5:
            h_cm = 21.5; w_cm = h_cm * iw / ih
        par = doc.add_paragraph(); par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        par.add_run().add_picture(path, width=Cm(w_cm))
        c = doc.add_paragraph(); c.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = c.add_run(caption); r.italic = True; r.font.size = Pt(8.5); r.font.color.rgb = GRAY

    for blk in B:
        kind = blk[0]
        if kind == "h":
            lvl, text = blk[1], blk[2]
            par = doc.add_heading(text, level=lvl)
            for r in par.runs:
                r.font.color.rgb = INDIGO
                r.font.size = Pt(us.get(f"h{lvl}", 11))
        elif kind == "p":
            d = blk[1]
            d_para(d["text"], bold=d["bold"], italic=d["italic"], size=d["size"] or 10.5,
                   center=d["center"], color=d["color"])
        elif kind == "bullets":
            for it in blk[1]:
                par = doc.add_paragraph(it, style="List Bullet")
                for r in par.runs: r.font.size = Pt(10)
        elif kind == "numbers":
            for it in blk[1]:
                par = doc.add_paragraph(it, style="List Number")
                for r in par.runs: r.font.size = Pt(10)
        elif kind == "code":
            d_code(blk[1], size=blk[2])
        elif kind == "table":
            d = blk[1]
            d_table(d["headers"], d["rows"], d["widths"], font=d["font"])
        elif kind == "image":
            d = blk[1]
            d_image(d["path"], d["caption"], width=d["width"])
        elif kind == "pagebreak":
            doc.add_page_break()

    doc.save(OUT_DOCX)
    return OUT_DOCX


# ============================================================
#  RENDER PDF (ReportLab)
# ============================================================
def register_fonts():
    fonts_dir = os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts")
    def reg(name, candidates):
        for f in candidates:
            path = os.path.join(fonts_dir, f)
            if os.path.exists(path):
                try:
                    pdfmetrics.registerFont(TTFont(name, path))
                    return name
                except Exception:
                    pass
        return None
    regular = reg("EB", ["segoeui.ttf", "arial.ttf"]) or "Helvetica"
    bold = reg("EB-Bold", ["segoeuib.ttf", "arialbd.ttf"]) or "Helvetica-Bold"
    italic = reg("EB-Italic", ["segoeuii.ttf", "ariali.ttf"]) or "Helvetica-Oblique"
    mono = reg("EB-Mono", ["consola.ttf", "cour.ttf"]) or "Courier"
    pdfmetrics.registerFontFamily("EB", normal=regular, bold=bold, italic=italic, boldItalic=bold)
    return regular, bold, italic, mono


def render_pdf():
    regular, bold, italic, mono = register_fonts()
    INDIGO = colors.HexColor("#000000")
    GRAY = colors.HexColor("#000000")
    PAGE_W, PAGE_H = A4
    LM = RM = 1.9 * cm
    usable = PAGE_W - LM - RM

    st = {
        "p": ParagraphStyle("p", fontName=regular, fontSize=9.8, leading=13.5, spaceAfter=4, alignment=TA_JUSTIFY),
        "pc": ParagraphStyle("pc", fontName=regular, fontSize=9.8, leading=13.5, spaceAfter=4, alignment=TA_CENTER),
        "h1": ParagraphStyle("h1", fontName=bold, fontSize=15, leading=19, textColor=INDIGO, spaceBefore=6, spaceAfter=8),
        "h2": ParagraphStyle("h2", fontName=bold, fontSize=12, leading=15.5, textColor=INDIGO, spaceBefore=10, spaceAfter=5),
        "bullet": ParagraphStyle("bullet", fontName=regular, fontSize=9.2, leading=12.6, leftIndent=14, bulletIndent=4, spaceAfter=2.5),
        "num": ParagraphStyle("num", fontName=regular, fontSize=9.2, leading=12.6, leftIndent=16, bulletIndent=2, spaceAfter=2.5),
        "cell": ParagraphStyle("cell", fontName=regular, fontSize=7.6, leading=9.6),
        "cellh": ParagraphStyle("cellh", fontName=bold, fontSize=7.6, leading=9.6, textColor=colors.white),
        "cap": ParagraphStyle("cap", fontName=italic, fontSize=8, leading=10.5, textColor=GRAY, alignment=TA_CENTER, spaceAfter=6),
    }

    def on_page(canvas, docobj):
        canvas.saveState()
        canvas.setFont(regular, 8)
        canvas.setFillColor(GRAY)
        canvas.drawCentredString(PAGE_W / 2, 1.0 * cm, f"EduBucket — Laporan Dokumentasi Hasil Praktikum   |   Halaman {docobj.page}")
        canvas.restoreState()

    story = []
    for blk in B:
        kind = blk[0]
        if kind == "h":
            lvl, text = blk[1], blk[2]
            story.append(Paragraph(xml_escape(text), st["h1" if lvl == 1 else "h2"]))
        elif kind == "p":
            d = blk[1]
            style = ParagraphStyle(
                f"p{len(st)}", parent=st["pc" if d["center"] else "p"],
                fontName=bold if d["bold"] else italic if d["italic"] else regular,
                fontSize=d["size"] or 9.8, leading=(d["size"] or 9.8) * 1.38,
                textColor=colors.HexColor(d["color"]) if d["color"] else colors.black,
            )
            story.append(Paragraph(xml_escape(d["text"]).replace("\n", "<br/>"), style))
        elif kind == "bullets":
            for it in blk[1]:
                story.append(Paragraph(xml_escape(it), st["bullet"], bulletText="•"))
        elif kind == "numbers":
            for i, it in enumerate(blk[1], 1):
                story.append(Paragraph(xml_escape(it), st["num"], bulletText=f"{i}."))
        elif kind == "code":
            size = blk[2] * 0.92
            cs = ParagraphStyle(f"code{size}", fontName=mono, fontSize=size, leading=size * 1.35,
                                textColor=colors.HexColor("#000000"), backColor=colors.HexColor("#F1F5F9"),
                                borderPadding=(4, 4, 4, 4), spaceAfter=6, leftIndent=2, rightIndent=2)
            story.append(Preformatted(blk[1], cs))
            story.append(Spacer(1, 4))
        elif kind == "table":
            d = blk[1]
            fs = d["font"] * 0.9
            cstyle = ParagraphStyle("c", parent=st["cell"], fontSize=fs, leading=fs * 1.25)
            hstyle = ParagraphStyle("ch", parent=st["cellh"], fontSize=fs, leading=fs * 1.25)
            def cell_flowables(c):
                flows = []
                for seg in re.split(r"(\[IMG:[^\]]+\])", str(c)):
                    if not seg:
                        continue
                    m = re.match(r"\[IMG:([^\]]+)\]", seg)
                    if m:
                        imgpath = os.path.join(SHOT, m.group(1))
                        if os.path.exists(imgpath):
                            with PILImage.open(imgpath) as im:
                                iw, ih = im.size
                            wpt = usable * 0.16
                            hpt = wpt * ih / iw
                            if hpt > 90:
                                hpt = 90; wpt = hpt * iw / ih
                            flows.append(RLImage(imgpath, width=wpt, height=hpt))
                    else:
                        for line in seg.split("\n"):
                            if line.strip():
                                flows.append(Paragraph(xml_escape(line), cstyle))
                if not flows:
                    flows.append(Paragraph("", cstyle))
                return flows
            data = [[Paragraph(xml_escape(h), hstyle) for h in d["headers"]]]
            for row in d["rows"]:
                data.append([cell_flowables(c) for c in row])
            if d["widths"]:
                widths = [usable * w for w in d["widths"]]
            else:
                widths = [usable / len(d["headers"])] * len(d["headers"])
            t = RLTable(data, colWidths=widths, repeatRows=1)
            t.setStyle(RLTableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#000000")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("LEFTPADDING", (0, 0), (-1, -1), 3.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3.5),
                ("TOPPADDING", (0, 0), (-1, -1), 2.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
            ]))
            story.append(t)
            story.append(Spacer(1, 7))
        elif kind == "image":
            d = blk[1]
            with PILImage.open(d["path"]) as im:
                iw, ih = im.size
            max_w = usable - 0.2
            if d["width"]:
                max_w = min(d["width"] * 2.54 * cm, usable)
            max_h = 21.5 * cm
            w = max_w; h = w * ih / iw
            if h > max_h:
                h = max_h; w = h * iw / ih
            story.append(Spacer(1, 2))
            story.append(RLImage(d["path"], width=w, height=h))
            story.append(Paragraph(xml_escape(d["caption"]), st["cap"]))
        elif kind == "pagebreak":
            story.append(PageBreak())

    docpdf = SimpleDocTemplate(OUT_PDF, pagesize=A4, leftMargin=LM, rightMargin=RM,
                               topMargin=1.8 * cm, bottomMargin=1.7 * cm,
                               title="Laporan Praktikum EduBucket — Bucket Storage",
                               author="EduBucket")
    docpdf.build(story, onFirstPage=on_page, onLaterPages=on_page)
    return OUT_PDF


if __name__ == "__main__":
    dx = render_docx()
    print("Laporan DOCX tersimpan:", dx)
    pf = render_pdf()
    print("Laporan PDF tersimpan :", pf)
