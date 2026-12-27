"use client";

import type { ReactNode } from "react";
import { KeyRound } from "@/components/icons";
import { SignInLink } from "@/features/auth/auth-dialog";
import { LocalizedLink } from "@/components/i18n/localized-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/ui/cn";

type AuthWallProps = {
  title: string;
  heading?: "h1" | "h2";
  body?: string;
  actionHref?: string;
  actionLabel?: string;
  children?: ReactNode;
  className?: string;
};

export function AuthWall({ title, heading: Heading = "h2", body, actionHref, actionLabel, children, className }: AuthWallProps) {
  return (
    <div
      className={cn(
        "soj-panel m-auto w-full max-w-lg px-8 py-12 text-center",
        className,
      )}
    >
      {actionHref && <KeyRound size={26} className="mx-auto mb-4 text-soj-accent" />}
      <Heading className="font-display text-2xl font-semibold">{title}</Heading>
      {body ? <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-soj-muted">{body}</p> : null}
      {children}
      {actionHref && actionLabel ? (
        <div className="mt-6 flex justify-center">
          {actionHref === "/auth/login" ? (
            <SignInLink className={buttonVariants({ size: "lg" })}>{actionLabel}</SignInLink>
          ) : (
            <LocalizedLink href={actionHref} className={buttonVariants()}>{actionLabel}</LocalizedLink>
          )}
        </div>
      ) : null}
    </div>
  );
}
