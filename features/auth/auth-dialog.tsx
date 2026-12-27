"use client";

import { useRef, useState, type ReactNode } from "react";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthForm, type AuthMode } from "./auth-form";

type AuthDialogContentProps = {
  initialMode: AuthMode;
  onSuccess?: () => void;
  onCloseAutoFocus?: (event: Event) => void;
};

export function AuthDialogContent({ initialMode, onSuccess, onCloseAutoFocus }: AuthDialogContentProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState(initialMode);
  const register = mode === "register";

  return (
    <DialogContent className="p-8" onCloseAutoFocus={onCloseAutoFocus}>
      <DialogTitle className="text-center text-2xl">{t(`auth.form.${mode}Title`)}</DialogTitle>
      <DialogDescription className="mb-6 text-center">{t(`auth.form.${mode}Description`)}</DialogDescription>
      <AuthForm key={mode} mode={mode} onSuccess={onSuccess} />
      <p className="mt-5 flex items-center justify-center gap-2 text-sm text-soj-muted">
        {t(register ? "auth.form.registerFooter" : "auth.form.loginFooter")}
        <Button type="button" variant="link" className="px-0" onClick={() => setMode(register ? "login" : "register")}>
          {t(register ? "home.join.login" : "home.join.register")}
        </Button>
      </p>
    </DialogContent>
  );
}

// 在当前工作区登录，保留未提交的代码。新标签页、复制链接仍指向独立登录页。
export function SignInLink({ className, children }: { className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <LocalizedLink
        ref={trigger}
        href="/auth/login"
        className={className}
        aria-haspopup="dialog"
        onNavigate={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
      </LocalizedLink>
      {open && (
        <AuthDialogContent
          initialMode="login"
          onSuccess={() => setOpen(false)}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        />
      )}
    </Dialog>
  );
}
