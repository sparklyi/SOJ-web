"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useMemo, useState } from "react";
import { useBrowserSessionAvailable } from "@/components/auth/use-browser-session";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { KeyRound, ArrowRight, UserRoundPlus } from "@/components/icons";
import { StatusPill } from "@/components/soj/status-pill";
import { createBrowserApiClient } from "@/lib/api/client";
import { getApiMode } from "@/lib/api/mode";
import type { ContestStatus, ContestSummary } from "@/lib/api/types";
import { restoreBrowserSession } from "@/lib/auth/session";
import { useLocalContestRegistration } from "../use-local-contest-registration";
import { parsePositiveId } from "@/lib/domain/id";
import type { MessageKey } from "@/lib/i18n/messages";

type ContestRegistrationProps = {
  onPrivateCancel?: () => void;
  contest: ContestSummary & {
    canRegister: boolean;
    canSubmit: boolean;
  };
};

const hintByStatus: Record<ContestStatus, MessageKey> = {
  scheduled: "contests.registration.hint.scheduled",
  running: "contests.registration.hint.running",
  frozen: "contests.registration.hint.frozen",
  ended: "contests.registration.hint.ended",
  draft: "contests.registration.hint.draft",
};

export function ContestRegistration({ contest, onPrivateCancel }: ContestRegistrationProps) {
  const { t } = useI18n();
  const firstProblemId = contest.problems[0]?.problemId;
  const apiMode = getApiMode();
  const hasSession = useBrowserSessionAvailable();
  const locallyRegistered = useLocalContestRegistration(contest.id, apiMode === "mock");
  const [state, setState] = useState<
    { status: "idle" } | { status: "pending" } | { status: "success" } | { status: "error"; message: string }
  >({ status: "idle" });
  const [changed, setChanged] = useState<boolean>();
  const registered = changed ?? (contest.registered || (apiMode === "mock" && locallyRegistered));
  const needsSession = !hasSession;
  const open = contest.status === "scheduled";
  const statusPill = useMemo(() => {
    if (registered) return <StatusPill tone="success">{t("status.registered")}</StatusPill>;
    return (
      <StatusPill tone={open ? "accent" : "warning"}>
        {open ? t("contests.registration.open") : t("contests.registration.closed")}
      </StatusPill>
    );
  }, [open, registered, t]);

  async function cancel() {
    setState({ status: "pending" });
    try {
      await createBrowserApiClient().contests.cancelRegistration(contest.id);
      if (contest.visibility === "private") onPrivateCancel?.();
      setChanged(false);
      setState({ status: "idle" });
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : t("contests.registration.failed") });
    }
  }

  return (
    <section aria-label={t("contests.list.access")} className="soj-panel grid grid-cols-1 gap-4 p-4 sm:gap-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{t("contests.registration.access")}</h2>
        {statusPill}
      </div>

      {!(contest.status === "running" && contest.canSubmit) && (
        <p className="text-sm leading-6 text-soj-muted">{t(hintByStatus[contest.status])}</p>
      )}

      {state.status === "error" ? (
        <p className="text-sm text-soj-danger" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.status === "success" ? (
        <p className="text-sm text-soj-muted" role="status">
          {t("contests.registration.saved")}
        </p>
      ) : null}
      {registered && open ? (
        <Button
          type="button"
          variant="secondary"
          disabled={needsSession}
          loading={state.status === "pending"}
          onClick={cancel}
        >
          {t("contests.registration.cancel")}
        </Button>
      ) : contest.canSubmit && firstProblemId ? (
        <LocalizedLink
          className={buttonVariants({ size: "lg" })}
          href={`/contests/${contest.id}/problems/${firstProblemId}`}
        >
          {t("contests.registration.enter")}
          <ArrowRight size={16} />
        </LocalizedLink>
      ) : open ? (
        <RegistrationForm
          contestId={contest.id}
          requireInvite={contest.visibility === "private"}
          onRegistered={() => {
            setChanged(true);
            setState({ status: "success" });
          }}
        />
      ) : (
        <Button type="button" size="lg" variant="secondary" disabled>
          {t("contests.registration.readOnly")}
        </Button>
      )}
    </section>
  );
}

