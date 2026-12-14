"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Eye, Search } from "lucide-react";
import { listPreviewSessions } from "@/lib/client/training-preview-store";
import { SALES_FORMATS } from "@/lib/domain/methodologies";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type { TrainingSessionData } from "@/lib/domain/training-types";
import { EvaluationCard } from "@/components/training/evaluation-card";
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
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";

export default function HistoryPage() {
  const [sessions, setSessions] = React.useState<TrainingSessionData[]>([]);
  const [trackFilter, setTrackFilter] = React.useState<"all" | "sales" | "interview">("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "completed">("all");
  const [query, setQuery] = React.useState("");
  const [selectedSession, setSelectedSession] =
    React.useState<TrainingSessionData | null>(null);

  React.useEffect(() => {
    setSessions(listPreviewSessions());
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (trackFilter !== "all" && s.config.track !== trackFilter) return false;
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (q && !s.topic.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sessions, trackFilter, statusFilter, query]);

  const getFormatTitle = (s: TrainingSessionData) => {
    if (s.config.track === "sales") {
      return (
        SALES_FORMATS.find((f) => f.id === s.config.format)?.title ?? s.config.format
      );
    }
    return (
      INTERVIEW_FORMATS.find((f) => f.id === s.config.format)?.title ?? s.config.format
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            История тренировок
          </h2>
          <p className="text-sm text-ink-secondary">
            Фильтруйте прошлые сессии, открывайте полную стенограмму диалога и разбор ответов.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/sales"
            className="inline-flex h-9 items-center rounded-lg bg-accent px-3.5 text-xs font-medium text-white"
          >
            Новая тренировка продаж
          </Link>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 pt-5 sm:grid-cols-3">
          <div className="relative">
            <Input
              placeholder="Поиск по теме, методике или вакансии..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-ink-tertiary" />
          </div>
          <Select
            value={trackFilter}
            onChange={(e) =>
              setTrackFilter(e.target.value as "all" | "sales" | "interview")
            }
            options={[
              { value: "all", label: "Все направления" },
              { value: "sales", label: "Продажи и маркетинг" },
              { value: "interview", label: "Собеседования" },
            ]}
          />
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "active" | "completed")
            }
            options={[
              { value: "all", label: "Любой статус" },
              { value: "completed", label: "Завершённые" },
              { value: "active", label: "Активные" },
            ]}
          />
        </CardContent>
      </Card>

      {/* Sessions List */}
      {filtered.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Сессий по заданному фильтру пока нет</CardTitle>
            <CardDescription>
              Пройдите первую тренировку в разделе продаж или собеседований — она сразу
              появится здесь с оценками и разбором.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link
              href="/sales"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white"
            >
              <span>Тренажёр продаж</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/interviews"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary"
            >
              <span>Собеседования</span>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((s) => (
            <Card key={s.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={s.config.track === "sales" ? "sales" : "interview"}
                    >
                      {s.config.track === "sales" ? "Продажи" : "Собеседование"}
                    </Badge>
                    <Badge variant="default">{getFormatTitle(s)}</Badge>
                    <Badge variant="outline" className="uppercase">
                      {s.difficultyEffective}
                    </Badge>
                    {s.config.isExamMode ? (
                      <Badge variant="warning">Экзамен</Badge>
                    ) : null}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-ink-primary">
                    {s.topic}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-tertiary">
                    {new Date(s.startedAt).toLocaleString("ru-RU")} · Оценено шагов:{" "}
                    {s.evaluations.length}/{s.totalSteps}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                    className="font-mono text-xs px-2.5 py-1"
                  >
                    {s.averageScore !== null ? `${s.averageScore}/100` : "Без оценки"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedSession(s)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Разбор</span>
                  </Button>
                  <Link
                    href={`/training/${s.id}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-subtle px-3 text-xs font-medium text-ink-primary hover:bg-border-default transition-colors"
                  >
                    <span>{s.status === "active" ? "Продолжить" : "Открыть"}</span>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.topic}
        description={
          selectedSession
            ? `Сессия от ${new Date(selectedSession.startedAt).toLocaleString("ru-RU")}`
            : undefined
        }
        className="max-w-3xl max-h-[85vh] overflow-y-auto"
      >
        {selectedSession ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                Стенограмма диалога ({selectedSession.messages.length})
              </div>
              {selectedSession.messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg border border-border-default bg-canvas p-3 text-xs"
                >
                  <div className="mb-1 flex justify-between font-semibold text-ink-primary">
                    <span>
                      {m.role === "user"
                        ? "Ваш ответ"
                        : m.role === "hint"
                          ? "Подсказка"
                          : "AI-сценарий"}
                    </span>
                    <span className="font-mono text-ink-tertiary">Шаг {m.stepNumber}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-ink-secondary">{m.content}</p>
                </div>
              ))}
            </div>

            {selectedSession.evaluations.length > 0 ? (
              <div className="flex flex-col gap-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
                  Детальные оценки
                </div>
                {selectedSession.evaluations.map((ev) => (
                  <EvaluationCard key={ev.id} evaluation={ev} />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
