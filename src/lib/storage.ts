// Storage Engine EduBucket
// - Mode "local"  : object disimpan di STORAGE_DIR/<bucket>/<folder>/<id>.<ext>
//                   (meniru struktur object path Supabase Storage)
// - Mode "supabase": diteruskan ke Supabase Storage REST API (lihat backends/supabase.ts)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getBucket, isValidFolder, BUCKETS, QUOTA_BYTES } from "./buckets";
import {
  addFiles,
  addActivity,
  listFiles,
  removeFile,
  getFile,
  addTrashItem,
  listTrashItems,
  getTrashItem,
  removeTrashItem,
  addDownloadLog,
  listDownloads,
} from "./db";
import { supabaseBackend } from "./backends/supabase";
import type { FileMeta, UploadResult, SearchResult, TrashItem } from "./types";

export const STORAGE_BACKEND = process.env.STORAGE_BACKEND === "supabase" ? "supabase" : "local";
const STORAGE_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || path.join(process.cwd(), "storage"));
export const MAX_UPLOAD_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024;
export const TRASH_RETENTION_DAYS = 30;

export const ALLOWED_EXTS = ["pdf", "docx", "xlsx", "jpg", "jpeg"] as const;

export const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

const localBackend = {
  async put(bucket: string, folder: string, storedName: string, data: Buffer, _mime?: string) {
    const dir = path.join(STORAGE_DIR, bucket, folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, storedName), data);
  },
  async get(bucket: string, folder: string, storedName: string): Promise<Buffer> {
    return fs.readFileSync(path.join(STORAGE_DIR, bucket, folder, storedName));
  },
  async remove(bucket: string, folder: string, storedName: string) {
    const p = path.join(STORAGE_DIR, bucket, folder, storedName);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  },
};

const backend = STORAGE_BACKEND === "supabase" ? supabaseBackend : localBackend;

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
}

/** Validasi + simpan satu file unggahan ke bucket/folder yang diminta. */
export async function saveUpload(
  bucketSlug: string,
  folder: string,
  file: File,
  uploader: string
): Promise<UploadResult> {
  const name = file.name;
  try {
    if (!getBucket(bucketSlug)) return { name, ok: false, error: `Bucket "${bucketSlug}" tidak ditemukan.` };
    if (!isValidFolder(bucketSlug, folder))
      return { name, ok: false, error: `Folder "${folder}" tidak ada di ${bucketSlug}.` };

    const ext = extOf(name);
    if (!ALLOWED_EXTS.includes(ext as (typeof ALLOWED_EXTS)[number]))
      return { name, ok: false, error: `Format .${ext || "?"} ditolak. Gunakan PDF, DOCX, XLSX, atau JPG.` };
    if (file.size === 0) return { name, ok: false, error: "File kosong (0 byte) ditolak." };
    if (file.size > MAX_UPLOAD_BYTES)
      return { name, ok: false, error: `Ukuran melebihi batas ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` };

    const data = Buffer.from(await file.arrayBuffer());
    const id = crypto.randomUUID();
    const normExt = ext === "jpeg" ? "jpg" : ext;
    const storedName = `${id}.${normExt}`;
    await backend.put(bucketSlug, folder, storedName, data, MIME[ext]);

    const meta: FileMeta = {
      id,
      bucket: bucketSlug,
      folder,
      name,
      storedName,
      size: file.size,
      ext: normExt,
      mime: MIME[ext],
      uploadedAt: new Date().toISOString(),
      uploader: uploader || "Anonim",
      checksum: crypto.createHash("sha256").update(data).digest("hex"),
    };
    addFiles([meta]);
    return { name, ok: true, file: meta };
  } catch (e) {
    return { name, ok: false, error: `Gagal menyimpan: ${(e as Error).message}` };
  }
}

export async function readFile(meta: FileMeta): Promise<Buffer> {
  return backend.get(meta.bucket, meta.folder, meta.storedName);
}

export function findFilesByName(bucket: string, folder: string, name: string): FileMeta[] {
  return listFiles().filter((f) => f.bucket === bucket && f.folder === folder && f.name === name);
}

