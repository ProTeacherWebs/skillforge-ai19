"use client";

import { listPreviewSessions } from "./training-preview-store";
import type {
  ClientPersona,
  DifficultyLevel,
  MethodologyCode,
  Track,
  TrainingFormat,
} from "@/lib/domain/training-types";

export interface CustomScenarioItem {
  id: string;
  track: Track;
  title: string;
  businessSphere?: string;
  productDescription?: string;
  targetAudience?: string;
  methodology?: MethodologyCode;
  clientPersona?: ClientPersona;
  interviewDomain?: string;
  interviewSpecialization?: string;
  difficulty: DifficultyLevel;
  format: TrainingFormat;
  promptContext: string;
  createdAt: string;
}

export interface MistakePreviewItem {
  id: string;
  sessionId: string;
  track: Track;
  skillTag: string;
  questionPrompt: string;
  userAnswer: string;
  weaknesses: string[];
  targetGuidance: string;
  lastScore: number;
  status: "open" | "resolved";
  createdAt: string;
  format: TrainingFormat;
  methodology?: MethodologyCode;
  businessSphere?: string;
  clientPersona?: ClientPersona;
  interviewDomain?: string;
  interviewSpecialization?: string;
}

export interface LearningPlanItem {
  id: string;
  orderIndex: number;
  track: Track;
  skillTag: string;
  title: string;
  description: string;
  recommendedFormat: TrainingFormat;
  recommendedDifficulty: DifficultyLevel;
  methodology?: MethodologyCode;
  targetScore: number;
  status: "pending" | "in_progress" | "completed";
}

export interface ResumeBridgePayload {
  shortCode: string;
  position: string;
  matchPercent: number;
  missingSkills: string[];
  vacancyDescription: string;
  candidateName?: string;
  createdAt: string;
  expiresAt: string;
}

const SCENARIOS_KEY = "skillforge_scenarios_v1";
const MISTAKES_STATUS_KEY = "skillforge_mistakes_status_v1";
const LEARNING_PLAN_KEY = "skillforge_learning_plan_v1";
const BRIDGE_KEY = "skillforge_resume_bridge_v1";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const DEFAULT_SCENARIOS: CustomScenarioItem[] = [
  {
    id: "sc_default_sales",
    track: "sales",
    title: "Продажа B2B-аналитики коммерческому директору",
    businessSphere: "SaaS / B2B IT",
    productDescription:
      "Платформа сквозной аналитики и контроля воронки продаж с интеграцией в CRM за 1 день.",
    targetAudience: "Коммерческий директор / РОП в компании от 30 менеджеров",
    methodology: "PAS",
    clientPersona: "skeptical",
    difficulty: "middle",
    format: "objection_handling",
    promptContext:
      "Клиент считает, что текущих отчётов в Excel достаточно, и боится долгого внедрения.",
    createdAt: "2026-12-10T10:00:00.000Z",
  },
  {
    id: "sc_default_interview",
    track: "interview",
    title: "Собеседование по оптимизации PostgreSQL и System Design",
    interviewDomain: "Backend-разработка",
    interviewSpecialization: "Node.js / TypeScript / PostgreSQL",
    difficulty: "middle",
    format: "case_study",
    promptContext:
      "Фокус на индексах, идемпотентности webhook-обработки, кэшировании и транзакциях.",
    createdAt: "2026-12-11T10:00:00.000Z",
  },
];

export function listScenarios(): CustomScenarioItem[] {
  if (typeof window === "undefined") return DEFAULT_SCENARIOS;
  try {
    const raw = window.localStorage.getItem(SCENARIOS_KEY);
    if (!raw) {
      window.localStorage.setItem(SCENARIOS_KEY, JSON.stringify(DEFAULT_SCENARIOS));
      return DEFAULT_SCENARIOS;
    }
    return JSON.parse(raw) as CustomScenarioItem[];
  } catch {
    return DEFAULT_SCENARIOS;
  }
}

