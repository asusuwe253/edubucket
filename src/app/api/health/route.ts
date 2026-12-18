import { stats, STORAGE_BACKEND } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = stats();
  return Response.json({
    status: "ok",
    service: "EduBucket — Cloud Bucket Storage Pendidikan",
    version: "1.0.0",
    backend: STORAGE_BACKEND,
    node: process.version,
    uptimeSeconds: Math.round(process.uptime()),
    buckets: s.totalBuckets,
    folders: s.totalFolders,
    files: s.totalFiles,
    storageBytes: s.totalSize,
    timestamp: new Date().toISOString(),
  });
}