/** Hapus permanen satu metadata + objek fisik. */
export async function removePermanently(id: string): Promise<FileMeta | null> {
  const meta = getFile(id);
  if (!meta) return null;
  await backend.remove(meta.bucket, meta.folder, meta.storedName);
  removeFile(id);
  return meta;
}

/** Hapus (soft delete) — file dipindah ke tempat sampah selama 30 hari. */
export async function deleteFile(id: string, actor = "Anonim"): Promise<FileMeta | null> {
  const meta = getFile(id);
  if (!meta) return null;
  removeFile(id);
  const item: TrashItem = {
    ...meta,
    deletedAt: new Date().toISOString(),
    deletedBy: actor || "Anonim",
  };
  addTrashItem(item);
  addActivity("delete", `File "${meta.name}" dihapus dari ${meta.bucket}/${meta.folder} oleh ${item.deletedBy}.`, item.deletedBy);
  return meta;
}

export function purgeExpiredTrash() {
  const cutoff = Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  for (const item of listTrashItems()) {
    if (new Date(item.deletedAt).getTime() < cutoff) {
      void removeTrashPermanently(item.id, "Sistem");
    }
  }
}

export function listTrash(): TrashItem[] {
  purgeExpiredTrash();
  return listTrashItems();
}

export async function restoreTrash(id: string, actor = "Anonim"): Promise<FileMeta | null> {
  const item = getTrashItem(id);
  if (!item) return null;
  if (getFile(id)) return null;
  removeTrashItem(id);
  const { deletedAt: _d, deletedBy: _b, ...meta } = item;
  addFiles([meta]);
  addActivity("restore", `File "${meta.name}" dipulihkan ke ${meta.bucket}/${meta.folder} oleh ${actor}.`, actor);
  return meta;
}

export async function removeTrashPermanently(id: string, actor = "Anonim"): Promise<TrashItem | null> {
  const item = getTrashItem(id);
  if (!item) return null;
  await backend.remove(item.bucket, item.folder, item.storedName);
  removeTrashItem(id);
  addActivity("delete", `File "${item.name}" dihapus permanen dari tempat sampah oleh ${actor}.`, actor);
  return item;
}

export async function moveFile(id: string, folder: string, actor = "Anonim"): Promise<FileMeta | null> {
  const dbFile = getFile(id);
  if (!dbFile) return null;
  if (!isValidFolder(dbFile.bucket, folder)) return null;
  if (dbFile.folder === folder) return dbFile;
  const updated: FileMeta = { ...dbFile, folder };
  if (STORAGE_BACKEND === "local") {
    const from = path.join(STORAGE_DIR, dbFile.bucket, dbFile.folder, dbFile.storedName);
    const toDir = path.join(STORAGE_DIR, dbFile.bucket, folder);
    fs.mkdirSync(toDir, { recursive: true });
    if (fs.existsSync(from)) fs.renameSync(from, path.join(toDir, dbFile.storedName));
  }
  const { addFiles: _a, removeFile: _r } = { addFiles, removeFile };
  _r(id);
  _a([updated]);
  addActivity("move", `File "${updated.name}" dipindah dari ${dbFile.folder} ke ${folder} oleh ${actor}.`, actor);
  return updated;
}

export function recordUploadActivity(bucket: string, folder: string, count: number, actor = "Anonim") {
  addActivity("upload", `${count} file diunggah ke ${bucket}/${folder} oleh ${actor || "Anonim"}.`, actor || "Anonim");
}

export function recordDownload(meta: FileMeta, actor = "Anonim") {
  addDownloadLog({
    id: crypto.randomUUID(),
    fileId: meta.id,
    name: meta.name,
    bucket: meta.bucket,
    folder: meta.folder,
    actor: actor || "Anonim",
    at: new Date().toISOString(),
  });
  addActivity("download", `File "${meta.name}" diunduh oleh ${actor || "Anonim"}.`, actor || "Anonim");
}

export function listDownloadLogs(limit = 50) {
  return listDownloads(limit);
}

