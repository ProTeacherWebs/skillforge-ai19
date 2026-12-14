"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Play,
  ShieldAlert,
  Target,
} from "lucide-react";
import {
  analyzeVacancyLocally,
  createPreviewSession,
} from "@/lib/client/training-preview-store";
import {
  getLocalBridgeSession,
  type ResumeBridgePayload,
} from "@/lib/client/workspace-preview-store";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type { InterviewFormat } from "@/lib/domain/training-types";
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

  const [payload, setPayload] = React.useState<ResumeBridgePayload | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [format, setFormat] = React.useState<InterviewFormat>("real_interview");
  const [isExamMode, setIsExamMode] = React.useState(false);
  const [showVacancy, setShowVacancy] = React.useState(false);

  React.useEffect(() => {
    setPayload(getLocalBridgeSession(code));
    setLoaded(true);
  }, [code]);

  const handleStartGapTraining = () => {
    if (!payload) return;
    const baseAnalysis = analyzeVacancyLocally(payload.vacancyDescription);
    const mergedAnalysis = {
      ...baseAnalysis,
      role: payload.position,
      mustHaveSkills: payload.missingSkills,
      focusAreas: payload.missingSkills.slice(0, 3),
      interviewPlan: payload.missingSkills.map(
        (skill, i) => `Шаг ${i + 1}: Проверка и отработка пробела «${skill}»`
      ),
    };

    const session = createPreviewSession({
      track: "interview",
      format,
      difficulty: mergedAnalysis.grade,
      isExamMode,
      examTimeLimitSec: 180,
      interviewDomain: payload.position,
      interviewSpecialization: payload.missingSkills.join(", "),
      vacancyText: payload.vacancyDescription,
      vacancyAnalysis: mergedAnalysis,
    });

    router.push(`/training/${session.id}`);
  };

  if (!loaded) {
    return (
      <div className="rounded-xl border border-border-default bg-surface p-6 text-sm text-ink-secondary">
        Загрузка персональной программы…
      </div>
    );
  }

  if (!payload) {
    return (
      <Card className="max-w-lg mx-auto mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-warning" />
            <span>Ссылка не найдена или истекла</span>
          </CardTitle>
          <CardDescription>
            Код <code>{code}</code> не обнаружен в локальном предпросмотре. Вы можете
            создать новую тестовую ссылку в разделе интеграций или открыть{" "}
            <code>/r/demo</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link
            href="/r/demo"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white"
          >
            Открыть /r/demo
          </Link>
          <Link
            href="/integrations"
            className="inline-flex h-10 items-center rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary"
          >
            В песочницу интеграций
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-8">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="interview">Импорт из конструктора резюме</Badge>
            <span className="font-mono text-xs text-ink-tertiary">
              Код: {payload.shortCode}
            </span>
          </div>
          <CardTitle className="mt-2 text-2xl">
            {payload.candidateName
              ? `${payload.candidateName}, тренировка под «${payload.position}»`
              : `Тренировка под «${payload.position}»`}
          </CardTitle>
          <CardDescription>
            Персональная программа сфокусирована на недостающих навыках из анализа вашего
            резюме.
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-6">
          <div className="rounded-xl border border-border-default bg-canvas p-4">
            <ProgressBar
              value={payload.matchPercent}
              label="Текущее совпадение резюме с вакансией"
              showPercent
              tone={
                payload.matchPercent >= 75
                  ? "success"
                  : payload.matchPercent >= 50
                    ? "warning"
                    : "danger"
              }
            />
          </div>

          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              <Target className="h-3.5 w-3.5 text-interview" />
              <span>Недостающие навыки для отработки ({payload.missingSkills.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {payload.missingSkills.map((skill) => (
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
                {payload.vacancyDescription}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Формат тренировки по пробелам"
              value={format}
              onChange={(e) => setFormat(e.target.value as InterviewFormat)}
              options={INTERVIEW_FORMATS.map((f) => ({
                value: f.id,
                label: f.title,
              }))}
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/integrations"
              className="text-xs font-medium text-ink-secondary hover:text-ink-primary hover:underline"
            >
              Настройки API и Telegram-бота →
            </Link>
            <Button size="lg" onClick={handleStartGapTraining}>
              <Play className="h-4 w-4" />
              <span>Начать тренировку по пробелам</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
