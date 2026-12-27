import type { ContestSummary } from "@/lib/api/types";
import { getContestDurationMinutes } from "@/lib/domain/contest";
import type { Translator } from "@/lib/i18n/translate";

export function contestDate(value: string, locale: string) {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return "—";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(timestamp);
}

export function contestDuration(contest: ContestSummary, t: Translator) {
  const minutes = getContestDurationMinutes(contest);
  if (minutes <= 0) return t("contests.duration.unset");
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours === 0) return t("contests.duration.minutes", { value: remainder });
  if (remainder === 0) return t("contests.duration.hours", { value: hours });
  return `${t("contests.duration.hours", { value: hours })} ${t("contests.duration.minutes", { value: remainder })}`;
}
