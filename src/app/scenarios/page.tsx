"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit3, Play, Plus, Trash2 } from "lucide-react";
import {
  BUSINESS_SPHERES,
  CLIENT_PERSONAS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
} from "@/lib/domain/methodologies";
import {
  DIFFICULTY_OPTIONS,
  INTERVIEW_DOMAINS,
  INTERVIEW_FORMATS,
} from "@/lib/domain/interviews";
import type {
  ClientPersona,
  DifficultyLevel,
  MethodologyCode,
  Track,
  TrainingFormat,
} from "@/lib/domain/training-types";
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
import { Textarea } from "@/components/ui/textarea";

interface ScenarioApiItem {
  id: string;
  track: Track;
  title: string;
  businessSphere?: string | null;
  productDescription?: string | null;
  targetAudience?: string | null;
  methodology?: MethodologyCode | null;
  clientPersona?: ClientPersona | null;
  interviewDomain?: string | null;
  interviewSpecialization?: string | null;
  difficulty: DifficultyLevel;
  format: TrainingFormat;
  promptContext: string;
  isSystemTemplate?: boolean;
}

export default function ScenariosPage() {
  const router = useRouter();
  const [scenarios, setScenarios] = React.useState<ScenarioApiItem[]>([]);
  const [authenticated, setAuthenticated] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [filterTrack, setFilterTrack] = React.useState<"all" | Track>("all");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);

  // Form state
  const [track, setTrack] = React.useState<Track>("sales");
  const [title, setTitle] = React.useState("");
  const [businessSphere, setBusinessSphere] = React.useState(BUSINESS_SPHERES[0]);
  const [productDescription, setProductDescription] = React.useState("");
  const [targetAudience, setTargetAudience] = React.useState("");
  const [methodology, setMethodology] = React.useState<MethodologyCode>("PAS");
  const [clientPersona, setClientPersona] =
    React.useState<ClientPersona>("skeptical");
  const [interviewDomain, setInterviewDomain] = React.useState(
    INTERVIEW_DOMAINS[0].title
  );
  const [interviewSpecialization, setInterviewSpecialization] =
    React.useState("");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("middle");
  const [format, setFormat] = React.useState<TrainingFormat>("objection_handling");
  const [promptContext, setPromptContext] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [runningId, setRunningId] = React.useState<string | null>(null);
  const [runError, setRunError] = React.useState<string | null>(null);

  const loadScenarios = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/scenarios", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          scenarios: ScenarioApiItem[];
          authenticated: boolean;
        };
        setScenarios(data.scenarios);
        setAuthenticated(data.authenticated);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadScenarios();
  }, [loadScenarios]);

  const openCreateModal = () => {
    setEditingId(undefined);
    setTrack("sales");
    setTitle("");
    setBusinessSphere(BUSINESS_SPHERES[0]);
    setProductDescription("");
    setTargetAudience("");
    setMethodology("PAS");
    setClientPersona("skeptical");
    setInterviewDomain(INTERVIEW_DOMAINS[0].title);
    setInterviewSpecialization("");
    setDifficulty("middle");
    setFormat("objection_handling");
    setPromptContext("");
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: ScenarioApiItem) => {
    setEditingId(item.id);
    setTrack(item.track);
    setTitle(item.title);
    setBusinessSphere(item.businessSphere ?? BUSINESS_SPHERES[0]);
    setProductDescription(item.productDescription ?? "");
    setTargetAudience(item.targetAudience ?? "");
    setMethodology(item.methodology ?? "PAS");
    setClientPersona(item.clientPersona ?? "skeptical");
    setInterviewDomain(item.interviewDomain ?? INTERVIEW_DOMAINS[0].title);
    setInterviewSpecialization(item.interviewSpecialization ?? "");
    setDifficulty(item.difficulty);
    setFormat(item.format);
    setPromptContext(item.promptContext);
    setFormError(null);
    setModalOpen(true);
  };

  const handleTrackSwitch = (nextTrack: Track) => {
    setTrack(nextTrack);
    setFormat(nextTrack === "sales" ? "objection_handling" : "real_interview");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (title.trim().length < 3) {
      setFormError("Укажите название сценария (минимум 3 символа).");
      return;
    }
    if (promptContext.trim().length < 10) {
      setFormError("Опишите вводный контекст сценария (минимум 10 символов).");
      return;
    }

    const payload = {
      track,
      title: title.trim(),
      businessSphere: track === "sales" ? businessSphere : null,
      productDescription:
        track === "sales" ? productDescription.trim() || null : null,
      targetAudience: track === "sales" ? targetAudience.trim() || null : null,
      methodology: track === "sales" ? methodology : null,
      clientPersona: track === "sales" ? clientPersona : null,
      interviewDomain: track === "interview" ? interviewDomain : null,
      interviewSpecialization:
        track === "interview" ? interviewSpecialization.trim() || null : null,
      difficulty,
      format,
      promptContext: promptContext.trim(),
    };

    setSaving(true);
    try {
      const url = editingId ? `/api/scenarios/${editingId}` : "/api/scenarios";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Не удалось сохранить сценарий.");
        return;
      }
      setModalOpen(false);
      await loadScenarios();
    } catch {
      setFormError("Ошибка сети при сохранении сценария.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
    if (res.ok) {
      setScenarios((prev) => prev.filter((s) => s.id !== id));
    }
  };

  const handleRunScenario = async (item: ScenarioApiItem) => {
    setRunError(null);
    setRunningId(item.id);
    try {
      const res = await fetch("/api/trainings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track: item.track,
          format: item.format,
          difficulty: item.difficulty,
          isExamMode: false,
          examTimeLimitSec: 180,
          methodology: item.methodology ?? undefined,
          businessSphere: item.businessSphere ?? undefined,
          clientPersona: item.clientPersona ?? undefined,
          customProduct: item.productDescription
            ? `${item.productDescription}${item.promptContext ? ` (${item.promptContext})` : ""}`
            : item.promptContext,
          customAudience: item.targetAudience ?? undefined,
          interviewDomain: item.interviewDomain ?? undefined,
          interviewSpecialization: item.interviewSpecialization || item.title,
          customTopic: item.promptContext,
          customScenarioId: item.isSystemTemplate ? undefined : item.id,
        }),
      });
      const data = (await res.json()) as {
        session?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.session) {
        setRunError(data.error ?? "Не удалось запустить тренировку по сценарию.");
        return;
      }
      router.push(`/training/${data.session.id}`);
    } catch {
      setRunError("Ошибка сети при запуске сценария.");
    } finally {
      setRunningId(null);
    }
  };

  const visibleScenarios = scenarios.filter((s) =>
    filterTrack === "all" ? true : s.track === filterTrack
  );

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Конструктор собственных сценариев
          </h2>
          <p className="text-sm text-ink-secondary">
            Создавайте сценарии со своим продуктом, услугой, целевой аудиторией и
            сложными ситуациями. Сохраняются в Neon PostgreSQL.
          </p>
        </div>

        <Button onClick={openCreateModal} disabled={!authenticated}>
          <Plus className="h-4 w-4" />
          <span>Создать сценарий</span>
        </Button>
      </div>

      {!loading && !authenticated ? (
        <div className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-ink-primary flex flex-wrap items-center justify-between gap-2">
          <span>
            Показаны системные шаблоны. Войдите в аккаунт, чтобы создавать и сохранять
            собственные сценарии в облачной БД.
          </span>
          <Link href="/login" className="font-semibold text-accent hover:underline">
            Войти в аккаунт →
          </Link>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "Все сценарии"],
            ["sales", "Продажи и маркетинг"],
            ["interview", "Собеседования"],
          ] as const
        ).map(([val, label]) => (
          <Button
            key={val}
            variant={filterTrack === val ? "primary" : "outline"}
            size="sm"
            onClick={() => setFilterTrack(val)}
          >
            {label}
          </Button>
        ))}
      </div>

      {runError ? (
        <div className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
          {runError}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-border-default bg-surface p-6 text-sm text-ink-secondary">
          Загрузка сценариев из базы данных…
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleScenarios.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={item.track === "sales" ? "sales" : "interview"}
                    >
                      {item.track === "sales" ? "Продажи" : "Собеседование"}
                    </Badge>
                    {item.methodology ? (
                      <Badge variant="outline">{item.methodology}</Badge>
                    ) : null}
                    <Badge variant="default" className="uppercase">
                      {item.difficulty}
                    </Badge>
                    {item.isSystemTemplate ? (
                      <Badge variant="outline">Шаблон</Badge>
                    ) : null}
                  </div>
                  {!item.isSystemTemplate ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Редактировать"
                        className="rounded-md p-1.5 text-ink-tertiary hover:bg-subtle hover:text-ink-primary cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Удалить"
                        className="rounded-md p-1.5 text-ink-tertiary hover:bg-danger-soft hover:text-danger cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </div>
                <CardTitle className="mt-2">{item.title}</CardTitle>
                <CardDescription>{item.promptContext}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {item.track === "sales" ? (
                  <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-ink-secondary flex flex-col gap-1">
                    {item.businessSphere ? (
                      <div>
                        <span className="font-semibold text-ink-primary">Сфера: </span>
                        {item.businessSphere}
                      </div>
                    ) : null}
                    {item.productDescription ? (
                      <div>
                        <span className="font-semibold text-ink-primary">Продукт: </span>
                        {item.productDescription}
                      </div>
                    ) : null}
                    {item.targetAudience ? (
                      <div>
                        <span className="font-semibold text-ink-primary">ЦА: </span>
                        {item.targetAudience}
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="rounded-lg border border-border-default bg-canvas p-3 text-xs text-ink-secondary">
                    <span className="font-semibold text-ink-primary">Специализация: </span>
                    {item.interviewSpecialization || item.interviewDomain}
                  </div>
                )}

                <Button
                  onClick={() => void handleRunScenario(item)}
                  isLoading={runningId === item.id}
                  disabled={runningId !== null && runningId !== item.id}
                  className="w-full"
                >
                  <Play className="h-4 w-4" />
                  <span>
                    {runningId === item.id
                      ? "Генерация AI…"
                      : "Запустить тренировку"}
                  </span>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Редактировать сценарий" : "Новый тренировочный сценарий"}
        description="Настройте продукт, целевую аудиторию и контекст ситуации."
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Направление"
              value={track}
              onChange={(e) => handleTrackSwitch(e.target.value as Track)}
              options={[
                { value: "sales", label: "Продажи и маркетинг" },
                { value: "interview", label: "Собеседования" },
              ]}
            />
            <Select
              label="Сложность"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              options={DIFFICULTY_OPTIONS}
            />
          </div>

          <Input
            label="Название сценария"
            placeholder="Например, Холодный звонок по продаже облачной телефонии"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          {track === "sales" ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Select
                  label="Методика"
                  value={methodology}
                  onChange={(e) =>
                    setMethodology(e.target.value as MethodologyCode)
                  }
                  options={SALES_METHODOLOGIES.map((m) => ({
                    value: m.code,
                    label: m.code,
                  }))}
                />
                <Select
                  label="Характер клиента"
                  value={clientPersona}
                  onChange={(e) =>
                    setClientPersona(e.target.value as ClientPersona)
                  }
                  options={CLIENT_PERSONAS.map((p) => ({
                    value: p.id,
                    label: p.title,
                  }))}
                />
                <Select
                  label="Формат"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as TrainingFormat)}
                  options={SALES_FORMATS.map((f) => ({
                    value: f.id,
                    label: f.title,
                  }))}
                />
              </div>

              <Input
                label="Сфера бизнеса"
                value={businessSphere}
                onChange={(e) => setBusinessSphere(e.target.value)}
              />
              <Textarea
                label="Описание продукта или услуги"
                placeholder="Что продаём, ключевая ценность и ценовой сегмент..."
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                className="min-h-20"
              />
              <Input
                label="Целевая аудитория (ЛПР)"
                placeholder="Кто принимает решение, его боли и KPI..."
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
              />
            </>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Направление"
                value={interviewDomain}
                onChange={(e) => setInterviewDomain(e.target.value)}
                options={INTERVIEW_DOMAINS.map((d) => ({
                  value: d.title,
                  label: d.title,
                }))}
              />
              <Select
                label="Формат"
                value={format}
                onChange={(e) => setFormat(e.target.value as TrainingFormat)}
                options={INTERVIEW_FORMATS.map((f) => ({
                  value: f.id,
                  label: f.title,
                }))}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Специализация / стек"
                  placeholder="Например, React + Next.js App Router + Performance"
                  value={interviewSpecialization}
                  onChange={(e) => setInterviewSpecialization(e.target.value)}
                />
              </div>
            </div>
          )}

          <Textarea
            label="Вводный контекст ситуации"
            placeholder="С чего начинается сценарий, какое возражение или задачу нужно проработать..."
            value={promptContext}
            onChange={(e) => setPromptContext(e.target.value)}
            required
          />

          {formError ? (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
              {formError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" isLoading={saving}>
              Сохранить сценарий
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
