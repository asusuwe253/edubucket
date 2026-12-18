import { BUCKETS, getBucket, QUOTA_BYTES } from "@/lib/buckets";
import { stats, searchFiles } from "@/lib/storage";
import BucketExplorer from "@/components/BucketExplorer";
import BucketHeader from "@/components/BucketHeader";
import BucketNotFound from "@/components/BucketNotFound";

export const dynamic = "force-dynamic";

function similarBuckets(slug: string) {
  const q = slug.toLowerCase().replace(/^bucket-/, "");
  return BUCKETS.map((b) => {
    let score = 0;
    if (b.slug.includes(q) || q.includes(b.slug.replace(/^bucket-/, ""))) score += 3;
    for (const ch of new Set(q)) if (b.slug.includes(ch)) score += 1;
    return { b, score };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.b);
}

export default async function BucketPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bucket = getBucket(slug);

  if (!bucket) {
    return <BucketNotFound slug={slug} suggestions={similarBuckets(slug)} />;
  }

  const s = stats();
  const st = s.perBucket.find((x) => x.slug === slug)!;
  const initialFiles = searchFiles({ bucket: slug, sort: "newest" });

  return (
    <div className="mx-auto max-w-6xl space-y-5 fade-up">
      <BucketHeader
        bucket={bucket}
        count={st.count}
        size={st.size}
        usedPct={st.usedPct}
        quotaBytes={QUOTA_BYTES}
      />
      <BucketExplorer bucket={bucket} initialFiles={initialFiles} initialCounts={st.folders} />
    </div>
  );
}
