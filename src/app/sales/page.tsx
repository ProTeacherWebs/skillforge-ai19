"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  ShieldAlert,
} from "lucide-react";
import {
  BUSINESS_SPHERES,
  CLIENT_PERSONAS,
  getMethodologyByCode,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
} from "@/lib/domain/methodologies";
import type {
  ClientPersona,
  DifficultyLevel,
  MethodologyCode,
  SalesFormat,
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
import { Textarea } from "@/components/ui/textarea";

function SalesConfiguratorInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile } = useProfile();

  const initialMethod = React.useMemo(() => {
    const param = searchParams.get("methodology")?.toUpperCase();
    const exists = SALES_METHODOLOGIES.some((m) => m.code === param);
    return (exists ? param : "PAS") as MethodologyCode;
  }, [searchParams]);

  const [methodologyCode, setMethodologyCode] =
    React.useState<MethodologyCode>(initialMethod);
  const [sphereMode, setSphereMode] = React.useState<"preset" | "custom">("preset");
  const [businessSphere, setBusinessSphere] = React.useState(BUSINESS_SPHERES[0]);
  const [customSphere, setCustomSphere] = React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("adaptive");
  const [format, setFormat] = React.useState<SalesFormat>("objection_handling");
  const [persona, setPersona] = React.useState<ClientPersona>("skeptical");
  const [customProduct, setCustomProduct] = React.useState("");
  const [customAudience, setCustomAudience] = React.useState("");
  const [isExamMode, setIsExamMode] = React.useState(false);
  const [examTimeLimitSec, setExamTimeLimitSec] = React.useState(
    String(profile.examTimeLimitSec || 180)
  );
  const [starting, setStarting] = React.useState(false);
  const [startError, setStartError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setMethodologyCode(initialMethod);
  }, [initialMethod]);

  const selectedMethodology = getMethodologyByCode(methodologyCode);
  const selectedFormat =
    SALES_FORMATS.find((f) => f.id === format) ?? SALES_FORMATS[0];
  const selectedPersona =
    CLIENT_PERSONAS.find((p) => p.id === persona) ?? CLIENT_PERSONAS[0];

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setStartError(null);
    setStarting(true);

    const resolvedSphere =
      sphereMode === "custom" && customSphere.trim()
        ? customSphere.trim()
        : businessSphere;

    try {
      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: "sales",
          format,
          difficulty,
          isExamMode,
          examTimeLimitSec: Number(examTimeLimitSec) || 180,
          methodology: methodologyCode,
          businessSphere: resolvedSphere,
          clientPersona: persona,
          customProduct: customProduct.trim() || undefined,
          customAudience: customAudience.trim() || undefined,
        }),
      });

      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setStartError(
          data.error ?? "Не удалось запустить тренировку через AI API."
        );
        return;
      }

      router.push(`/training/${data.session.id}`);
    } catch {
      setStartError("Ошибка сети при обращении к серверу.");
    } finally {
      setStarting(false);
    }
  };

  return (
    <form onSubmit={handleStart} className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="sales">Продажи и маркетинг</Badge>
            <Badge variant="outline">12 методик</Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-ink-primary">
            Настройка тренировки продаж и текстов
          </h2>
          <p className="text-sm text-ink-secondary">
            Выберите методику, сферу бизнеса, сложность, формат и характер клиента.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/scenarios"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Свои сценарии</span>
          </Link>
          <Link
            href="/knowledge"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Теория методик</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle>1. Выберите методику (12 фреймворков)</CardTitle>
              <CardDescription>
                AI проверит соблюдение каждого шага выбранной методики и покажет
                улучшенную версию ответа.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {SALES_METHODOLOGIES.map((m) => {
                const active = m.code === methodologyCode;
                return (
                  <button
                    key={m.code}
                    type="button"
                    onClick={() => setMethodologyCode(m.code)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors cursor-pointer",
                      active
                        ? "border-sales bg-sales-soft"
                        : "border-border-default bg-canvas hover:border-border-strong"
                    )}
                  >
                    <span className="font-mono text-sm font-bold text-ink-primary">
                      {m.code}
                    </span>
                    <span className="line-clamp-2 text-[11px] text-ink-secondary leading-snug">
                      {m.tagline}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Формат тренировки</CardTitle>
              <CardDescription>
                Диалоги с клиентом, возражения, презентация или составление продающего текста.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SALES_FORMATS.map((fmt) => {
                const active = fmt.id === format;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setFormat(fmt.id)}
                    className={cn(
                      "flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors cursor-pointer",
                      active
                        ? "border-accent bg-accent-soft"
                        : "border-border-default bg-canvas hover:border-border-strong"
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink-primary">
                        {fmt.title}
                      </span>
                      {active ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                      ) : null}
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      {fmt.description}
                    </p>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. Сфера бизнеса, сложность и характер клиента</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Select
                    label="Сфера бизнеса"
                    value={sphereMode === "custom" ? "__custom__" : businessSphere}
                    onChange={(e) => {
                      if (e.target.value === "__custom__") {
                        setSphereMode("custom");
                      } else {
                        setSphereMode("preset");
                        setBusinessSphere(e.target.value);
                      }
                    }}
                    options={[
                      ...BUSINESS_SPHERES.map((s) => ({ value: s, label: s })),
                      { value: "__custom__", label: "Своя сфера (ввести вручную)" },
                    ]}
                  />
                  {sphereMode === "custom" ? (
                    <Input
                      placeholder="Например, B2B-оборудование для стоматологий"
                      value={customSphere}
                      onChange={(e) => setCustomSphere(e.target.value)}
                    />
                  ) : null}
                </div>

                <Select
                  label="Уровень сложности"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  options={[
                    { value: "adaptive", label: "Адаптивный (по вашим оценкам)" },
                    { value: "junior", label: "Junior (базовые сценарии)" },
                    { value: "middle", label: "Middle (реалистичное сопротивление)" },
                    { value: "senior", label: "Senior (жёсткие ЛПР и сложные сделки)" },
                  ]}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink-primary">
                    Характер клиента
                  </span>
                  {!selectedFormat.isDialog ? (
                    <span className="text-xs text-ink-tertiary">
                      Учитывается как профиль читателя при проверке текста
                    </span>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {CLIENT_PERSONAS.map((p) => {
                    const active = p.id === persona;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPersona(p.id)}
                        className={cn(
                          "flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors cursor-pointer",
                          active
                            ? "border-accent bg-accent-soft"
                            : "border-border-default bg-canvas hover:border-border-strong"
                        )}
                      >
                        <span className="text-xs font-semibold text-ink-primary">
                          {p.title}
                        </span>
                        <span className="text-[11px] text-ink-secondary leading-snug">
                          {p.shortDesc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-border-default pt-4 sm:grid-cols-2">
                <Textarea
                  label="Ваш продукт или услуга (опционально)"
                  placeholder="Оставьте пустым, чтобы AI сгенерировал продукт под выбранную сферу"
                  value={customProduct}
                  onChange={(e) => setCustomProduct(e.target.value)}
                  className="min-h-20"
                />
                <Textarea
                  label="Целевая аудитория / ЛПР (опционально)"
                  placeholder="Например: коммерческий директор компании от 50 сотрудников"
                  value={customAudience}
                  onChange={(e) => setCustomAudience(e.target.value)}
                  className="min-h-20"
                />
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-border-default bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isExamMode}
                    onChange={(e) => setIsExamMode(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-accent"
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
                      <ShieldAlert className="h-4 w-4 text-warning" />
                      Режим экзамена
                    </span>
                    <span className="block text-xs text-ink-secondary">
                      Обратный таймер на каждый ответ, подсказки отключены, оценки
                      показываются только после завершения.
                    </span>
                  </span>
                </label>

                {isExamMode ? (
                  <div className="sm:w-48 shrink-0">
                    <Select
                      value={examTimeLimitSec}
                      onChange={(e) => setExamTimeLimitSec(e.target.value)}
                      options={[
                        { value: "90", label: "90 сек / шаг" },
                        { value: "120", label: "2 мин / шаг" },
                        { value: "180", label: "3 мин / шаг" },
                        { value: "300", label: "5 мин / шаг" },
                      ]}
                    />
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="sales">{selectedMethodology.code}</Badge>
                <span className="text-xs text-ink-tertiary">Шпаргалка методики</span>
              </div>
              <CardTitle className="mt-1">{selectedMethodology.name}</CardTitle>
              <CardDescription>{selectedMethodology.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                  Этапы проверки
                </div>
                {selectedMethodology.steps.map((step) => (
                  <div
                    key={step.code}
                    className="rounded-lg border border-border-default bg-canvas p-2.5 text-xs"
                  >
                    <div className="font-semibold text-ink-primary">
                      {step.code} · {step.title}
                    </div>
                    <div className="mt-0.5 text-ink-secondary">{step.description}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs">
                <div className="font-semibold text-ink-primary">
                  Тактика под характер «{selectedPersona.title}»
                </div>
                <p className="mt-1 text-ink-secondary">{selectedPersona.tactics}</p>
              </div>

              {isExamMode ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs font-medium text-warning">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>Экзамен: {examTimeLimitSec} сек на ответ, без подсказок</span>
                </div>
              ) : null}

              {startError ? (
                <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                  {startError}
                </div>
              ) : null}

              <Button
                type="submit"
                size="lg"
                isLoading={starting}
                className="w-full"
              >
                <Play className="h-4 w-4" />
                <span>{starting ? "Генерация задания AI…" : "Начать тренировку"}</span>
                {!starting ? <ArrowRight className="h-4 w-4" /> : null}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}

export default function SalesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="rounded-xl border border-border-default bg-surface p-6 text-sm text-ink-secondary">
          Загрузка конфигуратора продаж…
        </div>
      }
    >
      <SalesConfiguratorInner />
    </React.Suspense>
  );
}
