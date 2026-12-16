"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogIn,
  Play,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import type { MistakeItemDto } from "@/lib/domain/mistakes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function MistakesPage() {
  const router = useRouter();
  const [items, setItems] = React.useState<MistakeItemDto[]>([]);
  const [authenticated, setAuthenticated] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [retryingId, setRetryingId] = React.useState<string | null>(null);
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [tab, setTab] = React.useState<"open" | "resolved">("open");

  const loadMistakes = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mistakes", { cache: "no-store" });
      const data = (await res.json()) as {
        mistakes?: MistakeItemDto[];
        authenticated?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Не удалось загрузить очередь ошибок.");
        return;
      }
      setAuthenticated(Boolean(data.authenticated));
      setItems(data.mistakes ?? []);
    } catch {
      setError("Ошибка сети при загрузке ошибок.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadMistakes();
  }, [loadMistakes]);

  const openItems = items.filter((i) => i.status === "open");
  const resolvedItems = items.filter((i) => i.status === "resolved");

  const handleRetry = async (item: MistakeItemDto) => {
    if (retryingId) return;
    setError(null);
    setRetryingId(item.id);
    try {
      const res = await fetch(`/api/mistakes/${item.id}/retry`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setError(data.error ?? "Не удалось запустить тренировку по ошибке.");
        return;
      }
      router.push(`/training/${data.session.id}`);
    } catch {
      setError("Ошибка сети при запуске отработки ошибки.");
    } finally {
      setRetryingId(null);
    }
  };

  const handleToggleStatus = async (
    item: MistakeItemDto,
    nextStatus: "open" | "resolved"
  ) => {
    if (updatingId) return;
    setError(null);
    setUpdatingId(item.id);
    try {
      const res = await fetch(`/api/mistakes/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as {
        mistake?: MistakeItemDto;
        error?: string;
      };
      if (!res.ok || !data.mistake) {
        setError(data.error ?? "Не удалось обновить статус ошибки.");
        return;
      }
      setItems((prev) =>
        prev.map((m) => (m.id === item.id ? data.mistake! : m))
      );
    } catch {
      setError("Ошибка сети при обновлении статуса.");
    } finally {
      setUpdatingId(null);
    }
  };

  const renderList = (list: MistakeItemDto[], emptyText: string) => {
    if (list.length === 0) {
      return (
        <Card>
          <CardHeader>
            <CardTitle>{emptyText}</CardTitle>
            <CardDescription>
              Ответы с оценкой ниже 70 или пропущенными этапами методики автоматически
              попадают в эту очередь после прохождения тренировок.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link
              href="/sales"
              className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white"
            >
              Перейти к тренажёру продаж
            </Link>
            <Link
              href="/interviews"
              className="inline-flex h-10 items-center rounded-lg border border-border-default px-4 text-sm font-medium text-ink-primary"
            >
              Перейти к собеседованиям
            </Link>
          </CardContent>
        </Card>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {list.map((item) => {
          const isRetrying = retryingId === item.id;
          const isUpdating = updatingId === item.id;
          return (
            <Card key={item.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={item.track === "sales" ? "sales" : "interview"}
                    >
                      {item.track === "sales" ? "Продажи" : "Собеседование"}
                    </Badge>
                    <Badge variant="outline">{item.skillTag}</Badge>
                    {item.retryCount > 0 ? (
                      <Badge variant="default" className="font-mono">
                        Попыток: {item.retryCount}
                      </Badge>
                    ) : null}
                  </div>
                  <Badge
                    variant={
                      item.lastScore >= 80
                        ? "success"
                        : item.lastScore < 60
                          ? "danger"
                          : "warning"
                    }
                    className="font-mono"
                  >
                    {item.lastScore}/100
                  </Badge>
                </div>
                <CardTitle className="mt-2 text-sm leading-snug line-clamp-2">
                  {item.questionPrompt}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-col gap-3">
                <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs">
                  <div className="font-semibold text-ink-primary mb-1">
                    Выявленные пробелы:
                  </div>
                  <ul className="list-disc list-inside flex flex-col gap-1 text-ink-secondary">
                    {item.weaknesses.map((w, idx) => (
                      <li key={`${item.id}-w-${idx}`}>{w}</li>
                    ))}
                  </ul>
                </div>

                <div className="text-xs text-ink-secondary">
                  <span className="font-semibold text-ink-primary">Ориентир: </span>
                  <span className="line-clamp-3">{item.targetGuidance}</span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3">
                  {item.status === "open" ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isUpdating || isRetrying}
                      onClick={() => void handleToggleStatus(item, "resolved")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      <span>Отметить закрытой</span>
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isUpdating || isRetrying}
                      onClick={() => void handleToggleStatus(item, "open")}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Вернуть в очередь</span>
                    </Button>
                  )}

                  <Button
                    size="sm"
                    disabled={Boolean(retryingId)}
                    onClick={() => void handleRetry(item)}
                  >
                    {isRetrying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{isRetrying ? "Запуск..." : "Отработать сейчас"}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="warning">Порог попадания &lt; 70 баллов</Badge>
            <Badge variant="outline">Автозакрытие ≥ 80</Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-ink-primary">
            Работа над ошибками и повторение слабых тем
          </h2>
          <p className="text-sm text-ink-secondary">
            Прицельная перетренировка неудачных вопросов и пропущенных этапов методик.
          </p>
        </div>
      </div>

      {error ? (
        <Card className="border-danger/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm text-danger">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void loadMistakes()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Обновить</span>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-xl border border-border-default bg-surface"
            />
          ))}
        </div>
      ) : !authenticated ? (
        <Card>
          <CardHeader>
            <CardTitle>Войдите, чтобы работать со своей очередью ошибок</CardTitle>
            <CardDescription>
              Неудачные ответы автоматически попадают в персональную очередь для
              повторной отработки и закрываются при достижении 80+ баллов.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Войти в аккаунт</span>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Tabs value={tab} onValueChange={(v) => setTab(v as "open" | "resolved")}>
          <TabsList>
            <TabsTrigger value="open" className="gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-warning" />
              <span>К повторению ({openItems.length})</span>
            </TabsTrigger>
            <TabsTrigger value="resolved" className="gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-success" />
              <span>Закрытые ({resolvedItems.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="open">
            {renderList(openItems, "Открытых ошибок пока нет")}
          </TabsContent>
          <TabsContent value="resolved">
            {renderList(resolvedItems, "Закрытых тем пока нет")}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
