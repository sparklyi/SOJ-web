import type {
  AuthoringProblem,
  AuthoringStatement,
  AuthoringStepKey,
  AuthoringTestcaseSet,
  ProblemAuthoringFlow,
  ProblemAuthoringStep,
} from "@/lib/api/types";
import type { MessageKey } from "@/lib/i18n/messages";

/** 四步的固定顺序，stepper 与兜底 flow 都以此为准。 */
export const AUTHORING_STEP_KEYS: AuthoringStepKey[] = ["create", "statement", "testcase", "review"];

export const authoringStepLabelKeys: Record<AuthoringStepKey, MessageKey> = {
  create: "authoring.step.create",
  statement: "authoring.step.statement",
  testcase: "authoring.step.testcase",
  review: "authoring.step.review",
};

/** 兜底推断只需要这几个就绪字段，正是后端 `authoring_flow.go` 的输入。 */
export type AuthoringFlowInput = {
  problem: AuthoringProblem;
  statement?: AuthoringStatement;
  testcaseSet?: AuthoringTestcaseSet;
};

/**
 * 复刻后端四步规则的前端兜底。
 *
 * 正常路径下 `state.flow` 由后端计算，前端只做展示；mock 适配器没有后端，
 * 用这份纯函数生成同构的 flow，两边规则因此不会各说各话。
 */
export function deriveAuthoringFlow(state: AuthoringFlowInput): ProblemAuthoringFlow {
  const steps: ProblemAuthoringStep[] = AUTHORING_STEP_KEYS.map((key) => ({ key, status: stepStatus(state, key) }));
  const firstTodo = steps.find((step) => step.status === "todo");
  return {
    currentStep: firstTodo ? firstTodo.key : "",
    remaining: steps.filter((step) => step.status === "todo").length,
    steps,
  };
}

function stepStatus(state: AuthoringFlowInput, key: AuthoringStepKey): "done" | "todo" {
  switch (key) {
    case "create":
      // 能读到 authoring state 就说明题目已经存在。
      return "done";
    case "statement":
      return state.statement?.content.trim() ? "done" : "todo";
    case "testcase":
      return state.testcaseSet ? "done" : "todo";
    case "review":
      return state.problem.publicationStatus === "in_review" || state.problem.publicationStatus === "published" ? "done" : "todo";
  }
}

export function isAuthoringStepKey(value: string | undefined | null): value is AuthoringStepKey {
  return value != null && (AUTHORING_STEP_KEYS as string[]).includes(value);
}

/** 缺省步骤：用后端 flow 的 current_step；create 指向 statement，全 done 指向 review。 */
export function defaultAuthoringStep(flow: ProblemAuthoringFlow): AuthoringStepKey {
  if (isAuthoringStepKey(flow.currentStep)) {
    return flow.currentStep === "create" ? "statement" : flow.currentStep;
  }
  return "review";
}

/**
 * 深链里的 `?step=` 优先；非法或缺省时回落到 flow。
 *
 * 建题步只在 `/manage/problems/new` 有意义，编辑态的 stepper 点击或手写
 * `?step=create` 会指向一个没有任何操作的空白面板，因此统一归一到题面步。
 */
export function resolveAuthoringStep(flow: ProblemAuthoringFlow, requested?: string | null): AuthoringStepKey {
  const step = isAuthoringStepKey(requested) ? requested : defaultAuthoringStep(flow);
  return step === "create" ? "statement" : step;
}
