import type { AuthSession } from "@/lib/auth/session";
import type { ProblemFilter } from "@/lib/domain/problem";
import type { ScoreboardModel } from "@/lib/domain/scoreboard";
import type { ContestRole, GlobalRole, Permission, Role } from "@/lib/auth/permissions";

export type ApiMode = "mock" | "http";

export type ProblemDifficulty = "easy" | "medium" | "hard";
export type ProblemStatus = "todo" | "attempted" | "accepted";
export type ProblemPublicationStatus = "draft" | "in_review" | "changes_requested" | "published";
export type ProblemVisibility = "private" | "public" | "contest_only";

export type ProblemTag = { id: number; name: string };

export type ProblemSummary = {
  id: number;
  title: string;
  difficulty: ProblemDifficulty;
  tags: ProblemTag[];
  status: ProblemStatus;
  acceptedCount: number;
  submissionCount: number;
};

export type ProblemDetail = ProblemSummary & ProblemStatementInput & {
  timeLimitMs: number;
  memoryLimitKb: number;
};

export type AuthoringProblem = {
  id: number;
  title: string;
  difficulty: ProblemDifficulty;
  visibility: ProblemVisibility;
  publicationStatus: ProblemPublicationStatus;
  deletedAt?: string;
  tags: ProblemTag[];
  timeLimitMs: number;
  memoryLimitKb: number;
  ownerUserId: number;
  createdAt: string;
  updatedAt: string;
};

/** 标题必填，其他字段可使用平台默认值。 */
export type ProblemCreateInput = {
  title: string;
  difficulty?: ProblemDifficulty;
  visibility?: ProblemVisibility;
  tags?: string[];
  timeLimitMs?: number;
  memoryLimitKb?: number;
};
export type ProblemUpdateInput = Partial<ProblemCreateInput>;

/** 题面不再携带标题：服务端写入 problem.title 的当前值。 */
export type ProblemStatementInput = {
  content: string;
  samples: Array<{ input: string; output: string; explanation?: string }>;
  source?: string;
};

export type AuthoringStatement = ProblemStatementInput & {
  problemId: number;
  title: string;
};

/** 测试包结构问题（上传响应与错误 details 共用同一形状；severity 只在 warnings 里出现）。 */
export type TestcaseFinding = {
  severity?: "info" | "warning" | "error";
  code: string;
  /** zip 内原始路径；整包级 finding 为空。 */
  file?: string;
  message: string;
};

export type AuthoringTestcaseSet = {
  id: number;
  problemId: number;
  checksumSha256: string;
  sizeBytes: number;
  caseCount: number;
  isCurrent: boolean;
  uploadedAt: string;
  uploadedByUserId: number;
};

/** 上传响应内联 warnings；warnings 不持久化，GET authoring 里没有这一层。 */
export type UploadedTestcaseSet = AuthoringTestcaseSet & { warnings: TestcaseFinding[] };

export type ProblemCheck = {
  problemId: number;
  testcaseSetId?: number;
  summary: {
    caseCount: number;
    findingCount: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
    storageReadable: boolean;
    zipReadable: boolean;
    valid: boolean;
  };
  findings: TestcaseFinding[];
};

export type AuthoringStepKey = "create" | "statement" | "testcase" | "review";
export type AuthoringStepStatus = "done" | "todo";

export type ProblemAuthoringStep = {
  key: AuthoringStepKey;
  status: AuthoringStepStatus;
};

export type ProblemAuthoringFlow = {
  /** 第一个 todo 步；全部完成时为空串。 */
  currentStep: AuthoringStepKey | "";
  /** todo 步的数量。 */
  remaining: number;
  steps: ProblemAuthoringStep[];
};

export type ProblemAuthoringBlocker = {
  code: string;
  message: string;
  step?: AuthoringStepKey;
};

export type ProblemAuthoringState = {
  problem: AuthoringProblem;
  statement?: AuthoringStatement;
  testcaseSet?: AuthoringTestcaseSet;
  flow: ProblemAuthoringFlow;
  publishable: boolean;
  blockers: ProblemAuthoringBlocker[];
};

export type ContestStatus = "scheduled" | "running" | "frozen" | "ended" | "draft";

export type ContestSummary = {
  id: number;
  ownerUserId: number;
  title: string;
  status: ContestStatus;
  startsAt: string;
  endsAt: string;
  freezeAt: string;
  registered: boolean;
  currentUserRoles: ContestRole[];
  currentUserPermissions: Permission[];
  visibility: ContestVisibility;
  problems: Array<{ problemId: number; label: string; displayOrder: number; title: string }>;
};

export type ContestRegistrationInput = {
  displayName: string;
  inviteCode?: string;
};

