import { ReviewWorkspace } from "@/features/problems/review/review-workspace";

export default async function ManageReviewsPage({ searchParams }: { searchParams: Promise<{ problem?: string }> }) {
  const { problem } = await searchParams;
  const id = Number(problem);
  return <ReviewWorkspace initialId={Number.isSafeInteger(id) && id > 0 ? id : undefined} />;
}
