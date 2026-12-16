"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Briefcase,
  Compass,
  Flame,
  History,
  LogIn,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import type { DashboardDto } from "@/lib/domain/dashboard";
import { ProgressCharts } from "@/components/dashboard/progress-charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardPage() {
  const [dashboard, setDashboard] = React.useState<DashboardDto | null>(null);
  const [authenticated, setAuthenticated] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const data = (await res.json()) as {
        authenticated?: boolean;
        dashboard?: DashboardDto | null;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Не удалось загрузить данные дашборда.");
        return;
      }
      setAuthenticated(Boolean(data.authenticated));
      setDashboard(data.dashboard ?? null);
    } catch {
      setError("Ошибка сети при загрузке дашборда.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Аналитика и прогресс
          </h2>
          <p className="text-sm text-ink-secondary">
            Ключевые метрики тренировок, адаптивная сложность и динамика оценок из вашей истории.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/sales"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Тренировать продажи</span>
          </Link>
          <Link
            href="/interviews"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors"
          >
            <Briefcase className="h-3.5 w-3.5 text-interview" />
            <span>Пройти интервью</span>
          </Link>
        </div>
      </div>

      {error ? (
        <Card className="border-danger/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-danger">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadDashboard()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Повторить</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-border-default bg-surface"
            />
          ))}
        </div>
      ) : !authenticated ? (
        <Card>
          <CardHeader>
            <CardTitle>Войдите, чтобы отслеживать персональный прогресс</CardTitle>
            <CardDescription>
              Статистика по сессиям, радар навыков, серия дней, очередь ошибок и
              адаптивная сложность сохраняются в вашем аккаунте PostgreSQL.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Войти или зарегистрироваться</span>
            </Link>
            <Link
              href="/sales"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary hover:bg-subtle transition-colors"
            >
              <span>Попробовать тренажёр продаж</span>
            </Link>
            <Link
              href="/interviews"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary hover:bg-subtle transition-colors"
            >
              <span>Попробовать интервью</span>
            </Link>
          </CardContent>
        </Card>
      ) : dashboard ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between text-xs text-ink-tertiary">
                  <span>Всего тренировок</span>
                  <History className="h-4 w-4" />
                </div>
                <CardTitle className="font-mono text-2xl">
                  {dashboard.kpis.totalSessions}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-ink-secondary">
                Завершено: {dashboard.kpis.completedSessions} · С оценкой:{" "}
                {dashboard.kpis.scoredSessionsCount}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between text-xs text-ink-tertiary">
                  <span>Средний балл</span>
                  <Award className="h-4 w-4 text-accent" />
                </div>
                <CardTitle className="font-mono text-2xl">
                  {dashboard.kpis.averageScore !== null ? (
                    <>
                      {dashboard.kpis.averageScore}
                      <span className="text-sm font-normal text-ink-tertiary">/100</span>
                    </>
                  ) : (
                    "—"
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-ink-secondary">
                {dashboard.kpis.scoreDelta !== null
                  ? `Динамика: ${dashboard.kpis.scoreDelta >= 0 ? "+" : ""}${dashboard.kpis.scoreDelta} п. к прошлым сессиям`
                  : "Появится после первой завершённой сессии"}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between text-xs text-ink-tertiary">
                  <span>Серия и активные дни</span>
                  <Flame className="h-4 w-4 text-sales" />
                </div>
                <CardTitle className="font-mono text-2xl">
                  {dashboard.kpis.streakDays} дн.
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-ink-secondary">
                Всего активных дней: {dashboard.kpis.activeDays}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between text-xs text-ink-tertiary">
                  <span>Открытые ошибки</span>
                  <AlertTriangle className="h-4 w-4 text-warning" />
                </div>
                <CardTitle className="font-mono text-2xl">
                  {dashboard.kpis.openMistakesCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs">
                <Link
                  href="/mistakes"
                  className="font-medium text-accent hover:underline"
                >
                  К ошибкам →
                </Link>
                <span className="text-ink-tertiary">
                  Закрыто: {dashboard.kpis.resolvedMistakesCount}
                </span>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <ProgressCharts
            trendData={dashboard.trendData}
            radarData={dashboard.radarData}
          />

          {/* Adaptive Complexity + Recent Sessions */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-accent" />
                  <span>Адаптивная сложность</span>
                </CardTitle>
                <CardDescription>
                  Повышение при среднем ≥ 82 по скользящему окну, понижение при ≤ 55.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="rounded-lg border border-border-default bg-canvas p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-primary">
                      Продажи и маркетинг
                    </span>
                    <Badge variant="sales" className="uppercase">
                      {dashboard.adaptive.sales.level}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {dashboard.adaptive.sales.reason}
                  </p>
                  {dashboard.adaptive.sales.skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {dashboard.adaptive.sales.skills.map((sk) => (
                        <Badge key={sk.skillTag} variant="outline" className="font-mono text-[11px]">
                          {sk.skillTag}: {sk.avgScore} ({sk.currentDifficulty})
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="rounded-lg border border-border-default bg-canvas p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink-primary">
                      Собеседования
                    </span>
                    <Badge variant="interview" className="uppercase">
                      {dashboard.adaptive.interview.level}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {dashboard.adaptive.interview.reason}
                  </p>
                  {dashboard.adaptive.interview.skills.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {dashboard.adaptive.interview.skills.map((sk) => (
                        <Badge key={sk.skillTag} variant="outline" className="font-mono text-[11px]">
                          {sk.skillTag}: {sk.avgScore} ({sk.currentDifficulty})
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-default bg-subtle/50 px-3 py-2.5 text-xs">
                  <span className="text-ink-secondary">
                    {dashboard.learningPlanProgress.hasPlan
                      ? `План: ${dashboard.learningPlanProgress.completedItems}/${dashboard.learningPlanProgress.totalItems} модулей`
                      : "Персональный AI-план ещё не создан"}
                  </span>
                  <Link
                    href="/learning-plan"
                    className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>План обучения</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-7">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Последние тренировки</CardTitle>
                  <CardDescription>
                    Быстрый возврат к активным и завершённым сессиям
                  </CardDescription>
                </div>
                <Link
                  href="/history"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Вся история →
                </Link>
              </CardHeader>
              <CardContent>
                {dashboard.recentSessions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center text-xs text-ink-secondary">
                    У вас пока нет сохранённых сессий. Запустите первую тренировку из меню
                    «Продажи» или «Собеседования».
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {dashboard.recentSessions.map((s) => (
                      <Link
                        key={s.id}
                        href={`/training/${s.id}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-canvas p-3 hover:border-border-strong transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={s.track === "sales" ? "sales" : "interview"}
                            >
                              {s.track === "sales" ? "Продажи" : "Интервью"}
                            </Badge>
                            <span className="truncate text-sm font-medium text-ink-primary">
                              {s.topic}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-ink-tertiary">
                            {new Date(s.startedAt).toLocaleString("ru-RU")} ·{" "}
                            {s.status === "completed" ? "Завершена" : "В процессе"} ·{" "}
                            <span className="uppercase">{s.difficultyEffective}</span>
                          </div>
                        </div>
                        <Badge
                          variant={
                            s.averageScore === null
                              ? "default"
                              : s.averageScore >= 80
                                ? "success"
                                : s.averageScore >= 60
                                  ? "warning"
                                  : "danger"
                          }
                          className="font-mono shrink-0"
                        >
                          {s.averageScore !== null ? `${s.averageScore}/100` : "Активна"}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