export function ContestInviteEntry() {
  const { t, localize } = useI18n();
  const router = useRouter();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <KeyRound size={16} />
          {t("contests.registration.byInvite")}
        </Button>
      </DialogTrigger>
      <DialogContent className="p-5 sm:p-7">
        <DialogTitle className="flex items-center gap-3 pr-8 text-xl">
          <KeyRound size={21} className="text-soj-accent" />
          {t("contests.registration.byInvite")}
        </DialogTitle>
        <DialogDescription className="mb-6">{t("contests.registration.inviteHint")}</DialogDescription>
        <RegistrationForm requireInvite onRegistered={(id) => router.push(localize(`/contests/${id}`))} />
      </DialogContent>
    </Dialog>
  );
}

type RegistrationFormProps = {
  contestId?: number;
  requireInvite: boolean;
  onRegistered: (id: number) => void;
};

export function RegistrationForm({ contestId, requireInvite, onRegistered }: RegistrationFormProps) {
  const { t } = useI18n();
  const hasSession = useBrowserSessionAvailable();
  const [idInput, setIdInput] = useState("");
  const [displayName, setDisplayName] = useState(() => {
    const user = restoreBrowserSession()?.user;
    return user?.displayName ?? user?.handle ?? "";
  });
  const [inviteCode, setInviteCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const id = contestId ?? parsePositiveId(idInput);
  const canRegister =
    hasSession && !pending && id !== null && displayName.trim() !== "" && (!requireInvite || inviteCode.trim() !== "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canRegister || id === null) return;

    setPending(true);
    setError("");
    try {
      await createBrowserApiClient().contests.register(id, {
        displayName: displayName.trim(),
        ...(requireInvite ? { inviteCode: inviteCode.trim() } : {}),
      });
    } catch (cause) {
      // A rejected invitation must not reveal whether the contest exists or when it starts.
      setError(
        requireInvite
          ? t("contests.registration.inviteFailed")
          : cause instanceof Error
            ? cause.message
            : t("contests.registration.failed"),
      );
      return;
    } finally {
      setPending(false);
    }
    setInviteCode("");
    onRegistered(id);
  }

  return (
    <form className="grid gap-3" onSubmit={handleSubmit}>
      {contestId === undefined ? (
        <Input
          name="contestId"
          label={t("contests.registration.contestId")}
          error={idInput && id === null ? t("contests.registration.invalidId") : undefined}
          inputMode="numeric"
          required
          value={idInput}
          onChange={(event) => setIdInput(event.target.value)}
        />
      ) : null}
      <Input
        id="contest-registration-display-name"
        label={t("contests.registration.displayName")}
        name="displayName"
        maxLength={64}
        onChange={(event) => setDisplayName(event.target.value)}
        required
        value={displayName}
      />
      {requireInvite ? (
        <Input
          required
          id="contest-registration-invite-code"
          label={t("contests.registration.inviteCode")}
          name="inviteCode"
          autoComplete="off"
          onChange={(event) => setInviteCode(event.target.value)}
          value={inviteCode}
        />
      ) : null}
      {error ? (
        <p className="text-sm text-soj-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button disabled={!canRegister} loading={pending} type="submit" size="lg">
        {!pending && <UserRoundPlus size={17} />}
        {!hasSession
          ? t("contests.registration.signInToRegister")
          : pending
            ? t("contests.registration.registering")
            : t("contests.registration.register")}
      </Button>
      {!hasSession ? (
        <p className="text-sm text-soj-muted">
          <LocalizedLink className="text-soj-accent transition hover:opacity-80" href="/auth/login">
            {t("contests.registration.signIn")}
          </LocalizedLink>{" "}
          {t("contests.registration.signInHint")}
        </p>
      ) : null}
    </form>
  );
}
