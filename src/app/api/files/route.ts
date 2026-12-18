import { searchFiles, type SearchParams } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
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
    limit: sp.get("limit") ? Number(sp.get("limit")) : undefined,
  };
  const files = searchFiles(params);
  return Response.json({ total: files.length, files });
}
