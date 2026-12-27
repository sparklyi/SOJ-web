"use client";

import type { JudgeStatus } from "@/lib/api/types";
import { Ban, CircleCheck, CircleX, Clock3, Snowflake, Timer, TriangleAlert } from "@/components/icons";
import { getSubmissionDisplayState, verdictLabel, type SubmissionTone } from "@/lib/domain/submission";
import { StatusPill } from "./status-pill";

const icons = {
  queued: Clock3,
  frozen: Snowflake,
  running: Timer,
  accepted: CircleCheck,
  wrong_answer: CircleX,
  runtime_error: CircleX,
  compile_error: TriangleAlert,
  time_limit: Timer,
  memory_limit: TriangleAlert,
  output_limit: TriangleAlert,
  canceled: Ban,
  system_error: TriangleAlert,
};

export function VerdictBadge({ status }: { status: JudgeStatus }) {
  const Icon = icons[status] ?? TriangleAlert;
  return (
    <StatusPill tone={getSubmissionDisplayState(status).tone} className="border-transparent text-[13px]">
      <Icon size={14} aria-hidden />{verdictLabel(status)}
    </StatusPill>
  );
}

const textTone: Record<SubmissionTone, string> = {
  neutral: "text-soj-muted",
  accent: "text-soj-accent",
  success: "text-soj-success",
  warning: "text-soj-warning",
  danger: "text-soj-danger",
  info: "text-soj-info",
};

const surfaceTone: Record<SubmissionTone, string> = {
  neutral: "border-soj-line bg-soj-bg/45",
  accent: "border-soj-accent/25 bg-soj-accent/6",
  success: "border-soj-success/25 bg-soj-success/6",
  warning: "border-soj-warning/25 bg-soj-warning/6",
  danger: "border-soj-danger/25 bg-soj-danger/6",
  info: "border-soj-info/25 bg-soj-info/6",
};

/**
 * 判定词的主视觉：大字号 + 按判定着色的文字（可外加一层同色调底板）。
 *
 * 之前详情页和原地结果卡都把结论写成 `text-soj-text` 的普通黑字，
 * 于是「通过」和「答案错误」看起来一样淡。判定是整页最重要的一个词，
 * 它应当自己带着颜色说话。
 */
export function VerdictHeadline({ status, className }: { status: JudgeStatus; className?: string }) {
  return <span className={`font-semibold ${textTone[getSubmissionDisplayState(status).tone]} ${className ?? ""}`}>{verdictLabel(status)}</span>;
}

/** 与判定同色调的底板类，供结果卡/详情页把结论框起来。 */
export function verdictSurfaceClass(status: JudgeStatus): string {
  return surfaceTone[getSubmissionDisplayState(status).tone];
}
