import { notFound } from "next/navigation";
import { parsePositiveId } from "@/lib/domain/id";
import { ContestRoleManager } from "@/features/contests/role-manager";

type ContestRolesRouteProps = {
  params: Promise<{ id: string }>;
};

export default async function ContestRolesRoute({ params }: ContestRolesRouteProps) {
  const { id } = await params;
  const contestId = parsePositiveId(id);

  if (contestId === null) {
    notFound();
  }

  return <ContestRoleManager contestId={contestId} />;
}
