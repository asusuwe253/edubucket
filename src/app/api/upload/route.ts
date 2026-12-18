import {
  saveUpload,
  recordUploadActivity,
  MAX_UPLOAD_BYTES,
  findFilesByName,
  deleteFile,
  removeTrashPermanently,
} from "@/lib/storage";
import { getBucket, isValidFolder } from "@/lib/buckets";
import type { UploadResult } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ error: "Body harus multipart/form-data." }, { status: 400 });
  }

  const bucket = String(form.get("bucket") || "");
  const folder = String(form.get("folder") || "");
  const uploader = String(form.get("uploader") || req.headers.get("x-uploader") || "Anonim");
  const replaceExisting = String(form.get("replaceExisting") || "") === "1";

  if (!getBucket(bucket))
    return Response.json({ error: `Bucket "${bucket}" tidak terdaftar.` }, { status: 400 });
  if (!isValidFolder(bucket, folder))
    return Response.json({ error: `Folder "${folder}" tidak ada di ${bucket}.` }, { status: 400 });

  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0)
    return Response.json({ error: "Tidak ada file yang dikirim (field: files)." }, { status: 400 });

  const results: UploadResult[] = [];
  for (const f of files) {
    if (replaceExisting) {
      for (const old of findFilesByName(bucket, folder, f.name)) {
        await deleteFile(old.id, uploader);
        await removeTrashPermanently(old.id, uploader);
      }
    }
    results.push(await saveUpload(bucket, folder, f, uploader));
  }

  const okCount = results.filter((r) => r.ok).length;
  if (okCount > 0) recordUploadActivity(bucket, folder, okCount, uploader);

  return Response.json(
    {
      ok: okCount === results.length,
      bucket,
      folder,
      uploaded: okCount,
      failed: results.length - okCount,
      maxUploadBytes: MAX_UPLOAD_BYTES,
      results,
    },
    { status: okCount === 0 ? 400 : 200 }
  );
}
