"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Play,
  Search,
  XCircle,
} from "lucide-react";
import { SALES_METHODOLOGIES } from "@/lib/domain/methodologies";
import { INTERVIEW_KNOWLEDGE_GUIDES } from "@/lib/domain/knowledge-guides";
import type { MethodologyCode } from "@/lib/domain/training-types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function KnowledgePage() {
  const [tab, setTab] = React.useState<"sales" | "interviews">("sales");
  const [query, setQuery] = React.useState("");
  const [selectedCode, setSelectedCode] = React.useState<MethodologyCode>("PAS");

  const filteredMethods = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SALES_METHODOLOGIES;
    return SALES_METHODOLOGIES.filter(
      (m) =>
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.tagline.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
    );
  }, [query]);

  const activeMethod =
    filteredMethods.find((m) => m.code === selectedCode) ??
    filteredMethods[0] ??
    SALES_METHODOLOGIES[0];

  const filteredGuides = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INTERVIEW_KNOWLEDGE_GUIDES;
    return INTERVIEW_KNOWLEDGE_GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.tagline.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            База знаний: методики и гайды
          </h2>
          <p className="text-sm text-ink-secondary">
            Теория по всем 12 методикам продаж, разбор частых ошибок, примеры «плохо vs хорошо»
            и стратегии прохождения собеседований.
          </p>
        </div>
        <div className="w-full sm:w-72 relative">
          <Input
            placeholder="Поиск по методике или теме..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-ink-tertiary" />
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "sales" | "interviews")}
      >
        <TabsList>
          <TabsTrigger value="sales" className="gap-2">
            <BookOpen className="h-4 w-4" />
            <span>12 методик продаж</span>
          </TabsTrigger>
          <TabsTrigger value="interviews" className="gap-2">
            <Briefcase className="h-4 w-4" />
            <span>Гайды собеседований</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sales">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sidebar list */}
            <div className="flex flex-col gap-2 lg:col-span-4">
              {filteredMethods.length === 0 ? (
                <Card>
                  <CardContent className="py-6 text-xs text-ink-secondary">
                    По запросу «{query}» методики не найдены.
                  </CardContent>
                </Card>
              ) : (
                filteredMethods.map((m) => {
                  const active = m.code === activeMethod.code;
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => setSelectedCode(m.code)}
                      className={cn(
                        "flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors cursor-pointer",
                        active
                          ? "border-sales bg-sales-soft"
                          : "border-border-default bg-surface hover:border-border-strong"
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-ink-primary">
                          {m.code}
                        </span>
                        <span className="text-[11px] text-ink-tertiary">
                          {m.steps.length} шагов
                        </span>
                      </div>
                      <span className="text-xs text-ink-secondary">{m.tagline}</span>
                    </button>
                  );
                })
              )}
            </div>

            {/* Methodology Detail */}
            <Card className="lg:col-span-8">
              <CardHeader className="border-b border-border-default">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <Badge variant="sales">{activeMethod.code}</Badge>
                    <CardTitle className="mt-2 text-xl">
                      {activeMethod.name}
                    </CardTitle>
                    <CardDescription className="mt-1">
                      {activeMethod.description}
                    </CardDescription>
                  </div>
                  <Link
                    href={`/sales?methodology=${activeMethod.code}`}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                  >
                    <Play className="h-4 w-4" />
                    <span>Тренировать {activeMethod.code}</span>
                  </Link>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-6 pt-5">
                <div className="rounded-lg border border-border-default bg-canvas p-3.5 text-xs text-ink-secondary">
                  <span className="font-semibold text-ink-primary">
                    Когда применять:{" "}
                  </span>
                  {activeMethod.whenToUse}
                </div>

                {/* Steps */}
                <div className="flex flex-col gap-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                    Пошаговая структура
                  </div>
                  {activeMethod.steps.map((s, idx) => (
                    <div
                      key={`${s.code}_${idx}`}
                      className="rounded-xl border border-border-default bg-canvas p-3.5"
                    >
                      <div className="text-sm font-semibold text-ink-primary">
                        {idx + 1}. {s.code} — {s.title}
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary">
                        {s.description}
                      </p>
                      <p className="mt-1.5 text-xs text-accent">
                        Проверочный вопрос: {s.promptQuestion}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Common mistakes */}
                <div className="flex flex-col gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                    Типичные ошибки
                  </div>
                  <ul className="flex flex-col gap-1.5 text-xs text-ink-secondary">
                    {activeMethod.commonMistakes.map((err) => (
                      <li key={err} className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                        <span>{err}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bad vs Good */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-danger/30 bg-danger-soft p-4">
                    <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
                      <XCircle className="h-4 w-4" />
                      <span>Слабый пример</span>
                    </div>
                    <p className="text-xs text-ink-primary leading-relaxed">
                      {activeMethod.badExample}
                    </p>
                  </div>
                  <div className="rounded-xl border border-success/30 bg-success-soft p-4">
                    <div className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Сильный пример по {activeMethod.code}</span>
                    </div>
                    <p className="text-xs text-ink-primary leading-relaxed">
                      {activeMethod.goodExample}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="interviews">
          <div className="grid grid-cols-1 gap-6">
            {filteredGuides.map((guide) => (
              <Card key={guide.id}>
                <CardHeader className="border-b border-border-default">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Badge variant="interview">{guide.tagline}</Badge>
                      <CardTitle className="mt-2">{guide.title}</CardTitle>
                    </div>
                    <Link
                      href="/interviews"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-primary px-3.5 text-xs font-medium text-canvas"
                    >
                      <span>Отработать формат</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-4 pt-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                        Стратегия ответа
                      </div>
                      <ul className="flex flex-col gap-1.5 text-xs text-ink-secondary">
                        {guide.strategy.map((st) => (
                          <li key={st} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-interview" />
                            <span>{st}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                        Частые ошибки кандидатов
                      </div>
                      <ul className="flex flex-col gap-1.5 text-xs text-ink-secondary">
                        {guide.commonMistakes.map((m) => (
                          <li key={m} className="flex items-start gap-2">
                            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-danger/30 bg-danger-soft p-3.5 text-xs">
                      <div className="font-semibold text-danger mb-1">
                        Плохо
                      </div>
                      <p className="text-ink-primary">{guide.badExample}</p>
                    </div>
                    <div className="rounded-lg border border-success/30 bg-success-soft p-3.5 text-xs">
                      <div className="font-semibold text-success mb-1">
                        Хорошо
                      </div>
                      <p className="text-ink-primary">{guide.goodExample}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
