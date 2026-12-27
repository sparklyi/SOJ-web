import { isSubmissionTerminal, sortSubmissionsByNewest } from "@/lib/domain/submission";
import { canSubmit, contestCapabilities } from "@/lib/domain/contest";
import { isContestRegistered, markContestRegistered } from "@/lib/domain/contest-registration-session";
import { buildProblem, mockTags } from "@/lib/mock/builders";
import { ApiError, notFound } from "./errors";
import { matchesProblemFilter, normalizeProblemFilter } from "@/lib/domain/problem";
import { createMockSession } from "@/lib/auth/session";
import { buildAcmScoreboard } from "@/lib/domain/scoreboard";
import {
  mockAcmScoreboardRows,
  mockAdminContests,
  mockAdminUsers,
  mockAuditEvents,
  mockContests,
  mockContestRoleAssignments,
  mockLanguages,
  mockProblems,
  mockProblemsAwaitingReview,
  mockRejudgeBatchItems,
  mockRejudgeBatches,
  mockReviewEvents,
  mockSubmissions,
  mockUser,
} from "@/lib/mock/fixtures";
import type { GlobalRole, Permission, Role } from "@/lib/auth/permissions";
import { contestRoles, globalRoles, lockedRoles, permissionCatalog, permissionsForRole, roles, roleScope } from "@/lib/mock/role-permissions";
import { deriveAuthoringFlow } from "@/features/problems/authoring/flow";
import type {
  AdminContest,
  AdminContestFilter,
  AdminContestInput,
  AdminContestUpdate,
  AdminLanguageUpdateInput,
  AdminProblemFilter,
  AdminUser,
  ApiClient,
  AuditAction,
  AuditEvent,
  AuditEventFilter,
  AuditObjectType,
  AuthoringProblem,
  AuthoringStatement,
  AuthoringTestcaseSet,
  ContestRoleAssignment,
  ContestSummary,
  CurrentUser,
  GlobalRoleAssignment,
  JudgeLanguage,
  ProblemDetail,
  ProblemReviewEvent,
  RejudgeBatch,
  RejudgeBatchItem,
  RunSummary,
  SubmissionSummary,
  RolePermissionEntry,
  RolePermissionMatrix,
} from "./types";

type MockAdapterOptions = {
  currentUser?: CurrentUser | null;
};

const createdSubmissions: SubmissionSummary[] = [];
const submissionOwners = new Map(mockSubmissions.map((submission) => [submission.id, mockUser.id]));
// Source lives with the submission in the mock so the detail page's source view
// has something real to show, mirroring the submission row.
const createdSubmissionSources = new Map<number, { sourceCode: string; languageId: number }>();
const createdRuns = new Map<number, { result: RunSummary; owner: number; expiresAt: number }>();
const mockRunLifetimeMs = 10 * 60_000;
let nextSubmissionId = 10_000;
let nextRunId = 20_000;
let nextProblemId = 30_000;
let nextTestcaseSetId = 40_000;
let nextReviewEventId = 60_000;
let nextContestRoleId = 70_000;
let nextRejudgeBatchId = 80_000;
let nextAttemptId = 120_000;
let nextRoleAssignmentId = 90_000;
let nextAuditEventId = 100_000;
let nextContestId = 110_000;

