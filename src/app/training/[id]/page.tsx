"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Code2,
  Flag,
  Lightbulb,
  Lock,
  Send,
  ShieldAlert,
  SkipForward,
} from "lucide-react";
import { getMethodologyByCode, SALES_FORMATS } from "@/lib/domain/methodologies";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type { TrainingSessionData } from "@/lib/domain/training-types";
import { cn } from "@/lib/utils";
import { EvaluationCard } from "@/components/training/evaluation-card";
import { ExamTimer } from "@/components/training/exam-timer";
import { VoiceRecorder } from "@/components/training/voice-recorder";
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
import { Textarea } from "@/components/ui/textarea";

export default function TrainingRoomPage() {
  const params = useParams<{ id: string }>();
  const sessionId = params.id;

  const [session, setSession] = React.useState<TrainingSessionData | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [busyAction, setBusyAction] = React.useState<
    null | "submit" | "hint" | "next" | "complete"
  >(null);

  const [answer, setAnswer] = React.useState("");
  const [inputMode, setInputMode] = React.useState<"text" | "voice">("text");
  const [selectedOptionId, setSelectedOptionId] = React.useState<string>("");
  const [bugFixCode, setBugFixCode] = React.useState("");

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/trainings/${sessionId}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          session?: TrainingSessionData;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.session) {
          setLoadError(data.error ?? "Сессия не найдена.");
        } else {
          setSession(data.session);
        }
      } catch {
        if (!cancelled) setLoadError("Ошибка сети при загрузке сессии.");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const currentPrompt = React.useMemo(() => {
    if (!session) return null;
    return (
      [...session.messages]
        .reverse()
        .find(
          (m) => m.role === "assistant" && m.stepNumber === session.currentStep
        ) ?? null
    );
  }, [session]);

  React.useEffect(() => {
    if (currentPrompt?.buggySnippet) {
      setBugFixCode(currentPrompt.buggySnippet);
    } else {
      setBugFixCode("");
    }
    setSelectedOptionId("");
  }, [currentPrompt?.id, currentPrompt?.buggySnippet]);

  const handleSubmit = async (forcedByTimer = false) => {
    if (!session || session.status === "completed" || busyAction) return;
    setActionError(null);

    const isQuiz = session.config.format === "quiz";
    const isBugHunt = session.config.format === "bug_hunt";

    let finalAnswer = answer.trim();
    if (
      isBugHunt &&
      bugFixCode.trim() &&
      bugFixCode.trim() !== (currentPrompt?.buggySnippet ?? "").trim()
    ) {
      finalAnswer = `${finalAnswer ? `${finalAnswer}\n\n` : ""}Исправленный код:\n${bugFixCode.trim()}`;
    }

    if (!forcedByTimer) {
      if (isQuiz && !selectedOptionId) return;
      if (!isQuiz && !finalAnswer) return;
    } else if (!finalAnswer && !selectedOptionId) {
      finalAnswer = "Время на ответ истекло (пустой ответ).";
    }

    if (isQuiz && selectedOptionId && !finalAnswer) {
      const pickedText =
        currentPrompt?.quizOptions?.find((o) => o.id === selectedOptionId)?.text ??
        selectedOptionId;
      finalAnswer = `Выбран вариант: ${pickedText}`;
    }

    setBusyAction("submit");
    try {
      const res = await fetch(`/api/trainings/${session.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answer: finalAnswer,
          inputMode,
          selectedOptionId: isQuiz ? selectedOptionId : undefined,
        }),
      });
      const data = (await res.json()) as {
        session?: TrainingSessionData;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setActionError(data.error ?? "Не удалось оценить ответ.");
        return;
      }
      setSession(data.session);
      setAnswer("");
      setSelectedOptionId("");
      setInputMode("text");
    } catch {
      setActionError("Ошибка сети при отправке ответа.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleVoiceCommit = (chunk: string) => {
    setInputMode("voice");
    setAnswer((prev) => (prev ? `${prev} ${chunk}` : chunk));
  };

  const handleHint = async () => {
    if (!session || busyAction) return;
    setActionError(null);
    setBusyAction("hint");
    try {
      const res = await fetch(`/api/trainings/${session.id}/hint`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionData;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setActionError(data.error ?? "Не удалось получить подсказку.");
        return;
      }
      setSession(data.session);
    } catch {
      setActionError("Ошибка сети при запросе подсказки.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleNext = async () => {
    if (!session || busyAction) return;
    setActionError(null);
    setBusyAction("next");
    try {
      const res = await fetch(`/api/trainings/${session.id}/next`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionData;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setActionError(data.error ?? "Не удалось перейти к следующему вопросу.");
        return;
      }
      setSession(data.session);
      setAnswer("");
      setSelectedOptionId("");
    } catch {
      setActionError("Ошибка сети при переходе к следующему вопросу.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleComplete = async () => {
    if (!session || busyAction) return;
    setActionError(null);
    setBusyAction("complete");
    try {
      const res = await fetch(`/api/trainings/${session.id}/complete`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: TrainingSessionData;
        error?: string;
      };
      if (!res.ok || !data.session) {
        setActionError(data.error ?? "Не удалось завершить тренировку.");
        return;
      }
      setSession(data.session);
    } catch {
      setActionError("Ошибка сети при завершении тренировки.");
    } finally {
      setBusyAction(null);
    }
  };

  if (!loaded) {
    return (
      <div className="rounded-xl border border-border-default bg-surface p-6 text-sm text-ink-secondary">
        Загрузка комнаты тренировки из PostgreSQL…
      </div>
    );
  }

  if (!session || loadError) {
    return (
      <Card className="max-w-lg mx-auto mt-8">
        <CardHeader>
          <CardTitle>{loadError ?? "Сессия тренировки не найдена"}</CardTitle>
          <CardDescription>
            Создайте новую тренировку в разделе продаж или собеседований.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Link
            href="/sales"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white"
          >
            Тренажёр продаж
          </Link>
          <Link
            href="/interviews"
            className="inline-flex h-10 items-center rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary"
          >
            Собеседования
          </Link>
        </CardContent>
      </Card>
    );
  }

  const isSales = session.config.track === "sales";
  const formatLabel = isSales
    ? SALES_FORMATS.find((f) => f.id === session.config.format)?.title
    : INTERVIEW_FORMATS.find((f) => f.id === session.config.format)?.title;
  const methodology =
    isSales && session.config.methodology
      ? getMethodologyByCode(session.config.methodology)
      : null;
  const latestEvaluation =
    session.evaluations[session.evaluations.length - 1] ?? null;

  const isQuiz = session.config.format === "quiz";
  const isBugHunt = session.config.format === "bug_hunt";
  const canSend = isQuiz
    ? Boolean(selectedOptionId)
    : Boolean(answer.trim()) ||
      (isBugHunt &&
        bugFixCode.trim() !== (currentPrompt?.buggySnippet ?? "").trim());

  return (
    <div className="flex flex-col gap-5 pb-10">
      {/* Session Top Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={isSales ? "/sales" : "/interviews"}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary hover:text-ink-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Параметры</span>
              </Link>
              <Badge variant={isSales ? "sales" : "interview"}>
                {isSales ? "Продажи и маркетинг" : "Собеседование"}
              </Badge>
              {methodology ? <Badge variant="outline">{methodology.code}</Badge> : null}
              <Badge variant="default">{formatLabel}</Badge>
              <Badge variant="outline" className="uppercase">
                {session.difficultyEffective}
              </Badge>
              {session.config.isExamMode ? (
                <Badge variant="warning">Режим экзамена</Badge>
              ) : null}
              {session.status === "completed" ? (
                <Badge variant="success">Завершена</Badge>
              ) : null}
            </div>
            <h2 className="text-base font-semibold text-ink-primary sm:text-lg">
              {session.topic}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-36">
              <ProgressBar
                value={
                  session.status === "completed"
                    ? session.totalSteps
                    : session.currentStep
                }
                max={session.totalSteps}
                label={`Шаг ${session.currentStep} из ${session.totalSteps}`}
                showPercent
                tone={isSales ? "sales" : "interview"}
              />
            </div>

            {session.config.isExamMode && session.status === "active" ? (
              <ExamTimer
                initialSeconds={session.config.examTimeLimitSec || 180}
                resetKey={session.currentStep}
                active={session.status === "active" && busyAction === null}
                onExpire={() => void handleSubmit(true)}
              />
            ) : null}

            {session.status === "active" ? (
              <Button
                variant="outline"
                size="sm"
                isLoading={busyAction === "complete"}
                disabled={busyAction !== null && busyAction !== "complete"}
                onClick={() => void handleComplete()}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Завершить</span>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {actionError ? (
        <div className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
          {actionError}
        </div>
      ) : null}

      {/* Main Split Area */}
      {session.status === "completed" ? (
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <Badge variant="success">Итоги тренировки</Badge>
                  <CardTitle className="mt-2 text-2xl">
                    Сессия завершена
                  </CardTitle>
                  <CardDescription>
                    Оценено шагов: {session.evaluations.length} из {session.totalSteps}.
                    {session.config.isExamMode
                      ? " Все отложенные оценки режима экзамена теперь открыты."
                      : ""}
                  </CardDescription>
                </div>
                <div className="rounded-xl border border-border-default bg-canvas px-5 py-3 text-center">
                  <div className="text-xs text-ink-tertiary">Средний балл</div>
                  <div className="font-mono text-3xl font-bold text-ink-primary">
                    {session.averageScore ?? "—"}
                    <span className="text-base text-ink-tertiary">/100</span>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              {session.summary ? (
                <div className="rounded-xl border border-border-default bg-canvas p-4 flex flex-col gap-3">
                  <p className="text-sm text-ink-primary leading-relaxed">
                    {session.summary.verdict}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                    <div>
                      <div className="font-semibold text-success mb-1">
                        Сильные стороны
                      </div>
                      <ul className="list-disc list-inside text-ink-secondary space-y-1">
                        {session.summary.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-warning mb-1">
                        Слабые зоны
                      </div>
                      <ul className="list-disc list-inside text-ink-secondary space-y-1">
                        {session.summary.weaknesses.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-accent mb-1">
                        Следующие шаги
                      </div>
                      <ul className="list-disc list-inside text-ink-secondary space-y-1">
                        {session.summary.nextSteps.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <Link
                  href={isSales ? "/sales" : "/interviews"}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                >
                  <span>Новая тренировка</span>
                </Link>
                <Link
                  href="/history"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary hover:bg-subtle transition-colors"
                >
                  <span>История тренировок</span>
                </Link>
                <Link
                  href="/mistakes"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border-default px-4 text-sm font-medium text-ink-secondary hover:bg-subtle transition-colors"
                >
                  <span>Работа над ошибками</span>
                </Link>
              </div>
            </CardContent>
          </Card>

          {session.evaluations.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {session.evaluations.map((ev) => (
                <EvaluationCard key={ev.id} evaluation={ev} />
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-6 text-sm text-ink-secondary">
                Вы завершили сессию до отправки первого ответа.
              </CardContent>
            </Card>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Dialog, Code/Quiz & Input */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <Card>
              <CardContent className="flex flex-col gap-4 pt-5">
                {session.messages.map((msg) => {
                  const isUser = msg.role === "user";
                  const isHint = msg.role === "hint";
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "rounded-xl border p-4 text-sm leading-relaxed",
                        isUser
                          ? "ml-4 sm:ml-10 border-accent/30 bg-accent-soft"
                          : isHint
                            ? "border-warning/40 bg-warning-soft"
                            : "mr-2 sm:mr-6 border-border-default bg-canvas"
                      )}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink-primary">
                          {isUser
                            ? `Ваш ответ${msg.inputMode === "voice" ? " (голос)" : ""}`
                            : isHint
                              ? "Подсказка AI"
                              : isSales
                                ? "Клиент / Бриф"
                                : "Интервьюер / Задание"}
                        </span>
                        <span className="font-mono text-[11px] text-ink-tertiary">
                          Шаг {msg.stepNumber}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-ink-primary">
                        {msg.content}
                      </p>

                      {msg.buggySnippet ? (
                        <pre className="mt-3 overflow-x-auto rounded-lg border border-border-default bg-surface p-3 font-mono text-xs text-ink-primary">
                          <code>{msg.buggySnippet}</code>
                        </pre>
                      ) : null}
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Ваш ответ</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {isQuiz && currentPrompt?.quizOptions ? (
                  <div className="flex flex-col gap-2">
                    {currentPrompt.quizOptions.map((opt) => {
                      const picked = selectedOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedOptionId(opt.id)}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border p-3.5 text-left text-sm transition-colors cursor-pointer",
                            picked
                              ? "border-accent bg-accent-soft"
                              : "border-border-default bg-canvas hover:border-border-strong"
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-mono",
                              picked
                                ? "border-accent bg-accent text-white"
                                : "border-border-strong text-ink-tertiary"
                            )}
                          >
                            {picked ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              opt.id.slice(-1).toUpperCase()
                            )}
                          </span>
                          <span className="text-ink-primary">{opt.text}</span>
                        </button>
                      );
                    })}
                    <Textarea
                      label="Пояснение (необязательно)"
                      placeholder="Кратко обоснуйте, почему выбран этот вариант..."
                      value={answer}
                      onChange={(e) => setAnswer(e.target.value)}
                      className="min-h-20"
                    />
                  </div>
                ) : (
                  <>
                    {isBugHunt && currentPrompt?.buggySnippet ? (
                      <Textarea
                        label="Исправленный код / решение"
                        value={bugFixCode}
                        onChange={(e) => setBugFixCode(e.target.value)}
                        className="min-h-44 font-mono text-xs"
                      />
                    ) : null}

                    <Textarea
                      label={
                        isBugHunt
                          ? "Найденные ошибки и причины"
                          : "Текст ответа (или надиктуйте голосом)"
                      }
                      placeholder={
                        isSales
                          ? "Напишите ваш ответ клиенту или продающий текст..."
                          : isBugHunt
                            ? "Перечислите найденные баги, уязвимости и объясните, что вы исправили..."
                            : "Сформулируйте развёрнутый ответ..."
                      }
                      value={answer}
                      onChange={(e) => {
                        setAnswer(e.target.value);
                        setInputMode("text");
                      }}
                      className="min-h-32"
                    />

                    <VoiceRecorder
                      disabled={busyAction !== null}
                      onTranscriptCommit={handleVoiceCommit}
                    />
                  </>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={session.config.isExamMode || busyAction !== null}
                      isLoading={busyAction === "hint"}
                      onClick={() => void handleHint()}
                      title={
                        session.config.isExamMode
                          ? "Подсказки отключены в режиме экзамена"
                          : "Получить подсказку"
                      }
                    >
                      {session.config.isExamMode ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Lightbulb className="h-3.5 w-3.5 text-warning" />
                      )}
                      <span>Подсказка</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyAction !== null}
                      isLoading={busyAction === "next"}
                      onClick={() => void handleNext()}
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Следующий вопрос</span>
                    </Button>
                  </div>

                  <Button
                    disabled={!canSend || busyAction !== null}
                    isLoading={busyAction === "submit"}
                    onClick={() => void handleSubmit(false)}
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {busyAction === "submit"
                        ? "AI оценивает ответ…"
                        : "Отправить ответ"}
                    </span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Live Evaluation or Exam Lock / Methodology Cheatsheet */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            {session.config.isExamMode ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2 text-warning">
                    <ShieldAlert className="h-5 w-5" />
                    <CardTitle>Режим экзамена активен</CardTitle>
                  </div>
                  <CardDescription>
                    Подсказки заблокированы, а баллы 0–100 и детальный разбор по каждому
                    ответу откроются сразу после завершения экзамена.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-xs text-ink-secondary">
                  <div className="flex items-center justify-between rounded-lg border border-border-default bg-canvas p-3">
                    <span>Текущий шаг:</span>
                    <span className="font-mono font-semibold text-ink-primary">
                      {session.currentStep} из {session.totalSteps}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-ink-tertiary pt-1">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      При истечении таймера текущий ответ отправляется автоматически.
                    </span>
                  </div>
                </CardContent>
              </Card>
            ) : latestEvaluation ? (
              <EvaluationCard evaluation={latestEvaluation} />
            ) : methodology ? (
              <Card>
                <CardHeader>
                  <Badge variant="sales" className="w-fit">
                    Чек-лист {methodology.code}
                  </Badge>
                  <CardTitle className="mt-1">{methodology.name}</CardTitle>
                  <CardDescription>
                    Ориентируйтесь на эти этапы — после отправки ответа AI оценит
                    выполнение каждого шага.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2.5">
                  {methodology.steps.map((s) => (
                    <div
                      key={s.code}
                      className="rounded-lg border border-border-default bg-canvas p-3 text-xs"
                    >
                      <div className="font-semibold text-ink-primary">
                        {s.code} · {s.title}
                      </div>
                      <div className="mt-0.5 text-ink-secondary">{s.promptQuestion}</div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-interview" />
                    <CardTitle>Критерии оценки ответа</CardTitle>
                  </div>
                  <CardDescription>
                    После отправки ответа AI выставит балл 0–100 по 4 критериям (по 25
                    баллов), выделит сильные стороны, зоны роста и эталонный вариант.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
