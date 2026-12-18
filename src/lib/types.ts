// Tipe data inti aplikasi EduBucket

export type BucketDef = {
  slug: string;
  name: string;
  description: string;
  icon: string;
  folders: string[];
  color: BucketColor;
};

export type BucketColor = {
  bg: string;
  text: string;
  badge: string;
  bar: string;
  ring: string;
  softBg: string;
};

export type FileMeta = {
  id: string;
  bucket: string;
  folder: string;
  name: string;
  storedName: string;
  size: number;
  ext: string;
  mime: string;
  uploadedAt: string;
  uploader: string;
  checksum: string;
};

export type TrashItem = FileMeta & {
  deletedAt: string;
  deletedBy: string;
};

export type ActivityType = "upload" | "delete" | "restore" | "move" | "download" | "system" | "search";

export type Activity = {
  id: string;
  type: ActivityType;
  message: string;
  at: string;
  actor?: string;
};

export type DownloadLog = {
  id: string;
  fileId: string;
  name: string;
  bucket: string;
  folder: string;
  actor: string;
  at: string;
};

export type DB = {
  files: FileMeta[];
  trash?: TrashItem[];
  activity: Activity[];
  downloads?: DownloadLog[];
  createdAt: string;
};

export type UploadResult = {
  name: string;
  ok: boolean;
  error?: string;
  file?: FileMeta;
};

export type SearchResult = FileMeta & { score: number };
