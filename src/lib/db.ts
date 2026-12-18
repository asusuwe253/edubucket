// Metadata database (mode local).
// Penyimpanan metadata JSON atomik — skema setara PostgreSQL/Supabase
// tersedia di deploy/supabase-schema.sql untuk mode produksi.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { DB, FileMeta, Activity, TrashItem, DownloadLog } from "./types";

const DATA_DIR = path.resolve(/*turbopackIgnore: true*/ process.env.DATA_DIR || path.join(process.cwd(), "data"));
const DB_PATH = path.join(DATA_DIR, "db.json");

function seed(): DB {
  return {
    files: [],
    trash: [],
    downloads: [],
    activity: [
      {
        id: crypto.randomUUID(),
        type: "system",
        message: "Sistem EduBucket diinisialisasi — 7 bucket & 28 folder siap digunakan.",
        at: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  };
}

// Cache dibagikan lewat globalThis: Next.js bisa memuat modul ini lebih dari sekali
// (halaman vs. API route), dan salinan terpisah membuat daftar file basi.
const g = globalThis as unknown as { __edubucketDb?: { db: DB | null; mtime: number } };
const state = (g.__edubucketDb ??= { db: null, mtime: 0 });

function fileMtime(): number {
  try {
    return fs.statSync(DB_PATH).mtimeMs;
  } catch {
    return 0;
  }
}

function migrate(db: DB): DB {
  if (!Array.isArray(db.trash)) db.trash = [];
  if (!Array.isArray(db.downloads)) db.downloads = [];
  if (!Array.isArray(db.activity)) db.activity = [];
  if (!Array.isArray(db.files)) db.files = [];
  return db;
}

export function loadDB(): DB {
  if (state.db && state.mtime === fileMtime()) return state.db;
  try {
    state.db = migrate(JSON.parse(fs.readFileSync(DB_PATH, "utf-8")) as DB);
    state.mtime = fileMtime();
  } catch {
    state.db = seed();
    saveDB(state.db);
  }
  return state.db;
}

export function saveDB(db: DB) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_PATH + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_PATH);
  state.db = db;
  state.mtime = fileMtime();
}

export function addFiles(files: FileMeta[]) {
  const db = loadDB();
  db.files.push(...files);
  saveDB(db);
}

export function removeFile(id: string): FileMeta | null {
  const db = loadDB();
  const idx = db.files.findIndex((f) => f.id === id);
  if (idx === -1) return null;
  const [meta] = db.files.splice(idx, 1);
  saveDB(db);
  return meta;
}

export function getFile(id: string): FileMeta | undefined {
  return loadDB().files.find((f) => f.id === id);
}

export function listFiles(): FileMeta[] {
  return loadDB().files;
}

export function addTrashItem(item: TrashItem) {
  const db = loadDB();
  db.trash = db.trash || [];
  db.trash.unshift(item);
  saveDB(db);
}

export function listTrashItems(): TrashItem[] {
  return loadDB().trash || [];
}

export function getTrashItem(id: string): TrashItem | undefined {
  return (loadDB().trash || []).find((t) => t.id === id);
}

export function removeTrashItem(id: string): TrashItem | null {
  const db = loadDB();
  db.trash = db.trash || [];
  const idx = db.trash.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const [item] = db.trash.splice(idx, 1);
  saveDB(db);
  return item;
}

export function addDownloadLog(log: DownloadLog) {
  const db = loadDB();
  db.downloads = db.downloads || [];
  db.downloads.unshift(log);
  db.downloads = db.downloads.slice(0, 200);
  saveDB(db);
}

export function listDownloads(limit = 50): DownloadLog[] {
  return (loadDB().downloads || []).slice(0, limit);
}

export function addActivity(type: Activity["type"], message: string, actor?: string) {
  const db = loadDB();
  db.activity.unshift({ id: crypto.randomUUID(), type, message, at: new Date().toISOString(), actor });
  db.activity = db.activity.slice(0, 200);
  saveDB(db);
}

export function listActivity(limit = 20, type?: string, actor?: string): Activity[] {
  let rows = loadDB().activity;
  if (type && type !== "*") rows = rows.filter((a) => a.type === type);
  if (actor) rows = rows.filter((a) => a.actor === actor);
  return rows.slice(0, limit);
}
