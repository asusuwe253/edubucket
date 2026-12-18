import { getFile } from "@/lib/db";
import { deleteFile, moveFile, restoreTrash } from "@/lib/storage";
import { isValidFolder } from "@/lib/buckets";

export const dynamic = "force-dynamic";

type Body = {
  action?: "delete" | "move";
  ids?: string[];
  folder?: string;
  actor?: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "Body harus JSON." }, { status: 400 });
  }
  const ids = Array.isArray(body.ids) ? body.ids : [];
  const actor = body.actor || req.headers.get("x-uploader") || "Anonim";
  if (ids.length === 0) return Response.json({ error: "Tidak ada file yang dipilih." }, { status: 400 });

  if (body.action === "delete") {
    const done: string[] = [];
    for (const id of ids) {
      const meta = await deleteFile(id, actor);
      if (meta) done.push(id);
    }
    return Response.json({ ok: done.length === ids.length, action: "delete", done: done.length, ids: done });
  }

  if (body.action === "move") {
    const folder = String(body.folder || "");
    const first = getFile(ids[0]);
    if (!first) return Response.json({ error: "File tidak ditemukan." }, { status: 404 });
    if (!isValidFolder(first.bucket, folder))
      return Response.json({ error: `Folder "${folder}" tidak ada di ${first.bucket}.` }, { status: 400 });
    const moved: string[] = [];
    for (const id of ids) {
      const meta = getFile(id);
      if (!meta || meta.bucket !== first.bucket) continue;
      const res = await moveFile(id, folder, actor);
      if (res) moved.push(id);
    }
    return Response.json({ ok: moved.length === ids.length, action: "move", moved: moved.length, folder });
  }

  return Response.json({ error: "Aksi tidak dikenal. Gunakan delete atau move." }, { status: 400 });
}