export function saveScenario(
  input: Omit<CustomScenarioItem, "id" | "createdAt"> & { id?: string }
): CustomScenarioItem[] {
  const current = listScenarios();
  const nextItem: CustomScenarioItem = {
    ...input,
    id: input.id ?? uid("sc"),
    createdAt: new Date().toISOString(),
  };

  const existsIdx = current.findIndex((s) => s.id === nextItem.id);
  const updated =
    existsIdx >= 0
      ? current.map((s) => (s.id === nextItem.id ? { ...s, ...nextItem } : s))
      : [nextItem, ...current];

  if (typeof window !== "undefined") {
    window.localStorage.setItem(SCENARIOS_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function deleteScenario(id: string): CustomScenarioItem[] {
  const updated = listScenarios().filter((s) => s.id !== id);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(SCENARIOS_KEY, JSON.stringify(updated));
  }
  return updated;
}

function readMistakeStatuses(): Record<string, "open" | "resolved"> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(MISTAKES_STATUS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, "open" | "resolved">) : {};
  } catch {
    return {};
  }
}

export function setMistakeStatus(
  mistakeId: string,
  status: "open" | "resolved"
): void {
  if (typeof window === "undefined") return;
  const map = readMistakeStatuses();
  map[mistakeId] = status;
  window.localStorage.setItem(MISTAKES_STATUS_KEY, JSON.stringify(map));
}

export function listMistakesFromSessions(): MistakePreviewItem[] {
  const sessions = listPreviewSessions();
  const statuses = readMistakeStatuses();
  const items: MistakePreviewItem[] = [];

  for (const s of sessions) {
    for (const ev of s.evaluations) {
      const hasMissedStep = Boolean(
        ev.methodologyChecks?.some((c) => c.status === "missed")
      );
      if (ev.score < 70 || hasMissedStep) {
        const promptMsg = s.messages.find(
          (m) => m.role === "assistant" && m.stepNumber === ev.stepNumber
        );
        const skillTag =
          s.config.track === "sales"
            ? s.config.methodology ?? "Продажи"
            : s.config.interviewSpecialization || s.config.interviewDomain || "Интервью";

        const id = `mk_${s.id}_${ev.stepNumber}`;
        items.push({
          id,
          sessionId: s.id,
          track: s.config.track,
          skillTag,
          questionPrompt: promptMsg?.content ?? s.topic,
          userAnswer: ev.userAnswer,
          weaknesses:
            ev.weaknesses.length > 0
              ? ev.weaknesses
              : ["Оценка ниже порога 70 или пропущен обязательный этап методики"],
          targetGuidance: ev.recommendations[0] ?? ev.improvedAnswer,
          lastScore: ev.score,
          status: statuses[id] ?? "open",
          createdAt: s.startedAt,
          format: s.config.format,
          methodology: s.config.methodology,
          businessSphere: s.config.businessSphere,
          clientPersona: s.config.clientPersona,
          interviewDomain: s.config.interviewDomain,
          interviewSpecialization: s.config.interviewSpecialization,
        });
      }
    }
  }

  return items;
}

const DEFAULT_LEARNING_PLAN: LearningPlanItem[] = [
  {
    id: "lp_1",
    orderIndex: 1,
    track: "sales",
    skillTag: "PAS",
    title: "Отработка возражения «Дорого» по формуле PAS",
    description:
      "Научиться фиксировать боль и стоимость простоя до обсуждения цены со скептичным ЛПР.",
    recommendedFormat: "objection_handling",
    recommendedDifficulty: "middle",
    methodology: "PAS",
    targetScore: 80,
    status: "in_progress",
  },
  {
    id: "lp_2",
    orderIndex: 2,
    track: "sales",
    skillTag: "FAB",
    title: "Перевод характеристик продукта в бизнес-выгоды (FAB)",
    description:
      "Убрать технический жаргон и связывать каждую функцию с деньгами, временем или рисками.",
    recommendedFormat: "product_pitch",
    recommendedDifficulty: "middle",
    methodology: "FAB",
    targetScore: 82,
    status: "pending",
  },
  {
    id: "lp_3",
    orderIndex: 3,
    track: "interview",
    skillTag: "System Design & SQL",
    title: "Симуляция собеседования с уточняющими вопросами",
    description:
      "Тренировка аргументации архитектурных компромиссов, индексов и идемпотентности.",
    recommendedFormat: "real_interview",
    recommendedDifficulty: "middle",
    targetScore: 78,
    status: "pending",
  },
  {
    id: "lp_4",
    orderIndex: 4,
    track: "interview",
    skillTag: "Bug Hunt",
    title: "Поиск и исправление ошибок в коде и запросах",
    description:
      "Закрепить чек-лист проверки уязвимостей, N+1 запросов и граничных случаев.",
    recommendedFormat: "bug_hunt",
    recommendedDifficulty: "middle",
    targetScore: 85,
    status: "pending",
  },
];