export type ContestRegistration = {
  contestId: number;
  userId: number;
  displayName: string;
  registeredAt: string;
};

/** 后台竞赛列表保留发布状态与可见性；选手端 ContestSummary 把它们折算成进行时态。 */
export type AdminContestStatus = "draft" | "published" | "running" | "ended";
export type ContestVisibility = "public" | "private";

export type AdminContest = {
  id: number;
  ownerUserId: number;
  title: string;
  status: AdminContestStatus;
  visibility: ContestVisibility;
  startsAt: string;
  endsAt: string;
  freezeAt: string;
  problems: Array<{ problemId: number; label: string; displayOrder: number; title: string }>;
  createdAt: string;
  updatedAt: string;
};

export type AdminContestInput = {
  title: string;
  description?: string;
  visibility: ContestVisibility;
  status: "draft" | "published";
  startAt: string;
  endAt: string;
  freezeAt: string;
  inviteCode?: string;
  problems?: Array<{ problemId: number; label: string }>;
};

export type AdminContestUpdate = Partial<AdminContestInput>;

export type AdminContestFilter = {
  keyword?: string;
  status?: AdminContestStatus;
  page?: number;
  pageSize?: number;
};

export type JudgeStatus =
  | "queued"
  | "frozen"
  | "running"
  | "accepted"
  | "wrong_answer"
  | "runtime_error"
  | "compile_error"
  | "time_limit"
  | "memory_limit"
  | "output_limit"
  | "canceled"
  | "system_error";

export type CreateSubmissionInput = {
  problemId: number;
  contestId?: number;
  languageId: number;
  sourceCode: string;
};

export type SubmissionSummary = {
  id: number;
  problemId: number;
  problemTitle: string;
  contestTitle?: string;
  contestId?: number;
  status: JudgeStatus;
  timeMs?: number;
  memoryKb?: number;
  errorMessage?: string;
  visibility?: "visible" | "frozen";
  result?: SubmissionResult;
  cases?: SubmissionCase[];
  adminDiagnostics?: SubmissionAdminDiagnostics;
  submittedAt: string;
};

export type SubmissionResult = {
  attemptId: number;
  status: JudgeStatus;
  timeMs?: number;
  memoryKb?: number;
  firstFailedCaseIndex?: number;
  compileOutput?: string;
  updatedAt: string;
};

export type SubmissionCase = {
  caseIndex: number;
  status: JudgeStatus;
  timeMs: number;
  memoryKb?: number;
  checkerMessage?: string;
};

/** 提交源码。仅本人、全局管理员、以及本场比赛的 owner/judge 可读。 */
export type SubmissionSource = {
  sourceCode: string;
  languageId: number;
};

export type SubmissionAdminDiagnostics = {
  attemptId: number;
  status: JudgeStatus;
  languageRuntime?: string;
  traceId?: string;
  compileOutput?: string;
  errorMessage?: string;
  dispatchedAt?: string;
  finishedAt?: string;
};

export type CreateRunInput = {
  /**
   * 省略即为自由运行（练习场）：不绑定任何题目，服务端也不做题目校验。
   * `JSON.stringify` 会丢掉值为 `undefined` 的键，所以省略它时请求体里
   * 真的不会有 `problem_id`——这条行为有测试盯着，别改成显式构造 body。
   */
  problemId?: number;
  languageId: number;
  sourceCode: string;
  stdin?: string;
};

export type RunResult = {
  stdout?: string;
  stderr?: string;
  compileOutput?: string;
  errorMessage?: string;
  timeMs?: number;
  memoryKb?: number;
};

export type RunSummary = RunResult & {
  id: number;
  /** 自由运行（练习场）时为 undefined。 */
  problemId?: number;
  languageId: number;
  status: JudgeStatus;
  createdAt: string;
  finishedAt?: string;
};

/** 站级聚合：题目数（公开已发布）、提交数、语言数（已启用）。 */
export type SiteFacts = {
  problems: number;
  submissions: number;
  languages: number;
};

export type JudgeLanguage = {
  id: number;
  slug: string;
  name: string;
  timeLimitMs: number;
  memoryLimitKb: number;
  enabled: boolean;
};

export type AdminLanguageUpdateInput = {
  enabled?: boolean;
  timeLimitMs?: number;
  memoryLimitKb?: number;
};

/**
 * 后台题目列表的筛选条件。`owner` 是作者用户名的模糊匹配（对应后端 `owner`
 * 参数），而不是用户 ID：题目管理页因此不依赖 `user.manage` 的用户搜索。
 */
export type AdminProblemFilter = {
  keyword?: string;
  status?: ProblemPublicationStatus;
  owner?: string;
  visibility?: ProblemVisibility;
  tagId?: number;
  page?: number;
  pageSize?: number;
};

