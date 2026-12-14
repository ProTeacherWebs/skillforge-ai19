"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  FileSearch,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  DIFFICULTY_OPTIONS,
  INTERVIEW_DOMAINS,
  INTERVIEW_FORMATS,
  SAMPLE_VACANCY_TEXT,
} from "@/lib/domain/interviews";
import type {
  DifficultyLevel,
  InterviewFormat,
  VacancyAnalysis,
} from "@/lib/domain/training-types";
import { cn } from "@/lib/utils";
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
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export default function InterviewsPage() {
  const router = useRouter();
  const { profile } = useProfile();

  const [modeTab, setModeTab] = React.useState<"params" | "vacancy">("params");

  // Mode 1: By params
  const [domainId, setDomainId] = React.useState(INTERVIEW_DOMAINS[0].id);
  const currentDomain =
    INTERVIEW_DOMAINS.find((d) => d.id === domainId) ?? INTERVIEW_DOMAINS[0];
  const [specMode, setSpecMode] = React.useState<"preset" | "custom">("preset");
  const [specialization, setSpecialization] = React.useState(
    currentDomain.specializations[0]
  );
  const [customSpec, setCustomSpec] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("adaptive");
  const [format, setFormat] = React.useState<InterviewFormat>("real_interview");
  const [isExamMode, setIsExamMode] = React.useState(false);
  const [examTimeLimitSec, setExamTimeLimitSec] = React.useState(
    String(profile.examTimeLimitSec || 180)
  );
  const [startingParams, setStartingParams] = React.useState(false);
  const [paramsError, setParamsError] = React.useState<string | null>(null);

  // Mode 2: By vacancy
  const [vacancyText, setVacancyText] = React.useState("");
  const [vacancyAnalysis, setVacancyAnalysis] =
    React.useState<VacancyAnalysis | null>(null);
  const [vacancyFormat, setVacancyFormat] =
    React.useState<InterviewFormat>("real_interview");
  const [vacancyExamMode, setVacancyExamMode] = React.useState(false);
  const [analyzingVacancy, setAnalyzingVacancy] = React.useState(false);
  const [startingVacancy, setStartingVacancy] = React.useState(false);
  const [vacancyError, setVacancyError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setSpecialization(currentDomain.specializations[0]);
    setSpecMode("preset");
  }, [currentDomain]);

  const parseVacancyViaApi = async (text: string): Promise<VacancyAnalysis | null> => {
    const res = await fetch("/api/interviews/parse-vacancy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vacancyText: text }),
    });
    const data = (await res.json()) as {
      analysis?: VacancyAnalysis;
      error?: string;
    };
    if (!res.ok || !data.analysis) {
      setVacancyError(data.error ?? "Не удалось проанализировать вакансию.");
      return null;
    }
    return data.analysis;
  };

  const handleAnalyzeVacancy = async () => {
    setVacancyError(null);
    if (vacancyText.trim().length < 30) {
      setVacancyError(
        "Вставьте текст вакансии минимум на 30 символов (или нажмите «Вставить пример вакансии»)."
      );
      return;
    }
    setAnalyzingVacancy(true);
    try {
      const analysis = await parseVacancyViaApi(vacancyText.trim());
      if (analysis) setVacancyAnalysis(analysis);
    } catch {
      setVacancyError("Ошибка сети при анализе вакансии.");
    } finally {
      setAnalyzingVacancy(false);
    }
  };

  const handleStartByParams = async (e: React.FormEvent) => {
    e.preventDefault();
    setParamsError(null);
    setStartingParams(true);

    const resolvedSpec =
      specMode === "custom" && customSpec.trim()
        ? customSpec.trim()
        : specialization;

    try {
      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "interview",
          format,
          difficulty,
          isExamMode,
          examTimeLimitSec: Number(examTimeLimitSec) || 180,
          interviewDomain: currentDomain.title,
          interviewSpecialization: resolvedSpec,
        }),
      });
      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setParamsError(data.error ?? "Не удалось запустить собеседование.");
        return;
      }
      router.push(`/training/${data.session.id}`);
    } catch {
      setParamsError("Ошибка сети при старте собеседования.");
    } finally {
      setStartingParams(false);
    }
  };

  const handleStartByVacancy = async () => {
    setVacancyError(null);
    if (vacancyText.trim().length < 30) {
      setVacancyError("Сначала вставьте описание вакансии (минимум 30 символов).");
      return;
    }

    setStartingVacancy(true);
    try {
      const analysis =
        vacancyAnalysis ?? (await parseVacancyViaApi(vacancyText.trim()));
      if (!analysis) return;
      setVacancyAnalysis(analysis);

      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "interview",
          format: vacancyFormat,
          difficulty: analysis.grade,
          isExamMode: vacancyExamMode,
          examTimeLimitSec: Number(examTimeLimitSec) || 180,
          interviewDomain: analysis.role,
          interviewSpecialization: analysis.mustHaveSkills.slice(0, 3).join(", "),
          vacancyText: vacancyText.trim(),
          vacancyAnalysis: analysis,
        }),
      });
      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setVacancyError(data.error ?? "Не удалось запустить интервью по вакансии.");
        return;
      }
      router.push(`/training/${data.session.id}`);
    } catch {
      setVacancyError("Ошибка сети при запуске интервью по вакансии.");
    } finally {
      setStartingVacancy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="interview">Собеседования</Badge>
            <Badge variant="outline">5 форматов + разбор вакансии</Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-ink-primary">
            Подготовка к собеседованиям
          </h2>
          <p className="text-sm text-ink-secondary">
            Выберите направление и формат тренировки или загрузите реальную вакансию для
            индивидуального интервью.
          </p>
        </div>
      </div>

      <Tabs
        value={modeTab}
        onValueChange={(v) => setModeTab(v as "params" | "vacancy")}
      >
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="params" className="gap-2">
            <Briefcase className="h-4 w-4" />
            <span>По параметрам</span>
          </TabsTrigger>
          <TabsTrigger value="vacancy" className="gap-2">
            <FileSearch className="h-4 w-4" />
            <span>По конкретной вакансии</span>
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: By Params */}
        <TabsContent value="params">
          <form onSubmit={handleStartByParams} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-8">
              <Card>
                <CardHeader>
                  <CardTitle>1. Направление, специализация и уровень</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Select
                    label="Профессиональное направление"
                    value={domainId}
                    onChange={(e) => setDomainId(e.target.value)}
                    options={INTERVIEW_DOMAINS.map((d) => ({
                      value: d.id,
                      label: d.title,
                    }))}
                  />

                  <div className="flex flex-col gap-2">
                    <Select
                      label="Специализация"
                      value={specMode === "custom" ? "__custom__" : specialization}
                      onChange={(e) => {
                        if (e.target.value === "__custom__") {
                          setSpecMode("custom");
                        } else {
                          setSpecMode("preset");
                          setSpecialization(e.target.value);
                        }
                      }}
                      options={[
                        ...currentDomain.specializations.map((s) => ({
                          value: s,
                          label: s,
                        })),
                        { value: "__custom__", label: "Своя специализация" },
                      ]}
                    />
                    {specMode === "custom" ? (
                      <Input
                        placeholder="Введите стек или специализацию"
                        value={customSpec}
                        onChange={(e) => setCustomSpec(e.target.value)}
                      />
                    ) : null}
                  </div>

                  <Select
                    label="Уровень сложности"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as DifficultyLevel)
                    }
                    options={DIFFICULTY_OPTIONS}
                  />

                  <Select
                    label="Таймер (для режима экзамена)"
                    value={examTimeLimitSec}
                    onChange={(e) => setExamTimeLimitSec(e.target.value)}
                    options={[
                      { value: "90", label: "90 секунд на вопрос" },
                      { value: "120", label: "2 минуты на вопрос" },
                      { value: "180", label: "3 минуты на вопрос" },
                      { value: "300", label: "5 минут на вопрос" },
                    ]}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>2. Выберите формат собеседования (5 форматов)</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {INTERVIEW_FORMATS.map((fmt) => {
                    const active = fmt.id === format;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setFormat(fmt.id)}
                        className={cn(
                          "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors cursor-pointer",
                          active
                            ? "border-interview bg-interview-soft"
                            : "border-border-default bg-canvas hover:border-border-strong"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink-primary">
                            {fmt.title}
                          </span>
                          <Badge variant={active ? "interview" : "default"}>
                            {fmt.badge}
                          </Badge>
                        </div>
                        <p className="text-xs text-ink-secondary leading-relaxed">
                          {fmt.shortDesc}
                        </p>
                      </button>
                    );
                  })}
                </CardContent>
              </Card>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-4">
              <Card className="sticky top-20">
                <CardHeader>
                  <Badge variant="interview" className="w-fit">
                    Параметры сессии
                  </Badge>
                  <CardTitle className="mt-1">{currentDomain.title}</CardTitle>
                  <CardDescription>
                    {specMode === "custom" && customSpec.trim()
                      ? customSpec.trim()
                      : specialization}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs flex flex-col gap-1.5">
                    <div className="flex justify-between">
                      <span className="text-ink-tertiary">Формат:</span>
                      <span className="font-medium text-ink-primary">
                        {INTERVIEW_FORMATS.find((f) => f.id === format)?.title}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-tertiary">Сложность:</span>
                      <span className="font-medium text-ink-primary">
                        {
                          DIFFICULTY_OPTIONS.find((d) => d.value === difficulty)
                            ?.label
                        }
                      </span>
                    </div>
                  </div>

                  <label className="flex items-start gap-3 rounded-lg border border-border-default bg-canvas p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isExamMode}
                      onChange={(e) => setIsExamMode(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-accent"
                    />
                    <span className="text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-ink-primary">
                        <ShieldAlert className="h-3.5 w-3.5 text-warning" />
                        Режим экзамена
                      </span>
                      <span className="mt-0.5 block text-ink-secondary">
                        Таймер {examTimeLimitSec} сек на вопрос, без подсказок, итоги в конце.
                      </span>
                    </span>
                  </label>

                  {paramsError ? (
                    <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                      {paramsError}
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    size="lg"
                    isLoading={startingParams}
                    className="w-full"
                  >
                    <Play className="h-4 w-4" />
                    <span>
                      {startingParams ? "Генерация интервью AI…" : "Начать собеседование"}
                    </span>
                    {!startingParams ? <ArrowRight className="h-4 w-4" /> : null}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </form>
        </TabsContent>

        {/* Tab 2: By Specific Vacancy */}
        <TabsContent value="vacancy">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Вставьте описание вакансии</CardTitle>
                    <CardDescription>
                      AI извлечёт требования, стек и подготовит индивидуальный план
                      собеседования.
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setVacancyText(SAMPLE_VACANCY_TEXT);
                      setVacancyError(null);
                    }}
                  >
                    Вставить пример вакансии
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <Textarea
                  value={vacancyText}
                  onChange={(e) => setVacancyText(e.target.value)}
                  placeholder="Скопируйте сюда текст вакансии: должность, стек, обязанности и требования к кандидату..."
                  className="min-h-60 font-sans"
                />

                {vacancyError ? (
                  <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                    {vacancyError}
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Select
                    label="Формат интервью по вакансии"
                    value={vacancyFormat}
                    onChange={(e) =>
                      setVacancyFormat(e.target.value as InterviewFormat)
                    }
                    options={INTERVIEW_FORMATS.map((f) => ({
                      value: f.id,
                      label: f.title,
                    }))}
                  />

                  <label className="flex items-start gap-3 rounded-lg border border-border-default bg-canvas p-3 cursor-pointer mt-auto">
                    <input
                      type="checkbox"
                      checked={vacancyExamMode}
                      onChange={(e) => setVacancyExamMode(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-accent"
                    />
                    <span className="text-xs">
                      <span className="font-semibold text-ink-primary flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-warning" />
                        Включить режим экзамена
                      </span>
                      <span className="text-ink-secondary">
                        Без подсказок, с таймером на ответ
                      </span>
                    </span>
                  </label>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <Button
                    variant="secondary"
                    isLoading={analyzingVacancy}
                    onClick={() => void handleAnalyzeVacancy()}
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Проанализировать требования</span>
                  </Button>
                  <Button
                    isLoading={startingVacancy}
                    onClick={() => void handleStartByVacancy()}
                  >
                    <Play className="h-4 w-4" />
                    <span>Запустить индивидуальное интервью</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Разбор требований вакансии</CardTitle>
                <CardDescription>
                  Серверный AI-парсер выделяет грейд, обязательные навыки и план из 5
                  этапов интервью.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {vacancyAnalysis ? (
                  <div className="flex flex-col gap-4">
                    <div className="rounded-lg border border-border-default bg-canvas p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink-primary">
                          {vacancyAnalysis.role}
                        </span>
                        <Badge variant="interview" className="uppercase">
                          {vacancyAnalysis.grade}
                        </Badge>
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                        Ключевые требования (Must-have)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {vacancyAnalysis.mustHaveSkills.map((skill) => (
                          <Badge key={skill} variant="primary">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                        Софт-скиллы и акценты
                      </div>
                      <ul className="flex flex-col gap-1 text-xs text-ink-secondary">
                        {vacancyAnalysis.softSkills.map((s) => (
                          <li key={s} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-interview" />
                            <span>{s}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                        План собеседования
                      </div>
                      <ol className="list-decimal list-inside flex flex-col gap-1.5 text-xs text-ink-secondary">
                        {vacancyAnalysis.interviewPlan.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center text-xs text-ink-secondary">
                    Вставьте текст вакансии слева и нажмите «Проанализировать требования»,
                    чтобы увидеть выделенный стек и план вопросов.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
