import { BUCKETS, QUOTA_BYTES } from "@/lib/buckets";
import { stats } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = stats();
  const buckets = BUCKETS.map((b) => {
    const st = s.perBucket.find((x) => x.slug === b.slug)!;
    return {
      slug: b.slug,
      name: b.name,
      description: b.description,
      icon: b.icon,
      folders: st.folders,
      fileCount: st.count,
      sizeBytes: st.size,
      quotaBytes: QUOTA_BYTES,
      usedPct: st.usedPct,
    };
  });
  return Response.json({ total: buckets.length, buckets });
}