export type ReviewDecision = "approve" | "request_changes";

export type ProblemReviewEvent = {
  id: number;
  problemId: number;
  actorUserId: number;
  fromStatus: ProblemPublicationStatus;
  toStatus: ProblemPublicationStatus;
  decision: "submit" | "approve" | "request_changes";
  comment?: string;
  createdAt: string;
};

export type RejudgeBatchStatus = "queued" | "running" | "completed" | "failed" | "canceled";

export type RejudgeBatch = {
  id: number;
  problemId?: number;
  contestId?: number;
  requestedByUserId: number;
  requestReason: string;
  requestedAt: string;
  canceledByUserId?: number;
  cancelReason?: string;
  canceledAt?: string;
  status: RejudgeBatchStatus;
  totalCount: number;
  completedCount: number;
  failedCount: number;
  canceledCount: number;
  finishedAt?: string;
};

export type RejudgeBatchItem = {
  attemptId: number;
  batchId: number;
  submissionId: number;
  status: RejudgeBatchStatus;
  createdAt: string;
  dispatchedAt?: string;
  finishedAt?: string;
  updatedAt: string;
};

export type RejudgeBatchDetail = {
  batch: RejudgeBatch;
  items: RejudgeBatchItem[];
};

export type ContestRoleList = {
  assignments: ContestRoleAssignment[];
  availableRoles: Array<{ code: string; displayName: string }>;
};

export type ContestRoleAssignment = {
  id: number;
  contestId: number;
  userId: number;
  username?: string;
  role: ContestRole;
  grantedBy?: number;
  grantedAt: string;
};

export type GlobalRoleAssignment = {
  id: number;
  userId: number;
  role: GlobalRole;
  grantedBy?: number;
  grantedAt: string;
};

/** `global` permissions may only be held by global roles, `contest` ones by contest roles. */
export type PermissionScope = "global" | "contest";

/** One row of the server-exported permission directory. */
export type PermissionCatalogEntry = {
  code: Permission;
  scope: PermissionScope;
  /** false = admin/root only; the matrix cannot hand it to a scoped role. */
  delegable: boolean;
  consumer: string;
};

/** One role column of the permission matrix. */
export type RolePermissionEntry = {
  id: number;
  displayName: string;
  isSystem: boolean;
  code: Role;
  scope: PermissionScope;
  /** Locked roles cannot be edited. */
  locked: boolean;
  permissions: Permission[];
};

export type RolePermissionMatrix = {
  permissions: PermissionCatalogEntry[];
  roles: RolePermissionEntry[];
};

export type UpdateRolePermissionsInput = {
  permissions: Permission[];
  reason: string;
};

export type AdminUserStatus = "active" | "disabled" | "deleted";

export type AdminUser = {
  id: number;
  email: string;
  handle: string;
  bio: string;
  status: AdminUserStatus;
  roles: GlobalRole[];
  createdAt: string;
  updatedAt: string;
};

export type AuditAction =
  | "user.role.granted"
  | "user.role.revoked"
  | "user.disabled"
  | "user.enabled"
  | "user.deleted"
  | "user.updated"
  | "user.restored"
  | "language.enabled"
  | "language.disabled"
  | "problem.archived"
  | "problem.restored"
  | "contest.archived"
  | "contest.role.granted"
  | "contest.role.revoked"
  | "role.permissions.updated";

export type AuditObjectType = "user" | "language" | "problem" | "contest" | "role";

