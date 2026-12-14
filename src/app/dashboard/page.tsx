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
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import { listPreviewSessions } from "@/lib/client/training-preview-store";
import { listMistakesFromSessions } from "@/lib/client/workspace-preview-store";
import type { TrainingSessionData } from "@/lib/domain/training-types";
import {
  ProgressCharts,
  type ScoreTrendPoint,
  type SkillRadarPoint,
} from "@/components/dashboard/progress-charts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const DEMO_TREND: ScoreTrendPoint[] = [
  { label: "Сессия 1", score: 62, track: "Продажи" },
  { label: "Сессия 2", score: 69, track: "Собеседование" },
  { label: "Сессия 3", score: 74, track: "Продажи" },
  { label: "Сессия 4", score: 78, track: "Собеседование" },
  { label: "Сессия 5", score: 83, track: "Продажи" },
];

const DEMO_RADAR: SkillRadarPoint[] = [
  { skill: "PAS / BAB", score: 78, fullMark: 100 },
  { skill: "Возражения", score: 72, fullMark: 100 },
  { skill: "Питч / FAB", score: 81, fullMark: 100 },
  { skill: "SQL / Backend", score: 74, fullMark: 100 },
  { skill: "System Design", score: 68, fullMark: 100 },
  { skill: "Bug Hunt", score: 85, fullMark: 100 },
];

function computeAdaptiveTier(scores: number[]): {
  level: string;
  hint: string;
} {
  if (scores.length < 2) {
    return {
      level: "Middle",
      hint: "Базовый старт (требуется ≥ 2 оценок для автосдвига)",
    };
  }
  const recent = scores.slice(0, 5);
  const avg = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
  if (avg >= 82) {
    return {
      level: "Senior",
      hint: `Средний балл последних сессий ${avg} ≥ 82 — сложность повышена`,
    };
  }
  if (avg <= 55) {
    return {
      level: "Junior",
      hint: `Средний балл последних сессий ${avg} ≤ 55 — фокус на базовой структуре`,
    };
  }
  return {
    level: "Middle",
    hint: `Стабильный средний балл ${avg} (коридор 56–81)`,
  };
}

