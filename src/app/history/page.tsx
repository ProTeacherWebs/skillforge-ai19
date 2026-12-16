"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Eye, Loader2, LogIn, RefreshCw, Search } from "lucide-react";
import { SALES_FORMATS } from "@/lib/domain/methodologies";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type { TrainingSessionListItemDto } from "@/lib/domain/training-engine";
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
  const [sessions, setSessions] = React.useState<TrainingSessionListItemDto[]>([]);
  const [authenticated, setAuthenticated] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [trackFilter, setTrackFilter] = React.useState<"all" | "sales" | "interview">("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "completed">("all");
  const [query, setQuery] = React.useState("");

  const [modalOpen, setModalOpen] = React.useState(false);
  const [detailLoading, setDetailLoading] = React.useState(false);
  const [detailError, setDetailError] = React.useState<string | null>(null);
  const [selectedSession, setSelectedSession] =
    React.useState<TrainingSessionData | null>(null);

  const loadSessions = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (trackFilter !== "all") params.set("track", trackFilter);
      if (statusFilter !== "all") params.set("status", statusFilter);
      params.set("limit", "100");

      const res = await fetch(`/api/trainings?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        sessions?: TrainingSessionListItemDto[];
        authenticated?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Не удалось загрузить историю тренировок.");
        return;
      }

      setAuthenticated(Boolean(data.authenticated));
      setSessions(data.sessions ?? []);
    } catch {
      setError("Ошибка сети при загрузке истории.");
    } finally {
      setLoading(false);
    }
  }, [trackFilter, statusFilter]);

  React.useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => s.topic.toLowerCase().includes(q));
  }, [sessions, query]);

  const getFormatTitle = (s: TrainingSessionListItemDto) => {
    if (s.track === "sales") {
      return SALES_FORMATS.find((f) => f.id === s.format)?.title ?? s.format;
    }
    return INTERVIEW_FORMATS.find((f) => f.id === s.format)?.title ?? s.format;
  };

  const handleOpenDetail = async (sessionId: string) => {
    setModalOpen(true);
    setSelectedSession(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/trainings/${sessionId}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionData;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setDetailError(data.error ?? "Не удалось загрузить детали сессии.");
        return;
      }
      setSelectedSession(data.session);
    } catch {
      setDetailError("Ошибка сети при загрузке разбора сессии.");
    } finally {
      setDetailLoading(false);
    }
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
            className="inline-flex h-9 items-center rounded-lg bg-accent px-3.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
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

      {error ? (
        <Card className="border-danger/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-danger">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadSessions()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Повторить</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* Sessions List */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl border border-border-default bg-surface"
            />
          ))}
        </div>
      ) : !authenticated ? (
        <Card>
          <CardHeader>
            <CardTitle>Войдите, чтобы видеть историю ваших тренировок</CardTitle>
            <CardDescription>
              Все диалоги, стенограммы и карточки оценок сохраняются в вашем профиле.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Войти в аккаунт</span>
            </Link>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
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
                    <Badge variant={s.track === "sales" ? "sales" : "interview"}>
                      {s.track === "sales" ? "Продажи" : "Собеседование"}
                    </Badge>
                    <Badge variant="default">{getFormatTitle(s)}</Badge>
                    <Badge variant="outline" className="uppercase">
                      {s.difficultyEffective}
                    </Badge>
                    {s.isExamMode ? <Badge variant="warning">Экзамен</Badge> : null}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-ink-primary">
                    {s.topic}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-tertiary">
                    {new Date(s.startedAt).toLocaleString("ru-RU")} · Оценено шагов:{" "}
                    {s.evaluationsCount}/{s.totalSteps}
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
                    onClick={() => void handleOpenDetail(s.id)}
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
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedSession(null);
          setDetailError(null);
        }}
        title={selectedSession?.topic ?? "Загрузка разбора..."}
        description={
          selectedSession
            ? `Сессия от ${new Date(selectedSession.startedAt).toLocaleString("ru-RU")}`
            : undefined
        }
        className="max-w-3xl max-h-[85vh] overflow-y-auto"
      >
        {detailLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-secondary">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Загружаем стенограмму и оценки...</span>
          </div>
        ) : detailError ? (
          <div className="rounded-lg border border-danger/40 bg-canvas p-4 text-sm text-danger">
            {detailError}
          </div>
        ) : selectedSession ? (
          <div className="flex flex-col gap-5">
            {selectedSession.summary ? (
              <div className="rounded-lg border border-border-default bg-subtle/60 p-4 text-xs">
                <div className="font-semibold text-ink-primary mb-1">
                  Итоговый вердикт
                </div>
                <p className="text-ink-secondary leading-relaxed">
                  {selectedSession.summary.verdict}
                </p>
              </div>
            ) : null}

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
                    <span className="font-mono text-ink-tertiary">
                      Шаг {m.stepNumber}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-ink-secondary">
                    {m.content}
                  </p>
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
            ) : (
              <div className="rounded-lg border border-dashed border-border-default p-4 text-xs text-ink-tertiary">
                {selectedSession.config.isExamMode &&
                selectedSession.status === "active"
                  ? "В режиме экзамена оценки откроются после завершения сессии."
                  : "По этой сессии ещё нет сохранённых оценок."}
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
