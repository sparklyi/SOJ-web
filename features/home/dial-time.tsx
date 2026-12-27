"use client";

import NumberFlow from "@number-flow/react";
import { Clock3, Globe2 } from "@/components/icons";
import { useEffect, useState } from "react";
import { useI18n } from "@/components/providers/i18n-provider";
import { Button } from "@/components/ui/button";
import styles from "./dial.module.css";

const twoDigits = { minimumIntegerDigits: 2 };

export function DialTime() {
  const { t } = useI18n();
  const [utc, setUtc] = useState(false);
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const time = now && (utc
    ? [now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()]
    : [now.getHours(), now.getMinutes(), now.getSeconds()]);
  const Icon = utc ? Globe2 : Clock3;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={styles.clock}
      onClick={() => setUtc(!utc)}
      title={t(utc ? "home.switchLocal" : "home.switchUTC")}
    >
      <Icon size={15} aria-hidden />{utc ? "UTC" : t("home.localTime")}
      <span className={styles.digits}>
        {time?.map((part, index) => (
          <NumberFlow key={index} value={part} format={twoDigits} locales="en" prefix={index ? ":" : ""} />
        )) ?? "--:--:--"}
      </span>
    </Button>
  );
}
