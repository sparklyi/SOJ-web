"use client";

import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthForm } from "@/features/auth/auth-form";

export function ExpiryNotice() {
  const { expired, user, logout } = useAuth();
  const { t } = useI18n();
  if (!expired) return null;
  if (!user) return <p role="alert" className="bg-soj-surface p-3 text-center text-sm text-soj-warning">{t("auth.expired.title")}</p>;

  return (
    <Dialog open>
      <DialogContent dismissible={false} className="grid gap-5 p-5">
        <header>
          <DialogTitle>{t("auth.expired.title")}</DialogTitle>
          <DialogDescription>{t("auth.expired.resume")}</DialogDescription>
        </header>
        <AuthForm mode="login" chrome="bare" resumeUserId={user.id} />
        <Button variant="ghost" onClick={logout}>{t("auth.expired.leave")}</Button>
      </DialogContent>
    </Dialog>
  );
}
