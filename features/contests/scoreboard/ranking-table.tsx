import { LocalizedLink } from "@/components/i18n/localized-link";
import { Star } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { RankMovement } from "@/components/soj/rank-movement";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { type Participant, type ProblemColumn, resultLabel } from "./standings";
import styles from "./standings.module.css";

type RankingTableProps = {
  rows: Participant[];
  watched: Set<string>;
  columns: ProblemColumn[];
  contestId: number;
  canOpen: boolean;
  movement: boolean;
  activeId?: string;
  onSelect: (row: Participant) => void;
  onFollow: (id: string) => void;
};

export function RankingTable({
  rows,
  watched,
  columns,
  contestId,
  canOpen,
  movement,
  activeId,
  onSelect,
  onFollow,
}: RankingTableProps) {
  const { t } = useI18n();
  return (
    <div className={styles.scroll}>
      <Table aria-label={t("contests.scoreboard.title")} className={styles.table}>
        <TableHead sticky>
          <tr>
            <TableHeaderCell>{t("scoreboard.rank")}</TableHeaderCell>
            <TableHeaderCell>{t("scoreboard.handle")}</TableHeaderCell>
            {movement && (
              <TableHeaderCell>
                <span className="max-sm:sr-only">{t("contests.scoreboard.rankMovement")}</span>
                <span className="sm:hidden" aria-hidden>↕</span>
              </TableHeaderCell>
            )}
            <TableHeaderCell>{t("scoreboard.solved")}</TableHeaderCell>
            <TableHeaderCell>{t("scoreboard.penalty")}</TableHeaderCell>
            {columns.map((problem) => (
              <TableHeaderCell key={problem.problemId}>
                {canOpen ? (
                  <LocalizedLink
                    href={`/contests/${contestId}/problems/${problem.problemId}`}
                    className="font-mono font-semibold text-soj-accent hover:underline"
                    title={problem.title}
                  >
                    {problem.label}
                  </LocalizedLink>
                ) : (
                  <span className="font-mono">{problem.label}</span>
                )}
              </TableHeaderCell>
            ))}
          </tr>
        </TableHead>
        <tbody>
          {rows.map((row) => {
            const following = watched.has(row.id);
            const followLabel = t(following ? "contests.standings.unwatch" : "contests.standings.watch", {
              name: row.handle,
            });
            return (
              <TableRow key={row.id} data-selected={row.id === activeId}>
                <TableCell>
                  <span className={styles.rank} data-first={row.rank === 1}>
                    {row.rank}
                  </span>
                </TableCell>
                <TableCell>
                  <div className={styles.handle}>
                    <button
                      type="button"
                      onClick={() => onFollow(row.id)}
                      aria-label={followLabel}
                      title={followLabel}
                      aria-pressed={following}
                    >
                      <Star size={16} />
                    </button>
                    <button
                      type="button"
                      aria-pressed={row.id === activeId}
                      onClick={() => onSelect(row)}
                      aria-label={t("contests.standings.compareWith", { name: row.handle })}
                      title={row.handle}
                    >
                      {row.handle}
                    </button>
                  </div>
                </TableCell>
                {movement && <TableCell>{row.movement == null ? "—" : <RankMovement delta={row.movement} />}</TableCell>}
                <TableCell>
                  <strong className="font-display text-base font-semibold">{row.solved}</strong>
                </TableCell>
                <TableCell className="font-mono">{row.penalty}</TableCell>
                {columns.map(({ problemId }) => {
                  const cell = row.cells.get(problemId);
                  return (
                    <TableCell key={problemId}>
                      <span
                        className={styles.result}
                        data-result={cell?.status}
                        title={
                          cell?.status === "accepted" && cell.attempts != null
                            ? t("contests.standings.attempts", { count: cell.attempts })
                            : undefined
                        }
                      >
                        {resultLabel(cell, t)}
                      </span>
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </tbody>
      </Table>
    </div>
  );
}
