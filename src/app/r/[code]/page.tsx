"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  ShieldAlert,
  Target,
} from "lucide-react";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import { SALES_FORMATS } from "@/lib/domain/methodologies";
import type { ResumeBridgeSessionDto } from "@/lib/domain/resume-bridge";
import type { TrainingFormat } from "@/lib/domain/training-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Select } from "@/components/ui/select";

export default function ResumeBridgeLandingPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params.code;

  const [bridge, setBridge] = React.useState<ResumeBridgeSessionDto | null>(
    null
  );
  const [loaded, setLoaded] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [format, setFormat] = React.useState<TrainingFormat>("real_interview");
  const [isExamMode, setIsExamMode] = React.useState(false);
  const [showVacancy, setShowVacancy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    async function loadBridge() {
      setLoaded(false);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/integrations/resume-bridge/${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const data = (await res.json()) as {
          bridge?: ResumeBridgeSessionDto;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.bridge) {
          setBridge(null);
          setLoadError(data.error ?? "Ссылка не найдена или срок её действия истёк.");
          return;
        }
        setBridge(data.bridge);
        setFormat(
          data.bridge.suggestedTrack === "sales"
            ? "objection_handling"
            : "real_interview"
        );
      } catch {
        if (!cancelled) {
          setBridge(null);
          setLoadError("Ошибка сети при загрузке персональной программы.");
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void loadBridge();
    return () => {
      cancelled = true;
    };
  }, [code]);

  const handleStartGapTraining = async () => {
    if (!bridge || starting) return;
    setStartError(null);
    setStarting(true);

    try {
      const payload =
        bridge.suggestedTrack === "sales"
          ? {
              track: "sales" as const,
              format,
              difficulty: "adaptive" as const,
              isExamMode,
              examTimeLimitSec: 180,
              methodology: "PAS" as const,
              businessSphere: bridge.position,
              clientPersona: "skeptical" as const,
              customProduct: bridge.position,
              customTopic: `Совпадение резюме с позицией: ${bridge.matchPercent}%. Ключевые пробелы: ${bridge.missingSkills.join(", ")}.\nКонтекст: ${bridge.vacancyDescription.slice(0, 1200)}`,
              resumeBridgeId: bridge.id,
            }
          : {
              track: "interview" as const,
              format,
              difficulty: "adaptive" as const,
              isExamMode,
              examTimeLimitSec: 180,
              interviewDomain: bridge.position,
              interviewSpecialization: bridge.missingSkills.join(", "),
              vacancyText: bridge.vacancyDescription,
              vacancyAnalysis: {
                role: bridge.position,
                grade: "middle" as const,
                mustHaveSkills: bridge.missingSkills,
                niceToHaveSkills: [],
                softSkills: [],
                focusAreas: bridge.missingSkills.slice(0, 4),
                interviewPlan: bridge.missingSkills
                  .slice(0, 5)
                  .map(
                    (skill, i) => `Шаг ${i + 1}: Проверка и отработка пробела «${skill}»`
                  ),
              },
              customTopic: `Совпадение резюме с вакансией: ${bridge.matchPercent}%. Пробелы: ${bridge.missingSkills.join(", ")}.`,
              resumeBridgeId: bridge.id,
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
        setStartError(data.error ?? "Не удалось запустить тренировку по пробелам.");
        return;
      }

      router.push(`/training/${data.session.id}`);
    } catch {
      setStartError("Ошибка сети при запуске тренировки.");
    } finally {
      setStarting(false);
    }
  };

  if (!loaded) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-border-default bg-surface p-6 text-sm text-ink-secondary">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Загрузка персональной программы…</span>
      </div>
    );
  }

  if (!bridge) {
    return (
      <Card className="max-w-lg mx-auto mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-warning" />
            <span>Ссылка не найдена или истекла</span>
          </CardTitle>
          <CardDescription>
            {loadError ??
              `Код ${code} не найден в базе данных. Создайте новую ссылку через API или песочницу интеграций.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link
            href="/integrations"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
          >
            В песочницу интеграций
          </Link>
          <Link
            href="/interviews"
            className="inline-flex h-10 items-center rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary hover:bg-subtle transition-colors"
          >
            Перейти к собеседованиям
          </Link>
        </CardContent>
      </Card>
    );
  }

  const formatOptions = (
    bridge.suggestedTrack === "sales" ? SALES_FORMATS : INTERVIEW_FORMATS
  ).map((f) => ({
    value: f.id,
    label: f.title,
  }));

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge
              variant={bridge.suggestedTrack === "sales" ? "sales" : "interview"}
            >
              Импорт из конструктора резюме
            </Badge>
            <span className="font-mono text-xs text-ink-tertiary">
              Код: {bridge.shortCode}
            </span>
          </div>
          <CardTitle className="mt-2 text-2xl">
            {bridge.candidateName
              ? `${bridge.candidateName}, тренировка под «${bridge.position}»`
              : `Тренировка под «${bridge.position}»`}
          </CardTitle>
          <CardDescription>
            Персональная AI-программа сфокусирована на недостающих навыках из анализа
            вашего резюме.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <div className="rounded-xl border border-border-default bg-canvas p-4">
            <ProgressBar
              value={bridge.matchPercent}
              label="Текущее совпадение резюме с вакансией"
              showPercent
              tone={
                bridge.matchPercent >= 75
                  ? "success"
                  : bridge.matchPercent >= 50
                    ? "warning"
                    : "danger"
              }
            />
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              <Target className="h-3.5 w-3.5 text-interview" />
              <span>
                Недостающие навыки для отработки ({bridge.missingSkills.length})
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {bridge.missingSkills.map((skill) => (
                <Badge key={skill} variant="warning" className="px-2.5 py-1 text-xs">
                  {skill}
                </Badge>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border-default bg-canvas p-4">
            <button
              type="button"
              onClick={() => setShowVacancy((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-ink-primary cursor-pointer"
            >
              <span>Описание вакансии</span>
              {showVacancy ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {showVacancy ? (
              <p className="mt-3 whitespace-pre-wrap text-xs text-ink-secondary leading-relaxed">
                {bridge.vacancyDescription}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Формат тренировки по пробелам"
              value={format}
              onChange={(e) => setFormat(e.target.value as TrainingFormat)}
              options={formatOptions}
            />

            <label className="flex items-start gap-3 rounded-lg border border-border-default bg-canvas p-3 cursor-pointer mt-auto">
              <input
                type="checkbox"
                checked={isExamMode}
                onChange={(e) => setIsExamMode(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-accent"
              />
              <span className="text-xs">
                <span className="flex items-center gap-1 font-semibold text-ink-primary">
                  <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                  Режим экзамена
                </span>
                <span className="text-ink-secondary">Таймер 3 мин, без подсказок</span>
              </span>
            </label>
          </div>

          {startError ? (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
              {startError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/integrations"
              className="text-xs font-medium text-ink-secondary hover:text-ink-primary hover:underline"
            >
              Настройки API и Telegram-бота →
            </Link>
            <Button
              size="lg"
              disabled={starting}
              onClick={() => void handleStartGapTraining()}
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                {starting ? "Генерируем задание..." : "Начать тренировку по пробелам"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
