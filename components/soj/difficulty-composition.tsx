import type { ProblemDifficulty, ProblemSummary } from "@/lib/api/types";
import { problemDifficultyLabelKey } from "@/lib/domain/problem";
import type { Translator } from "@/lib/i18n/translate";
import { cn } from "@/lib/ui/cn";

export const difficultyOrder: ProblemDifficulty[] = ["easy", "medium", "hard"];

export const difficultyLevel: Record<ProblemDifficulty, 1 | 2 | 3> = {
  easy: 1,
  medium: 2,
  hard: 3,
};

export const difficultyFill: Record<ProblemDifficulty, string> = {
  easy: "bg-soj-success",
  medium: "bg-soj-warning",
  hard: "bg-soj-danger",
};

const difficultyTone = {
  easy: "text-soj-success",
  medium: "text-soj-warning",
  hard: "text-soj-danger",
};

export function DifficultyScale({ difficulty, className }: { difficulty: ProblemDifficulty; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex items-end gap-0.5", className)}>
      {["h-1.5", "h-2.5", "h-3.5"].map((height, segment) => (
        <span
          key={height}
          className={cn(
            "w-[3px] rounded-full",
            height,
            segment < difficultyLevel[difficulty] ? difficultyFill[difficulty] : "bg-soj-line-strong/60",
          )}
        />
      ))}
    </span>
  );
}

export function DifficultyLabel({
  difficulty,
  t,
  className,
}: {
  difficulty: ProblemDifficulty;
  t: Translator;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[13px] font-medium", difficultyTone[difficulty], className)}>
      <DifficultyScale difficulty={difficulty} />
      {t(problemDifficultyLabelKey[difficulty])}
    </span>
  );
}

export type DifficultyCount = {
  difficulty: ProblemDifficulty;
  count: number;
};

export function tallyDifficulty(problems: Pick<ProblemSummary, "difficulty">[]): DifficultyCount[] {
  return difficultyOrder.map((difficulty) => ({
    difficulty,
    count: problems.filter((problem) => problem.difficulty === difficulty).length,
  }));
}

/**
 * 堆叠条本体。
 *
 * 当某一档为 0 时不渲染该段——0 宽度的段会留下亚像素级的亮线，
 * 在深色底上看起来像一条脏线。
 */
export function DifficultyBar({ counts, className }: { counts: DifficultyCount[]; className?: string }) {
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return null;

  return (
    <div
      aria-hidden
      className={cn("flex h-1.5 w-full overflow-hidden rounded-full bg-soj-bg/75", className)}
    >
      {counts.map((item, index) =>
        item.count > 0 ? (
          <span
            key={item.difficulty}
            className={cn("soj-grow-x h-full", difficultyFill[item.difficulty])}
            style={{
              width: `${(item.count / total) * 100}%`,
              ["--grow-delay" as string]: `${index * 90}ms`,
            }}
          />
        ) : null,
      )}
    </div>
  );
}

/**
 * 图例：刻度 + 词条 + 计数。
 *
 * 图例里的色块也换成刻度——否则读者要先把「银色深浅」翻译成档位，
 * 再回到条上找对应段。用刻度做图例，条与图例之间是同一套标记，
 * 不存在翻译步骤（这也是它比色块更该出现在这里的原因）。
 */
export function DifficultyLegend({
  counts,
  t,
  className,
}: {
  counts: DifficultyCount[];
  t: Translator;
  className?: string;
}) {
  const total = counts.reduce((sum, item) => sum + item.count, 0);

  return (
    <dl className={cn("flex flex-wrap items-center gap-x-5 gap-y-2", className)}>
      {counts.map((item) => (
        <div key={item.difficulty} className="flex items-center gap-2">
          <DifficultyScale difficulty={item.difficulty} />
          <dt className="text-xs text-soj-muted">{t(problemDifficultyLabelKey[item.difficulty])}</dt>
          <dd className="font-mono text-xs tabular-nums text-soj-text">{item.count}</dd>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <dt className="font-mono text-xs uppercase tracking-[0.16em] text-soj-muted">Σ</dt>
        <dd className="font-mono text-xs tabular-nums text-soj-muted">{total}</dd>
      </div>
    </dl>
  );
}
