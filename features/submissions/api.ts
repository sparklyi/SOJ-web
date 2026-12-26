import { createApiClient } from "@/lib/api/client";
import type { ApiClient, SubmissionFilter } from "@/lib/api/types";
import { getSubmissionDisplayState, sortSubmissionsByNewest } from "@/lib/domain/submission";

export async function listSubmissions(client: ApiClient = createApiClient(), filter?: SubmissionFilter) {
  const result = await client.submissions.list(filter);
  const items = sortSubmissionsByNewest(result.items).map((submission) => ({
    ...submission,
    displayState: getSubmissionDisplayState(submission.status),
  }));

  return { items, total: result.total };
}

export async function getSubmission(id: number, client: ApiClient = createApiClient()) {
  const submission = await client.submissions.get(id);
  return {
    ...submission,
    displayState: getSubmissionDisplayState(submission.status),
  };
}
