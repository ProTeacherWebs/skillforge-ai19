"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Compass,
  History,
  Home,
  Layers,
  LayoutDashboard,
  LogIn,
  Menu,
  MessageSquareCode,
  TrendingUp,
  User,
  Webhook,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useProfile } from "@/components/providers/profile-store";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Обзор",
    items: [
      { href: "/", label: "Главная", icon: Home },
      { href: "/dashboard", label: "Дашборд", icon: LayoutDashboard },
    ],
  },
  {
    title: "Тренажёры",
    items: [
      { href: "/sales", label: "Продажи и маркетинг", icon: TrendingUp },
      { href: "/interviews", label: "Собеседования", icon: Briefcase },
      { href: "/scenarios", label: "Мои сценарии", icon: Layers },
    ],
  },
  {
    title: "Развитие",
    items: [
      { href: "/mistakes", label: "Работа над ошибками", icon: AlertTriangle },
      { href: "/learning-plan", label: "План обучения", icon: Compass },
      { href: "/history", label: "История тренировок", icon: History },
      { href: "/knowledge", label: "База знаний", icon: BookOpen },
    ],
  },
  {
    title: "Система",
    items: [
      { href: "/integrations", label: "Telegram и API", icon: Webhook },
      { href: "/profile", label: "Профиль", icon: User },
    ],
  },
];

const PAGE_TITLES: Array<{ match: string; title: string }> = [
  { match: "/dashboard", title: "Дашборд прогресса" },
  { match: "/sales", title: "Тренажёр продаж и маркетинга" },
  { match: "/interviews", title: "Подготовка к собеседованиям" },
  { match: "/training", title: "Комната тренировки" },
  { match: "/scenarios", title: "Конструктор сценариев" },
  { match: "/mistakes", title: "Работа над ошибками" },
  { match: "/learning-plan", title: "Персональный план обучения" },
  { match: "/history", title: "История тренировок" },
  { match: "/knowledge", title: "База знаний" },
  { match: "/integrations", title: "Telegram-бот и Resume Bridge API" },
  { match: "/profile", title: "Личный кабинет" },
];

export function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5 group">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-primary text-canvas transition-transform group-hover:scale-[1.03]">
        <MessageSquareCode className="h-4 w-4" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-sm font-bold tracking-tight text-ink-primary">
          SkillForge AI
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-ink-tertiary">
          Skill Studio
        </span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile, hydrated } = useProfile();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const activeTitle =
    PAGE_TITLES.find((item) => pathname.startsWith(item.match))?.title ??
    "SkillForge AI";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="flex flex-col gap-6">
        <div className="flex h-14 items-center justify-between px-4 border-b border-border-default">
          <BrandMark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-md p-1.5 text-ink-tertiary hover:bg-subtle hover:text-ink-primary"
            aria-label="Закрыть меню"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex flex-col gap-5 px-3" aria-label="Основная навигация">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-tertiary">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-accent-soft text-accent"
                        : "text-ink-secondary hover:bg-subtle hover:text-ink-primary"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-mono text-ink-tertiary">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-border-default p-3">
        <Link
          href={hydrated && profile.isAuthenticated ? "/profile" : "/login"}
          className="flex items-center gap-3 rounded-lg border border-border-default bg-canvas px-3 py-2.5 hover:border-border-strong transition-colors"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-xs font-semibold text-ink-primary">
            {hydrated
              ? profile.name
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase() || "SF"
              : "SF"}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-ink-primary">
              {hydrated ? profile.name : "Гость SkillForge"}
            </span>
            <span className="block truncate text-[11px] text-ink-tertiary">
              {hydrated && profile.isAuthenticated
                ? profile.email || "Аккаунт активен"
                : "Войти или создать профиль"}
            </span>
          </span>
          {hydrated && !profile.isAuthenticated ? (
            <LogIn className="h-3.5 w-3.5 shrink-0 text-ink-tertiary" />
          ) : null}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-border-default bg-surface sticky top-0 h-screen overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/50"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-surface border-r border-border-default overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border-default bg-surface/95 backdrop-blur-xs px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-ink-secondary hover:bg-subtle hover:text-ink-primary lg:hidden cursor-pointer"
              aria-label="Открыть навигацию"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="truncate text-sm font-semibold text-ink-primary sm:text-base">
              {activeTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href={hydrated && profile.isAuthenticated ? "/profile" : "/login"}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors"
            >
              {hydrated && profile.isAuthenticated ? (
                <>
                  <User className="h-3.5 w-3.5 text-accent" />
                  <span className="hidden sm:inline max-w-32 truncate">
                    {profile.name}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 text-accent" />
                  <span>Войти</span>
                </>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
