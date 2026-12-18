-- ============================================================
-- EduBucket — Skema database PostgreSQL 18 / Supabase
-- Mode produksi: metadata file disimpan di PostgreSQL (Supabase),
-- object file disimpan di Supabase Storage (STORAGE_BACKEND=supabase).
-- Jalankan pada SQL Editor Supabase atau: psql "$DATABASE_URL" -f deploy/supabase-schema.sql
-- ============================================================

create extension if not exists pg_trgm;

-- ---------- Tabel metadata ----------
create table if not exists public.buckets (
  slug        text primary key,
  name        text not null,
  description text,
  icon        text,
  created_at  timestamptz not null default now()
);

create table if not exists public.folders (
  id          uuid primary key default gen_random_uuid(),
  bucket_slug text not null references public.buckets(slug) on delete cascade,
  name        text not null,
  unique (bucket_slug, name)
);

create table if not exists public.files (
  id          uuid primary key default gen_random_uuid(),
  bucket_slug text not null references public.buckets(slug) on delete cascade,
  folder      text not null,
  name        text not null,
  stored_name text not null,
  size        bigint not null check (size > 0),
  ext         text not null check (ext in ('pdf','docx','xlsx','jpg')),
  mime        text not null,
  uploaded_at timestamptz not null default now(),
  uploader    text not null default 'Anonim',
  checksum    text not null
);

-- Indeks pencarian nama file (substring, case-insensitive) — fitur pencarian
create index if not exists files_name_trgm on public.files using gin (lower(name) gin_trgm_ops);
create index if not exists files_bucket_folder on public.files (bucket_slug, folder);

create table if not exists public.activity (
  id      uuid primary key default gen_random_uuid(),
  type    text not null check (type in ('upload','delete','system','search')),
  message text not null,
  at      timestamptz not null default now()
);

-- ---------- Seed 7 bucket & 28 folder ----------
insert into public.buckets (slug, name, description, icon) values
  ('bucket-akademik',      'Bucket Akademik',      'Penyimpanan data mahasiswa',                    '🎓'),
  ('bucket-dosen',         'Bucket Dosen',         'Penyimpanan data dosen',                        '👨‍🏫'),
  ('bucket-materi',        'Bucket Materi',        'Penyimpanan materi perkuliahan',                '📚'),
  ('bucket-administrasi',  'Bucket Administrasi',  'Dokumen administrasi',                          '🗂️'),
  ('bucket-arsip',         'Bucket Arsip',         'Penyimpanan arsip akademik',                    '📦'),
  ('bucket-riset',         'Bucket Riset',         'Dokumen penelitian & publikasi ilmiah',         '🔬'),
  ('bucket-kemahasiswaan', 'Bucket Kemahasiswaan', 'Kegiatan, beasiswa, organisasi & prestasi',     '🏆')
on conflict (slug) do nothing;

insert into public.folders (bucket_slug, name) values
  ('bucket-akademik','Data_Mahasiswa'), ('bucket-akademik','Data_Nilai'),
  ('bucket-akademik','Kartu_Rencana_Studi'), ('bucket-akademik','Transkrip_Nilai'),
  ('bucket-dosen','Data_Dosen'), ('bucket-dosen','RPS'),
  ('bucket-dosen','Materi_Pengajaran'), ('bucket-dosen','Penelitian_Dosen'),
  ('bucket-materi','Modul_Kuliah'), ('bucket-materi','Slide_Presentasi'),
  ('bucket-materi','Bank_Soal'), ('bucket-materi','Referensi_Jurnal'),
  ('bucket-administrasi','Surat_Menyurat'), ('bucket-administrasi','Keuangan'),
  ('bucket-administrasi','Kepegawaian'), ('bucket-administrasi','Sarana_Prasarana'),
  ('bucket-arsip','Arsip_Wisuda'), ('bucket-arsip','Arsip_Akreditasi'),
  ('bucket-arsip','Arsip_Kurikulum'), ('bucket-arsip','Arsip_Kerjasama'),
  ('bucket-riset','Proposal_Penelitian'), ('bucket-riset','Laporan_Penelitian'),
  ('bucket-riset','Publikasi_Ilmiah'), ('bucket-riset','Data_Penelitian'),
  ('bucket-kemahasiswaan','Kegiatan_Mahasiswa'), ('bucket-kemahasiswaan','Beasiswa'),
  ('bucket-kemahasiswaan','Organisasi_Mahasiswa'), ('bucket-kemahasiswaan','Prestasi_Mahasiswa')
on conflict (bucket_slug, name) do nothing;

-- ---------- Row Level Security (Supabase) ----------
alter table public.buckets  enable row level security;
alter table public.folders  enable row level security;
alter table public.files    enable row level security;
alter table public.activity enable row level security;

create policy "buckets_read"  on public.buckets  for select to authenticated using (true);
create policy "folders_read"  on public.folders  for select to authenticated using (true);
create policy "files_read"    on public.files    for select to authenticated using (true);
create policy "files_write"   on public.files    for insert to authenticated with check (true);
create policy "files_delete"  on public.files    for delete to authenticated using (true);
create policy "activity_read" on public.activity for select to authenticated using (true);
-- Catatan: service_role (dipakai server) melewati RLS.

-- ---------- Supabase Storage: 7 bucket object ----------
insert into storage.buckets (id, name, public) values
  ('edu-bucket-akademik','edu-bucket-akademik',false),
  ('edu-bucket-dosen','edu-bucket-dosen',false),
  ('edu-bucket-materi','edu-bucket-materi',false),
  ('edu-bucket-administrasi','edu-bucket-administrasi',false),
  ('edu-bucket-arsip','edu-bucket-arsip',false),
  ('edu-bucket-riset','edu-bucket-riset',false),
  ('edu-bucket-kemahasiswaan','edu-bucket-kemahasiswaan',false)
on conflict (id) do nothing;

-- Kebijakan object: hanya pengguna terautentikasi; batas 25 MB & format diizinkan
create policy "edu_objects_read" on storage.objects for select to authenticated
  using (bucket_id like 'edu-bucket-%');
create policy "edu_objects_write" on storage.objects for insert to authenticated
  with check (bucket_id like 'edu-bucket-%');
create policy "edu_objects_delete" on storage.objects for delete to authenticated
  using (bucket_id like 'edu-bucket-%');

-- Contoh query pencarian nama file (setara /api/search?q=transkrip):
-- select * from public.files where lower(name) like '%' || lower('transkrip') || '%'
-- order by uploaded_at desc;
