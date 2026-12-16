"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  LogIn,
  Play,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type {
  LearningPlanDto,
  LearningPlanItemDto,
  LearningPlanItemStatus,
} from "@/lib/domain/learning-plan";
import { SALES_METHODOLOGIES } from "@/lib/domain/methodologies";
import type { MethodologyCode } from "@/lib/domain/training-types";
import { useProfile } from "@/components/providers/profile-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress-bar";

const VALID_METHODOLOGIES = new Set<string>(
  SALES_METHODOLOGIES.map((m) => m.code)
);

export default function LearningPlanPage() {
  const router = useRouter();
  const { profile } = useProfile();

  const [plan, setPlan] = React.useState<LearningPlanDto | null>(null);
  const [authenticated, setAuthenticated] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [generating, setGenerating] = React.useState(false);
  const [startingItemId, setStartingItemId] = React.useState<string | null>(
    null
  );
  const [goalInput, setGoalInput] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const loadPlan = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/learning-plan", { cache: "no-store" });
      const data = (await res.json()) as {
        plan?: LearningPlanDto | null;
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Не удалось загрузить план обучения.");
        return;
      }
      setAuthenticated(Boolean(data.authenticated));
      setPlan(data.plan ?? null);
    } catch {
      setError("Ошибка сети при загрузке плана обучения.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadPlan();
  }, [loadPlan]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/learning-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: goalInput.trim() || profile.targetRole || undefined,
        }),
      });
      const data = (await res.json()) as {
        plan?: LearningPlanDto;
        error?: string;
      };
      if (!res.ok || !data.plan) {
        setError(data.error ?? "Не удалось сгенерировать план обучения.");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Ошибка сети при генерации AI-плана.");
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (
    itemId: string,
    status: LearningPlanItemStatus
  ) => {
    setError(null);
    try {
      const res = await fetch("/api/learning-plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, status }),
      });
      const data = (await res.json()) as {
        item?: LearningPlanItemDto;
        error?: string;
      };
      if (!res.ok || !data.item) {
        setError(data.error ?? "Не удалось обновить статус модуля.");
        return;
      }
      setPlan((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.id === itemId ? data.item! : it
              ),
            }
          : prev
      );
    } catch {
      setError("Ошибка сети при обновлении статуса модуля.");
    }
  };

  const handleStartModule = async (item: LearningPlanItemDto) => {
    if (startingItemId) return;
    setError(null);
    setStartingItemId(item.id);
    try {
      if (item.status === "pending") {
        await handleStatusChange(item.id, "in_progress");
      }

      const upperTag = item.skillTag.trim().toUpperCase();
      const methodology: MethodologyCode = VALID_METHODOLOGIES.has(upperTag)
        ? (upperTag as MethodologyCode)
        : "PAS";

      const payload =
        item.track === "sales"
          ? {
              track: "sales" as const,
              format: item.recommendedFormat,
              difficulty: item.recommendedDifficulty,
              isExamMode: false,
              examTimeLimitSec: 180,
              methodology,
              businessSphere: "SaaS / B2B IT",
              clientPersona: "skeptical" as const,
              customTopic: `${item.title}\n${item.description}`,
              learningPlanItemId: item.id,
            }
          : {
              track: "interview" as const,
              format: item.recommendedFormat,
              difficulty: item.recommendedDifficulty,
              isExamMode: false,
              examTimeLimitSec: 180,
              interviewDomain:
                profile.targetRole || "Профильное направление",
              interviewSpecialization: item.skillTag,
              customTopic: `${item.title}\n${item.description}`,
              learningPlanItemId: item.id,
            };

      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить тренировку по модулю.");
        return;
      }
      router.push(`/training/${data.session.id}`);
    } catch {
      setError("Ошибка сети при запуске тренировки.");
    } finally {
      setStartingItemId(null);
    }
  };

  const items = plan?.items ?? [];
  const completedCount = items.filter((i) => i.status === "completed").length;

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Персональный план обучения
          </h2>
          <p className="text-sm text-ink-secondary">
            Дорожная карта от AI на основе ваших реальных оценок, профиля навыков и открытых ошибок.
          </p>
        </div>

        {authenticated && plan ? (
          <Button
            variant="outline"
            disabled={generating}
            onClick={() => void handleGenerate()}
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            <span>
              {generating ? "Генерируем план..." : "Пересобрать через AI"}
            </span>
          </Button>
        ) : null}
      </div>

      {error ? (
        <Card className="border-danger/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-danger">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadPlan()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Обновить</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex flex-col gap-4">
          <div className="h-36 animate-pulse rounded-xl border border-border-default bg-surface" />
          <div className="h-28 animate-pulse rounded-xl border border-border-default bg-surface" />
        </div>
      ) : !authenticated ? (
        <Card>
          <CardHeader>
            <CardTitle>Войдите, чтобы получить персональный AI-план</CardTitle>
            <CardDescription>
              План составляется индивидуально по вашей целевой роли, истории
              тренировок и очереди ошибок.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Войти в аккаунт</span>
            </Link>
          </CardContent>
        </Card>
      ) : !plan ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              <span>Создать персональную программу на 1–2 недели</span>
            </CardTitle>
            <CardDescription>
              AI проанализирует вашу историю тренировок, слабые навыки и открытые
              ошибки, чтобы собрать пошаговый план практики.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                placeholder={
                  profile.targetRole
                    ? `Цель (по умолчанию: ${profile.targetRole})`
                    : "Например: Подготовка к Middle Backend интервью или B2B-продажи"
                }
                className="flex-1"
              />
              <Button
                disabled={generating}
                onClick={() => void handleGenerate()}
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>
                  {generating
                    ? "Составляем план..."
                    : "Сгенерировать AI-план обучения"}
                </span>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Overview */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>{plan.title}</CardTitle>
                  <CardDescription className="mt-1">
                    Цель: {plan.goal}
                  </CardDescription>
                </div>
                <Badge variant="primary" className="font-mono">
                  {completedCount} / {items.length} выполнено
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-xs text-ink-secondary leading-relaxed">
                {plan.summary}
              </p>
              <ProgressBar
                value={completedCount}
                max={Math.max(1, items.length)}
                label="Прогресс по плану"
                showPercent
                tone="accent"
              />
            </CardContent>
          </Card>

          {/* Modules */}
          <div className="flex flex-col gap-4">
            {items.map((item) => {
              const isDone = item.status === "completed";
              const isInProgress = item.status === "in_progress";
              const isStarting = startingItemId === item.id;
              return (
                <Card key={item.id}>
                  <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() =>
                          void handleStatusChange(
                            item.id,
                            isDone ? "pending" : "completed"
                          )
                        }
                        className="mt-0.5 shrink-0 cursor-pointer"
                        aria-label="Переключить статус выполнения"
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-success" />
                        ) : isInProgress ? (
                          <Clock className="h-5 w-5 text-accent" />
                        ) : (
                          <Circle className="h-5 w-5 text-ink-tertiary" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-ink-tertiary">
                            Модуль #{item.orderIndex}
                          </span>
                          <Badge
                            variant={
                              item.track === "sales" ? "sales" : "interview"
                            }
                          >
                            {item.skillTag}
                          </Badge>
                          <Badge variant="outline" className="uppercase">
                            {item.recommendedDifficulty}
                          </Badge>
                          <Badge variant="outline">
                            Цель: ≥ {item.targetScore}/100
                          </Badge>
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-ink-primary">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          void handleStatusChange(
                            item.id,
                            e.target.value as LearningPlanItemStatus
                          )
                        }
                        className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-ink-primary"
                      >
                        <option value="pending">Не начато</option>
                        <option value="in_progress">В процессе</option>
                        <option value="completed">Выполнено</option>
                      </select>

                      <Button
                        size="sm"
                        disabled={Boolean(startingItemId)}
                        onClick={() => void handleStartModule(item)}
                      >
                        {isStarting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>{isStarting ? "Запуск..." : "Тренировать"}</span>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