export function listLearningPlan(): LearningPlanItem[] {
  if (typeof window === "undefined") return DEFAULT_LEARNING_PLAN;
  try {
    const raw = window.localStorage.getItem(LEARNING_PLAN_KEY);
    if (!raw) {
      window.localStorage.setItem(
        LEARNING_PLAN_KEY,
        JSON.stringify(DEFAULT_LEARNING_PLAN)
      );
      return DEFAULT_LEARNING_PLAN;
    }
    return JSON.parse(raw) as LearningPlanItem[];
  } catch {
    return DEFAULT_LEARNING_PLAN;
  }
}

export function updateLearningPlanItemStatus(
  id: string,
  status: LearningPlanItem["status"]
): LearningPlanItem[] {
  const updated = listLearningPlan().map((item) =>
    item.id === id ? { ...item, status } : item
  );
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LEARNING_PLAN_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function rebuildLearningPlanFromHistory(): LearningPlanItem[] {
  const openMistakes = listMistakesFromSessions().filter(
    (m) => m.status === "open"
  );
  if (openMistakes.length === 0) {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        LEARNING_PLAN_KEY,
        JSON.stringify(DEFAULT_LEARNING_PLAN)
      );
    }
    return DEFAULT_LEARNING_PLAN;
  }

  const generated: LearningPlanItem[] = openMistakes.slice(0, 4).map((m, idx) => ({
    id: uid("lp"),
    orderIndex: idx + 1,
    track: m.track,
    skillTag: m.skillTag,
    title: `Усиление темы «${m.skillTag}» (прошлый балл: ${m.lastScore})`,
    description: m.weaknesses[0] ?? m.targetGuidance,
    recommendedFormat: m.format,
    recommendedDifficulty: "middle",
    methodology: m.methodology,
    targetScore: 80,
    status: idx === 0 ? "in_progress" : "pending",
  }));

  if (typeof window !== "undefined") {
    window.localStorage.setItem(LEARNING_PLAN_KEY, JSON.stringify(generated));
  }
  return generated;
}

export const DEMO_BRIDGE_SESSION: ResumeBridgePayload = {
  shortCode: "demo",
  position: "Middle Backend Developer (Node.js / TypeScript)",
  matchPercent: 64,
  missingSkills: [
    "Оптимизация PostgreSQL и EXPLAIN ANALYZE",
    "System Design и идемпотентность",
    "Docker и CI/CD пайплайны",
  ],
  vacancyDescription:
    "Требуется разработчик на Node.js/TypeScript: проектирование REST API, оптимизация сложных SQL-запросов в PostgreSQL, кэширование Redis, контейнеризация Docker и покрытие критических сценариев тестами.",
  candidateName: "Кандидат",
  createdAt: "2026-12-14T12:00:00.000Z",
  expiresAt: "2027-01-14T12:00:00.000Z",
};

export function createLocalBridgeSession(input: {
  position: string;
  matchPercent: number;
  missingSkills: string[];
  vacancyDescription: string;
  candidateName?: string;
}): ResumeBridgePayload {
  const shortCode = Math.random().toString(36).slice(2, 10);
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const payload: ResumeBridgePayload = {
    shortCode,
    position: input.position.trim(),
    matchPercent: Math.max(0, Math.min(100, Math.round(input.matchPercent))),
    missingSkills: input.missingSkills,
    vacancyDescription: input.vacancyDescription.trim(),
    candidateName: input.candidateName?.trim() || undefined,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(BRIDGE_KEY);
      const map = raw
        ? (JSON.parse(raw) as Record<string, ResumeBridgePayload>)
        : {};
      map[shortCode] = payload;
      window.localStorage.setItem(BRIDGE_KEY, JSON.stringify(map));
    } catch {
      // ignore
    }
  }

  return payload;
}

export function getLocalBridgeSession(code: string): ResumeBridgePayload | null {
  if (code === "demo") return DEMO_BRIDGE_SESSION;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BRIDGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ResumeBridgePayload>;
    return map[code] ?? null;
  } catch {
    return null;
  }
}
