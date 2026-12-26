import { notFound } from "next/navigation";
import { parsePositiveId } from "@/lib/domain/id";
import { ContestRejudgeConsole } from "@/features/rejudge/rejudge-console";

type ContestRejudgeRouteProps = {
  params: Promise<{ id: string }>;
};

export default async function ContestRejudgeRoute({ params }: ContestRejudgeRouteProps) {
  const { id } = await params;
  const contestId = parsePositiveId(id);

  if (contestId === null) {
    notFound();
  }

  return <ContestRejudgeConsole contestId={contestId} />;
}
