// Terjemahan data bersama (nama & deskripsi bucket, aturan folder, jenis bucket).
// Dipakai oleh komponen klien maupun server tanpa React hook.

export type LangCode = "id" | "en";

export const BUCKET_TEXT: Record<string, { name: { id: string; en: string }; description: { id: string; en: string } }> = {
  "bucket-akademik": {
    name: { id: "Bucket Akademik", en: "Academic Bucket" },
    description: {
      id: "Penyimpanan data mahasiswa: biodata, nilai, KRS, dan transkrip.",
      en: "Student data storage: personal data, grades, study plans, and transcripts.",
    },
  },
  "bucket-dosen": {
    name: { id: "Bucket Dosen", en: "Lecturer Bucket" },
    description: {
      id: "Penyimpanan data dosen: biodata, RPS, materi pengajaran, penelitian.",
      en: "Lecturer data storage: profiles, course plans, teaching materials, research.",
    },
  },
  "bucket-materi": {
    name: { id: "Bucket Materi", en: "Course Materials Bucket" },
    description: {
      id: "Penyimpanan materi perkuliahan: modul, slide, bank soal, jurnal.",
      en: "Course material storage: modules, slides, exam banks, journals.",
    },
  },
  "bucket-administrasi": {
    name: { id: "Bucket Administrasi", en: "Administration Bucket" },
    description: {
      id: "Dokumen administrasi: persuratan, keuangan, kepegawaian, sarpras.",
      en: "Administrative documents: letters, finance, staffing, facilities.",
    },
  },
  "bucket-arsip": {
    name: { id: "Bucket Arsip", en: "Archive Bucket" },
    description: {
      id: "Penyimpanan arsip akademik: wisuda, akreditasi, kurikulum, kerjasama.",
      en: "Academic archive storage: graduation, accreditation, curriculum, partnerships.",
    },
  },
  "bucket-riset": {
    name: { id: "Bucket Riset", en: "Research Bucket" },
    description: {
      id: "Tambahan: pengelolaan dokumen penelitian dan publikasi ilmiah.",
      en: "Additional: research documents and scientific publications.",
    },
  },
  "bucket-kemahasiswaan": {
    name: { id: "Bucket Kemahasiswaan", en: "Student Affairs Bucket" },
    description: {
      id: "Tambahan: kegiatan, beasiswa, organisasi, dan prestasi mahasiswa.",
      en: "Additional: student activities, scholarships, organizations, and achievements.",
    },
  },
};

export const KIND_EN: Record<string, string> = {
  "bucket-akademik": "Academic",
  "bucket-dosen": "Lecturer",
  "bucket-materi": "Materials",
  "bucket-administrasi": "Administration",
  "bucket-arsip": "Archive",
  "bucket-riset": "Research",
  "bucket-kemahasiswaan": "Student Affairs",
};

export const FOLDER_DESC_EN: Record<string, string> = {
  Data_Mahasiswa: "Student profiles and summaries by cohort.",
  Data_Nilai: "Student grade summaries per semester.",
  Kartu_Rencana_Studi: "Study plan cards for each student.",
  Transkrip_Nilai: "Student academic transcripts.",
  Data_Dosen: "Permanent and contract lecturer data.",
  RPS: "Semester learning plans for each course.",
  Materi_Pengajaran: "Teaching modules and lecturer materials.",
  Penelitian_Dosen: "Lecturer research proposals and reports.",
  Modul_Kuliah: "Course modules per chapter.",
  Slide_Presentasi: "Lecture presentation slides.",
  Bank_Soal: "Collection of exam questions.",
  Referensi_Jurnal: "Journal references for courses.",
  Surat_Menyurat: "Official campus correspondence.",
  Keuangan: "Budget and finance documents.",
  Kepegawaian: "Decrees and staffing data.",
  Sarana_Prasarana: "Facilities and infrastructure documents.",
  Arsip_Wisuda: "Graduation ceremony archives.",
  Arsip_Akreditasi: "Study program accreditation archives.",
  Arsip_Kurikulum: "Curriculum document archives.",
  Arsip_Kerjasama: "Partnership archives with external partners.",
  Proposal_Penelitian: "Research proposals from lecturers and students.",
  Laporan_Penelitian: "Research result reports.",
  Publikasi_Ilmiah: "Scientific publication articles.",
  Data_Penelitian: "Raw research datasets.",
  Kegiatan_Mahasiswa: "Student activity documentation.",
  Beasiswa: "Scholarship recipient data.",
  Organisasi_Mahasiswa: "Student organization work programs.",
  Prestasi_Mahasiswa: "Certificates and proof of student achievements.",
};

export function bucketNameText(slug: string, lang: string, fallback: string) {
  return lang === "en" ? BUCKET_TEXT[slug]?.name.en ?? fallback : fallback;
}

export function bucketDescText(slug: string, lang: string, fallback: string) {
  return lang === "en" ? BUCKET_TEXT[slug]?.description.en ?? fallback : fallback;
}

export function folderDescText(folder: string, lang: string, fallback: string, bucket?: string) {
  if (lang !== "en") return fallback;
  return FOLDER_DESC_EN[folder] ?? (bucket ? `Documents for folder ${folder} in ${bucket}.` : fallback);
}

export function kindLabel(slug: string, lang: string, fallback: string) {
  return lang === "en" ? KIND_EN[slug] ?? fallback : fallback;
}
