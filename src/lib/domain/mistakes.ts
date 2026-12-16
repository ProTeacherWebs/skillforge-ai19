import { and, desc, eq } from "drizzle-orm";
import { getDb, mistakeItems, trainingSessions } from "@/lib/db";
import { isValidUuid } from "@/lib/utils";
import { startTrainingSession } from "./training-engine";
import type {
  ClientPersona,
  MethodologyCheck,
  MethodologyCode,
  Track,
  TrainingFormat,
  TrainingSessionConfig,
  TrainingSessionData,
} from "./training-types";

export class MistakeNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Запись об ошибке не найдена.");
    this.name = "MistakeNotFoundError";
  }
}

export interface MistakeItemDto {
  id: string;
  sessionId: string;
  evaluationId: string;
  track: Track;
  skillTag: string;
  questionPrompt: string;
  userAnswer: string;
  weaknesses: string[];
  targetGuidance: string;
  lastScore: number;
  retryCount: number;
  status: "open" | "resolved";
  resolvedAt: string | null;
  createdAt: string;
  format?: TrainingFormat;
  methodology?: MethodologyCode;
  businessSphere?: string;
  clientPersona?: ClientPersona;
  interviewDomain?: string;
  interviewSpecialization?: string;
}

export function shouldRecordMistake(
  score: number,
  methodologyChecks?: MethodologyCheck[] | null
): boolean {
  const hasMissedStep = Boolean(
    methodologyChecks?.some((c) => c.status === "missed")
  );
  return score < 70 || hasMissedStep;
}

export function shouldResolveMistake(
  score: number,
  methodologyChecks?: MethodologyCheck[] | null
): boolean {
  const hasMissedStep = Boolean(
    methodologyChecks?.some((c) => c.status === "missed")
  );
  return score >= 80 && !hasMissedStep;
}

function serializeMistakeRow(
  row: typeof mistakeItems.$inferSelect,
  sessionConfig?: Record<string, unknown> | null
): MistakeItemDto {
  const cfg = (sessionConfig ?? {}) as Partial<TrainingSessionConfig>;
  return {
    id: row.id,
    sessionId: row.sessionId,
    evaluationId: row.evaluationId,
    track: row.track as Track,
    skillTag: row.skillTag,
    questionPrompt: row.questionPrompt,
    userAnswer: row.userAnswer,
    weaknesses: row.weaknesses,
    targetGuidance: row.targetGuidance,
    lastScore: row.lastScore,
    retryCount: row.retryCount,
    status: row.status as "open" | "resolved",
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    format: cfg.format,
    methodology: cfg.methodology,
    businessSphere: cfg.businessSphere,
    clientPersona: cfg.clientPersona,
    interviewDomain: cfg.interviewDomain,
    interviewSpecialization: cfg.interviewSpecialization,
  };
}

export async function processEvaluationMistakes(params: {
  sessionId: string;
  userId?: string | null;
  telegramUserId?: string | null;
  track: Track;
  skillTag: string;
  evaluationId: string;
  score: number;
  methodologyChecks?: MethodologyCheck[] | null;
  questionPrompt: string;
  userAnswer: string;
  weaknesses: string[];
  recommendations: string[];
  improvedAnswer: string;
  mistakeItemId?: string | null;
}): Promise<{
  action: "created" | "resolved" | "updated" | "none";
  mistakeId: string | null;
}> {
  const db = getDb();

  if (params.mistakeItemId && isValidUuid(params.mistakeItemId)) {
    const conditions = [eq(mistakeItems.id, params.mistakeItemId)];
    if (params.userId) {
      conditions.push(eq(mistakeItems.userId, params.userId));
    }
    const [existing] = await db
      .select()
      .from(mistakeItems)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      const nextRetryCount = existing.retryCount + 1;
      if (shouldResolveMistake(params.score, params.methodologyChecks)) {
        await db
          .update(mistakeItems)
          .set({
            status: "resolved",
            resolvedAt: new Date(),
            lastScore: params.score,
            retryCount: nextRetryCount,
            userAnswer: params.userAnswer,
            evaluationId: params.evaluationId,
          })
          .where(eq(mistakeItems.id, existing.id));

        return { action: "resolved", mistakeId: existing.id };
      }

      await db
        .update(mistakeItems)
        .set({
          status: "open",
          resolvedAt: null,
          lastScore: params.score,
          retryCount: nextRetryCount,
          userAnswer: params.userAnswer,
          evaluationId: params.evaluationId,
          weaknesses:
            params.weaknesses.length > 0
              ? params.weaknesses
              : existing.weaknesses,
          targetGuidance:
            params.recommendations[0] ??
            params.improvedAnswer ??
            existing.targetGuidance,
        })
        .where(eq(mistakeItems.id, existing.id));

      return { action: "updated", mistakeId: existing.id };
    }
  }

  if (shouldRecordMistake(params.score, params.methodologyChecks)) {
    const [created] = await db
      .insert(mistakeItems)
      .values({
        userId: params.userId ?? null,
        telegramUserId: params.telegramUserId ?? null,
        sessionId: params.sessionId,
        evaluationId: params.evaluationId,
        track: params.track,
        skillTag: params.skillTag,
        questionPrompt: params.questionPrompt,
        userAnswer: params.userAnswer,
        weaknesses:
          params.weaknesses.length > 0
            ? params.weaknesses
            : ["Оценка ниже порога 70 или пропущен обязательный этап методики"],
        targetGuidance: params.recommendations[0] ?? params.improvedAnswer,
        lastScore: params.score,
        retryCount: 0,
        status: "open",
      })
      .returning();

    return { action: "created", mistakeId: created.id };
  }

  return { action: "none", mistakeId: null };
}

