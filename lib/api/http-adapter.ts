import { ApiError } from "./errors";
import { request, type RequestOptions } from "./http-client";
import type {
  AdminUserUpdateRequest,
  AuditEventPageResponse,
  AuditEventResponse,
  AuthResponse,
  ContestRegistrationResponse,
  ContestRegistrationRequest,
  ContestResponse,
  ContestRoleAssignmentPageResponse,
  ContestRoleAssignmentResponse,
  ContestRoleGrantRequest,
  ContestRoleRevokeRequest,
  ContestWriteRequest,
  LanguageResponse,
  LanguageUpdateRequest,
  LoginRequest,
  PageResponse,
  ProblemAuthoringStateResponse,
  ProblemCheckResponse,
  ProblemResponse,
  ProblemReviewDecisionRequest,
  ProblemReviewEventPageResponse,
  ProblemReviewEventResponse,
  ProblemReviewQueueResponse,
  ProblemStatementResponse,
  RejudgeBatchCancelRequest,
  RejudgeBatchCreateRequest,
  RejudgeBatchDetailResponse,
  RejudgeBatchItemResponse,
  RejudgeBatchPageResponse,
  RejudgeBatchResponse,
  PermissionSpecResponse,
  RoleAssignmentResponse,
  RoleGrantRequest,
  RolePermissionMatrixResponse,
  RolePermissionResponse,
  RolePermissionUpdateRequest,
  RoleRevokeRequest,
  UploadedTestcaseSetResponse,
  RegisterRequest,
  RunCreateRequest,
  RunResponse,
  ScoreboardResponse,
  SubmissionCreateRequest,
  SubmissionResponse,
  SubmissionSourceResponse,
  UserPageResponse,
  UserResponse,
} from "./backend-types";
import type {
  AdminContest,
  AdminContestFilter,
  AdminContestUpdate,
  AdminLanguageUpdateInput,
  AdminProblemFilter,
  AdminUser,
  ApiClient,
  AuditEvent,
  AuditEventFilter,
  AuthoringProblem,
  GlobalRoleAssignment,
  JudgeLanguage,
  PageResult,
  PermissionCatalogEntry,
  ProblemReviewEvent,
  RejudgeBatch,
  RejudgeBatchDetail,
  RejudgeBatchItem,
  RolePermissionEntry,
  RolePermissionMatrix,
  SiteFacts,
} from "./types";
import { mapAdminContest, mapContestRegistration, mapContestResponse, mapContestRoleAssignment, mapContestScoreboard } from "./contest-mappers";
import {
  mapAuthoringProblem,
  mapAuthoringState,
  mapAuthoringStatement,
  mapProblemCheck,
  mapProblemDetail,
  mapProblemSummary,
  mapUploadedTestcaseSet,
} from "./problem-mappers";
import { mapRunSummary, mapSubmissionSummary } from "./submission-mappers";
import { mapAuthSession, mapUser } from "./auth-mappers";
import { normalizeProblemFilter } from "@/lib/domain/problem";

const LANGUAGE_LIST_PATH = "/api/v1/languages";

type HttpAdapterOptions = {
  accessToken?: RequestOptions["accessToken"];
};

function mapLanguage(input: LanguageResponse): JudgeLanguage {
  return {
    id: input.id,
    slug: input.slug,
    name: input.name,
    timeLimitMs: input.time_limit_ms,
    memoryLimitKb: input.memory_limit_kb,
    enabled: input.enabled,
  };
}

function mapAdminUser(input: UserResponse): AdminUser {
  return {
    id: input.id,
    email: input.email,
    handle: input.username,
    bio: input.bio ?? "",
    status: input.status,
    roles: input.roles,
    createdAt: input.created_at,
    updatedAt: input.updated_at,
  };
}

function mapAuditEvent(input: AuditEventResponse): AuditEvent {
  const event: AuditEvent = {
    id: input.id,
    action: input.action as AuditEvent["action"],
    objectType: input.object_type as AuditEvent["objectType"],
    objectId: input.object_id,
    createdAt: input.created_at,
  };
  if (input.actor_user_id != null) event.actorUserId = input.actor_user_id;
  if (input.actor_username) event.actorUsername = input.actor_username;
  if (input.reason) event.reason = input.reason;
  if (input.metadata) event.metadata = input.metadata;
  return event;
}

