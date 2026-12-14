import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Mic,
  SlidersHorizontal,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SALES_METHODS = [
  "PAS",
  "AIDA",
  "BAB",
  "4P",
  "4U",
  "FAB",
  "ACCA",
  "PASTOR",
  "QUEST",
  "SLAP",
  "STAR",
  "HSO",
];

const SALES_FORMATS = [
  "Симуляция общения с клиентом",
  "Отработка возражений",
  "Составление продающих текстов",
  "Презентация товаров и услуг",
];

const INTERVIEW_FORMATS = [
  "Свободный ответ с развёрнутым разбором",
  "Тестирование с вариантами ответов",
  "Симуляция собеседования с уточняющими вопросами",
  "Решение практических кейсов",
  "Поиск и исправление ошибок в решении",
];

const SYSTEM_CAPABILITIES = [
  {
    icon: SlidersHorizontal,
    title: "Адаптивная сложность",
    description:
      "Уровень заданий автоматически подстраивается под ваши последние оценки от Junior до Senior/Lead.",
    href: "/dashboard",
    linkLabel: "Открыть дашборд",
  },
  {
    icon: AlertTriangle,
    title: "Работа над ошибками",
    description:
      "Ответы ниже 70 баллов и пропущенные этапы методик попадают в очередь прицельного повторения.",
    href: "/mistakes",
    linkLabel: "Разобрать ошибки",
  },
  {
    icon: Compass,
    title: "AI-план обучения и база знаний",
    description:
      "Персональный план по вашим слабым темам и справочник с примерами «плохо vs хорошо».",
    href: "/knowledge",
    linkLabel: "Перейти к теории",
  },
  {
    icon: Bot,
    title: "Telegram-бот и Resume Bridge API",
    description:
      "Тренировки в Telegram полностью на кнопках и короткие ссылки из внешнего конструктора резюме.",
    href: "/integrations",
    linkLabel: "Настроить интеграции",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-8 pb-8">
      {/* Editorial Hero */}
      <section className="rounded-2xl border border-border-default bg-surface p-6 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-6 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">AI-тренажёр навыков</Badge>
            <Badge variant="outline">100-балльная оценка</Badge>
            <Badge variant="outline">Текст и голос</Badge>
          </div>

          <div className="flex flex-col gap-3">
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-4xl">
              Практика переговоров, копирайтинга и собеседований с разбором по критериям
            </h2>
            <p className="text-base text-ink-secondary leading-relaxed max-w-3xl">
              SkillForge AI моделирует требовательных клиентов и технических интервьюеров,
              сохраняет контекст диалога, проверяет соблюдение методик шаг за шагом и
              показывает улучшенный вариант вашего ответа.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/sales"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <TrendingUp className="h-4 w-4" />
              <span>Тренажёр продаж</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/interviews"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border-strong bg-surface px-5 text-sm font-medium text-ink-primary hover:bg-subtle transition-colors"
            >
              <Briefcase className="h-4 w-4 text-interview" />
              <span>Подготовка к собеседованиям</span>
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
            >
              <span>Мой прогресс</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-border-default pt-6 sm:grid-cols-4">
            <div>
              <div className="font-mono text-xl font-bold text-ink-primary">12</div>
              <div className="text-xs text-ink-secondary">методик продаж и текстов</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-ink-primary">5</div>
              <div className="text-xs text-ink-secondary">форматов собеседований</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-ink-primary">0–100</div>
              <div className="text-xs text-ink-secondary">аргументированная оценка</div>
            </div>
            <div className="flex items-start gap-2">
              <Mic className="mt-1 h-4 w-4 shrink-0 text-accent" />
              <div>
                <div className="text-sm font-semibold text-ink-primary">Голос + текст</div>
                <div className="text-xs text-ink-secondary">распознавание речи ru-RU</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two Core Modules */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Module 1: Sales & Marketing */}
        <Card className="flex flex-col justify-between border-l-4 border-l-sales">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="sales">Направление 1</Badge>
              <span className="font-mono text-xs text-ink-tertiary">4 характера клиента</span>
            </div>
            <CardTitle className="mt-2 text-xl">Тренажёр продаж и маркетинга</CardTitle>
            <CardDescription>
              Отработка переговоров, возражений, питчей и продающих текстов с проверкой
              каждого этапа выбранной методики.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                12 методик
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SALES_METHODS.map((method) => (
                  <span
                    key={method}
                    className="rounded-md border border-border-default bg-canvas px-2 py-0.5 font-mono text-xs font-medium text-ink-primary"
                  >
                    {method}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                Форматы и характеры
              </div>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {SALES_FORMATS.map((fmt) => (
                  <li key={fmt} className="flex items-start gap-2 text-xs text-ink-secondary">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sales" />
                    <span>{fmt}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-ink-tertiary">
                Характер клиента: скептичный, агрессивный, сомневающийся, заинтересованный +
                конструктор собственных сценариев.
              </p>
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href="/sales"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink-primary px-4 text-sm font-medium text-canvas hover:opacity-90 transition-opacity"
              >
                <span>Запустить тренировку продаж</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/scenarios"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
              >
                <span>Свой сценарий</span>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Module 2: Job Interviews */}
        <Card className="flex flex-col justify-between border-l-4 border-l-interview">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <Badge variant="interview">Направление 2</Badge>
              <span className="font-mono text-xs text-ink-tertiary">Режим экзамена с таймером</span>
            </div>
            <CardTitle className="mt-2 text-xl">Подготовка к собеседованиям</CardTitle>
            <CardDescription>
              Выбор направления, специализации и уровня сложности или загрузка описания
              конкретной вакансии для индивидуального интервью.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                5 форматов оценки
              </div>
              <ul className="flex flex-col gap-1.5">
                {INTERVIEW_FORMATS.map((fmt) => (
                  <li key={fmt} className="flex items-start gap-2 text-xs text-ink-secondary">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-interview" />
                    <span>{fmt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-ink-secondary">
              <span className="font-semibold text-ink-primary">Подготовка по вакансии:</span>{" "}
              вставьте текст вакансии — AI выделит ключевые требования, стек и соберёт
              прицельную серию вопросов с уточнениями.
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                href="/interviews"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink-primary px-4 text-sm font-medium text-canvas hover:opacity-90 transition-opacity"
              >
                <span>Начать собеседование</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/knowledge"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
              >
                <BookOpen className="h-4 w-4" />
                <span>База знаний</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Platform Features */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold tracking-tight text-ink-primary">
            Системные возможности платформы
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {SYSTEM_CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.title} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-subtle text-ink-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <CardTitle className="mt-3 text-base">{cap.title}</CardTitle>
                  <CardDescription className="text-xs">{cap.description}</CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <Link
                    href={cap.href}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                  >
                    <span>{cap.linkLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
