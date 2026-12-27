"use client";

import type { PointerEvent } from "react";
import { DialTime } from "./dial-time";
import styles from "./dial.module.css";

function moveArt({ currentTarget, clientX, clientY }: PointerEvent<HTMLDivElement>) {
  const rect = currentTarget.getBoundingClientRect();
  currentTarget.style.setProperty("--drift-x", ((clientX - rect.left) / rect.width - 0.5) * 14 + "px");
  currentTarget.style.setProperty("--drift-y", ((clientY - rect.top) / rect.height - 0.5) * 10 + "px");
}

export function Dial({ showClock = true }: { showClock?: boolean }) {
  return (
    <div
      className={styles.scene}
      onPointerMove={moveArt}
      onPointerLeave={({ currentTarget }) => {
        currentTarget.style.removeProperty("--drift-x");
        currentTarget.style.removeProperty("--drift-y");
      }}
    >
      <div className={styles.art} aria-hidden />
      {showClock && <DialTime />}
    </div>
  );
}