function mapGlobalRoleAssignment(input: RoleAssignmentResponse): GlobalRoleAssignment {
  const assignment: GlobalRoleAssignment = {
    id: input.id,
    userId: input.user_id,
    role: input.role as GlobalRoleAssignment["role"],
    grantedAt: input.granted_at,
  };
  if (input.granted_by_user_id != null) assignment.grantedBy = input.granted_by_user_id;
  return assignment;
}

function mapPermissionCatalogEntry(input: PermissionSpecResponse): PermissionCatalogEntry {
  return {
    code: input.code,
    scope: input.scope,
    delegable: input.delegable,
    consumer: input.consumer,
  };
}

function mapRolePermissionEntry(input: RolePermissionResponse): RolePermissionEntry {
  return {
    id: input.id,
    displayName: input.display_name,
    isSystem: input.is_system,
    code: input.code,
    scope: input.scope,
    locked: input.locked,
    permissions: [...input.permissions],
  };
}

function mapRolePermissionMatrix(input: RolePermissionMatrixResponse): RolePermissionMatrix {
  return {
    permissions: input.permissions.map(mapPermissionCatalogEntry),
    roles: input.roles.map(mapRolePermissionEntry),
  };
}

function mapReviewEvent(input: ProblemReviewEventResponse): ProblemReviewEvent {
  const event: ProblemReviewEvent = {
    id: input.id,
    problemId: input.problem_id,
    actorUserId: input.actor_user_id,
    fromStatus: input.from_status,
    toStatus: input.to_status,
    decision: input.decision,
    createdAt: input.created_at,
  };
  if (input.comment) event.comment = input.comment;
  return event;
}

function mapRejudgeBatch(input: RejudgeBatchResponse): RejudgeBatch {
  const batch: RejudgeBatch = {
    id: input.id,
    requestedByUserId: input.requested_by_user_id,
    requestReason: input.request_reason,
    requestedAt: input.requested_at,
    canceledByUserId: input.canceled_by_user_id,
    cancelReason: input.cancel_reason,
    canceledAt: input.canceled_at,
    status: input.status,
    totalCount: input.total_count,
    completedCount: input.completed_count,
    failedCount: input.failed_count,
    canceledCount: input.canceled_count,
    finishedAt: input.finished_at,
  };
  if (input.problem_id != null) batch.problemId = input.problem_id;
  if (input.contest_id != null) batch.contestId = input.contest_id;
  return batch;
}

function mapRejudgeBatchItem(input: RejudgeBatchItemResponse): RejudgeBatchItem {
  return {
    attemptId: input.attempt_id,
    batchId: input.batch_id,
    submissionId: input.submission_id,
    status: input.status,
    createdAt: input.created_at,
    dispatchedAt: input.dispatched_at,
    finishedAt: input.finished_at,
    updatedAt: input.updated_at,
  };
}