export default function DashboardPage() {
  const [sessions, setSessions] = React.useState<TrainingSessionData[]>([]);
  const [openMistakesCount, setOpenMistakesCount] = React.useState(0);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    const all = listPreviewSessions();
    setSessions(all);
    const mistakes = listMistakesFromSessions().filter(
      (m) => m.status === "open"
    );
    setOpenMistakesCount(mistakes.length);
    setHydrated(true);
  }, []);

  const scoredSessions = sessions.filter((s) => s.averageScore !== null);
  const hasRealScores = scoredSessions.length > 0;

  const avgScore = hasRealScores
    ? Math.round(
        scoredSessions.reduce((acc, s) => acc + (s.averageScore ?? 0), 0) /
          scoredSessions.length
      )
    : 76;

  const uniqueDays = new Set(
    sessions.map((s) => new Date(s.startedAt).toISOString().slice(0, 10))
  ).size;

  const trendData: ScoreTrendPoint[] = hasRealScores
    ? [...scoredSessions]
        .reverse()
        .slice(-10)
        .map((s, idx) => ({
          label: `#${idx + 1}`,
          score: s.averageScore ?? 0,
          track: s.config.track === "sales" ? "Продажи" : "Собеседование",
        }))
    : DEMO_TREND;

  const radarData: SkillRadarPoint[] = React.useMemo(() => {
    if (!hasRealScores) return DEMO_RADAR;
    const buckets = new Map<string, number[]>();
    for (const s of scoredSessions) {
      const tag =
        s.config.track === "sales"
          ? s.config.methodology ?? "Продажи"
          : s.config.interviewDomain ?? "Интервью";
      const list = buckets.get(tag) ?? [];
      list.push(s.averageScore ?? 0);
      buckets.set(tag, list);
    }
    const items = Array.from(buckets.entries())
      .slice(0, 6)
      .map(([skill, arr]) => ({
        skill: skill.slice(0, 14),
        score: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
        fullMark: 100,
      }));
    return items.length >= 3 ? items : DEMO_RADAR;
  }, [hasRealScores, scoredSessions]);

  const salesAdaptive = computeAdaptiveTier(
    scoredSessions
      .filter((s) => s.config.track === "sales")
      .map((s) => s.averageScore ?? 0)
  );
  const interviewAdaptive = computeAdaptiveTier(
    scoredSessions
      .filter((s) => s.config.track === "interview")
      .map((s) => s.averageScore ?? 0)
  );

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Аналитика и прогресс
          </h2>
          <p className="text-sm text-ink-secondary">
            Ключевые метрики тренировок, адаптивная сложность и динамика оценок.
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

      {hydrated && !hasRealScores ? (
        <div className="rounded-xl border border-border-default bg-subtle px-4 py-3 text-xs text-ink-secondary">
          Демо-графики до первой оценённой тренировки: пройдите хотя бы один шаг в{" "}
          <Link href="/sales" className="font-medium text-accent hover:underline">
            тренажёре продаж
          </Link>{" "}
          или{" "}
          <Link href="/interviews" className="font-medium text-accent hover:underline">
            собеседованиях
          </Link>
          , чтобы дашборд переключился на ваши фактические баллы.
        </div>
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-ink-tertiary">
              <span>Всего тренировок</span>
              <History className="h-4 w-4" />
            </div>
            <CardTitle className="font-mono text-2xl">
              {hydrated ? sessions.length : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-secondary">
            Завершено с оценкой: {scoredSessions.length}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-ink-tertiary">
              <span>Средний балл</span>
              <Award className="h-4 w-4 text-accent" />
            </div>
            <CardTitle className="font-mono text-2xl">
              {avgScore}
              <span className="text-sm font-normal text-ink-tertiary">/100</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-secondary">
            {hasRealScores ? "По вашим оценкам" : "Стартовый ориентир (демо)"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-ink-tertiary">
              <span>Активные дни</span>
              <Flame className="h-4 w-4 text-sales" />
            </div>
            <CardTitle className="font-mono text-2xl">
              {hydrated ? uniqueDays : 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-ink-secondary">
            Регулярность закрепляет переговорные навыки
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-xs text-ink-tertiary">
              <span>Открытые ошибки</span>
              <AlertTriangle className="h-4 w-4 text-warning" />
            </div>
            <CardTitle className="font-mono text-2xl">
              {hydrated ? openMistakesCount : 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs">
            <Link href="/mistakes" className="font-medium text-accent hover:underline">
              Перейти к работе над ошибками →
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <ProgressCharts trendData={trendData} radarData={radarData} />

      {/* Adaptive Complexity + Recent Sessions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              <span>Адаптивная сложность</span>
            </CardTitle>
            <CardDescription>
              Повышение при среднем ≥ 82 по недавним попыткам, понижение при ≤ 55.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-lg border border-border-default bg-canvas p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Продажи и маркетинг
                </span>
                <Badge variant="sales">{salesAdaptive.level}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink-secondary">{salesAdaptive.hint}</p>
            </div>

            <div className="rounded-lg border border-border-default bg-canvas p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-primary">
                  Собеседования
                </span>
                <Badge variant="interview">{interviewAdaptive.level}</Badge>
              </div>
              <p className="mt-1 text-xs text-ink-secondary">
                {interviewAdaptive.hint}
              </p>
            </div>

            <Link
              href="/learning-plan"
              className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Открыть персональный план обучения</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Последние тренировки</CardTitle>
              <CardDescription>Быстрый возврат к активным и завершённым сессиям</CardDescription>
            </div>
            <Link
              href="/history"
              className="text-xs font-medium text-accent hover:underline"
            >
              Вся история →
            </Link>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center text-xs text-ink-secondary">
                У вас пока нет сохранённых сессий. Запустите первую тренировку из меню
                «Продажи» или «Собеседования».
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {sessions.slice(0, 5).map((s) => (
                  <Link
                    key={s.id}
                    href={`/training/${s.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-default bg-canvas p-3 hover:border-border-strong transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={s.config.track === "sales" ? "sales" : "interview"}
                        >
                          {s.config.track === "sales" ? "Продажи" : "Интервью"}
                        </Badge>
                        <span className="truncate text-sm font-medium text-ink-primary">
                          {s.topic}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-ink-tertiary">
                        {new Date(s.startedAt).toLocaleString("ru-RU")} ·{" "}
                        {s.status === "completed" ? "Завершена" : "В процессе"}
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
    </div>
  );
}
