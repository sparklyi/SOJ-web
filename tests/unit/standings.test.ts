import { describe, expect, it } from "vitest";
import { comparisonPair, readStandings, resultLabel } from "@/features/contests/scoreboard/standings";
import type { ScoreboardModel } from "@/lib/domain/scoreboard";
import { createTranslator } from "@/lib/i18n/translate";
import { buildContest } from "@/lib/mock/builders";

const contest = buildContest();
const board: ScoreboardModel = {
  problems: contest.problems,
  rows: [
    {
      id: "a",
      rank: 1,
      handle: "Same",
      solved: 1,
      penalty: 90,
      problems: [
        { problemId: 3, label: "C", status: "accepted", penalty: 90 },
        { problemId: 1, label: "A", status: "frozen", attempts: 4, frozenAttempts: 2, penalty: 100 },
      ],
    },
    {
      id: "b",
      rank: 1,
      handle: "Same",
      solved: 1,
      penalty: 90,
      problems: [{ problemId: 1, label: "A", status: "accepted", penalty: 90 }],
    },
    { id: "c", rank: 3, handle: "Third", solved: 0, penalty: 0, problems: [] },
  ],
};

describe("scoreboard display", () => {
  it("joins sparse cells by problem and counts only visible accepted results", () => {
    const { rows, columns } = readStandings(board, contest);
    expect(columns.map(({ label, solved }) => [label, solved])).toEqual([
      ["A", 1],
      ["B", 0],
      ["C", 1],
    ]);
    const t = createTranslator("en");
    expect(resultLabel(rows[0].cells.get(1), t)).toBe("Frozen 2");
    expect(resultLabel(rows[0].cells.get(2), t)).toBe("—");
    expect(resultLabel(rows[0].cells.get(3), t)).toBe("AC 90");
    expect(rows.map(({ rank }) => rank)).toEqual([1, 1, 3]);
  });

  it("keeps an opponent by ID after a change in order or display name", () => {
    const { rows } = readStandings(board, contest);
    const reordered = [rows[2], { ...rows[1], handle: "New" }, rows[0]];
    const pair = comparisonPair(reordered, ["b", "a"]);
    expect(pair.map((player) => player?.handle)).toEqual(["New", "Same"]);
    expect(comparisonPair(reordered, ["missing", "c"]).map((player) => player?.id)).toEqual(["b", "c"]);
  });

  it("does not manufacture opponents on an empty or single-person board", () => {
    const { rows } = readStandings(board, contest);
    expect(comparisonPair([], ["a", "b"])).toEqual([undefined, undefined]);
    expect(comparisonPair([rows[1]], ["a", "b"])).toEqual([rows[1], undefined]);
  });
});
