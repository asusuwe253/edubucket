import { getFile } from "@/lib/db";
import { readFile, recordDownload, searchFiles, type SearchParams } from "@/lib/storage";
import { buildZip, type ZipEntry } from "@/lib/zip";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const actor = sp.get("actor") || req.headers.get("x-uploader") || "Anonim";
  const idsParam = sp.get("ids");

  let targets;
  if (idsParam) {
    targets = idsParam
      .split(",")
      .map((id) => getFile(id.trim()))
      .filter((f): f is NonNullable<ReturnType<typeof getFile>> => !!f);
  } else {
    const params: SearchParams = {
      q: sp.get("q") || undefined,
      bucket: sp.get("bucket") || undefined,
      folder: sp.get("folder") || undefined,
      ext: sp.get("ext") || undefined,
      uploader: sp.get("uploader") || undefined,
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      size: (sp.get("size") as SearchParams["size"]) || undefined,
      sort: (sp.get("sort") as SearchParams["sort"]) || undefined,
    };
    targets = searchFiles(params);
  }

  if (targets.length === 0) return Response.json({ error: "Tidak ada file untuk diunduh." }, { status: 404 });

  const entries: ZipEntry[] = [];
  const used = new Set<string>();
  for (const meta of targets) {
    let name = meta.name;
    let i = 1;
    while (used.has(name)) {
      const dot = meta.name.lastIndexOf(".");
      name = dot === -1 ? `${meta.name}_${i}` : `${meta.name.slice(0, dot)}_${i}${meta.name.slice(dot)}`;
      i++;
    }
    used.add(name);
    try {
      const data = await readFile(meta);
      entries.push({ name, data });
      recordDownload(meta, actor);
    } catch {
      // lewati file yang gagal dibaca
    }
  }

  const zip = buildZip(entries);
  const filename = `edubucket-${new Date().toISOString().slice(0, 10)}.zip`;
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(zip.length),
      "Cache-Control": "no-store",
    },
  });
}
