"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  Clock,
  Play,
  RefreshCw,
} from "lucide-react";
import { createPreviewSession } from "@/lib/client/training-preview-store";
import {
  listLearningPlan,
  rebuildLearningPlanFromHistory,
  updateLearningPlanItemStatus,
  type LearningPlanItem,
} from "@/lib/client/workspace-preview-store";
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
import { ProgressBar } from "@/components/ui/progress-bar";

export default function LearningPlanPage() {
  const router = useRouter();
  const { profile } = useProfile();
  const [items, setItems] = React.useState<LearningPlanItem[]>([]);

  React.useEffect(() => {
    setItems(listLearningPlan());
  }, []);

  const completedCount = items.filter((i) => i.status === "completed").length;

  const handleStatusChange = (
    id: string,
    status: LearningPlanItem["status"]
  ) => {
    setItems(updateLearningPlanItemStatus(id, status));
  };

  const handleRebuild = () => {
    setItems(rebuildLearningPlanFromHistory());
  };

  const handleStartModule = (item: LearningPlanItem) => {
    if (item.status === "pending") {
      setItems(updateLearningPlanItemStatus(item.id, "in_progress"));
    }
    const session = createPreviewSession({
      track: item.track,
      format: item.recommendedFormat,
      difficulty: item.recommendedDifficulty,
      isExamMode: false,
      examTimeLimitSec: 180,
      methodology: item.methodology,
      businessSphere: "SaaS / B2B IT",
      clientPersona: "skeptical",
      interviewDomain: profile.targetRole || "Профильное направление",
      interviewSpecialization: item.skillTag,
    });
    router.push(`/training/${session.id}`);
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Персональный план обучения
          </h2>
          <p className="text-sm text-ink-secondary">
            Пошаговая дорожная карта под вашу цель и текущие слабые темы.
          </p>
        </div>

        <Button variant="outline" onClick={handleRebuild}>
          <RefreshCw className="h-4 w-4" />
          <span>Пересобрать по слабым темам</span>
        </Button>
      </div>

      {/* Overview */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Цель: {profile.targetRole || "Универсальная подготовка"}</CardTitle>
              <CardDescription>
                Выполняйте модули по порядку и запускайте тренировку прямо из карточки.
              </CardDescription>
            </div>
            <Badge variant="primary" className="font-mono">
              {completedCount} / {items.length} выполнено
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <ProgressBar
            value={completedCount}
            max={Math.max(1, items.length)}
            label="Прогресс по плану"
            showPercent
            tone="accent"
          />
        </CardContent>
      </Card>

      {/* Modules */}
      <div className="flex flex-col gap-4">
        {items.map((item) => {
          const isDone = item.status === "completed";
          const isInProgress = item.status === "in_progress";
          return (
            <Card key={item.id}>
              <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange(item.id, isDone ? "pending" : "completed")
                    }
                    className="mt-0.5 shrink-0 cursor-pointer"
                    aria-label="Переключить статус выполнения"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5 text-success" />
                    ) : isInProgress ? (
                      <Clock className="h-5 w-5 text-accent" />
                    ) : (
                      <Circle className="h-5 w-5 text-ink-tertiary" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-ink-tertiary">
                        Модуль #{item.orderIndex}
                      </span>
                      <Badge
                        variant={item.track === "sales" ? "sales" : "interview"}
                      >
                        {item.skillTag}
                      </Badge>
                      <Badge variant="outline">Цель: ≥ {item.targetScore}/100</Badge>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-ink-primary">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(
                        item.id,
                        e.target.value as LearningPlanItem["status"]
                      )
                    }
                    className="h-9 rounded-lg border border-border-default bg-surface px-2.5 text-xs text-ink-primary"
                  >
                    <option value="pending">Не начато</option>
                    <option value="in_progress">В процессе</option>
                    <option value="completed">Выполнено</option>
                  </select>

                  <Button size="sm" onClick={() => handleStartModule(item)}>
                    <Play className="h-3.5 w-3.5" />
                    <span>Тренировать</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