export type AuditEvent = {
  id: number;
  actorUserId?: number;
  actorUsername?: string;
  action: AuditAction;
  objectType: AuditObjectType;
  objectId: number;
  reason?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export type AuditEventFilter = {
  objectType?: AuditObjectType;
  objectId?: number;
  actorId?: number;
  action?: AuditAction;
  page?: number;
  pageSize?: number;
};

export type CurrentUser = {
  id: number;
  handle: string;
  displayName: string;
  roles: Role[];
  permissions: Permission[];
};

export type PageResult<T> = {
  items: T[];
  total: number;
};

export type AvailableRole = { code: string; displayName: string };
export type AdminUserPage = PageResult<AdminUser> & { availableRoles: AvailableRole[] };
export type PageFilter = { page?: number; pageSize?: number };
export type SubmissionFilter = PageFilter & { contestId?: number; userId?: number };

export type ApiClient = {
  auth: {
    login: (input: { email: string; password: string }) => Promise<AuthSession>;
    register: (input: { email: string; username: string; password: string }) => Promise<AuthSession>;
    me: () => Promise<CurrentUser | null>;
  };
  problems: {
    list: (filter?: ProblemFilter) => Promise<PageResult<ProblemSummary>>;
    get: (id: number, contestId?: number) => Promise<ProblemDetail>;
    listMine: (filter?: Pick<ProblemFilter, "page" | "pageSize">) => Promise<PageResult<AuthoringProblem>>;
    create: (input: ProblemCreateInput) => Promise<AuthoringProblem>;
    update: (id: number, input: ProblemUpdateInput) => Promise<AuthoringProblem>;
    saveStatement: (id: number, input: ProblemStatementInput) => Promise<AuthoringStatement>;
    uploadTestcases: (id: number, input: { archive: File }) => Promise<UploadedTestcaseSet>;
    getAuthoringState: (id: number) => Promise<ProblemAuthoringState>;
    runCheck: (id: number) => Promise<ProblemCheck>;
    submitReview: (id: number) => Promise<AuthoringProblem>;
    reviewQueue: () => Promise<PageResult<AuthoringProblem>>;
    decideReview: (id: number, input: { decision: ReviewDecision; comment?: string }) => Promise<AuthoringProblem>;
    reviewEvents: (id: number) => Promise<ProblemReviewEvent[]>;
  };
  submissions: {
    list: (filter?: SubmissionFilter) => Promise<PageResult<SubmissionSummary>>;
    get: (id: number) => Promise<SubmissionSummary>;
    source: (id: number) => Promise<SubmissionSource>;
    create: (input: CreateSubmissionInput) => Promise<SubmissionSummary>;
  };
  runs: {
    create: (input: CreateRunInput) => Promise<RunSummary>;
    get: (id: number) => Promise<RunSummary>;
  };
  contests: {
    list: (filter?: PageFilter) => Promise<PageResult<ContestSummary>>;
    get: (id: number) => Promise<ContestSummary>;
    register: (id: number, input: ContestRegistrationInput) => Promise<ContestRegistration>;
    cancelRegistration: (id: number) => Promise<void>;
    scoreboard: (id: number) => Promise<ScoreboardModel>;
    listRoles: (id: number) => Promise<ContestRoleList>;
    grantRole: (id: number, input: { userId: number; role: ContestRole; reason: string }) => Promise<ContestRoleAssignment>;
    revokeRole: (id: number, input: { userId: number; role: ContestRole; reason: string }) => Promise<void>;
  };
  languages: {
    list: () => Promise<PageResult<JudgeLanguage>>;
  };
  stats: {
    /** 站级聚合（首页三数），后端 Redis 缓存 + 写路径刷新。 */
    site: () => Promise<SiteFacts>;
  };
  rejudge: {
    list: (filter?: { problemId?: number; contestId?: number; status?: RejudgeBatchStatus }) => Promise<PageResult<RejudgeBatch>>;
    create: (input: { problemId?: number; contestId?: number; reason: string }) => Promise<RejudgeBatch>;
    get: (id: number) => Promise<RejudgeBatchDetail>;
    cancel: (id: number, input: { reason: string }) => Promise<RejudgeBatch>;
  };
  admin: {
    listUsers: (filter?: { keyword?: string; status?: AdminUserStatus; page?: number; pageSize?: number }) => Promise<AdminUserPage>;
    updateUser: (id: number, input: { username?: string; bio?: string | null; status?: AdminUserStatus }) => Promise<AdminUser>;
    grantRole: (id: number, input: { role: GlobalRole; reason: string }) => Promise<GlobalRoleAssignment>;
    revokeRole: (id: number, input: { role: GlobalRole; reason: string }) => Promise<void>;
    languages: {
      list: (filter?: { enabled?: boolean; page?: number; pageSize?: number }) => Promise<PageResult<JudgeLanguage>>;
      update: (id: number, input: AdminLanguageUpdateInput) => Promise<JudgeLanguage>;
    };
    problems: {
      list: (filter?: AdminProblemFilter) => Promise<PageResult<AuthoringProblem>>;
      archive: (id: number) => Promise<void>;
      restore: (id: number) => Promise<AuthoringProblem>;
    };
    contests: {
      list: (filter?: AdminContestFilter) => Promise<PageResult<AdminContest>>;
      create: (input: AdminContestInput) => Promise<AdminContest>;
      update: (id: number, input: AdminContestUpdate) => Promise<AdminContest>;
      archive: (id: number) => Promise<void>;
    };
    audit: {
      list: (filter?: AuditEventFilter) => Promise<PageResult<AuditEvent>>;
    };
    rolePermissions: () => Promise<RolePermissionMatrix>;
    updateRolePermissions: (role: Role, input: UpdateRolePermissionsInput) => Promise<RolePermissionEntry>;
  };
};
