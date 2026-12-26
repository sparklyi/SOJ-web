import type { ContestRole, Permission, Role } from "@/lib/auth/permissions";

export type Envelope<T> = {
  data?: T;
  error?: BackendError | null;
  request_id?: string;
};

export type BackendError = {
  code: string;
  message: string;
  details?: unknown;
};

export type PageResponse<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type UserRole = Role;
export type UserStatus = "active" | "disabled" | "deleted";

export type UserResponse = {
  id: number;
  email: string;
  username: string;
  bio?: string | null;
  roles: UserRole[];
  permissions: Permission[];
  status: UserStatus;
  created_at: string;
  updated_at: string;
};

export type AuthResponse = {
  access_token: string;
  expires_in: number;
  user: UserResponse;
};

export type ProblemDifficulty = "easy" | "medium" | "hard";
export type ProblemVisibility = "private" | "public" | "contest_only";
export type ProblemPublicationStatus = "draft" | "in_review" | "changes_requested" | "published";

export type ProblemResponse = {
  id: number;
  title: string;
  difficulty: ProblemDifficulty;
  visibility: ProblemVisibility;
  status: ProblemPublicationStatus;
  tags: Array<{ id: number; name: string }>;
  deleted_at?: string | null;
  limits: {
    time_limit_ms: number;
    memory_limit_kb: number;
  };
  // 由后端批量投影得到，不是题目行本身的列：列表页一次请求即携带，
  // 不需要每道题再打一次 /stats。
  submission_count: number;
  accepted_count: number;
  owner_user_id: number;
  created_at: string;
  updated_at: string;
  published_at?: string | null;
};

export type ProblemStatementResponse = {
  title: string;
  content: string;
  samples: Array<{
    input: string;
    output: string;
    explanation?: string;
  }>;
  source?: string;
  problem_id: number;
};

export type ProblemStatsResponse = {
  problem_id: number;
  total_submissions: number;
  accepted_submissions: number;
  status_counts: Record<string, number>;
};

export type TestcaseFindingResponse = {
  severity: "info" | "warning" | "error";
  code: string;
  file?: string | null;
  message: string;
};

export type TestcaseSetResponse = {
  id: number;
  problem_id: number;
  checksum_sha256: string;
  size_bytes: number;
  case_count: number;
  is_current: boolean;
  uploaded_at: string;
  uploaded_by_user_id: number;
};

/**
 * 上传响应内联 warnings，与 GET authoring 的 testcase_set 同构但多一层。
 * 后端用 `warnings,omitempty`：干净的包不会带这个字段，前端必须容忍缺省。
 */
export type UploadedTestcaseSetResponse = TestcaseSetResponse & { warnings?: TestcaseFindingResponse[] };

export type ProblemCheckResponse = {
  problem_id: number;
  testcase_set_id?: number;
  summary: {
    case_count: number;
    finding_count: number;
    error_count: number;
    warning_count: number;
    info_count: number;
    storage_readable: boolean;
    zip_readable: boolean;
    valid: boolean;
  };
  findings: TestcaseFindingResponse[];
};

export type ProblemAuthoringStepResponse = {
  key: "create" | "statement" | "testcase" | "review";
  status: "done" | "todo";
};

export type ProblemAuthoringFlowResponse = {
  current_step: "create" | "statement" | "testcase" | "review" | "";
  remaining: number;
  steps: ProblemAuthoringStepResponse[];
};

export type ProblemAuthoringStateResponse = {
  problem: ProblemResponse;
  statement?: ProblemStatementResponse | null;
  testcase_set?: TestcaseSetResponse | null;
  flow: ProblemAuthoringFlowResponse;
  publishable: boolean;
  blockers: Array<{ code: string; message: string; step?: ProblemAuthoringStepResponse["key"] }>;
};

export type LanguageResponse = {
  id: number;
  slug: string;
  name: string;
  time_limit_ms: number;
  memory_limit_kb: number;
  enabled: boolean;
};

export type JudgeStatus =
  | "frozen"
  | "queued"
  | "running"
  | "accepted"
  | "wrong_answer"
  | "compile_error"
  | "runtime_error"
  | "time_limit"
  | "memory_limit"
  | "output_limit"
  | "system_error"
  | "canceled";

