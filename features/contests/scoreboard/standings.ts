import type { ContestSummary } from "@/lib/api/types";
import type { RankedScoreboardRow, ScoreboardModel, ScoreboardProblemCell } from "@/lib/domain/scoreboard";
import type { Translator } from "@/lib/i18n/translate";

export type Participant = RankedScoreboardRow & { cells: ReadonlyMap<number, ScoreboardProblemCell> };
export type ProblemColumn = { problemId: number; label: string; title?: string; solved: number };

// Never re-rank a filtered or frozen board. A missing cell must not shift the next result left.
export function readStandings(board: ScoreboardModel, contest: ContestSummary) {
  const fallback = new Map<number, { problemId: number; label: string; title?: string }>();
  const solved = new Map<number, number>();
  const rows: Participant[] = board.rows.map((row) => {
    const cells = new Map(row.problems.map((cell) => [cell.problemId, cell]));
    for (const cell of cells.values()) {
      if (!board.problems && !fallback.has(cell.problemId)) fallback.set(cell.problemId, cell);
      if (cell.status === "accepted") solved.set(cell.problemId, (solved.get(cell.problemId) ?? 0) + 1);
    }
    return { ...row, cells };
  });
  const schema = board.problems ?? (fallback.size ? Array.from(fallback.values()) : contest.problems);
  const columns: ProblemColumn[] = schema.map(({ problemId, label, title }) => ({
    problemId,
    label,
    title: title ?? contest.problems.find((problem) => problem.problemId === problemId)?.title,
    solved: solved.get(problemId) ?? 0,
  }));
  return { rows, columns };
}

export function resultLabel(cell: ScoreboardProblemCell | undefined, t: Translator) {
  if (!cell || cell.status === "none") return "—";
  if (cell.status === "accepted") return cell.penalty == null ? "AC" : `AC ${cell.penalty}`;
  if (cell.status === "frozen") {
    const label = t("contests.scoreboard.hidden");
    return cell.frozenAttempts ? `${label} ${cell.frozenAttempts}` : label;
  }
  const label = t("contests.scoreboard.attempted");
  return cell.attempts ? `${label} ${cell.attempts}` : label;
}

export type Pair = [string | undefined, string | undefined];

export function comparisonPair(rows: Participant[], ids: Pair) {
  const a = rows.find(({ id }) => id === ids[0]);
  const b = rows.find(({ id }) => id === ids[1]);
  const left = a ?? rows.find(({ id }) => id !== b?.id) ?? b;
  const right = b && b.id !== left?.id ? b : rows.find(({ id }) => id !== left?.id);
  return [left, right] as const;
}
