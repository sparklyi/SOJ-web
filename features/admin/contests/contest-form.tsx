import { type FormEvent, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createBrowserApiClient } from "@/lib/api/client";
import type { AdminContest, AdminContestInput, AdminContestUpdate, ContestSummary, ContestVisibility } from "@/lib/api/types";
import { parsePositiveId } from "@/lib/domain/id";
import { createAdminContest, updateAdminContest } from "./api";

const visibilities: ContestVisibility[] = ["public", "private"];

type ProblemRow = { problemId: string; label: string };

type ContestFormProps = {
  initial: AdminContest | ContestSummary | null;
  onSaved: (contest: AdminContest) => void;
  onCancel: () => void;
};

export function ContestForm({ initial, onSaved, onCancel }: ContestFormProps) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [visibility, setVisibility] = useState<ContestVisibility>(initial?.visibility ?? "public");
  const started = initial?.status === "running" || initial?.status === "frozen" || initial?.status === "ended";
  const [freezeLocked] = useState(() => initial?.status === "frozen" || initial?.status === "ended"
    || (initial?.status === "running" && Date.parse(initial.freezeAt) <= Date.now()));
  const [status, setStatus] = useState<"draft" | "published">(initial && initial.status !== "draft" ? "published" : "draft");
  const [startAt, setStartAt] = useState(toLocalInput(initial?.startsAt ?? ""));
  const [endAt, setEndAt] = useState(toLocalInput(initial?.endsAt ?? ""));
  const [freezeAt, setFreezeAt] = useState(toLocalInput(initial?.freezeAt ?? ""));
  const [inviteCode, setInviteCode] = useState("");
  const [problems, setProblems] = useState<ProblemRow[]>(
    (initial?.problems ?? []).map((problem) => ({ problemId: String(problem.problemId), label: problem.label })),
  );
  const needsInvite = visibility === "private" && initial?.visibility !== "private";
  const valid = title.trim() !== "" && (!needsInvite || inviteCode.trim() !== "")
    && (started || problems.every((row) => parsePositiveId(row.problemId) !== null && row.label.trim() !== ""));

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

  return (
    <form onSubmit={submit} className="grid gap-4 border-b border-soj-line bg-soj-surface/40 px-4 py-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Input name="admin-contest-title" maxLength={255} label={t("admin.contests.titleField")} value={title} onChange={(event) => setTitle(event.target.value)} required />
        <div className="grid gap-2">
          <span className="text-sm text-soj-text">{t("admin.contests.visibility")}</span>
          <Select value={visibility} onValueChange={(value) => setVisibility(value as ContestVisibility)}>
            <SelectTrigger className="w-full" aria-label={t("admin.contests.visibility")}>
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
            <SelectTrigger className="w-full" aria-label={t("admin.status")}>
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
        <Input
          name="admin-contest-start"
          disabled={started}
          type="datetime-local"
          label={t("admin.contests.startAt")}
          value={startAt}
          onChange={(event) => setStartAt(event.target.value)}
          required
        />
        <Input
          name="admin-contest-end"
          disabled={initial?.status === "ended"}
          type="datetime-local"
          label={t("admin.contests.endAt")}
          value={endAt}
          onChange={(event) => setEndAt(event.target.value)}
          required
        />
        <Input
          name="admin-contest-freeze"
          disabled={freezeLocked}
          type="datetime-local"
          label={t("admin.contests.freezeAt")}
          value={freezeAt}
          onChange={(event) => setFreezeAt(event.target.value)}
          required
        />
        <Input
          name="admin-contest-invite"
          disabled={visibility !== "private"}
          required={needsInvite}
          autoComplete="off"
          label={t("admin.contests.inviteCode")}
          value={inviteCode}
          onChange={(event) => setInviteCode(event.target.value)}
        />
      </div>

      <fieldset disabled={started} className="grid gap-2">
        <span className="text-sm text-soj-text">{t("admin.contests.problems")}</span>
        {problems.map((row, index) => (
          <div key={index} className="flex items-end gap-2">
            <Input
              name={`admin-contest-problem-${index}`}
              inputMode="numeric"
              error={row.problemId && parsePositiveId(row.problemId) === null ? t("manage.contests.invalidProblemId") : undefined}
              required
              label={t("admin.contests.problemId")}
              value={row.problemId}
              onChange={(event) =>
                setProblems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, problemId: event.target.value } : item)))
              }
            />
            <Input
              name={`admin-contest-label-${index}`}
              maxLength={16}
              required
              label={t("admin.contests.label")}
              value={row.label}
              onChange={(event) =>
                setProblems((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, label: event.target.value } : item)))
              }
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() => setProblems((current) => current.filter((_, itemIndex) => itemIndex !== index))}
            >
              {t("admin.contests.removeProblem")}
            </Button>
          </div>
        ))}
        <div>
          <Button type="button" variant="outline" size="sm" onClick={() => setProblems((current) => [...current, { problemId: "", label: "" }])}>
            {t("admin.contests.addProblem")}
          </Button>
        </div>
      </fieldset>

      {error ? <p role="alert" className="text-sm text-soj-danger">{error}</p> : null}
      <div className="flex items-center gap-2">
        <Button type="submit" disabled={!valid} loading={saving}>
          {t("admin.contests.save")}
        </Button>
        <Button type="button" variant="ghost" disabled={saving} onClick={onCancel}>
          {t("admin.contests.cancel")}
        </Button>
      </div>
    </form>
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
