"use client";

import { type FormEvent, useState } from "react";
import { CalendarDays, Check } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { DateTimeField } from "@/components/ui/date-time-field";
import { DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContestProblems, type ProblemRow } from "./contest-problems";
import { createBrowserApiClient } from "@/lib/api/client";
import type {
  AdminContest,
  AdminContestInput,
  AdminContestUpdate,
  ContestSummary,
  ContestVisibility,
} from "@/lib/api/types";
import { parsePositiveId } from "@/lib/domain/id";
import { createAdminContest, updateAdminContest } from "./api";

const visibilities: ContestVisibility[] = ["public", "private"];

type ContestFormProps = {
  inline?: boolean;
  initial: AdminContest | ContestSummary | null;
  onSaved: (contest: AdminContest) => void;
  onCancel: () => void;
};

export function ContestForm({ inline, initial, onSaved, onCancel }: ContestFormProps) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [visibility, setVisibility] = useState<ContestVisibility>(initial?.visibility ?? "public");
  const started = initial?.status === "running" || initial?.status === "frozen" || initial?.status === "ended";
  const [freezeLocked] = useState(
    () =>
      initial?.status === "frozen" ||
      initial?.status === "ended" ||
      (initial?.status === "running" && Date.parse(initial.freezeAt) <= Date.now()),
  );
  const [status, setStatus] = useState<"draft" | "published">(initial && initial.status !== "draft" ? "published" : "draft");
  const [startAt, setStartAt] = useState(toLocalInput(initial?.startsAt ?? ""));
  const [endAt, setEndAt] = useState(toLocalInput(initial?.endsAt ?? ""));
  const [freezeAt, setFreezeAt] = useState(toLocalInput(initial?.freezeAt ?? ""));
  const [inviteCode, setInviteCode] = useState("");
  const [problems, setProblems] = useState<ProblemRow[]>(
    (initial?.problems ?? []).map((problem, id) => ({ id, problemId: String(problem.problemId), label: problem.label })),
  );
  const needsInvite = visibility === "private" && initial?.visibility !== "private";
  const invalidOrder = Boolean(
    startAt &&
    endAt &&
    endAt <= startAt &&
    (!initial || endAt !== toLocalInput(initial.endsAt) || startAt !== toLocalInput(initial.startsAt)),
  );
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const valid =
    !invalidOrder &&
    title.trim() !== "" &&
    (!needsInvite || inviteCode.trim() !== "") &&
    (started || problems.every((row) => parsePositiveId(row.problemId) !== null && row.label.trim() !== ""));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !valid) return;
    const input: AdminContestInput = {
      title: title.trim(),
      visibility,
      status,
      startAt: fromLocalInput(startAt),
      endAt: fromLocalInput(endAt),
      freezeAt: fromLocalInput(freezeAt),
      inviteCode: visibility === "private" ? inviteCode.trim() || undefined : undefined,
      problems: problems.map((row) => ({ problemId: Number(row.problemId), label: row.label.trim() })),
    };

    setSaving(true);
    setError("");
    try {
      const client = createBrowserApiClient();
      if (!initial) {
        onSaved(await createAdminContest(input, client));
        return;
      }

      // Schedule-derived states cannot be written. Omit locked fields and
      // unchanged timestamps (datetime-local truncates seconds).
      const patch: AdminContestUpdate = { ...input };
      if (started) {
        delete patch.problems;
        delete patch.status;
        delete patch.startAt;
      }
      if (startAt === toLocalInput(initial.startsAt)) delete patch.startAt;
      if (endAt === toLocalInput(initial.endsAt)) delete patch.endAt;
      if (freezeAt === toLocalInput(initial.freezeAt)) delete patch.freezeAt;
      onSaved(await updateAdminContest(initial.id, patch, client));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.contests.failed"));
      setSaving(false);
    }
  }

  const form = (
    <form onSubmit={submit} className="flex min-h-0 flex-col">
      <div className="grid min-h-0 grid-cols-1 gap-5 overflow-auto p-4 sm:gap-6 sm:px-7 sm:py-6">
        <div className="grid grid-cols-1 md:grid-cols-[1.6fr_1fr_1fr] items-end gap-4">
          <Input
            maxLength={255}
            name="admin-contest-title"
            label={t("admin.contests.titleField")}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
          <div className="grid gap-2">
            <span className="text-sm text-soj-text">{t("admin.contests.visibility")}</span>
            <Select value={visibility} onValueChange={(value) => setVisibility(value as ContestVisibility)}>
              <SelectTrigger className="h-11 w-full" aria-label={t("admin.contests.visibility")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {visibilities.map((value) => (
                  <SelectItem key={value} value={value}>
                    {value === "private" ? t("authoring.visibility.private") : t("authoring.visibility.public")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <span className="text-sm text-soj-text">{t("admin.status")}</span>
            <Select value={status} disabled={started} onValueChange={(value) => setStatus(value as "draft" | "published")}>
              <SelectTrigger className="h-11 w-full" aria-label={t("admin.status")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["draft", "published"] as const).map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`admin.contestStatus.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-3 border-t border-soj-line pt-5">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold">
            <CalendarDays size={17} className="text-soj-accent" />
            {t("admin.contests.schedule")}
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <DateTimeField
              disabled={started}
              name="admin-contest-start"
              label={t("admin.contests.startAt")}
              value={startAt}
              onChange={setStartAt}
            />
            <DateTimeField
              disabled={freezeLocked}
              name="admin-contest-freeze"
              label={t("admin.contests.freezeAt")}
              value={freezeAt}
              onChange={setFreezeAt}
              defaultDate={startAt}
            />
            <DateTimeField
              disabled={initial?.status === "ended"}
              name="admin-contest-end"
              label={t("admin.contests.endAt")}
              value={endAt}
              onChange={setEndAt}
              defaultDate={freezeAt || startAt}
            />
          </div>
          {invalidOrder && (
            <p role="alert" className="text-sm text-soj-danger">
              {t("admin.contests.invalidOrder")}
            </p>
          )}
        </div>
        <Input
          name="admin-contest-invite"
          required={needsInvite}
          disabled={visibility !== "private"}
          autoComplete="off"
          label={t("admin.contests.inviteCode")}
          value={inviteCode}
          onChange={(event) => setInviteCode(event.target.value)}
        />
        <ContestProblems disabled={started} rows={problems} onChange={setProblems} />
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-soj-line bg-soj-surface/55 p-4 sm:gap-3 sm:px-7">
        {error && (
          <p className="mr-auto text-sm text-soj-danger" role="alert">
            {error}
          </p>
        )}
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          {t("admin.contests.cancel")}
        </Button>
        <Button type="submit" loading={saving} disabled={!valid}>
          {!saving && <Check size={16} />}
          {t("admin.contests.save")}
        </Button>
      </div>
    </form>
  );

  const timeZone = t("admin.contests.timeZone", { zone });
  if (inline)
    return (
      <>
        <p className="px-7 pt-6 text-sm text-soj-muted">{timeZone}</p>
        {form}
      </>
    );
  return (
    <DialogContent
      className="flex w-[min(920px,93vw)] flex-col overflow-hidden"
      dismissible={!saving}
      onEscapeKeyDown={(event) => {
        if (saving) event.preventDefault();
      }}
      onInteractOutside={(event) => event.preventDefault()}
    >
      <div className="shrink-0 border-b border-soj-line p-4 pr-12 sm:px-7 sm:py-5">
        <DialogTitle className="text-2xl">{t(initial ? "admin.contests.editTitle" : "admin.contests.create")}</DialogTitle>
        <DialogDescription className="mt-1">{timeZone}</DialogDescription>
      </div>
      {form}
    </DialogContent>
  );
}

function toLocalInput(iso: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function fromLocalInput(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}
