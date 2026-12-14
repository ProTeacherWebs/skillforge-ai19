"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ExamTimerProps {
  initialSeconds: number;
  resetKey: string | number;
  active: boolean;
  onExpire: () => void;
}

export function ExamTimer({
  initialSeconds,
  resetKey,
  active,
  onExpire,
}: ExamTimerProps) {
  const [secondsLeft, setSecondsLeft] = React.useState(initialSeconds);
  const expiredRef = React.useRef(false);
  const onExpireRef = React.useRef(onExpire);
  onExpireRef.current = onExpire;

  React.useEffect(() => {
    setSecondsLeft(initialSeconds);
    expiredRef.current = false;
  }, [initialSeconds, resetKey]);

  React.useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!expiredRef.current) {
            expiredRef.current = true;
            window.setTimeout(() => onExpireRef.current(), 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, resetKey]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const tone =
    secondsLeft <= 10
      ? "border-danger bg-danger-soft text-danger"
      : secondsLeft <= 30
        ? "border-warning bg-warning-soft text-warning"
        : "border-border-default bg-surface text-ink-primary";

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold",
        tone
      )}
      aria-label="Таймер экзамена"
    >
      <Clock className="h-3.5 w-3.5" />
      <span>
        {mm}:{ss}
      </span>
    </div>
  );
}
