import { describe, expect, it } from "vitest";
import { defaultAuthoringStep, deriveAuthoringFlow, resolveAuthoringStep, type AuthoringFlowInput } from "@/features/problems/authoring/flow";
import type { AuthoringProblem, AuthoringStatement, AuthoringTestcaseSet } from "@/lib/api/types";

describe("authoring flow", () => {
  it("marks create done and reports statement as the first todo for a fresh problem", () => {
    const flow = deriveAuthoringFlow(input());
    expect(flow.currentStep).toBe("statement");
    expect(flow.remaining).toBe(3);
    expect(flow.steps.map((step) => `${step.key}:${step.status}`)).toEqual([
      "create:done",
      "statement:todo",
      "testcase:todo",
      "review:todo",
    ]);
  });

  it("is ready to submit as soon as content and an archive exist", () => {
    const flow = deriveAuthoringFlow(input({ statement: statement(), testcaseSet: testcaseSet() }));
    expect(flow.currentStep).toBe("review");
    expect(flow.remaining).toBe(1);
    expect(resolveAuthoringStep(flow, "check")).toBe("review");
  });

  it("does not treat blank Markdown as a completed statement", () => {
    const state = input({ statement: { ...statement(), content: "  " }, testcaseSet: testcaseSet() });
    expect(deriveAuthoringFlow(state).currentStep).toBe("statement");
  });

  it("marks review done for in_review and published only", () => {
    expect(deriveAuthoringFlow(input({ problem: problem({ publicationStatus: "in_review" }) })).steps.find((step) => step.key === "review")?.status).toBe("done");
    expect(deriveAuthoringFlow(input({ problem: problem({ publicationStatus: "changes_requested" }) })).steps.find((step) => step.key === "review")?.status).toBe("todo");
  });

  it("returns an empty current step when everything is done", () => {
    const state = input({
      problem: problem({ publicationStatus: "published" }),
      statement: statement(),
      testcaseSet: testcaseSet(),
    });
    const flow = deriveAuthoringFlow(state);
    expect(flow.currentStep).toBe("");
    expect(flow.remaining).toBe(0);
  });

  it("resolves the requested deep-linked step, falling back to the flow", () => {
    const flow = deriveAuthoringFlow(input({ statement: statement() }));
    expect(defaultAuthoringStep(flow)).toBe("testcase");
    expect(defaultAuthoringStep(deriveAuthoringFlow(input()))).toBe("statement");
    // 全部完成时缺省落在 review。
    expect(defaultAuthoringStep({ currentStep: "", remaining: 0, steps: [] })).toBe("review");
    expect(resolveAuthoringStep(flow, "review")).toBe("review");
    expect(resolveAuthoringStep(flow, "bogus")).toBe("testcase");
    // 编辑态没有建题操作，`create` 深链归一到题面。
    expect(resolveAuthoringStep(flow, "create")).toBe("statement");
  });
});

function input(overrides: Partial<AuthoringFlowInput> = {}): AuthoringFlowInput {
  return {
    problem: overrides.problem ?? problem(),
    statement: overrides.statement,
    testcaseSet: overrides.testcaseSet,
  };
}

function problem(overrides: Partial<AuthoringProblem> = {}): AuthoringProblem {
  return {
    id: 1,
    title: "Two Sum",
    difficulty: "easy",
    visibility: "private",
    publicationStatus: "draft",
    tags: [],
    timeLimitMs: 1000,
    memoryLimitKb: 262144,
    ownerUserId: 7,
    createdAt: "2026-07-01T00:00:00Z",
    updatedAt: "2026-07-01T00:00:00Z",
    ...overrides,
  };
}

function statement(): AuthoringStatement {
  return { problemId: 1, title: "Two Sum", content: "d", samples: [], source: "" };
}

function testcaseSet(): AuthoringTestcaseSet {
  return { id: 9, problemId: 1, checksumSha256: "abc", sizeBytes: 10, caseCount: 2, isCurrent: true, uploadedByUserId: 7, uploadedAt: "2026-07-01T00:00:00Z" };
}
