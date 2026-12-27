"use client";

import { useState } from "react";
import { DayPicker } from "@daypicker/react";
import { enUS } from "@daypicker/react/locale/en-US";
import { zhCN } from "@daypicker/react/locale/zh-CN";
import "@daypicker/react/style.css";
import { CalendarDays, Clock3 } from "@/components/icons";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "./button";
import { Input } from "./input";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import styles from "./date-time-field.module.css";

type PickerProps = {
  name: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  defaultDate?: string;
  disabled?: boolean;
};

export function DateTimeField({ name, label, value, onChange, defaultDate, disabled }: PickerProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.field}>
      <Input
        name={name}
        disabled={disabled}
        type="datetime-local"
        label={label}
        value={value}
        className="pr-10"
        required
        onChange={(event) => onChange(event.target.value)}
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            disabled={disabled}
            size="sm"
            iconOnly
            variant="ghost"
            className={styles.trigger}
            aria-label={t("date.open")}
            title={label}
          >
            <CalendarDays size={17} />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-fit" align="center" aria-label={t("date.open")}>
          <Calendar
            initial={value || defaultDate}
            onApply={(next) => {
              onChange(next);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

function Calendar({ initial, onApply }: { initial?: string; onApply: (value: string) => void }) {
  const { t, locale } = useI18n();
  const [date, setDate] = useState(() => (initial ? new Date(initial) : new Date()));
  const [time, setTime] = useState(initial?.split("T")[1] ?? "09:00");
  // Keep the selected wall clock value in the user's time zone. ISO conversion
  // happens once at the API boundary, after both day and time have been chosen.
  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return (
    <div className={styles.calendar}>
      <DayPicker
        mode="single"
        locale={locale === "zh-CN" ? zhCN : enUS}
        selected={date}
        defaultMonth={date}
        onSelect={setDate}
        showOutsideDays
        required
        autoFocus
      />
      <div className="mt-2 flex items-center gap-2 border-t border-soj-line pt-3">
        <Clock3 size={17} className="text-soj-muted" />
        <Input
          type="time"
          value={time}
          className="h-9 px-2 text-[13px]"
          aria-label={t("date.time")}
          onChange={(event) => setTime(event.target.value)}
        />
        <Button type="button" size="sm" className="ml-auto h-9" disabled={!time} onClick={() => onApply(`${day}T${time}`)}>
          {t("date.apply")}
        </Button>
      </div>
    </div>
  );
}
