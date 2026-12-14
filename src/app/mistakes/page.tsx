"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  RotateCcw,
} from "lucide-react";
import { createPreviewSession } from "@/lib/client/training-preview-store";
import {
  listMistakesFromSessions,
  setMistakeStatus,
  type MistakePreviewItem,
} from "@/lib/client/workspace-preview-store";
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
  const [items, setItems] = React.useState<MistakePreviewItem[]>([]);
  const [tab, setTab] = React.useState<"open" | "resolved">("open");

  const reload = React.useCallback(() => {
    setItems(listMistakesFromSessions());
  }, []);

  React.useEffect(() => {
    reload();
  }, [reload]);

  const openItems = items.filter((i) => i.status === "open");
  const resolvedItems = items.filter((i) => i.status === "resolved");

  const handleRetry = (item: MistakePreviewItem) => {
    const session = createPreviewSession({
      track: item.track,
      format: item.format,
      difficulty: "middle",
      isExamMode: false,
      examTimeLimitSec: 180,
      methodology: item.methodology,
      businessSphere: item.businessSphere,
      clientPersona: item.clientPersona,
      interviewDomain: item.interviewDomain,
      interviewSpecialization: item.interviewSpecialization,
      customProduct:
        item.track === "sales" ? `Повторение темы: ${item.skillTag}` : undefined,
      customTopic: item.questionPrompt,
    });
    router.push(`/training/${session.id}`);
  };

  const handleToggleStatus = (
    item: MistakePreviewItem,
    nextStatus: "open" | "resolved"
  ) => {
    setMistakeStatus(item.id, nextStatus);
    reload();
  };

  const renderList = (list: MistakePreviewItem[], emptyText: string) => {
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
        {list.map((item) => (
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
                </div>
                <Badge
                  variant={item.lastScore < 60 ? "danger" : "warning"}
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
                  {item.weaknesses.map((w) => (
                    <li key={w}>{w}</li>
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
                    onClick={() => handleToggleStatus(item, "resolved")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    <span>Отметить закрытой</span>
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleStatus(item, "open")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Вернуть в очередь</span>
                  </Button>
                )}

                <Button size="sm" onClick={() => handleRetry(item)}>
                  <Play className="h-3.5 w-3.5" />
                  <span>Отработать сейчас</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="warning">Порог попадания &lt; 70 баллов</Badge>
            <Badge variant="outline">Закрытие ≥ 80</Badge>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-ink-primary">
            Работа над ошибками и повторение слабых тем
          </h2>
          <p className="text-sm text-ink-secondary">
            Прицельная перетренировка неудачных вопросов и пропущенных этапов методик.
          </p>
        </div>
      </div>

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
    </div>
  );
}