export async function listUserMistakes(
  userId: string,
  status?: "open" | "resolved"
): Promise<MistakeItemDto[]> {
  const db = getDb();
  const conditions = [eq(mistakeItems.userId, userId)];
  if (status) {
    conditions.push(eq(mistakeItems.status, status));
  }

  const rows = await db
    .select({
      mistake: mistakeItems,
      sessionConfig: trainingSessions.config,
    })
    .from(mistakeItems)
    .leftJoin(
      trainingSessions,
      eq(mistakeItems.sessionId, trainingSessions.id)
    )
    .where(and(...conditions))
    .orderBy(desc(mistakeItems.createdAt))
    .limit(100);

  return rows.map((r) => serializeMistakeRow(r.mistake, r.sessionConfig));
}

export async function updateMistakeItemStatus(params: {
  mistakeId: string;
  userId: string;
  status: "open" | "resolved";
}): Promise<MistakeItemDto> {
  if (!isValidUuid(params.mistakeId)) {
    throw new MistakeNotFoundError();
  }

  const db = getDb();
  const [updated] = await db
    .update(mistakeItems)
    .set({
      status: params.status,
      resolvedAt: params.status === "resolved" ? new Date() : null,
    })
    .where(
      and(
        eq(mistakeItems.id, params.mistakeId),
        eq(mistakeItems.userId, params.userId)
      )
    )
    .returning();

  if (!updated) {
    throw new MistakeNotFoundError();
  }

  const [session] = await db
    .select({ config: trainingSessions.config })
    .from(trainingSessions)
    .where(eq(trainingSessions.id, updated.sessionId))
    .limit(1);

  return serializeMistakeRow(updated, session?.config);
}

export function buildRetryConfigFromMistake(
  mistake: typeof mistakeItems.$inferSelect,
  sourceConfig?: Record<string, unknown> | null
): TrainingSessionConfig {
  const cfg = (sourceConfig ?? {}) as Partial<TrainingSessionConfig>;
  const track = mistake.track as Track;

  const fallbackFormat: TrainingFormat =
    track === "sales" ? "objection_handling" : "free_answer";

  const customTopic = [
    `Работа над ошибкой (${mistake.skillTag}).`,
    `Исходный вопрос/ситуация: ${mistake.questionPrompt}`,
    mistake.weaknesses.length > 0
      ? `Выявленные пробелы: ${mistake.weaknesses.join("; ")}`
      : "",
    mistake.targetGuidance ? `Ориентир: ${mistake.targetGuidance}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    track,
    format: cfg.format ?? fallbackFormat,
    difficulty: "adaptive",
    isExamMode: false,
    examTimeLimitSec: 180,
    methodology: cfg.methodology,
    businessSphere: cfg.businessSphere ?? (track === "sales" ? "SaaS / B2B IT" : undefined),
    clientPersona: cfg.clientPersona ?? (track === "sales" ? "skeptical" : undefined),
    customProduct: cfg.customProduct,
    customAudience: cfg.customAudience,
    interviewDomain: cfg.interviewDomain,
    interviewSpecialization:
      cfg.interviewSpecialization ??
      (track === "interview" ? mistake.skillTag : undefined),
    customTopic,
    mistakeItemId: mistake.id,
  };
}

export async function retryMistakeItem(params: {
  mistakeId: string;
  userId: string;
}): Promise<{ session: TrainingSessionData; mistakeId: string }> {
  if (!isValidUuid(params.mistakeId)) {
    throw new MistakeNotFoundError();
  }

  const db = getDb();
  const [row] = await db
    .select({
      mistake: mistakeItems,
      sessionConfig: trainingSessions.config,
    })
    .from(mistakeItems)
    .leftJoin(
      trainingSessions,
      eq(mistakeItems.sessionId, trainingSessions.id)
    )
    .where(
      and(
        eq(mistakeItems.id, params.mistakeId),
        eq(mistakeItems.userId, params.userId)
      )
    )
    .limit(1);

  if (!row) {
    throw new MistakeNotFoundError();
  }

  const config = buildRetryConfigFromMistake(row.mistake, row.sessionConfig);
  const session = await startTrainingSession({
    userId: params.userId,
    sourceChannel: "web",
    config,
  });

  return { session, mistakeId: row.mistake.id };
}
