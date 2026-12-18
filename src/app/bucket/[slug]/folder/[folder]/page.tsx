import { notFound } from "next/navigation";
import { getBucket, isValidFolder } from "@/lib/buckets";
import { searchFiles } from "@/lib/storage";
import { getFolderRule } from "@/lib/folders";
import FolderSummaryClient from "@/components/FolderSummaryClient";

export const dynamic = "force-dynamic";

export default async function FolderSummaryPage({
  params,
}: {
  params: Promise<{ slug: string; folder: string }>;
}) {
  const { slug, folder } = await params;
  const decoded = decodeURIComponent(folder);
  const bucket = getBucket(slug);
  if (!bucket || !isValidFolder(slug, decoded)) notFound();

  const rule = getFolderRule(slug, decoded);
  const files = searchFiles({ bucket: slug, folder: decoded, sort: "newest" });

  return (
    <FolderSummaryClient
      bucket={{ slug: bucket.slug, name: bucket.name, folders: bucket.folders }}
      folder={decoded}
      rule={rule}
      files={files}
    />
  );
}