export type SubmissionResponse = {
  id: number;
  user_id: number;
  problem_id: number;
  contest_id?: number | null;
  language_id: number;
  status: JudgeStatus;
  time_ms?: number | null;
  memory_kb?: number | null;
  error_message?: string | null;
  submitted_at: string;
  judged_at?: string | null;
  updated_at: string;
  visibility?: "visible" | "frozen";
  result?: SubmissionResultSummary;
  cases?: SubmissionCaseSummary[];
  admin_diagnostics?: SubmissionAdminDiagnostics;
};

export type SubmissionSourceResponse = {
  source_code: string;
  language_id: number;
};

export type SubmissionResultSummary = {
  attempt_id: number;
  status: JudgeStatus;
  time_ms?: number | null;
  memory_kb?: number | null;
  first_failed_case_index?: number | null;
  compile_output?: string;
  updated_at: string;
};

export type SubmissionCaseSummary = {
  case_index: number;
  status: JudgeStatus;
  time_ms: number;
  memory_kb?: number | null;
  checker_message?: string | null;
};

export type SubmissionAdminDiagnostics = {
  attempt_id: number;
  status: JudgeStatus;
  language_runtime?: string;
  trace_id?: string;
  compile_output?: string;
  error_message?: string;
  dispatched_at?: string;
  finished_at?: string;
};

export type RunResponse = {
  id: number;
  user_id: number;
  /** 自由运行（练习场）时为 null。 */
  problem_id: number | null;
  language_id: number;
  status: JudgeStatus;
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  time_ms?: number | null;
  memory_kb?: number | null;
  error_message?: string | null;
  created_at: string;
  finished_at?: string | null;
  updated_at: string;
};

export type ContestVisibility = "public" | "private";
export type BackendContestStatus = "draft" | "published" | "running" | "ended";

export type ContestProblem = {
  problem_id: number;
  contest_id: number;
  label: string;
  display_order: number;
  title?: string;
};

export type ContestResponse = {
  id: number;
  owner_user_id: number;
  title: string;
  description?: string | null;
  visibility: ContestVisibility;
  status: BackendContestStatus;
  registered: boolean;
  current_user_roles: ContestRole[];
  current_user_permissions: Permission[];
  start_at: string;
  end_at: string;
  freeze_at: string;
  problems?: ContestProblem[] | null;
  created_at: string;
  updated_at: string;
};

export type ContestRegistrationResponse = {
  contest_id: number;
  user_id: number;
  display_name: string;
  registered_at: string;
};

export type ScoreboardResponse = {
  contest_id: number;
  view: "live" | "frozen" | "final";
  generated_at: string;
  problems: ContestProblem[];
  rows: ScoreboardRow[];
  next_cursor?: string;
};

export type ScoreboardRow = {
  rank: number;
  user_id: number;
  display_name: string;
  solved_count: number;
  penalty_minutes: number;
  cells: ScoreboardCell[];
};

export type ScoreboardCell = {
  problem_id: number;
  alias?: string;
  status: "none" | "attempted" | "accepted" | "frozen";
  attempts: number;
  frozen_attempts?: number | null;
  penalty_minutes: number;
  accepted_at?: string | null;
  last_submission_id?: number | null;
};

