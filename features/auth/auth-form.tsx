"use client";

import { useState } from "react";
import { Eye, EyeOff } from "@/components/icons";
import { toast } from "sonner";
import { IconButton } from "@/components/ui/icon-button";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/errors";
import { createApiClient } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { browserStorage } from "@/lib/browser-storage";
import { useI18n } from "@/components/providers/i18n-provider";
import type { Translator } from "@/lib/i18n/translate";

export type AuthMode = "login" | "register";

type AuthFormProps = {
  mode: AuthMode;
  resumeUserId?: number;
  onSuccess?: () => void;
};

type FieldErrors = {
  email?: string;
  username?: string;
  password?: string;
};

export function AuthForm({ mode, onSuccess, resumeUserId }: AuthFormProps) {
  const router = useRouter();
  const { localize, t } = useI18n();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isRegister = mode === "register";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const username = String(data.get("username") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const nextErrors = validate({ email, username, password }, isRegister, t);

    setErrors(nextErrors);
    setApiError(undefined);
    const invalid = Object.keys(nextErrors)[0];
    if (invalid) {
      const field = event.currentTarget.elements.namedItem(invalid);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }

    const storage = browserStorage();
    if (!storage) {
      setApiError(t("auth.error.storage"));
      return;
    }

    setSubmitting(true);
    try {
      const client = createApiClient();
      const session = isRegister
        ? await client.auth.register({ email, username, password })
        : await client.auth.login({ email, password });

      if (resumeUserId !== undefined && session.user.id !== resumeUserId) {
        setApiError(t("auth.expired.wrongAccount"));
        return;
      }
      try {
        saveSession(storage, session);
      } catch {
        setApiError(t(isRegister ? "auth.error.registeredWithoutSession" : "auth.error.storage"));
        return;
      }
      toast.success(t(isRegister ? "auth.form.registered" : "auth.form.signedIn"));
      if (resumeUserId !== undefined) return;
      if (onSuccess) onSuccess();
      else router.push(localize("/me"));
    } catch (error) {
      setApiError(errorMessage(error, t("auth.error.authenticationFailed")));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="grid grid-cols-[minmax(0,1fr)] gap-4" onSubmit={submit}>
      <Input id={mode + "-email"} name="email" label={t("auth.form.email")} type="email" autoComplete="email" error={errors.email} />
      {isRegister ? <Input id="register-username" name="username" label={t("auth.form.username")} autoComplete="username" error={errors.username} /> : null}
      <div className="relative">
        <Input
          id={mode + "-password"}
          name="password"
          label={t("auth.form.password")}
          className="pr-12"
          type={revealed ? "text" : "password"}
          placeholder={isRegister ? t("auth.form.passwordHint") : undefined}
          autoComplete={isRegister ? "new-password" : "current-password"}
          error={errors.password}
        />
        <IconButton
          type="button"
          className="absolute top-8 right-1 border-transparent bg-transparent hover:border-transparent hover:bg-soj-surface"
          label={t(revealed ? "auth.form.hide" : "auth.form.reveal")}
          onClick={() => setRevealed(!revealed)}
        >
          {revealed ? <EyeOff aria-hidden size={17} /> : <Eye aria-hidden size={17} />}
        </IconButton>
      </div>
      {apiError ? (
        <p className="rounded-soj-md border border-soj-danger/35 bg-soj-danger/10 px-3 py-2 text-sm text-soj-danger" role="alert">
          {apiError}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="mt-2" loading={submitting}>
        {isRegister ? t("auth.form.createAccount") : t("auth.form.login")}
      </Button>
    </form>
  );
}

function validate(input: { email: string; username: string; password: string }, isRegister: boolean, t: Translator): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.email) errors.email = t("auth.validation.emailRequired");
  if (input.email && !input.email.includes("@")) errors.email = t("auth.validation.emailInvalid");
  if (isRegister && !input.username) errors.username = t("auth.validation.usernameRequired");
  if (!input.password) errors.password = t("auth.validation.passwordRequired");
  if (input.password && Array.from(input.password).length < 8) errors.password = t("auth.validation.passwordMin");
  if (isRegister && new TextEncoder().encode(input.password).length > 72) errors.password = t("auth.validation.passwordMax");
  return errors;
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}
