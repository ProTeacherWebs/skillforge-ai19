"use client";

import * as React from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  MinusCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { AnswerEvaluation } from "@/lib/domain/training-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";

export function EvaluationCard({ evaluation }: { evaluation: AnswerEvaluation }) {
  const [copied, setCopied] = React.useState(false);

  const scoreTone =
    evaluation.score >= 80
      ? "success"
      : evaluation.score >= 60
        ? "warning"
        : "danger";

  const handleCopyImproved = async () => {
    try {
      await navigator.clipboard.writeText(evaluation.improvedAnswer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-4 border-b border-border-default">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-ink-tertiary">
              Разбор шага #{evaluation.stepNumber}
            </div>
            <CardTitle className="mt-0.5 text-base">Оценка ответа</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={scoreTone} className="font-mono text-sm px-2.5 py-1">
              {evaluation.score} / 100
            </Badge>
          </div>
        </div>
        <p className="mt-2 text-xs text-ink-secondary">{evaluation.reasoning}</p>
      </CardHeader>

      <CardContent className="flex flex-col gap-5 pt-5">
        {/* 4 Criteria */}
        <div className="flex flex-col gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
            Критерии (по 25 баллов)
          </div>
          {evaluation.criteria.map((c) => (
            <div key={c.name} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-primary">{c.name}</span>
                <span className="font-mono font-semibold text-ink-primary">
                  {c.score}/{c.maxScore}
                </span>
              </div>
              <ProgressBar
                value={c.score}
                max={c.maxScore}
                tone={
                  c.score >= 20 ? "success" : c.score >= 14 ? "warning" : "danger"
                }
              />
              <p className="text-[11px] text-ink-secondary">{c.comment}</p>
            </div>
          ))}
        </div>

        {/* Methodology Checklist (Sales) */}
        {evaluation.methodologyChecks && evaluation.methodologyChecks.length > 0 ? (
          <div className="flex flex-col gap-2.5 border-t border-border-default pt-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              Проверка соблюдения методики
            </div>
            <div className="flex flex-col gap-2">
              {evaluation.methodologyChecks.map((chk) => {
                const icon =
                  chk.status === "met" ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  ) : chk.status === "partial" ? (
                    <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  );
                const statusLabel =
                  chk.status === "met"
                    ? "Выполнено"
                    : chk.status === "partial"
                      ? "Частично"
                      : "Пропущено";

                return (
                  <div
                    key={chk.step}
                    className="flex items-start gap-2.5 rounded-lg border border-border-default bg-canvas p-2.5 text-xs"
                  >
                    {icon}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink-primary">
                          {chk.step} · {chk.label}
                        </span>
                        <span className="text-[11px] text-ink-tertiary">
                          {statusLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-ink-secondary">{chk.feedback}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Strengths & Weaknesses */}
        <div className="grid grid-cols-1 gap-3 border-t border-border-default pt-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border-default bg-canvas p-3">
            <div className="text-xs font-semibold text-success mb-1.5">
              Сильные стороны
            </div>
            <ul className="flex flex-col gap-1 text-xs text-ink-secondary">
              {evaluation.strengths.map((s) => (
                <li key={s} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-border-default bg-canvas p-3">
            <div className="text-xs font-semibold text-warning mb-1.5">
              Зоны роста
            </div>
            {evaluation.weaknesses.length > 0 ? (
              <ul className="flex flex-col gap-1 text-xs text-ink-secondary">
                {evaluation.weaknesses.map((w) => (
                  <li key={w} className="flex items-start gap-1.5">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-ink-tertiary">Критических замечаний нет.</p>
            )}
          </div>
        </div>

        {/* Recommendations */}
        {evaluation.recommendations.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              Рекомендации
            </div>
            <ul className="list-disc list-inside flex flex-col gap-1 text-xs text-ink-secondary">
              {evaluation.recommendations.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* User vs Improved Answer */}
        <div className="flex flex-col gap-3 border-t border-border-default pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>Ваш ответ vs Улучшенный вариант</span>
            </div>
            <Button variant="outline" size="sm" onClick={handleCopyImproved}>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Скопировано" : "Копировать"}</span>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div className="rounded-lg border border-border-default bg-canvas p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-tertiary mb-1">
                Ваш ответ
              </div>
              <p className="whitespace-pre-wrap text-xs text-ink-secondary leading-relaxed">
                {evaluation.userAnswer}
              </p>
            </div>
            <div className="rounded-lg border border-accent/30 bg-accent-soft p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-accent mb-1">
                Улучшенный вариант
              </div>
              <p className="whitespace-pre-wrap text-xs text-ink-primary leading-relaxed">
                {evaluation.improvedAnswer}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