export function createHttpAdapter(options: HttpAdapterOptions = {}): ApiClient {
  return {
    auth: {
      login: async (input) => {
        const data = await request<AuthResponse>("/api/v1/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: input.email, password: input.password } satisfies LoginRequest),
        });
        return mapAuthSession(data);
      },
      register: async (input) => {
        const data = await request<AuthResponse>("/api/v1/auth/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: input.email, username: input.username, password: input.password } satisfies RegisterRequest),
        });
        return mapAuthSession(data);
      },
      me: async () => {
        try {
          const data = await request<UserResponse>("/api/v1/me", {
            accessToken: options.accessToken,
          });
          return mapUser(data);
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) return null;
          throw error;
        }
      },
    },
    problems: {
      list: async (input) => {
        const filter = normalizeProblemFilter(input);
        const data = await request<PageResponse<ProblemResponse>>("/api/v1/problems", {
          accessToken: options.accessToken,
          query: { page: filter.page, page_size: filter.pageSize, keyword: filter.query, difficulty: filter.difficulty, tag_id: filter.tagId },
        });
        const items = data.items.map(mapProblemSummary);
        return { items, total: data.total };
      },
      get: async (id, contestId) => {
        const query = { contest_id: contestId };
        const [problem, statement] = await Promise.all([
          request<ProblemResponse>(`/api/v1/problems/${id}`, {
            accessToken: options.accessToken,
            query,
          }),
          request<ProblemStatementResponse>(`/api/v1/problems/${id}/statement`, {
            accessToken: options.accessToken,
            query,
          }),
        ]);
        return mapProblemDetail(problem, statement);
      },
      listMine: async (input) => {
        const filter = normalizeProblemFilter(input);
        const data = await request<PageResponse<ProblemResponse>>("/api/v1/problems", {
          accessToken: options.accessToken,
          query: { page: filter.page, page_size: filter.pageSize, mine: true },
        });
        return { items: data.items.map(mapAuthoringProblem), total: data.total };
      },
      create: async (input) => {
        const data = await request<ProblemResponse>("/api/v1/problems", {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: input.title,
            difficulty: input.difficulty,
            visibility: input.visibility,
            time_limit_ms: input.timeLimitMs,
            memory_limit_kb: input.memoryLimitKb,
            tags: input.tags,
          }),
        });
        return mapAuthoringProblem(data);
      },
      update: async (id, input) => {
        const data = await request<ProblemResponse>(`/api/v1/problems/${id}`, {
          accessToken: options.accessToken,
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: input.title,
            difficulty: input.difficulty,
            visibility: input.visibility,
            time_limit_ms: input.timeLimitMs,
            memory_limit_kb: input.memoryLimitKb,
            tags: input.tags,
          }),
        });
        return mapAuthoringProblem(data);
      },
      saveStatement: async (id, input) => {
        const data = await request<ProblemStatementResponse>(`/api/v1/problems/${id}/statement`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          // 标题由服务端写入 problem.title，不再是题面入参。
          body: JSON.stringify({
            content: input.content,
            samples: input.samples,
            source: input.source,
          }),
        });
        return mapAuthoringStatement(data);
      },
      uploadTestcases: async (id, input) => {
        const form = new FormData();
        form.set("archive", input.archive);
        const data = await request<UploadedTestcaseSetResponse>(`/api/v1/problems/${id}/testcase-sets`, {
          accessToken: options.accessToken,
          method: "POST",
          body: form,
        });
        return mapUploadedTestcaseSet(data);
      },
      getAuthoringState: async (id) => {
        const data = await request<ProblemAuthoringStateResponse>(`/api/v1/problems/${id}/authoring`, { accessToken: options.accessToken });
        return mapAuthoringState(data);
      },
      runCheck: async (id) => {
        const data = await request<ProblemCheckResponse>(`/api/v1/problems/${id}/checks`, {
          accessToken: options.accessToken,
          method: "POST",
        });
        return mapProblemCheck(data);
      },
      submitReview: async (id) => {
        const data = await request<ProblemResponse>(`/api/v1/problems/${id}/review`, {
          accessToken: options.accessToken,
          method: "POST",
        });
        return mapAuthoringProblem(data);
      },
      reviewQueue: async () => {
        const data = await request<ProblemReviewQueueResponse>("/api/v1/problems/review-queue", {
          accessToken: options.accessToken,
          query: { page: 1, page_size: 100 },
        });
        return { items: data.items.map(mapAuthoringProblem), total: data.total };
      },
      decideReview: async (id, input) => {
        const body: ProblemReviewDecisionRequest = { decision: input.decision };
        if (input.comment) body.comment = input.comment;
        const data = await request<ProblemResponse>(`/api/v1/problems/${id}/review/decision`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapAuthoringProblem(data);
      },
      reviewEvents: async (id) => {
        const data = await request<ProblemReviewEventPageResponse>(`/api/v1/problems/${id}/review/events`, {
          accessToken: options.accessToken,
        });
        return data.items.map(mapReviewEvent);
      },
    },
    submissions: {
      list: async (filter = {}) => {
        const data = await request<PageResponse<SubmissionResponse>>("/api/v1/submissions", {
          accessToken: options.accessToken,
          query: {
            page: filter.page ?? 1,
            page_size: filter.pageSize ?? 100,
            contest_id: filter.contestId,
            user_id: filter.userId,
          },
        });
        return { items: data.items.map(mapSubmissionSummary), total: data.total };
      },
      get: async (id) => {
        const data = await request<SubmissionResponse>(`/api/v1/submissions/${id}`, {
          accessToken: options.accessToken,
        });
        return mapSubmissionSummary(data);
      },
      source: async (id) => {
        const data = await request<SubmissionSourceResponse>(`/api/v1/submissions/${id}/source`, {
          accessToken: options.accessToken,
        });
        return { sourceCode: data.source_code, languageId: data.language_id };
      },
      create: async (input) => {
        const data = await request<SubmissionResponse>("/api/v1/submissions", {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            problem_id: input.problemId,
            contest_id: input.contestId,
            language_id: input.languageId,
            source_code: input.sourceCode,
          } satisfies SubmissionCreateRequest),
        });
        return mapSubmissionSummary(data);
      },
    },
    runs: {
      create: async (input) => {
        const data = await request<RunResponse>("/api/v1/runs", {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          // `JSON.stringify` 会丢掉值为 undefined 的键，所以练习场不传
          // problemId 时请求体里真的没有 problem_id，服务端因此走自由运行。
          // 这条行为有测试盯着（tests/unit/http-adapter.test.ts）——
          // 改成显式构造 body 就会静默多发一个 problem_id: undefined。
          body: JSON.stringify({
            problem_id: input.problemId,
            language_id: input.languageId,
            source_code: input.sourceCode,
            stdin: input.stdin,
          } satisfies RunCreateRequest),
        });
        return mapRunSummary(data);
      },
      get: async (id) => {
        const data = await request<RunResponse>(`/api/v1/runs/${id}`, {
          accessToken: options.accessToken,
        });
        return mapRunSummary(data);
      },
    },
    contests: {
      list: async (filter = {}) => {
        const data = await request<PageResponse<ContestResponse>>("/api/v1/contests", {
          accessToken: options.accessToken,
          query: {
            page: filter.page ?? 1,
            page_size: filter.pageSize ?? 100,
          },
        });
        return { items: data.items.map((contest) => mapContestResponse(contest)), total: data.total };
      },
      get: async (id) => {
        const data = await request<ContestResponse>(`/api/v1/contests/${id}`, {
          accessToken: options.accessToken,
        });
        return mapContestResponse(data);
      },
      register: async (id, input) => {
        const data = await request<ContestRegistrationResponse>(`/api/v1/contests/${id}/registrations`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            display_name: input.displayName,
            invite_code: input.inviteCode,
          } satisfies ContestRegistrationRequest),
        });
        return mapContestRegistration(data);
      },
      cancelRegistration: async (id) => {
        await request<void>(`/api/v1/contests/${id}/registrations`, {
          accessToken: options.accessToken,
          method: "DELETE",
        });
      },
      scoreboard: async (id) => {
        const rows: ScoreboardResponse["rows"] = [];
        let cursor: string | undefined;
        let firstPage: ScoreboardResponse | undefined;

        const seen = new Set<string>();
        do {
          const data = await request<ScoreboardResponse>(`/api/v1/contests/${id}/scoreboard`, {
            accessToken: options.accessToken,
            query: { page_size: 100, cursor },
          });
          firstPage ??= data;
          if (firstPage.view !== data.view || (data.next_cursor && seen.has(data.next_cursor))) {
            throw new ApiError("Scoreboard changed while loading.", "invalid_cursor", 400);
          }
          rows.push(...data.rows);
          cursor = data.next_cursor;
          if (cursor) seen.add(cursor);
        } while (cursor);

        return mapContestScoreboard({ ...firstPage, rows, next_cursor: undefined });
      },
      listRoles: async (id) => {
        const data = await request<ContestRoleAssignmentPageResponse>(`/api/v1/contests/${id}/roles`, {
          accessToken: options.accessToken,
        });
        return {
          assignments: data.items.map(mapContestRoleAssignment),
          availableRoles: data.available_roles.map((role) => ({ code: role.code, displayName: role.display_name })),
        };
      },
      grantRole: async (id, input) => {
        const body: ContestRoleGrantRequest = { user_id: input.userId, role: input.role, reason: input.reason };
        const data = await request<ContestRoleAssignmentResponse>(`/api/v1/contests/${id}/roles`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapContestRoleAssignment(data);
      },
      revokeRole: async (id, input) => {
        const body: ContestRoleRevokeRequest = { reason: input.reason };
        await request<undefined>(`/api/v1/contests/${id}/roles/${encodeURIComponent(input.role)}/users/${input.userId}`, {
          accessToken: options.accessToken,
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      },
    },
    languages: {
      list: async (): Promise<PageResult<JudgeLanguage>> => {
        const data = await request<PageResponse<LanguageResponse>>(LANGUAGE_LIST_PATH, {
          accessToken: options.accessToken,
          query: {
            page: 1,
            page_size: 100,
          },
        });
        const items = data.items.map(mapLanguage);
        return { items, total: data.total };
      },
    },
    stats: {
      site: async () => {
        const data = await request<SiteFacts>("/api/v1/stats/site", {
          accessToken: options.accessToken,
        });
        return data;
      },
    },
    rejudge: {
      list: async (filter = {}) => {
        const data = await request<RejudgeBatchPageResponse>("/api/v1/rejudge-batches", {
          accessToken: options.accessToken,
          query: {
            page: 1,
            page_size: 50,
            problem_id: filter.problemId,
            contest_id: filter.contestId,
            status: filter.status,
          },
        });
        return { items: data.items.map(mapRejudgeBatch), total: data.total };
      },
      create: async (input) => {
        const body: RejudgeBatchCreateRequest = { reason: input.reason };
        if (input.problemId != null) body.problem_id = input.problemId;
        if (input.contestId != null) body.contest_id = input.contestId;
        const data = await request<RejudgeBatchResponse>("/api/v1/rejudge-batches", {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapRejudgeBatch(data);
      },
      get: async (id): Promise<RejudgeBatchDetail> => {
        const data = await request<RejudgeBatchDetailResponse>(`/api/v1/rejudge-batches/${id}`, {
          accessToken: options.accessToken,
        });
        return { batch: mapRejudgeBatch(data.batch), items: data.items.map(mapRejudgeBatchItem) };
      },
      cancel: async (id, input) => {
        const body: RejudgeBatchCancelRequest = { reason: input.reason };
        const data = await request<RejudgeBatchResponse>(`/api/v1/rejudge-batches/${id}/cancel`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapRejudgeBatch(data);
      },
    },
    admin: {
      listUsers: async (filter = {}) => {
        const data = await request<UserPageResponse>("/api/v1/admin/users", {
          accessToken: options.accessToken,
          query: {
            page: filter.page ?? 1,
            page_size: filter.pageSize ?? 50,
            keyword: filter.keyword,
            status: filter.status,
          },
        });
        return {
          items: data.items.map(mapAdminUser),
          total: data.total,
          availableRoles: data.available_roles.map((role) => ({ code: role.code, displayName: role.display_name })),
        };
      },
      updateUser: async (id, input) => {
        const body: AdminUserUpdateRequest = {};
        if (input.username !== undefined) body.username = input.username;
        if (input.bio !== undefined) body.bio = input.bio;
        if (input.status !== undefined) body.status = input.status;
        const data = await request<UserResponse>(`/api/v1/admin/users/${id}`, {
          accessToken: options.accessToken,
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapAdminUser(data);
      },
      grantRole: async (id, input) => {
        const body: RoleGrantRequest = { role: input.role, reason: input.reason };
        const data = await request<RoleAssignmentResponse>(`/api/v1/admin/users/${id}/roles`, {
          accessToken: options.accessToken,
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapGlobalRoleAssignment(data);
      },
      revokeRole: async (id, input) => {
        const body: RoleRevokeRequest = { reason: input.reason };
        await request<undefined>(`/api/v1/admin/users/${id}/roles/${encodeURIComponent(input.role)}`, {
          accessToken: options.accessToken,
          method: "DELETE",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      },
      languages: {
        list: async (filter = {}): Promise<PageResult<JudgeLanguage>> => {
          const data = await request<PageResponse<LanguageResponse>>("/api/v1/admin/languages", {
            accessToken: options.accessToken,
            query: { page: filter.page ?? 1, page_size: filter.pageSize ?? 20, enabled: filter.enabled },
          });
          return { items: data.items.map(mapLanguage), total: data.total };
        },
        update: async (id, input: AdminLanguageUpdateInput): Promise<JudgeLanguage> => {
          const body: LanguageUpdateRequest = {};
          if (input.enabled !== undefined) body.enabled = input.enabled;
          if (input.timeLimitMs !== undefined) body.time_limit_ms = input.timeLimitMs;
          if (input.memoryLimitKb !== undefined) body.memory_limit_kb = input.memoryLimitKb;
          const data = await request<LanguageResponse>(`/api/v1/admin/languages/${id}`, {
            accessToken: options.accessToken,
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          });
          return mapLanguage(data);
        },
      },
      problems: {
        list: async (filter: AdminProblemFilter = {}): Promise<PageResult<AuthoringProblem>> => {
          const data = await request<PageResponse<ProblemResponse>>("/api/v1/problems", {
            accessToken: options.accessToken,
            query: {
              page: filter.page ?? 1,
              page_size: filter.pageSize ?? 20,
              keyword: filter.keyword,
              status: filter.status,
              owner: filter.owner,
              visibility: filter.visibility,
              tag_id: filter.tagId,
            },
          });
          return { items: data.items.map(mapAuthoringProblem), total: data.total };
        },
        archive: async (id) => {
          await request<undefined>(`/api/v1/problems/${id}`, {
            accessToken: options.accessToken,
            method: "DELETE",
          });
        },
        restore: async (id) => {
          const data = await request<ProblemResponse>(`/api/v1/problems/${id}/restore`, {
            accessToken: options.accessToken,
            method: "POST",
          });
          return mapAuthoringProblem(data);
        },
      },
      contests: {
        list: async (filter: AdminContestFilter = {}): Promise<PageResult<AdminContest>> => {
          const data = await request<PageResponse<ContestResponse>>("/api/v1/contests", {
            accessToken: options.accessToken,
            query: {
              page: filter.page ?? 1,
              page_size: filter.pageSize ?? 20,
              keyword: filter.keyword,
              status: filter.status,
            },
          });
          return { items: data.items.map(mapAdminContest), total: data.total };
        },
        create: async (input) => {
          const data = await request<ContestResponse>("/api/v1/contests", {
            accessToken: options.accessToken,
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(contestWriteRequest(input)),
          });
          return mapAdminContest(data);
        },
        update: async (id, input) => {
          const data = await request<ContestResponse>(`/api/v1/contests/${id}`, {
            accessToken: options.accessToken,
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(contestWriteRequest(input)),
          });
          return mapAdminContest(data);
        },
        archive: async (id) => {
          await request<undefined>(`/api/v1/contests/${id}`, {
            accessToken: options.accessToken,
            method: "DELETE",
          });
        },
      },
      audit: {
        list: async (filter: AuditEventFilter = {}): Promise<PageResult<AuditEvent>> => {
          const data = await request<AuditEventPageResponse>("/api/v1/admin/audit-events", {
            accessToken: options.accessToken,
            query: {
              page: filter.page ?? 1,
              page_size: filter.pageSize ?? 20,
              object_type: filter.objectType,
              object_id: filter.objectId,
              actor_id: filter.actorId,
              action: filter.action,
            },
          });
          return { items: data.items.map(mapAuditEvent), total: data.total };
        },
      },
      rolePermissions: async (): Promise<RolePermissionMatrix> => {
        const data = await request<RolePermissionMatrixResponse>("/api/v1/admin/roles", {
          accessToken: options.accessToken,
        });
        return mapRolePermissionMatrix(data);
      },
      updateRolePermissions: async (role, input): Promise<RolePermissionEntry> => {
        const body: RolePermissionUpdateRequest = { permissions: input.permissions, reason: input.reason };
        const data = await request<RolePermissionResponse>(`/api/v1/admin/roles/${encodeURIComponent(role)}/permissions`, {
          accessToken: options.accessToken,
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        return mapRolePermissionEntry(data);
      },
    },
  };
}

function contestWriteRequest(input: AdminContestUpdate): ContestWriteRequest {
  const body: ContestWriteRequest = {
    title: input.title,
    visibility: input.visibility,
    status: input.status,
    start_at: input.startAt,
    end_at: input.endAt,
    freeze_at: input.freezeAt,
  };
  if (input.description !== undefined) body.description = input.description;
  if (input.inviteCode) body.invite_code = input.inviteCode;
  if (input.problems) {
    body.problems = input.problems.map((problem) => ({ problem_id: problem.problemId, label: problem.label }));
  }
  return body;
}