export type SearchParams = {
  q?: string;
  bucket?: string;
  folder?: string;
  ext?: string;
  uploader?: string;
  from?: string;
  to?: string;
  size?: "small" | "medium" | "large";
  sort?: "relevance" | "newest" | "oldest" | "name" | "size";
  limit?: number;
};

export const SIZE_BUCKETS = {
  small: 1 * 1024 * 1024, // < 1 MB
  medium: 5 * 1024 * 1024, // 1–5 MB
};

function matchSize(bytes: number, size?: string): boolean {
  if (!size || size === "*") return true;
  if (size === "small") return bytes < SIZE_BUCKETS.small;
  if (size === "medium") return bytes >= SIZE_BUCKETS.small && bytes <= SIZE_BUCKETS.medium;
  if (size === "large") return bytes > SIZE_BUCKETS.medium;
  return true;
}

/** Pencarian file: nama/folder/bucket (substring per kata kunci) + filter. */
export function searchFiles(p: SearchParams): SearchResult[] {
  const tokens = (p.q || "").toLowerCase().split(/\s+/).filter(Boolean);
  const fromTs = p.from ? new Date(`${p.from}T00:00:00`).getTime() : null;
  const toTs = p.to ? new Date(`${p.to}T23:59:59.999`).getTime() : null;
  let rows: SearchResult[] = listFiles()
    .filter((f) => {
      if (p.bucket && p.bucket !== "*" && f.bucket !== p.bucket) return false;
      if (p.folder && p.folder !== "*" && f.folder !== p.folder) return false;
      if (p.ext && p.ext !== "*" && f.ext !== (p.ext === "jpeg" ? "jpg" : p.ext)) return false;
      if (p.uploader && !f.uploader.toLowerCase().includes(p.uploader.toLowerCase())) return false;
      if (fromTs !== null && new Date(f.uploadedAt).getTime() < fromTs) return false;
      if (toTs !== null && new Date(f.uploadedAt).getTime() > toTs) return false;
      if (!matchSize(f.size, p.size)) return false;
      if (tokens.length === 0) return true;
      const hay = `${f.name} ${f.folder} ${f.bucket}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    })
    .map((f) => {
      const nameL = f.name.toLowerCase();
      const qL = (p.q || "").toLowerCase().trim();
      let score = 0;
      if (qL) {
        if (nameL.startsWith(qL)) score += 5;
        if (nameL.includes(qL)) score += 3;
        for (const t of tokens) {
          if (nameL.includes(t)) score += 2;
          else if (`${f.folder} ${f.bucket}`.toLowerCase().includes(t)) score += 1;
        }
      }
      return { ...f, score };
    });

  const sort = p.sort || (tokens.length ? "relevance" : "newest");
  rows.sort((a, b) => {
    switch (sort) {
      case "name": return a.name.localeCompare(b.name, "id");
      case "size": return b.size - a.size;
      case "oldest": return a.uploadedAt.localeCompare(b.uploadedAt);
      case "newest": return b.uploadedAt.localeCompare(a.uploadedAt);
      default:
        return b.score - a.score || b.uploadedAt.localeCompare(a.uploadedAt);
    }
  });
  if (p.limit && p.limit > 0) rows = rows.slice(0, p.limit);
  return rows;
}

export function stats() {
  const files = listFiles();
  const perBucket = BUCKETS.map((b) => {
    const bf = files.filter((f) => f.bucket === b.slug);
    const size = bf.reduce((s, f) => s + f.size, 0);
    return {
      slug: b.slug,
      name: b.name,
      count: bf.length,
      size,
      quota: QUOTA_BYTES,
      usedPct: Math.min(100, (size / QUOTA_BYTES) * 100),
      folders: b.folders.map((folder) => ({
        name: folder,
        count: bf.filter((f) => f.folder === folder).length,
      })),
    };
  });
  const byExt: Record<string, number> = {};
  for (const f of files) byExt[f.ext] = (byExt[f.ext] || 0) + 1;
  return {
    totalBuckets: BUCKETS.length,
    totalFolders: BUCKETS.reduce((s, b) => s + b.folders.length, 0),
    totalFiles: files.length,
    totalSize: files.reduce((s, f) => s + f.size, 0),
    byExt,
    perBucket,
  };
}
