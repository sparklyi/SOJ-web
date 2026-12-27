"use client";

import { Copy } from "@/components/icons";
import { toast } from "sonner";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "./button";

export function useCopy() {
  const { t } = useI18n();

  return async function copy(value: string, message = t("problems.copied")) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(message, { id: "clipboard" });
    } catch {
      toast.error(t("common.copyFailed"), { id: "clipboard" });
    }
  };
}

export function CopyButton({ value, label }: { value: string; label: string }) {
  const copy = useCopy();
  return (
    <Button type="button" variant="ghost" size="sm" iconOnly disabled={!value} aria-label={label} title={label} onClick={() => copy(value)}>
      <Copy size={15} aria-hidden />
    </Button>
  );
}
