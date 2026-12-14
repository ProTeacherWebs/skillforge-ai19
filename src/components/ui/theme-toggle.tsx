"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Переключить на светлую тему" : "Переключить на тёмную тему"}
      title={isDark ? "Светлая тема" : "Тёмная тема"}
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors cursor-pointer",
        className
      )}
    >
      {isDark ? <Sun className="h-4 w-4 text-sales" /> : <Moon className="h-4 w-4" />}
      <span className="hidden sm:inline">{mounted ? (isDark ? "Светлая" : "Тёмная") : "Тема"}</span>
    </button>
  );
}
