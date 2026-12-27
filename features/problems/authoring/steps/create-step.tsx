"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, Check, Clock3, Cpu, SlidersHorizontal } from "@/components/icons";
import { DifficultyLabel } from "@/components/soj/difficulty-composition";
import { DraftingArt } from "../drafting-art";
import { problemVisibilityLabelKey } from "@/lib/domain/problem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useI18n } from "@/components/providers/i18n-provider";
import type { ProblemCreateInput, ProblemDifficulty, ProblemVisibility } from "@/lib/api/types";

import styles from "./create-step.module.css";

const difficultyOptions: ProblemDifficulty[] = ["easy", "medium", "hard"];

type CreateStepProps = {
  busy: boolean;
  onCreate: (input: ProblemCreateInput) => Promise<void> | void;
};

/**
 * ① 建题。默认只发 `{title}`，服务端回落到平台默认值；展开高级设置后才把
 * 难度、可见范围、标签和资源限制一并提交。
 */
export function CreateStep({ busy, onCreate }: CreateStepProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advanced, setAdvanced] = useState({
    difficulty: "medium" as ProblemDifficulty,
    visibility: "private" as ProblemVisibility,
    tags: "",
    timeLimitMs: "1000",
    memoryLimitKb: "262144",
  });

  const tags = Array.from(
    new Set(
      advanced.tags
        .split(/[,，]/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !title.trim()) return;
    const input: ProblemCreateInput = { title: title.trim() };
    if (advancedOpen) {
      input.difficulty = advanced.difficulty;
      input.tags = tags;
      input.visibility = advanced.visibility;
      input.timeLimitMs = Number(advanced.timeLimitMs);
      input.memoryLimitKb = Number(advanced.memoryLimitKb);
    }
    void onCreate(input);
  }

  return (
    <section className={styles.create}>
      <form className={`soj-panel ${styles.form}`} onSubmit={submit}>
        <header>
          <h2>{t("authoring.studio.basics")}</h2>
          <p>{t("authoring.create.description")}</p>
        </header>
        <Input
          id="create-problem-title"
          maxLength={255}
          label={t("authoring.titleLabel")}
          className="h-14 px-4 text-lg font-medium"
          placeholder={t("authoring.untitled")}
          required
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />

        <div className="grid gap-3">
          <h3 className="text-sm font-medium">{t("authoring.studio.templateGroup")}</h3>
          <div className={styles.options} role="group" aria-label={t("authoring.advancedSettings")}>
            {[false, true].map((custom) => (
              <button
                key={String(custom)}
                aria-pressed={advancedOpen === custom}
                type="button"
                onClick={() => setAdvancedOpen(custom)}
              >
                {custom ? <SlidersHorizontal size={17} /> : <Check size={17} />}
                {t(custom ? "authoring.studio.custom" : "authoring.studio.keep")}
              </button>
            ))}
          </div>
          {advancedOpen && (
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2 text-sm font-medium text-soj-text">
                <span>{t("authoring.difficulty")}</span>
                <Select
                  value={advanced.difficulty}
                  onValueChange={(value) =>
                    setAdvanced((current) => ({ ...current, difficulty: value as ProblemDifficulty }))
                  }
                >
                  <SelectTrigger className="w-full" aria-label={t("authoring.difficulty")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {difficultyOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        {t(`problems.difficulty.${option}` as "problems.difficulty.easy")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2 text-sm font-medium">
                <span>{t("authoring.visibility")}</span>
                <Select
                  value={advanced.visibility}
                  onValueChange={(visibility) =>
                    setAdvanced((current) => ({ ...current, visibility: visibility as ProblemVisibility }))
                  }
                >
                  <SelectTrigger className="w-full" aria-label={t("authoring.visibility")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">{t("authoring.visibility.private")}</SelectItem>
                    <SelectItem value="public">{t("authoring.visibility.public")}</SelectItem>
                    <SelectItem value="contest_only">{t("authoring.visibility.contestOnly")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-full">
                <Input
                  id="create-problem-tags"
                  label={t("authoring.tags")}
                  placeholder={t("authoring.tagsPlaceholder")}
                  value={advanced.tags}
                  onChange={(event) => setAdvanced((current) => ({ ...current, tags: event.target.value }))}
                />
              </div>
              <Input
                id="create-problem-time"
                label={t("authoring.timeLimit")}
                min="1"
                step="1"
                type="number"
                required
                value={advanced.timeLimitMs}
                onChange={(event) => setAdvanced((current) => ({ ...current, timeLimitMs: event.target.value }))}
              />
              <Input
                id="create-problem-memory"
                label={t("authoring.memoryLimit")}
                min="1"
                step="1"
                type="number"
                required
                value={advanced.memoryLimitKb}
                onChange={(event) => setAdvanced((current) => ({ ...current, memoryLimitKb: event.target.value }))}
              />
            </div>
          )}
        </div>

        <div>
          <Button type="submit" loading={busy} disabled={title.trim().length === 0}>
            {t("authoring.createProblemAction")}
            {!busy && <ArrowRight size={16} />}
          </Button>
        </div>
      </form>
      <aside className={styles.preview} aria-label={t("authoring.preview")}>
        <DraftingArt className={styles.art} />
        <span>{t("authoring.preview")}</span>
        <h2>{title.trim() || t("authoring.untitled")}</h2>
        {advancedOpen ? (
          <>
            <dl>
              <div>
                <dt className="sr-only">{t("authoring.visibility")}</dt>
                <dd>{t(problemVisibilityLabelKey[advanced.visibility])}</dd>
              </div>
              <div>
                <dt className="sr-only">{t("authoring.difficulty")}</dt>
                <dd>
                  <DifficultyLabel difficulty={advanced.difficulty} t={t} />
                </dd>
              </div>
              <div>
                <Clock3 size={15} />
                <dt className="sr-only">{t("authoring.timeLimit")}</dt>
                <dd>{advanced.timeLimitMs || "—"} ms</dd>
              </div>
              <div>
                <Cpu size={15} />
                <dt className="sr-only">{t("authoring.memoryLimit")}</dt>
                <dd>{advanced.memoryLimitKb || "—"} KB</dd>
              </div>
            </dl>
            {tags.length > 0 && (
              <div className="flex max-w-full flex-wrap justify-center gap-2">
                {tags.map((tag) => (
                  <Badge key={tag} className="max-w-full truncate">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>{t("authoring.defaultSettings")}</p>
        )}
      </aside>
    </section>
  );
}
