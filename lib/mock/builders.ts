import { ApiError } from "@/lib/api/errors";
import type { ContestSummary, ProblemDetail, SubmissionSummary } from "@/lib/api/types";
import type { AcmScoreboardRow } from "@/lib/domain/scoreboard";

/**
 * 比赛时间按「整点」锚定到当前时刻。
 *
 * 固定写死日期的 mock 数据会随时间腐坏：一个标注「运行中」的比赛，
 * 其窗口却是两个月前，界面上就会出现「进度条 100% + 状态运行中」这种自相矛盾的画面。
 * 按小时取整（而不是直接 Date.now()）是为了让服务端与客户端算出同一组时间，
 * 避免渲染出不同的日期文本而触发水合告警。
 */
function hourAnchor() {
  return Math.floor(Date.now() / 3_600_000) * 3_600_000;
}

/** 相对当前整点的偏移时刻，供夹具组装时间窗口。 */
export function hoursFromNow(hours: number) {
  return new Date(hourAnchor() + hours * 3_600_000).toISOString();
}

/**
 * 分钟粒度的相对时刻。
 *
 * 提交记录必须彼此错开：全表共用同一个 `hoursFromNow(-1)` 会让「提交时间」这一列
 * 变成 8 个完全相同的 ":00"，读者一眼就知道这页是编出来的——
 * 而这个破绽比任何配色问题都更容易被看穿。
 * 整点锚点保证服务端与客户端算出同一串分钟值，不会触发水合告警。
 */
export function minutesFromNow(minutes: number) {
  return new Date(hourAnchor() + minutes * 60_000).toISOString();
}

const tagCatalog = new Map<string, { id: number; name: string }>();

export function mockTags(names: string[]) {
  const keys = new Set<string>();
  const normalized = names.map((raw) => {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!name) throw new ApiError("Tag name is required.", "tag.name_required", 400);
    if (name.includes("\0") || Array.from(name).length > 64) throw new ApiError("Invalid tag name.", "tag.name_invalid", 400);
    if (keys.has(key)) throw new ApiError("Duplicate tag name.", "tag.duplicate", 400);
    keys.add(key);
    return { name, key };
  });
  return normalized.map(({ name, key }) => {
    if (!tagCatalog.has(key)) tagCatalog.set(key, { id: tagCatalog.size + 1, name });
    return tagCatalog.get(key)!;
  });
}

export function buildProblem(overrides: Partial<ProblemDetail> = {}): ProblemDetail {
  const id = overrides.id ?? 1;
  const title = overrides.title ?? `Shortest Path ${id}`;
  return {
    id,
    title,
    difficulty: "medium",
    tags: mockTags(["graphs", "shortest-path"]),
    status: "todo",
    acceptedCount: 184 + id,
    submissionCount: 421 + id * 3,
    content:
      "在带权有向图中，求两个结点之间的最小代价路径。若 $u \\to v$ 的边权为 $w$，代价即路径上边权之和。\n\n## Input\n\n第一行两个整数 $n$ 和 $m$。接下来 $m$ 行，每行一条带权有向边。\n\n## Output\n\n输出从源点到目标点的最小代价。若不可达，输出 `-1`；数据保证 $1 \\le w \\le 10^9$。\n\n## Constraints\n\n- $1 \\le n \\le 200000$\n- $1 \\le m \\le 400000$",
    samples: [
      { input: "4 4\n1 2 5\n2 4 7\n1 3 2\n3 4 4", output: "6" },
      { input: "3 2\n1 2 10\n2 3 5", output: "15" },
    ],
    timeLimitMs: 1000,
    memoryLimitKb: 262144,
    ...overrides,
  };
}

export function buildContest(overrides: Partial<ContestSummary> = {}): ContestSummary {
  const anchor = hourAnchor();
  const at = (hours: number) => new Date(anchor + hours * 3_600_000).toISOString();
  return {
    id: overrides.id ?? 1,
    ownerUserId: overrides.ownerUserId ?? 1,
    title: "Sundial Weekly Contest",
    status: "running",
    startsAt: at(-2),
    endsAt: at(3),
    freezeAt: at(1),
    registered: true,
    currentUserRoles: [],
    currentUserPermissions: [],
    visibility: "public",
    problems: [
      { problemId: 1, label: "A", displayOrder: 1, title: "Shortest Path" },
      { problemId: 2, label: "B", displayOrder: 2, title: "Cache Relay" },
      { problemId: 3, label: "C", displayOrder: 3, title: "Frozen Matrix" },
    ],
    ...overrides,
  };
}

export function buildSubmission(overrides: Partial<SubmissionSummary> = {}): SubmissionSummary {
  return {
    id: overrides.id ?? 1,
    problemId: 1,
    problemTitle: "Shortest Path",
    contestTitle: "Sundial Weekly Contest",
    contestId: 1,
    status: "running",
    submittedAt: minutesFromNow(-12),
    ...overrides,
  };
}

/**
 * 排行榜一行。
 *
 * 默认值必须**自洽**：`solved` 是下面三个单元格里 accepted 的个数，
 * `penalty` 是各题解出分钟数加罚时。
 */
export function buildAcmScoreboardRow(overrides: Partial<AcmScoreboardRow> = {}): AcmScoreboardRow {
  return {
    id: overrides.id ?? "team-1",
    handle: "lin-chen",
    solved: 1,
    penalty: 42,
    movement: 2,
    problems: [
      { problemId: 1, label: "A", status: "accepted", attempts: 1, penalty: 42 },
      { problemId: 2, label: "B", status: "attempted", attempts: 2 },
      { problemId: 3, label: "C", status: "frozen", attempts: 1 },
    ],
    ...overrides,
  };
}