// Keep the public catalog, review queue, authoring and administration on the same records.
const problemSeeds = [
  ...mockProblems,
  ...mockProblemsAwaitingReview,
  buildProblem({ id: 11, title: "Draft problem" }),
  buildProblem({ id: 12, title: "Archived problem" }),
];
const authoredProblems: AuthoringProblem[] = problemSeeds.map((problem) => ({
  id: problem.id,
  title: problem.title,
  difficulty: problem.difficulty,
  visibility: problem.id === 11 ? "private" : "public",
  publicationStatus: mockProblemsAwaitingReview.includes(problem) ? "in_review" : problem.id === 11 ? "draft" : "published",
  deletedAt: problem.id === 12 ? new Date().toISOString() : undefined,
  tags: problem.tags,
  timeLimitMs: problem.timeLimitMs,
  memoryLimitKb: problem.memoryLimitKb,
  ownerUserId: problem.id === 1 || mockProblemsAwaitingReview.includes(problem) ? mockUser.id : 12,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

const authoringStatements = new Map<number, AuthoringStatement>();
const authoringTestcaseSets = new Map<number, AuthoringTestcaseSet>();
const reviewEvents = new Map<number, ProblemReviewEvent[]>();
const contestRoleAssignments: ContestRoleAssignment[] = [...mockContestRoleAssignments];
const deletedUserStatuses = new Map<number, AdminUser["status"]>();
const adminUsers: AdminUser[] = mockAdminUsers.map((user) => ({ ...user, roles: [...user.roles] }));
const adminContests: AdminContest[] = mockAdminContests.map((contest) => ({ ...contest, problems: [...contest.problems] }));
const judgeLanguages: JudgeLanguage[] = mockLanguages.map((language) => ({ ...language }));
const auditEvents: AuditEvent[] = mockAuditEvents.map((event) => ({ ...event }));

/**
 * Phase-2 role→permission state. `admin`/`root` have locked global permissions; every other role starts from the seeded defaults in
 * `lib/mock/role-permissions.ts` and is replaced wholesale by an update.
 */
const rolePermissionState = new Map<Role, Permission[]>();
for (const role of roles) {
  rolePermissionState.set(role, permissionsForRole(role));
}

const rejudgeBatches: RejudgeBatch[] = mockRejudgeBatches.map((batch) => ({ ...batch }));
const rejudgeBatchItems = new Map<number, RejudgeBatchItem[]>();

for (const event of mockReviewEvents) {
  reviewEvents.set(event.problemId, [...(reviewEvents.get(event.problemId) ?? []), event]);
}

for (const item of mockRejudgeBatchItems) {
  rejudgeBatchItems.set(item.batchId, [...(rejudgeBatchItems.get(item.batchId) ?? []), item]);
}

for (const seed of problemSeeds) {
  const problem = authoredProblems.find((item) => item.id === seed.id)!;
  const statement: AuthoringStatement = {
    problemId: seed.id,
    title: seed.title,
    content: seed.content,
    samples: seed.samples,
    source: seed.source,
  };
  const testcaseSet: AuthoringTestcaseSet = {
    id: nextTestcaseSetId++,
    problemId: problem.id,
    checksumSha256: "mock-checksum",
    sizeBytes: 1024,
    caseCount: 1,
    isCurrent: true,
    uploadedByUserId: problem.ownerUserId,
    uploadedAt: new Date().toISOString(),
  };
  authoringStatements.set(problem.id, statement);
  authoringTestcaseSets.set(problem.id, testcaseSet);
}

function mockAuthUser(input: { email: string; username?: string }): CurrentUser {
  const handle = input.username ?? input.email.split("@")[0] ?? mockUser.handle;
  return {
    ...mockUser,
    handle,
    displayName: handle,
  };
}

function recordReviewEvent(
  problemId: number,
  fromStatus: AuthoringProblem["publicationStatus"],
  toStatus: AuthoringProblem["publicationStatus"],
  decision: ProblemReviewEvent["decision"],
  actorUserId: number,
  comment?: string,
) {
  const event: ProblemReviewEvent = {
    id: nextReviewEventId++,
    problemId,
    actorUserId,
    fromStatus,
    toStatus,
    decision,
    createdAt: new Date().toISOString(),
  };
  if (comment) event.comment = comment;
  reviewEvents.set(problemId, [event, ...(reviewEvents.get(problemId) ?? [])]);
}

export function createMockAdapter(options: MockAdapterOptions = {}): ApiClient {
  const currentUser = options.currentUser ?? null;

  return {
    auth: {
      login: async (input) => createMockSession(mockAuthUser(input)),
      register: async (input) => createMockSession(mockAuthUser(input)),
      me: async () => {
        if (!currentUser) return null;
        // Custom login identities can reuse fixture IDs; only refresh seeded profiles.
        const original = mockAdminUsers.find((user) => user.id === currentUser.id && user.handle === currentUser.handle);
        const updated = original && adminUsers.find((user) => user.id === original.id);
        return updated && updated.handle !== original.handle ? { ...currentUser, handle: updated.handle, displayName: updated.handle } : currentUser;
      },
    },
    problems: {
      list: async (input) => {
        const filter = normalizeProblemFilter(input);
        return paginate(authoredProblems.filter(isPublicProblem).map(problemDetail).filter((problem) => matchesProblemFilter(problem, filter)), filter.page, filter.pageSize);
      },
      get: async (id, contestId) => {
        const problem = authoredProblems.find((item) => item.id === id);
        if (!problem) throw notFound("Problem", id);
        if (contestId !== undefined) {
          requireContestProblem(currentUser, contestId, problem);
          return problemDetail(problem);
        }
        const canRead = currentUser?.permissions.includes("problem.manage_all") || (!problem.deletedAt && (
          isPublicProblem(problem) || currentUser?.id === problem.ownerUserId ||
          (problem.publicationStatus === "in_review" && currentUser?.permissions.includes("problem.review"))));
        if (!canRead || !authoringStatements.has(id)) throw notFound("Problem", id);
        return problemDetail(problem);
      },
      listMine: async (input) => {
        const actor = requireAuthoringAccess(currentUser);
        const items = authoredProblems.filter((problem) => problem.ownerUserId === actor.id && (!problem.deletedAt || actor.permissions.includes("problem.manage_all")));
        const filter = normalizeProblemFilter(input);
        return paginate(items, filter.page, filter.pageSize);
      },
      create: async (input) => {
        const actor = requirePermission(currentUser, "problem.create", authoringAccessMessage);
        const problem: AuthoringProblem = {
          id: nextProblemId++,
          title: input.title,
          difficulty: input.difficulty ?? "medium",
          visibility: input.visibility ?? "private",
          publicationStatus: "draft",
          tags: mockTags(input.tags ?? []),
          timeLimitMs: input.timeLimitMs ?? 1000,
          memoryLimitKb: input.memoryLimitKb ?? 262144,
          ownerUserId: actor.id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        authoredProblems.unshift(problem);
        return problem;
      },
      update: async (id, input) => {
        const problem = requireEditableProblem(currentUser, id);
        const { tags, ...changes } = input;
        Object.assign(problem, changes, tags ? { tags: mockTags(tags) } : {});
        const statement = authoringStatements.get(id);
        if (statement) statement.title = problem.title;
        if (problem.publicationStatus === "in_review" && Object.keys(input).length) problem.publicationStatus = "draft";
        problem.updatedAt = new Date().toISOString();
        return problem;
      },
      saveStatement: async (id, input) => {
        const problem = requireEditableProblem(currentUser, id);
        if (!input.content.trim() || input.content.includes("\0")) throw new ApiError("Markdown content is required.", "statement.content_required", 400);
        if (Array.from(input.source?.trim() ?? "").length > 255) throw new ApiError("Source is too long.", "statement.source_invalid", 400);
        for (const sample of input.samples) {
          if (!sample.input.trim() || !sample.output.trim()) throw new ApiError("Sample input and output are required.", "statement.sample_invalid", 400);
          if (Object.values(sample).some((field) => new TextEncoder().encode(field).length > 65536)) {
            throw new ApiError("Sample field exceeds 64 KiB.", "statement.sample_too_large", 400);
          }
        }
        const statement: AuthoringStatement = {
          ...input,
          source: input.source?.trim(),
          problemId: id,
          // 标题写 problem.title 的当前值，题面请求里已经没有 title。
          title: problem.title,
        };
        authoringStatements.set(id, statement);
        demoteAuthoredProblem(id);
        return statement;
      },
      uploadTestcases: async (id, input) => {
        const actor = requireMockUser(currentUser);
        requireEditableProblem(actor, id);
        // mock 只按文件名模拟解析结果：坏包（文件名含 invalid）回 findings，
        // 合法包固定 2 用例且无 warnings。真实解析由后端负责。
        if (input.archive.name.toLowerCase().includes("invalid")) {
          throw new ApiError("testcase archive is invalid", "testcase.archive_invalid", 422, {
            findings: [{ severity: "error", code: "testcase.output_missing", file: "3.in", message: "3.in has no matching 3.ans" }],
          });
        }
        const testcaseSet: AuthoringTestcaseSet = {
          id: nextTestcaseSetId++,
          problemId: id,
          checksumSha256: "mock-checksum",
          sizeBytes: input.archive.size,
          caseCount: 2,
          isCurrent: true,
          uploadedByUserId: actor.id,
          uploadedAt: new Date().toISOString(),
        };
        authoringTestcaseSets.set(id, testcaseSet);
        demoteAuthoredProblem(id);
        return { ...testcaseSet, warnings: [] };
      },
      getAuthoringState: async (id) => {
        const problem = requireEditableProblem(currentUser, id);
        const statement = authoringStatements.get(id);
        const testcaseSet = authoringTestcaseSets.get(id);
        // 文案与顺序复刻后端 problem_readiness 的 blockers，界面直接渲染这些 message。
        const blockers = [
          ...(!statement?.content.trim() ? [{ code: "problem.statement_required", message: "current statement is required before publishing", step: "statement" as const }] : []),
          ...(!testcaseSet ? [{ code: "problem.testcase_required", message: "current testcase set is required before publishing", step: "testcase" as const }] : []),
        ];
        return { problem, statement, testcaseSet, flow: deriveAuthoringFlow({ problem, statement, testcaseSet }), publishable: blockers.length === 0, blockers };
      },
      runCheck: async (id) => {
        const { testcaseSet, blockers } = await createMockAdapter(options).problems.getAuthoringState(id);
        const findings = blockers.map(({ code, message }) => ({ code, message, severity: "error" as const }));
        return {
          problemId: id,
          testcaseSetId: testcaseSet?.id,
          summary: {
            caseCount: testcaseSet?.caseCount ?? 0,
            findingCount: findings.length,
            errorCount: findings.length,
            warningCount: 0,
            infoCount: 0,
            storageReadable: Boolean(testcaseSet),
            zipReadable: Boolean(testcaseSet),
            valid: findings.length === 0,
          },
          findings,
        };
      },
      submitReview: async (id) => {
        const actor = requireMockUser(currentUser);
        const target = requireEditableProblem(actor, id, "problem.submit_review");
        if (!authoringStatements.has(target.id) || !authoringTestcaseSets.has(target.id)) {
          throw new ApiError("Problem is not ready for review.", "problem.not_ready", 422);
        }
        const index = authoredProblems.findIndex((problem) => problem.id === id);
        if (index < 0) throw notFound("Problem", id);
        if (authoredProblems[index].publicationStatus !== "draft" && authoredProblems[index].publicationStatus !== "changes_requested") {
          throw new ApiError("Problem cannot be submitted for review in its current state.", "problem.review_invalid_state", 409);
        }
        const fromStatus = authoredProblems[index].publicationStatus;
        authoredProblems[index].publicationStatus = "in_review";
        recordReviewEvent(id, fromStatus, "in_review", "submit", actor.id);
        return authoredProblems[index];
      },
      reviewQueue: async () => {
        requireAnyPermission(currentUser, ["problem.review", "problem.manage_all"]);
        const items = authoredProblems.filter((problem) => !problem.deletedAt && problem.publicationStatus === "in_review");
        return { items, total: items.length };
      },
      decideReview: async (id, input) => {
        const actor = requireAnyPermission(currentUser, ["problem.review", "problem.manage_all"]);
        const manager = actor.permissions.includes("problem.manage_all");
        if (!manager && !actor.permissions.includes("problem.publish")) {
          throw new ApiError("Problem publish permission is required.", "auth.forbidden", 403);
        }
        const index = authoredProblems.findIndex((problem) => problem.id === id);
        if (index < 0) throw notFound("Problem", id);
        if (!manager && authoredProblems[index].ownerUserId === actor.id) {
          throw new ApiError("Authors cannot review their own problems.", "problem.self_review_forbidden", 403);
        }
        if (authoredProblems[index].publicationStatus !== "in_review") {
          throw new ApiError("Problem is not awaiting review.", "problem.review_invalid_state", 409);
        }
        if (authoredProblems[index].deletedAt) throw notFound("Problem", id);
        if (input.decision === "request_changes" && !input.comment?.trim()) {
          throw new ApiError("A review comment is required.", "problem.review_comment_required", 400);
        }
        const toStatus = input.decision === "approve" ? "published" : "changes_requested";
        authoredProblems[index].publicationStatus = toStatus;
        recordReviewEvent(id, "in_review", toStatus, input.decision, actor.id, input.comment);
        return authoredProblems[index];
      },
      reviewEvents: async (id) => {
        const actor = requireMockUser(currentUser);
        const problem = authoredProblems.find((item) => item.id === id);
        if (!problem || (problem.deletedAt && !actor.permissions.includes("problem.manage_all"))) throw notFound("Problem", id);
        if (!actor.permissions.includes("problem.manage_all") && !actor.permissions.includes("problem.review")) requireEditableProblem(actor, id);
        return [...(reviewEvents.get(id) ?? [])];
      },
    },
    submissions: {
      list: async (filter = {}) => {
        const actor = requireMockUser(currentUser);
        const items = sortSubmissionsByNewest([...createdSubmissions, ...mockSubmissions]
          .filter((item) => canInspectSubmission(actor, item.id))
          .filter((item) => !actor.permissions.includes("judge.inspect") || filter.userId === undefined || submissionOwners.get(item.id) === filter.userId)
          .filter((item) => filter.contestId === undefined || item.contestId === filter.contestId));
        return paginate(items, filter.page, filter.pageSize ?? 100);
      },
      get: async (id) => {
        const actor = requireMockUser(currentUser);
        const submission = [...createdSubmissions, ...mockSubmissions].find((item) => item.id === id);
        if (!submission) throw notFound("Submission", id);
        if (!canInspectSubmission(actor, id)) throw new ApiError("Submission access denied.", "submission.not_allowed", 403);
        return submission;
      },
      source: async (id) => {
        const actor = requireMockUser(currentUser);
        const submission = [...createdSubmissions, ...mockSubmissions].find((item) => item.id === id);
        if (!submission) throw notFound("Submission", id);
        if (!canInspectSubmission(actor, id)) {
          const contest = adminContests.find((item) => item.id === submission.contestId);
          if (!contest || !contestCapabilities(contestForViewer(contest, actor), actor).judge) {
            throw new ApiError("Submission source access denied.", "submission.source_not_allowed", 403);
          }
        }
        return createdSubmissionSources.get(id) ?? {
          sourceCode: "// mock submission source\n",
          languageId: 54,
        };
      },
      create: async (input) => {
        const actor = requireMockUser(currentUser);
        validateSource(input.sourceCode, "submission");
        requireEnabledLanguage(input.languageId);
        const problem = authoredProblems.find((item) => item.id === input.problemId);
        if (!problem) throw notFound("Problem", input.problemId);
        if (input.contestId !== undefined) requireContestProblem(currentUser, input.contestId, problem);
        else if (!isPublicProblem(problem)) throw notFound("Public problem", input.problemId);
        const now = new Date().toISOString();
        const id = nextSubmissionId++;
        // 演示夹具直接落终态（与 mock 的 run 同一策略）：否则任何轮询的界面都会
        // 一路等到截止时间，mock 模式下提交就是一个永远转圈的页面。
        const submission: SubmissionSummary = {
          id,
          problemId: input.problemId,
          problemTitle: problem?.title ?? `Problem #${input.problemId}`,
          contestId: input.contestId,
          status: "accepted",
          timeMs: 42,
          memoryKb: 8192,
          submittedAt: now,
          result: { attemptId: id + 1000, status: "accepted", timeMs: 42, memoryKb: 8192, updatedAt: now },
          cases: Array.from({ length: 4 }, (_, index) => ({
            caseIndex: index + 1,
            status: "accepted" as const,
            timeMs: 8,
            memoryKb: 4096,
          })),
        };
        createdSubmissions.unshift(submission);
        submissionOwners.set(id, actor.id);
        createdSubmissionSources.set(submission.id, { sourceCode: input.sourceCode, languageId: input.languageId });
        return submission;
      },
    },
    runs: {
      // Demo runs finish immediately. Their TTL starts at completion and polling never extends it.
      create: async (input) => {
        const actor = requireMockUser(currentUser);
        validateSource(input.sourceCode, "run");
        if (new TextEncoder().encode(input.stdin).length > 65536) {
          throw new ApiError("Input exceeds 64 KiB.", "run.stdin_too_large", 422);
        }
        requireEnabledLanguage(input.languageId);
        const now = new Date().toISOString();
        const run: RunSummary = {
          id: nextRunId++,
          problemId: input.problemId,
          languageId: input.languageId,
          status: "accepted",
          stdout: mockRunStdout(input.stdin),
          stderr: "",
          compileOutput: undefined,
          errorMessage: undefined,
          timeMs: 12,
          memoryKb: 3_400,
          createdAt: now,
          finishedAt: now,
        };
        for (const [id, entry] of createdRuns) {
          if (entry.expiresAt <= Date.now()) createdRuns.delete(id);
        }
        createdRuns.set(run.id, { result: run, owner: actor.id, expiresAt: Date.now() + mockRunLifetimeMs });
        return run;
      },
      get: async (id) => {
        const actor = requireMockUser(currentUser);
        const entry = createdRuns.get(id);
        if (!entry || entry.expiresAt <= Date.now()) {
          createdRuns.delete(id);
          throw notFound("Run", id);
        }
        if (actor.id !== entry.owner && !actor.permissions.includes("judge.inspect")) {
          throw new ApiError("Run access denied.", "run.not_allowed", 403);
        }
        return entry.result;
      },
    },
    contests: {
      // 站点策略与后端 SOJ 一致：比赛内容（列表、详情）只对已登录 actor 开放。
      list: async (filter = {}) => {
        requireMockUser(currentUser);
        const items = adminContests.map((contest) => contestForViewer(contest, currentUser))
          .filter((contest) => canReadContest(contest, currentUser));
        return paginate(items, filter.page, filter.pageSize ?? 100);
      },
      get: async (id) => {
        return readContest(id, requireMockUser(currentUser));
      },
      register: async (id, input) => {
        const actor = requireMockUser(currentUser);
        const contest = openRegistration(id, actor);
        if (contest.visibility === "private" && (!input.inviteCode?.trim() || input.inviteCode.trim() !== contestInvites.get(id))) {
          throw new ApiError("Invalid invite code.", "contest.invite_code_invalid", 403);
        }
        const displayName = input.displayName.trim();
        if (!displayName || Array.from(displayName).length > 64) throw new ApiError("Invalid display name.", "contest.display_name_invalid", 400);
        const key = `${actor.id}:${id}`;
        if (contest.registered) throw new ApiError("Already registered.", "contest.already_registered", 409);
        registeredUsers.add(key);
        if (typeof window !== "undefined") markContestRegistered(window.localStorage, actor.id, id);
        return { contestId: id, userId: actor.id, displayName, registeredAt: new Date().toISOString() };
      },
      cancelRegistration: async (id) => {
        const actor = requireMockUser(currentUser);
        if (!openRegistration(id, actor).registered) throw notFound("Registration", id);
        registeredUsers.delete(`${actor.id}:${id}`);
        if (typeof window !== "undefined") markContestRegistered(window.localStorage, actor.id, id, false);
      },
      scoreboard: async (id) => {
        const contest = readContest(id, requireMockUser(currentUser));
        const rows = mockContests.some((item) => item.id === id) && contest.problems.length ? mockAcmScoreboardRows : [];
        return {
          ...buildAcmScoreboard(rows),
          view: contest.status === "ended" ? "final" : contest.status === "frozen" ? "frozen" : "live",
          problems: contest.problems,
          generatedAt: new Date().toISOString(),
        };
      },
      listRoles: async (id) => {
        requireContestRoleManager(currentUser, id);
        return {
          assignments: contestRoleAssignments.filter((assignment) => assignment.contestId === id),
          availableRoles: availableRoleOptions(contestRoles),
        };
      },
      grantRole: async (id, input) => {
        const actor = requireContestRoleManager(currentUser, id);
        if (actor.id === input.userId) {
          throw new ApiError("You cannot grant a contest role to yourself.", "contest.role_self_grant_forbidden", 403);
        }
        const existing = contestRoleAssignments.find(
          (assignment) => assignment.contestId === id && assignment.userId === input.userId && assignment.role === input.role,
        );
        if (existing) {
          throw new ApiError("Contest role is already assigned.", "contest.role_exists", 409);
        }
        const assignment: ContestRoleAssignment = {
          id: nextContestRoleId++,
          contestId: id,
          userId: input.userId,
          username: userHandle(input.userId),
          role: input.role,
          grantedBy: actor.id,
          grantedAt: new Date().toISOString(),
        };
        contestRoleAssignments.push(assignment);
        recordAudit(actor.id, "contest.role.granted", "contest", id, input.reason, { role: input.role, user_id: String(input.userId) });
        return assignment;
      },
      revokeRole: async (id, input) => {
        const actor = requireContestRoleManager(currentUser, id);
        const index = contestRoleAssignments.findIndex(
          (assignment) => assignment.contestId === id && assignment.userId === input.userId && assignment.role === input.role,
        );
        if (index < 0) throw notFound("Contest role assignment", input.userId);
        contestRoleAssignments.splice(index, 1);
        recordAudit(actor.id, "contest.role.revoked", "contest", id, input.reason, { role: input.role, user_id: String(input.userId) });
      },
    },
    languages: {
      list: async () => {
        const items = judgeLanguages.filter((language) => language.enabled);
        return { items, total: items.length };
      },
    },
    stats: {
      // 演示夹具没有 Redis 可言，但口径与真实接口一致：
      // 题目数 = 展示的公开题，提交数 = 各题提交量之和，语言数 = 已启用语言。
      site: async () => ({
        problems: authoredProblems.filter(isPublicProblem).length,
        submissions: mockProblems.reduce((total, problem) => total + problem.submissionCount, 0),
        languages: judgeLanguages.filter((language) => language.enabled).length,
      }),
    },
    rejudge: {
      list: async (filter = {}) => {
        const actor = requireMockUser(currentUser);
        const items = rejudgeBatches.filter((batch) => {
          if (!canAccessBatch(actor, batch)) return false;
          if (filter.problemId != null && batch.problemId !== filter.problemId) return false;
          if (filter.contestId != null && batch.contestId !== filter.contestId) return false;
          if (filter.status && batch.status !== filter.status) return false;
          return true;
        });
        return { items, total: items.length };
      },
      create: async (input) => {
        const actor = authorizeRejudge(currentUser, input.problemId, input.contestId);
        if (!input.reason.trim()) {
          throw new ApiError("Rejudge reason is required.", "rejudge.reason_required", 400);
        }
        validateReason(input.reason);
        if (input.contestId && contestForViewer(storedContest(input.contestId), actor).status !== "ended") {
          throw new ApiError("Contest must be ended before rejudge.", "rejudge.contest_not_ended", 409);
        }
        const published = new Set(authoredProblems.filter((problem) => !problem.deletedAt && problem.publicationStatus === "published").map((problem) => problem.id));
        if (input.problemId && !published.has(input.problemId)) throw notFound("Published problem", input.problemId);
        const busy = new Set([...rejudgeBatchItems.values()].flat().filter((item) => !item.finishedAt).map((item) => item.submissionId));
        const eligible = [...mockSubmissions, ...createdSubmissions].filter((submission) =>
          (input.problemId ? !submission.contestId && submission.problemId === input.problemId : submission.contestId === input.contestId)
          && isSubmissionTerminal(submission.status) && submission.status !== "frozen" && !busy.has(submission.id) && published.has(submission.problemId));
        if (!eligible.length) throw new ApiError("No eligible terminal submissions found.", "rejudge.no_submissions", 422);
        const timestamp = new Date().toISOString();
        const batch: RejudgeBatch = {
          id: nextRejudgeBatchId++,
          requestedByUserId: actor.id,
          status: "queued",
          requestReason: input.reason.trim(),
          totalCount: eligible.length,
          completedCount: 0,
          failedCount: 0,
          canceledCount: 0,
          requestedAt: timestamp,
        };
        if (input.problemId != null) batch.problemId = input.problemId;
        if (input.contestId != null) batch.contestId = input.contestId;
        rejudgeBatches.unshift(batch);
        rejudgeBatchItems.set(batch.id, eligible.map((submission) => ({
          attemptId: nextAttemptId++, batchId: batch.id, submissionId: submission.id,
          status: "queued", createdAt: timestamp, updatedAt: timestamp,
        })));
        return batch;
      },
      get: async (id) => {
        requireMockUser(currentUser);
        const batch = rejudgeBatches.find((item) => item.id === id);
        if (!batch) throw notFound("Rejudge batch", id);
        requireBatchAccess(currentUser, batch);
        return { batch, items: [...(rejudgeBatchItems.get(id) ?? [])] };
      },
      cancel: async (id, input) => {
        requireMockUser(currentUser);
        const index = rejudgeBatches.findIndex((batch) => batch.id === id);
        if (index < 0) throw notFound("Rejudge batch", id);
        const actor = requireBatchAccess(currentUser, rejudgeBatches[index]);
        if (!input.reason.trim()) {
          throw new ApiError("Cancellation reason is required.", "rejudge.cancel_reason_required", 400);
        }
        validateReason(input.reason);
        if (rejudgeBatches[index].canceledAt) return rejudgeBatches[index];
        if (rejudgeBatches[index].status !== "queued" && rejudgeBatches[index].status !== "running") {
          throw new ApiError("Only queued or running batches can be canceled.", "rejudge.not_cancelable", 409);
        }
        const items = rejudgeBatchItems.get(id) ?? [];
        const now = new Date().toISOString();
        const pending = (item: RejudgeBatchItem) => item.status === "queued" && !item.dispatchedAt;
        const canceledCount = items.filter(pending).length;
        rejudgeBatchItems.set(
          id,
          items.map((item) => (pending(item) ? { ...item, status: "canceled" as const, updatedAt: now, finishedAt: now } : item)),
        );
        rejudgeBatches[index] = {
          ...rejudgeBatches[index],
          status: "canceled",
          canceledCount: rejudgeBatches[index].canceledCount + canceledCount,
          canceledByUserId: actor.id,
          canceledAt: now,
          cancelReason: input.reason.trim(),
          finishedAt: items.some((item) => !pending(item) && !item.finishedAt) ? undefined : now,
        };
        return rejudgeBatches[index];
      },
    },
    admin: {
      listUsers: async (filter = {}) => {
        const actor = requirePermission(currentUser, "user.manage");
        let items = adminUsers.map((user) => ({ ...user, roles: [...user.roles] }));
        if (filter.keyword) {
          const keyword = filter.keyword.toLowerCase();
          items = items.filter((user) => user.handle.toLowerCase().includes(keyword) || user.email.toLowerCase().includes(keyword));
        }
        if (filter.status) {
          items = items.filter((user) => user.status === filter.status);
        }
        const availableRoles = actor.permissions.includes("role.grant") ? availableRoleOptions(globalRoles) : [];
        return { ...paginate(items, filter.page, filter.pageSize), availableRoles };
      },
      updateUser: async (id, input) => {
        const actor = requirePermission(currentUser, "user.manage");
        const index = adminUsers.findIndex((user) => user.id === id);
        if (index < 0) throw notFound("User", id);
        const previousStatus = adminUsers[index].status;
        const next: AdminUser = { ...adminUsers[index], roles: [...adminUsers[index].roles], updatedAt: new Date().toISOString() };
        if (input.username !== undefined) next.handle = input.username;
        if (typeof input.bio === "string") next.bio = input.bio;
        if (previousStatus === "deleted" && input.status === "disabled") throw new ApiError("User is deleted.", "user.deleted", 409);
        if (input.status === "deleted" && previousStatus !== "deleted") deletedUserStatuses.set(id, previousStatus);
        if (previousStatus === "deleted" && input.status === "active") {
          next.status = deletedUserStatuses.get(id) ?? "active";
          deletedUserStatuses.delete(id);
        } else if (input.status !== undefined) next.status = input.status;
        adminUsers[index] = next;
        if (input.status !== undefined && input.status !== previousStatus) {
          recordAudit(actor.id, previousStatus === "deleted" ? "user.restored" : userStatusAction(input.status), "user", id);
        } else if (input.username !== undefined || input.bio !== undefined) {
          recordAudit(actor.id, "user.updated", "user", id);
        }
        return next;
      },
      grantRole: async (id, input) => {
        const actor = requirePermission(currentUser, "role.grant");
        if (actor.id === id) {
          throw new ApiError("Role target is invalid.", "role.invalid_target", 400);
        }
        const index = adminUsers.findIndex((user) => user.id === id);
        if (index < 0) throw notFound("User", id);
        if (adminUsers[index].roles.includes(input.role)) {
          throw new ApiError("Role is already assigned.", "role.exists", 409);
        }
        adminUsers[index] = { ...adminUsers[index], roles: [...adminUsers[index].roles, input.role as GlobalRole] };
        const assignment: GlobalRoleAssignment = {
          id: nextRoleAssignmentId++,
          userId: id,
          role: input.role,
          grantedBy: actor.id,
          grantedAt: new Date().toISOString(),
        };
        recordAudit(actor.id, "user.role.granted", "user", id, input.reason, { role: input.role });
        return assignment;
      },
      revokeRole: async (id, input) => {
        const actor = requirePermission(currentUser, "role.revoke");
        const index = adminUsers.findIndex((user) => user.id === id);
        if (index < 0) throw notFound("User", id);
        const roles = adminUsers[index].roles.filter((role) => role !== input.role);
        if (roles.length === adminUsers[index].roles.length) throw notFound("Role assignment", id);
        adminUsers[index] = { ...adminUsers[index], roles };
        recordAudit(actor.id, "user.role.revoked", "user", id, input.reason, { role: input.role });
      },
      languages: {
        list: async (filter = {}) => {
          requirePermission(currentUser, "system.manage");
          const items = judgeLanguages.filter((language) => {
            if (typeof filter.enabled === "boolean" && language.enabled !== filter.enabled) return false;
            return true;
          });
          return paginate(items.map((language) => ({ ...language })), filter.page, filter.pageSize);
        },
        update: async (id: number, input: AdminLanguageUpdateInput) => {
          const actor = requirePermission(currentUser, "system.manage");
          const index = judgeLanguages.findIndex((language) => language.id === id);
          if (index < 0) throw notFound("Language", id);
          const previousEnabled = judgeLanguages[index].enabled;
          if (input.enabled !== undefined) judgeLanguages[index].enabled = input.enabled;
          if (input.timeLimitMs !== undefined) judgeLanguages[index].timeLimitMs = input.timeLimitMs;
          if (input.memoryLimitKb !== undefined) judgeLanguages[index].memoryLimitKb = input.memoryLimitKb;
          if (input.enabled !== undefined && input.enabled !== previousEnabled) {
            recordAudit(actor.id, input.enabled ? "language.enabled" : "language.disabled", "language", id);
          }
          return { ...judgeLanguages[index] };
        },
      },
      problems: {
        list: async (filter: AdminProblemFilter = {}) => {
          requirePermission(currentUser, "problem.manage_all");
          let items = authoredProblems.map((problem) => ({ ...problem, tags: [...problem.tags] }));
          if (filter.keyword) {
            const keyword = filter.keyword.toLowerCase();
            items = items.filter((problem) => problem.title.toLowerCase().includes(keyword));
          }
          if (filter.status) items = items.filter((problem) => problem.publicationStatus === filter.status);
          if (filter.visibility) items = items.filter((problem) => problem.visibility === filter.visibility);
          if (filter.tagId) items = items.filter((problem) => problem.tags.some((tag) => tag.id === filter.tagId));
          if (filter.owner) {
            const owner = filter.owner.toLowerCase();
            items = items.filter((problem) => userHandle(problem.ownerUserId)?.toLowerCase().includes(owner));
          }
          return paginate(items, filter.page, filter.pageSize);
        },
        archive: async (id: number) => {
          const actor = requirePermission(currentUser, "problem.manage_all");
          const index = authoredProblems.findIndex((problem) => problem.id === id);
          if (index < 0) throw notFound("Problem", id);
          const previous = authoredProblems[index].publicationStatus;
          if (authoredProblems[index].deletedAt) return;
          const now = new Date().toISOString();
          Object.assign(authoredProblems[index], { deletedAt: now, updatedAt: now });
          recordAudit(actor.id, "problem.archived", "problem", id, undefined, { previous_status: previous });
        },
        restore: async (id: number) => {
          const actor = requirePermission(currentUser, "problem.manage_all");
          const index = authoredProblems.findIndex((problem) => problem.id === id);
          if (index < 0) throw notFound("Problem", id);
          if (!authoredProblems[index].deletedAt) {
            throw new ApiError("Problem is not archived.", "problem.not_archived", 409);
          }
          Object.assign(authoredProblems[index], {
            deletedAt: undefined,
            updatedAt: new Date().toISOString(),
          });
          recordAudit(actor.id, "problem.restored", "problem", id);
          return { ...authoredProblems[index], tags: [...authoredProblems[index].tags] };
        },
      },
      contests: {
        list: async (filter: AdminContestFilter = {}) => {
          requirePermission(currentUser, "contest.manage_all");
          let items = adminContests.map(adminContestView);
          if (filter.keyword) {
            const keyword = filter.keyword.toLowerCase();
            items = items.filter((contest) => contest.title.toLowerCase().includes(keyword));
          }
          if (filter.status) items = items.filter((contest) => contest.status === filter.status);
          return paginate(items, filter.page, filter.pageSize);
        },
        create: async (input: AdminContestInput) => {
          const actor = requireAnyPermission(currentUser, ["contest.manage_all", "contest.create"]);
          const now = new Date().toISOString();
          const contest: AdminContest = {
            id: nextContestId++,
            ownerUserId: actor.id,
            title: input.title,
            status: input.status,
            visibility: input.visibility,
            startsAt: input.startAt,
            endsAt: input.endAt,
            freezeAt: input.freezeAt,
            problems: contestProblemRows(input.problems ?? [], actor),
            createdAt: now,
            updatedAt: now,
          };
          validateContestWrite(contest, input.inviteCode);
          adminContests.unshift(contest);
          return adminContestView(contest);
        },
        update: async (id: number, input: AdminContestUpdate) => {
          const actor = requireContestRoleManager(currentUser, id);
          const stored = storedContest(id);
          const current = adminContestView(stored);
          const contest = { ...stored };
          if (current.status === "running" || current.status === "ended") {
            if (input.problems || (input.startAt && input.startAt !== current.startsAt) || input.status === "draft") {
              throw new ApiError("Contest start, publication and problems are locked.", "contest.started", 409);
            }
            if (current.status === "ended" && input.endAt && input.endAt !== current.endsAt) {
              throw new ApiError("Contest has ended.", "contest.ended", 409);
            }
            if (input.freezeAt && input.freezeAt !== current.freezeAt && Date.parse(current.freezeAt) <= Date.now()) {
              throw new ApiError("Freeze time is locked.", "contest.frozen", 409);
            }
          }
          if (input.title !== undefined) contest.title = input.title;
          if (input.status !== undefined) contest.status = input.status;
          if (input.visibility !== undefined) contest.visibility = input.visibility;
          if (input.startAt !== undefined) contest.startsAt = input.startAt;
          if (input.endAt !== undefined) {
            contest.endsAt = current.status === "running" && Date.parse(input.endAt) < Date.now() && Date.parse(input.endAt) > Date.parse(current.startsAt)
              ? new Date().toISOString() : input.endAt;
          }
          if (input.freezeAt !== undefined) contest.freezeAt = input.freezeAt;
          else if (Date.parse(contest.freezeAt) > Date.parse(contest.endsAt)) contest.freezeAt = contest.endsAt;
          if (input.problems) contest.problems = contestProblemRows(input.problems, actor, stored.problems);
          contest.updatedAt = new Date().toISOString();
          validateContestWrite(contest, input.inviteCode);
          Object.assign(stored, contest);
          return adminContestView(stored);
        },
        archive: async (id: number) => {
          const actor = requireContestRoleManager(currentUser, id);
          const index = adminContests.findIndex((contest) => contest.id === id);
          if (index < 0) throw notFound("Contest", id);
          archivedContestOwners.set(id, adminContests[index].ownerUserId);
          adminContests.splice(index, 1);
          contestInvites.delete(id);
          recordAudit(actor.id, "contest.archived", "contest", id);
        },
      },
      audit: {
        list: async (filter: AuditEventFilter = {}) => {
          requirePermission(currentUser, "audit.read");
          const items = auditEvents
            .filter((event) => {
              if (filter.objectType && event.objectType !== filter.objectType) return false;
              if (filter.objectId != null && event.objectId !== filter.objectId) return false;
              if (filter.actorId != null && event.actorUserId !== filter.actorId) return false;
              if (filter.action && event.action !== filter.action) return false;
              return true;
            })
            .map((event) => ({ ...event }));
          return paginate(items, filter.page, filter.pageSize);
        },
      },
      rolePermissions: async (): Promise<RolePermissionMatrix> => {
        requirePermission(currentUser, "role.permission.manage");
        return {
          permissions: permissionCatalog(),
          roles: roles.map((role) => rolePermissionEntry(role)),
        };
      },
      updateRolePermissions: async (role, input): Promise<RolePermissionEntry> => {
        const actor = requirePermission(currentUser, "role.permission.manage");
        if (!(roles as readonly string[]).includes(role)) {
          throw new ApiError("Role was not found.", "role.not_found", 404);
        }
        if (lockedRoles.includes(role)) {
          throw new ApiError("This role is locked and cannot be edited.", "role.locked", 409);
        }

        const catalog = permissionCatalog();
        const byCode = new Map(catalog.map((entry) => [entry.code, entry]));
        const selected = new Set<Permission>();
        for (const permission of input.permissions) {
          const entry = byCode.get(permission);
          if (!entry) {
            throw new ApiError(`Unknown permission ${permission}.`, "role.permission_invalid", 400);
          }
          if (selected.has(permission)) continue;
          selected.add(permission);
          if (!entry.delegable) {
            throw new ApiError(`${permission} is admin/root only.`, "role.permission_not_delegable", 400);
          }
          if (entry.scope !== roleScope(role)) {
            throw new ApiError(`${permission} does not belong to a ${roleScope(role)} role.`, "role.permission_scope_mismatch", 400);
          }
        }
        if (!input.reason.trim()) {
          throw new ApiError("A reason is required.", "role.permission_reason_required", 400);
        }

        const before = rolePermissionState.get(role) ?? [];
        // Keep the directory order rather than the request order so repeated
        // reads are stable and comparable.
        const after = catalog.filter((entry) => selected.has(entry.code)).map((entry) => entry.code);
        rolePermissionState.set(role, after);
        recordAudit(actor.id, "role.permissions.updated", "role", rolePermissionEntry(role).id, input.reason.trim(), {
          role,
          added: after.filter((code) => !before.includes(code)),
          removed: before.filter((code) => !after.includes(code)),
        });
        return rolePermissionEntry(role);
      },
    },
  };
}


/** One role column; use the actual permission set even for locked roles. */
function availableRoleOptions(codes: readonly string[]) {
  return codes.map(rolePermissionEntry)
    .map(({ code, displayName }) => ({ code, displayName }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

function rolePermissionEntry(role: Role): RolePermissionEntry {
  const locked = lockedRoles.includes(role);
  return {
    id: roles.findIndex((code) => code === role) + 1,
    code: role,
    displayName: role.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    isSystem: true,
    scope: roleScope(role),
    locked,
    permissions: [...(rolePermissionState.get(role) ?? [])],
  };
}

function paginate<T>(items: T[], page = 1, pageSize = 20) {
  const current = Math.max(1, page);
  const size = Math.max(1, pageSize);
  return { items: items.slice((current - 1) * size, current * size), total: items.length };
}

function userStatusAction(status: AdminUser["status"]): AuditAction {
  switch (status) {
    case "active":
      return "user.enabled";
    case "deleted":
      return "user.deleted";
    default:
      return "user.disabled";
  }
}

function recordAudit(
  actorUserId: number,
  action: AuditAction,
  objectType: AuditObjectType,
  objectId: number,
  reason?: string,
  metadata?: Record<string, unknown>,
) {
  const event: AuditEvent = {
    id: nextAuditEventId++,
    actorUserId,
    action,
    objectType,
    objectId,
    createdAt: new Date().toISOString(),
  };
  const username = userHandle(actorUserId);
  if (username) event.actorUsername = username;
  if (reason) event.reason = reason;
  if (metadata) event.metadata = metadata;
  auditEvents.unshift(event);
}

function userHandle(userId: number): string | undefined {
  return adminUsers.find((user) => user.id === userId)?.handle;
}

function canInspectSubmission(actor: CurrentUser, id: number) {
  return submissionOwners.get(id) === actor.id || actor.permissions.includes("judge.inspect");
}

function validateSource(source: string, kind: "submission" | "run") {
  if (!source) throw new ApiError("Source is required.", "source_required", 400);
  if (source.includes("\0")) throw new ApiError("Source contains NUL.", "invalid_source", 400);
  if (new TextEncoder().encode(source).length > 1024 * 1024) {
    throw new ApiError("Source exceeds 1 MiB.", `${kind}.source_too_large`, 422);
  }
}

function requireEnabledLanguage(id: number) {
  const language = judgeLanguages.find((item) => item.id === id);
  if (!language) throw notFound("Language", id);
  if (!language.enabled) throw new ApiError("Language is disabled.", "submission.language_disabled", 409);
}

function validateReason(reason: string) {
  if (reason.includes("\0") || Array.from(reason.trim()).length > 500) {
    throw new ApiError("Reason must be at most 500 characters.", "rejudge.reason_invalid", 400);
  }
}

function requireMockUser(user: CurrentUser | null): CurrentUser {
  if (!user) {
    throw new ApiError("Login is required.", "auth.required", 401);
  }
  return user;
}

/**
 * The generic denial names the permission, which is the most useful thing a
 * developer reading a log can get. Surfaces that already had a stable,
 * domain-worded denial pass `message` so their copy stays put — the authoring
 * console is asserted on by the e2e suite and by the browser contract.
 */
function requirePermission(user: CurrentUser | null, permission: Permission, message?: string): CurrentUser {
  const currentUser = requireMockUser(user);
  if (!currentUser.permissions.includes(permission)) {
    throw new ApiError(message ?? `${permission} permission is required.`, "auth.forbidden", 403);
  }
  return currentUser;
}

function requireAnyPermission(user: CurrentUser | null, permissions: Permission[], message?: string): CurrentUser {
  const currentUser = requireMockUser(user);
  if (!permissions.some((permission) => currentUser.permissions.includes(permission))) {
    throw new ApiError(message ?? `One of ${permissions.join(", ")} is required.`, "auth.forbidden", 403);
  }
  return currentUser;
}

const authoringAccessMessage = "Problem authoring access is required.";
const authoringPermissions: Permission[] = ["problem.create", "problem.review", "problem.manage_all"];

function requireAuthoringAccess(user: CurrentUser | null) {
  const currentUser = requireMockUser(user);
  if (!authoringPermissions.some((permission) => currentUser.permissions.includes(permission))) {
    // Mirrors the backend's `problem.forbidden` denial for `mine=true` lists.
    throw new ApiError(authoringAccessMessage, "problem.forbidden", 403);
  }
  return currentUser;
}

function isPublicProblem(problem: AuthoringProblem) {
  return !problem.deletedAt && problem.visibility === "public" && problem.publicationStatus === "published";
}

function problemDetail(problem: AuthoringProblem): ProblemDetail {
  const { id, title, tags, difficulty, timeLimitMs, memoryLimitKb } = problem;
  const seed = mockProblems.find((item) => item.id === id);
  const statement = authoringStatements.get(id)!;
  return {
    id, title, tags, difficulty, timeLimitMs, memoryLimitKb,
    content: statement.content, samples: statement.samples, source: statement.source,
    status: seed?.status ?? "todo", acceptedCount: seed?.acceptedCount ?? 0, submissionCount: seed?.submissionCount ?? 0,
  };
}

function requireEditableProblem(user: CurrentUser | null, id: number, permission: Permission = "problem.edit_own") {
  const actor = requireMockUser(user);
  const problem = authoredProblems.find((item) => item.id === id && !item.deletedAt);
  if (!problem) throw notFound("Problem", id);
  if (!actor.permissions.includes("problem.manage_all") && (actor.id !== problem.ownerUserId || !actor.permissions.includes(permission))) {
    throw new ApiError(authoringAccessMessage, "problem.forbidden", 403);
  }
  return problem;
}

const registeredUsers = new Set(mockContests.filter((contest) => contest.registered).map((contest) => `${mockUser.id}:${contest.id}`));
const contestInvites = new Map<number, string>();
const archivedContestOwners = new Map<number, number>();

function storedContest(id: number) {
  const record = adminContests.find((contest) => contest.id === id);
  if (!record) throw notFound("Contest", id);
  return record;
}

function adminContestView(record: AdminContest): AdminContest {
  const now = Date.now();
  const status = record.status === "draft" ? "draft"
    : now < Date.parse(record.startsAt) ? "published"
    : now < Date.parse(record.endsAt) ? "running" : "ended";
  return { ...record, status, problems: [...record.problems] };
}

function contestForViewer(record: AdminContest, user: CurrentUser | null): ContestSummary {
  const contest = adminContestView(record);
  const status = contest.status === "published" ? "scheduled"
    : contest.status === "running" && Date.parse(contest.freezeAt) <= Date.now() ? "frozen" : contest.status;
  const summary = withScopedRoles({
    ...contest, status, currentUserRoles: [], currentUserPermissions: [], registered: false,
  }, user);
  if (Date.now() < Date.parse(contest.startsAt) && !contestCapabilities(summary, user).staff) summary.problems = [];
  else summary.problems = summary.problems.map((entry) => {
    const problem = authoredProblems.find((item) => item.id === entry.problemId && !item.deletedAt && item.publicationStatus === "published" && item.visibility !== "private");
    return { ...entry, title: problem?.title ?? `Problem ${entry.label}` };
  });
  return summary;
}

function canReadContest(contest: ContestSummary, user: CurrentUser | null) {
  return (contest.status !== "draft" && (contest.visibility === "public" || contest.registered))
    || contest.ownerUserId === user?.id || user?.permissions.includes("contest.manage_all") || contest.currentUserPermissions.includes("contest.read");
}

function readContest(id: number, user: CurrentUser) {
  const contest = contestForViewer(storedContest(id), user);
  if (!canReadContest(contest, user)) throw new ApiError("Contest access denied.", "contest.not_allowed", 403);
  return contest;
}

function requireContestProblem(user: CurrentUser | null, contestId: number, problem: AuthoringProblem) {
  const actor = requireMockUser(user);
  const contest = contestForViewer(storedContest(contestId), actor);
  if (contest.status === "ended") throw new ApiError("Contest has ended.", "contest.ended", 403);
  if (contest.status !== "running" && contest.status !== "frozen") throw new ApiError("Contest has not started.", "contest.not_started", 403);
  if (!contest.problems.some((entry) => entry.problemId === problem.id)) throw notFound("Contest problem", problem.id);
  if (!canSubmit(contest, actor)) throw new ApiError("Registration required.", "contest.registration_required", 403);
  if (problem.deletedAt || problem.publicationStatus !== "published" || problem.visibility === "private") throw notFound("Problem", problem.id);
}

function validateContestWrite(contest: AdminContest, inviteCode?: string) {
  const start = Date.parse(contest.startsAt);
  const end = Date.parse(contest.endsAt);
  const freeze = Date.parse(contest.freezeAt);
  if (!(start < end && start <= freeze && freeze <= end)) throw new ApiError("Invalid contest window.", "request.invalid", 400);
  if (contest.visibility === "public") {
    contestInvites.delete(contest.id);
    return;
  }
  const code = inviteCode?.trim() ?? contestInvites.get(contest.id);
  if (!code) throw new ApiError("Private contests require an invite code.", "contest.invite_code_required", 400);
  contestInvites.set(contest.id, code);
}

function openRegistration(id: number, actor: CurrentUser) {
  const contest = contestForViewer(storedContest(id), actor);
  if (contest.status !== "scheduled") throw new ApiError("Registration is closed.", "contest.registration_closed", 409);
  return contest;
}

function contestProblemRows(rows: NonNullable<AdminContestInput["problems"]>, actor: CurrentUser, previous: AdminContest["problems"] = []) {
  const labels = new Set<string>();
  const ids = new Set<number>();
  return rows.map(({ problemId, label }, index) => {
    const name = label.trim();
    if (!name || Array.from(name).length > 16) throw new ApiError("Invalid contest label.", "request.invalid", 400);
    if (labels.has(name)) throw new ApiError("Duplicate contest label.", "contest.problem_label_conflict", 409);
    if (ids.has(problemId)) throw new ApiError("Duplicate contest problem.", "contest.problem_conflict", 409);
    labels.add(name);
    ids.add(problemId);
    const problem = authoredProblems.find((row) => row.id === problemId && !row.deletedAt && row.publicationStatus === "published" && row.visibility !== "private");
    if (!problem || (problem.visibility === "contest_only" && problem.ownerUserId !== actor.id &&
      !actor.permissions.includes("problem.manage_all") && !previous.some((entry) => entry.problemId === problemId))) {
      throw notFound("Contest problem", problemId);
    }
    return { problemId, label: name, displayOrder: index + 1, title: problem.title };
  });
}

function requireContestRoleManager(user: CurrentUser | null, contestId: number, options: { allowJudge?: boolean } = {}): CurrentUser {
  const currentUser = requireMockUser(user);
  const contest = contestForViewer(storedContest(contestId), currentUser);
  const { manage, judge } = contestCapabilities(contest, currentUser);
  if (manage || (options.allowJudge && judge)) return currentUser;
  throw new ApiError(
    options.allowJudge ? "Contest judge access is required." : "Contest manager access is required.",
    "contest.not_allowed",
    403,
  );
}

/**
 * Mirrors the backend split for rejudge targets: a problem target needs
 * `submission.rejudge`, while a contest target is a contest-judge decision
 * (admin/root, the contest owner, a contest manager, or a contest judge).
 */
function canAccessBatch(actor: CurrentUser, batch: RejudgeBatch) {
  if (batch.problemId !== undefined) return actor.permissions.includes("submission.rejudge");
  if (batch.contestId === undefined) return false;
  const archivedOwner = archivedContestOwners.get(batch.contestId);
  if (archivedOwner !== undefined) return archivedOwner === actor.id || actor.permissions.includes("contest.manage_all");
  return contestCapabilities(contestForViewer(storedContest(batch.contestId), actor), actor).judge;
}

function requireBatchAccess(user: CurrentUser | null, batch: RejudgeBatch) {
  const actor = requireMockUser(user);
  if (!canAccessBatch(actor, batch)) throw new ApiError("Rejudge access denied.", "rejudge.not_allowed", 403);
  return actor;
}

function authorizeRejudge(user: CurrentUser | null, problemId?: number, contestId?: number): CurrentUser {
  const actor = requireMockUser(user);
  if ((problemId == null) === (contestId == null)) {
    throw new ApiError("Exactly one of a problem or contest target is required.", "rejudge.target_invalid", 400);
  }
  if (problemId != null) {
    return requirePermission(actor, "submission.rejudge");
  }
  return requireContestRoleManager(actor, contestId as number, { allowJudge: true });
}

/**
 * Mirrors the backend's `withFrontendContract` for `current_user_roles`: a
 * caller only ever sees their own contest-scoped roles, and only for the contest
 * being read. The fixtures carry an empty list, so without this the contests
 * endpoints would look role-less in mock mode and every contest-scoped surface
 * would resolve to "denied".
 */
function withScopedRoles(contest: ContestSummary, user: CurrentUser | null): ContestSummary {
  const userId = user?.id;
  const currentUserRoles =
    userId === undefined
      ? []
      : contestRoleAssignments.filter((assignment) => assignment.contestId === contest.id && assignment.userId === userId).map((assignment) => assignment.role);
  const currentUserPermissions = Array.from(new Set(currentUserRoles.flatMap((role) => rolePermissionState.get(role) ?? []))).sort();
  const registered = registeredUsers.has(`${userId}:${contest.id}`) ||
    (userId != null && typeof window !== "undefined" && isContestRegistered(window.localStorage, userId, contest.id));
  return { ...contest, currentUserRoles: currentUserRoles.sort(), currentUserPermissions, registered };
}

function demoteAuthoredProblem(id: number) {
  const index = authoredProblems.findIndex((problem) => problem.id === id);
  if (index >= 0) {
    authoredProblems[index].updatedAt = new Date().toISOString();
    if (["in_review", "published"].includes(authoredProblems[index].publicationStatus)) {
      authoredProblems[index].publicationStatus = "draft";
    }
  }
}

/** 演示运行输出：回显 stdin，让「输入 → 输出」这条链路肉眼可见。 */
function mockRunStdout(stdin: string | undefined) {
  const text = stdin?.trim();
  return text ? `${text}\n` : "(demo run) hello from the mock judge\n";
}
