import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
  tone?: "accent" | "sales" | "interview" | "success" | "warning" | "danger";
  className?: string;
}

const toneClasses: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  accent: "bg-accent",
  sales: "bg-sales",
  interview: "bg-interview",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function ProgressBar({
  value,
  max = 100,
  label,
  showPercent = false,
  tone = "accent",
  className,
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.max(0, Math.min(100, Math.round((value / safeMax) * 100)));

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label || showPercent ? (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-ink-secondary">{label}</span>
          {showPercent ? (
            <span className="font-mono font-medium text-ink-primary">{pct}%</span>
          ) : null}
        </div>
      ) : null}
      <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
        <div
          className={cn("h-full rounded-full transition-all duration-300", toneClasses[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
