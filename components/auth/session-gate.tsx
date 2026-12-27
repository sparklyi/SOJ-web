"use client";

import type { ReactNode } from "react";
import { AuthWall } from "@/components/auth/auth-wall";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/components/providers/i18n-provider";
import { Skeleton } from "@/components/ui/skeleton";

/** Contests and submissions require a validated browser identity. The public
 * catalog and published public statements can be rendered anonymously. */
export function SessionGate({ children, heading = "h1" }: { children: ReactNode; heading?: "h1" | "h2" }) {
  const { status } = useAuth();
  const { t } = useI18n();

  if (status === "loading") {
    return (
      <div className="grid gap-4 py-10" aria-hidden>
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
        <Skeleton className="mt-4 h-72 w-full" />
      </div>
    );
  }

  if (status === "anonymous") {
    return (
      <AuthWall
        heading={heading}
        title={t("gate.signInRequired")}
        body={t("gate.signInBody")}
        actionHref="/auth/login"
        actionLabel={t("gate.signIn")}
      />
    );
  }

  return children;
}
