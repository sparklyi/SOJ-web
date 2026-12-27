"use client";

import { useTheme } from "next-themes";
import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from "@/components/icons";
import { Toaster } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";

export function Notifications() {
  const { resolvedTheme } = useTheme();
  const { t } = useI18n();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="top-right"
      containerAriaLabel={t("common.notifications")}
      icons={{
        success: <CircleCheck size={18} />,
        error: <CircleX size={18} />,
        info: <Info size={18} />,
        warning: <TriangleAlert size={18} />,
        loading: <LoaderCircle size={18} className="animate-spin" />,
      }}
      closeButton
      duration={3400}
      toastOptions={{
        closeButtonAriaLabel: t("common.close"),
        style: {
          fontFamily: "var(--font-sans)",
          fontSize: "14px",
          borderRadius: "var(--radius-soj-lg)",
          background: "var(--color-soj-bg-raised)",
          color: "var(--color-soj-text)",
          borderColor: "var(--color-soj-line)",
          boxShadow: "var(--soj-shadow-lift)",
        },
        classNames: {
          success: "[&_[data-icon]]:text-soj-success",
          actionButton: "bg-soj-action! text-[var(--soj-action-label)]!",
          error: "[&_[data-icon]]:text-soj-danger",
        },
      }}
    />
  );
}
