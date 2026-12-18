import { searchFiles, type SearchParams } from "@/lib/storage";

export const dynamic = "force-dynamic";

function paramsOf(req: Request): SearchParams {
  const sp = new URL(req.url).searchParams;
  return {
    q: sp.get("q") || undefined,
    bucket: sp.get("bucket") || undefined,
    folder: sp.get("folder") || undefined,
    ext: sp.get("ext") || undefined,
    uploader: sp.get("uploader") || undefined,
    from: sp.get("from") || undefined,
    to: sp.get("to") || undefined,
    size: (sp.get("size") as SearchParams["size"]) || undefined,
    sort: (sp.get("sort") as SearchParams["sort"]) || undefined,
    limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
  };
}

export async function GET(req: Request) {
  const t0 = performance.now();
  const params = paramsOf(req);
  const results = searchFiles(params);
  return Response.json({
    query: params.q || "",
    filters: {
      bucket: params.bucket || null,
      folder: params.folder || null,
      ext: params.ext || null,
      uploader: params.uploader || null,
      from: params.from || null,
      to: params.to || null,
      size: params.size || null,
    },
    total: results.length,
    tookMs: Math.round((performance.now() - t0) * 100) / 100,
    results,
  });
}
