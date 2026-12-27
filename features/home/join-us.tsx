"use client";

import { ArrowRight } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { useAuth } from "@/components/providers/auth-provider";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import { AuthDialogContent } from "@/features/auth/auth-dialog";
import styles from "./join-us.module.css";

export function JoinUs() {
  const { t } = useI18n();
  const { status } = useAuth();

  if (status === "authenticated") {
    return (
      <div className={styles.join}>
        <LocalizedLink className={styles.trigger} href="/submissions">
          <span className={styles.statement}>{t("home.statement")}</span>
          <span className={styles.invite}>{t("nav.account.submissions")}<ArrowRight className={styles.arrow} aria-hidden /></span>
        </LocalizedLink>
      </div>
    );
  }

  return (
    <section className={styles.join} data-home-join aria-label={t("home.join")}>
      <Dialog>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="bare"
            size="bare"
            className={styles.trigger}
          >
            <span className={styles.statement}>{t("home.statement")}</span>
            <span className={styles.invite}>
              {t("home.join.display")}
              <ArrowRight className={styles.arrow} aria-hidden />
            </span>
          </Button>
        </DialogTrigger>

        <AuthDialogContent initialMode="register" />
      </Dialog>
    </section>
  );
}