export type RegisterRequest = {
  email: string;
  password: string;
  username: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type SubmissionCreateRequest = {
  problem_id: number;
  language_id: number;
  source_code: string;
  contest_id?: number | null;
};

export type RunCreateRequest = {
  /** 省略即为自由运行：不绑定题目。 */
  problem_id?: number;
  language_id: number;
  source_code: string;
  stdin?: string;
};

export type ContestRegistrationRequest = {
  display_name: string;
  invite_code?: string;
};

export type ProblemReviewQueueResponse = {
  items: ProblemResponse[];
  page: number;
  page_size: number;
  total: number;
};

export type ProblemReviewDecisionRequest = {
  decision: "approve" | "request_changes";
  comment?: string;
};

export type ProblemReviewEventResponse = {
  id: number;
  problem_id: number;
  actor_user_id: number;
  from_status: ProblemPublicationStatus;
  to_status: ProblemPublicationStatus;
  decision: "submit" | "approve" | "request_changes";
  comment?: string | null;
  created_at: string;
};

export type ProblemReviewEventPageResponse = {
  items: ProblemReviewEventResponse[];
};

export type RejudgeBatchStatus = "queued" | "running" | "completed" | "failed" | "canceled";
export type RejudgeItemStatus = "queued" | "running" | "completed" | "failed" | "canceled";

export type RejudgeBatchResponse = {
  id: number;
  problem_id?: number | null;
  contest_id?: number | null;
  requested_by_user_id: number;
  request_reason: string;
  requested_at: string;
  canceled_by_user_id?: number;
  cancel_reason?: string;
  canceled_at?: string;
  status: RejudgeBatchStatus;
  total_count: number;
  completed_count: number;
  failed_count: number;
  canceled_count: number;
  finished_at?: string;
};

export type RejudgeBatchItemResponse = {
  attempt_id: number;
  batch_id: number;
  submission_id: number;
  status: RejudgeItemStatus;
  created_at: string;
  dispatched_at?: string;
  finished_at?: string;
  updated_at: string;
};

export type RejudgeBatchDetailResponse = {
  batch: RejudgeBatchResponse;
  items: RejudgeBatchItemResponse[];
};

export type RejudgeBatchPageResponse = {
  items: RejudgeBatchResponse[];
  page: number;
  page_size: number;
  total: number;
};

export type RejudgeBatchCreateRequest = {
  problem_id?: number | null;
  contest_id?: number | null;
  reason: string;
};

export type RejudgeBatchCancelRequest = {
  reason: string;
};

export type ContestRoleAssignmentResponse = {
  id: number;
  contest_id: number;
  user_id: number;
  username?: string;
  role: ContestRole;
  granted_by_user_id?: number | null;
  granted_at: string;
};

export type ContestRoleAssignmentPageResponse = {
  available_roles: Array<{ code: string; display_name: string }>;
  items: ContestRoleAssignmentResponse[];
  total: number;
};

export type RoleAssignmentResponse = {
  id: number;
  user_id: number;
  role: Role;
  granted_by_user_id?: number | null;
  granted_at: string;
};

export type UserPageResponse = {
  available_roles: Array<{ code: string; display_name: string }>;
  items: UserResponse[];
  page: number;
  page_size: number;
  total: number;
};

export type UserCursorPageResponse = {
  available_roles: Array<{ code: string; display_name: string }>;
  items: UserResponse[];
  next_cursor?: string;
};

export type AdminUserUpdateRequest = {
  username?: string;
  bio?: string | null;
  status?: UserStatus;
};

export type RoleGrantRequest = {
  role: Role;
  reason: string;
};

export type RoleRevokeRequest = {
  reason: string;
};

export type PermissionSpecResponse = {
  code: Permission;
  scope: "global" | "contest";
  delegable: boolean;
  consumer: string;
};

export type RolePermissionResponse = {
  id: number;
  display_name: string;
  is_system: boolean;
  code: Role;
  scope: "global" | "contest";
  locked: boolean;
  permissions: Permission[];
};

export type RolePermissionMatrixResponse = {
  permissions: PermissionSpecResponse[];
  roles: RolePermissionResponse[];
};

export type RolePermissionUpdateRequest = {
  permissions: Permission[];
  reason: string;
};

export type ContestRoleGrantRequest = {
  user_id: number;
  role: ContestRole;
  reason: string;
};

export type ContestRoleRevokeRequest = {
  reason: string;
};

export type ContestWriteRequest = {
  title?: string;
  description?: string | null;
  visibility?: ContestVisibility;
  status?: "draft" | "published";
  start_at?: string;
  end_at?: string;
  freeze_at?: string;
  invite_code?: string;
  problems?: Array<{ problem_id: number; label: string }>;
};

export type LanguageUpdateRequest = {
  enabled?: boolean;
  time_limit_ms?: number;
  memory_limit_kb?: number;
};

export type AuditEventResponse = {
  id: number;
  actor_user_id?: number | null;
  actor_username?: string | null;
  action: string;
  object_type: string;
  object_id: number;
  reason?: string;
  metadata?: Record<string, unknown> | null;
  created_at: string;
};

export type AuditEventPageResponse = PageResponse<AuditEventResponse>;
