"use client";

import { Check, CircleDashed, Clock3, Cpu, FileArchive, FileText, Info, Send, SquarePen } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { AuthoringStepKey, ProblemAuthoringFlow, ProblemAuthoringState } from "@/lib/api/types";
import { problemVisibilityLabelKey } from "@/lib/domain/problem";
import { AuthoringDetails } from "./authoring-details";
import { AUTHORING_STEP_KEYS, authoringStepLabelKeys } from "./flow";
import styles from "./authoring-stepper.module.css";

type AuthoringStepperProps = {
  flow: ProblemAuthoringFlow;
  current: AuthoringStepKey;
  onSelect: (step: AuthoringStepKey) => void;
  data?: ProblemAuthoringState;
};

const icons = { create: SquarePen, statement: FileText, testcase: FileArchive, review: Send };

export function AuthoringStepper({ flow, current, onSelect, data }: AuthoringStepperProps) {
  const { t } = useI18n();
  const stepIndex = AUTHORING_STEP_KEYS.indexOf(current) + 1;

  return (
    <div className={styles.stepper}>
      <div className={styles.progress}>
        <p>
          {flow.remaining > 0
            ? t("authoring.progress", { step: stepIndex, remaining: flow.remaining })
            : t("authoring.progressAllDone", { step: stepIndex })}
        </p>
        <div className={styles.meter} aria-hidden>
          {flow.steps.map((step) => (
            <span key={step.key} data-done={step.status === "done"} data-current={step.key === current} />
          ))}
        </div>
      </div>
      <nav aria-label={t("authoring.stepsLabel")} className={styles.steps}>
        {AUTHORING_STEP_KEYS.map((key) => {
          const done = flow.steps.some((step) => step.key === key && step.status === "done");
          if (key === "create" && data) {
            return (
              <Dialog key={key}>
                <DialogTrigger className={styles.step} data-done={done}>
                  <Info size={17} />
                  {t("authoring.studio.basics")}
                  <Check className={styles.flag} size={15} />
                </DialogTrigger>
                <DialogContent className="w-[min(92vw,780px)] p-7">
                  <DialogTitle>{t("authoring.studio.basics")}</DialogTitle>
                  <DialogDescription className="wrap-anywhere">
                    P{data.problem.id} · {data.problem.title}
                  </DialogDescription>
                  <AuthoringDetails problem={data.problem} testcaseSet={data.testcaseSet} />
                </DialogContent>
              </Dialog>
            );
          }
          const Icon = icons[key];
          const Flag = done ? Check : CircleDashed;
          return (
            <button
              key={key}
              type="button"
              className={styles.step}
              data-done={done}
              aria-current={key === current ? "step" : undefined}
              disabled={!data && key !== current}
              onClick={() => onSelect(key)}
            >
              <Icon size={17} />
              {t(authoringStepLabelKeys[key])}
              <Flag className={styles.flag} size={15} />
              <span className="sr-only">{t(done ? "authoring.stepDone" : "authoring.stepTodo")}</span>
            </button>
          );
        })}
      </nav>
      {data && (
        <div className={styles.info}>
          <DifficultyLabel difficulty={data.problem.difficulty} t={t} />
          <span>
            <Clock3 size={15} />
            {data.problem.timeLimitMs} ms
          </span>
          <span>
            <Cpu size={15} />
            {data.problem.memoryLimitKb / 1024} MB
          </span>
          <span>{t(problemVisibilityLabelKey[data.problem.visibility])}</span>
        </div>
      )}
    </div>
  );
}
