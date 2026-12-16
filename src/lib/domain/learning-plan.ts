import { and, asc, desc, eq } from "drizzle-orm";
import { generateJsonWithSchema } from "@/lib/ai/client";
import {
  buildLearningPlanPrompt,
  SYSTEM_BASE_PROMPT,
} from "@/lib/ai/prompts";
import { LearningPlanAiSchema } from "@/lib/ai/schemas";
import {
  getDb,
  learningPlanItems,
  learningPlans,
  mistakeItems,
  skillProfiles,
  trainingSessions,
  users,
} from "@/lib/db";
import { isValidUuid } from "@/lib/utils";
import { clampDifficultyForTrack } from "./adaptive";
import type {
  ConcreteDifficulty,
  InterviewFormat,
  SalesFormat,
  Track,
  TrainingFormat,
} from "./training-types";

export class LearningPlanItemNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Элемент плана обучения не найден.");
    this.name = "LearningPlanItemNotFoundError";
  }
}

export type LearningPlanItemStatus = "pending" | "in_progress" | "completed";

export interface LearningPlanItemDto {
  id: string;
  planId: string;
  orderIndex: number;
  track: Track;
  skillTag: string;
  title: string;
  description: string;
  recommendedFormat: TrainingFormat;
  recommendedDifficulty: ConcreteDifficulty;
  targetScore: number;
  status: LearningPlanItemStatus;
  completedAt: string | null;
}

export interface LearningPlanDto {
  id: string;
  title: string;
  goal: string;
  summary: string;
  createdAt: string;
  items: LearningPlanItemDto[];
}

const SALES_FORMATS_SET = new Set<SalesFormat>([
  "client_simulation",
  "objection_handling",
  "sales_copy",
  "product_pitch",
]);

const INTERVIEW_FORMATS_SET = new Set<InterviewFormat>([
  "free_answer",
  "quiz",
  "real_interview",
  "case_study",
  "bug_hunt",
]);

function normalizeFormatForTrack(
  track: Track,
  format: TrainingFormat
): TrainingFormat {
  if (track === "sales") {
    return SALES_FORMATS_SET.has(format as SalesFormat)
      ? format
      : "objection_handling";
  }
  return INTERVIEW_FORMATS_SET.has(format as InterviewFormat)
    ? format
    : "free_answer";
}

function serializePlanItem(
  row: typeof learningPlanItems.$inferSelect
): LearningPlanItemDto {
  return {
    id: row.id,
    planId: row.planId,
    orderIndex: row.orderIndex,
    track: row.track as Track,
    skillTag: row.skillTag,
    title: row.title,
    description: row.description,
    recommendedFormat: row.recommendedFormat as TrainingFormat,
    recommendedDifficulty: row.recommendedDifficulty as ConcreteDifficulty,
    targetScore: row.targetScore,
    status: row.status as LearningPlanItemStatus,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

export async function getActiveLearningPlan(
  userId: string
): Promise<LearningPlanDto | null> {
  const db = getDb();
  const [plan] = await db
    .select()
    .from(learningPlans)
    .where(
      and(eq(learningPlans.userId, userId), eq(learningPlans.isActive, true))
    )
    .orderBy(desc(learningPlans.createdAt))
    .limit(1);

  if (!plan) return null;

  const items = await db
    .select()
    .from(learningPlanItems)
    .where(eq(learningPlanItems.planId, plan.id))
    .orderBy(asc(learningPlanItems.orderIndex));

  return {
    id: plan.id,
    title: plan.title,
    goal: plan.goal,
    summary: plan.summary,
    createdAt: plan.createdAt.toISOString(),
    items: items.map(serializePlanItem),
  };
}

export async function generateLearningPlan(params: {
  userId: string;
  customGoal?: string;
}): Promise<LearningPlanDto> {
  const db = getDb();

  const [[user], openMistakes, profiles, recentSessions] = await Promise.all([
    db.select().from(users).where(eq(users.id, params.userId)).limit(1),
    db
      .select()
      .from(mistakeItems)
      .where(
        and(
          eq(mistakeItems.userId, params.userId),
          eq(mistakeItems.status, "open")
        )
      )
      .orderBy(desc(mistakeItems.createdAt))
      .limit(10),
    db
      .select()
      .from(skillProfiles)
      .where(eq(skillProfiles.userId, params.userId))
      .orderBy(desc(skillProfiles.updatedAt)),
    db
      .select()
      .from(trainingSessions)
      .where(eq(trainingSessions.userId, params.userId))
      .orderBy(desc(trainingSessions.startedAt))
      .limit(10),
  ]);

  const { data: aiPlan } = await generateJsonWithSchema({
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: buildLearningPlanPrompt({
      userName: user?.name ?? "Пользователь",
      targetRole: user?.targetRole ?? "",
      specialization: user?.specialization ?? "",
      defaultDifficulty: user?.defaultDifficulty ?? "adaptive",
      customGoal: params.customGoal?.trim() || undefined,
      openMistakes: openMistakes.map((m) => ({
        track: m.track,
        skillTag: m.skillTag,
        lastScore: m.lastScore,
        weaknesses: m.weaknesses,
      })),
      skillProfiles: profiles.map((p) => ({
        track: p.track,
        skillTag: p.skillTag,
        currentDifficulty: p.currentDifficulty,
        avgScore: p.avgScore,
        attemptsCount: p.attemptsCount,
      })),
      recentSessions: recentSessions.map((s) => ({
        topic: s.topic,
        track: s.track,
        averageScore: s.averageScore,
        status: s.status,
      })),
    }),
    schema: LearningPlanAiSchema,
  });

  await db
    .update(learningPlans)
    .set({ isActive: false })
    .where(
      and(eq(learningPlans.userId, params.userId), eq(learningPlans.isActive, true))
    );

  const [createdPlan] = await db
    .insert(learningPlans)
    .values({
      userId: params.userId,
      title: aiPlan.title,
      goal: aiPlan.goal,
      summary: aiPlan.summary,
      isActive: true,
    })
    .returning();

  const itemValues = aiPlan.items.map((item, idx) => {
    const track = item.track;
    return {
      planId: createdPlan.id,
      orderIndex: idx + 1,
      track,
      skillTag: item.skillTag,
      title: item.title,
      description: item.description,
      recommendedFormat: normalizeFormatForTrack(track, item.recommendedFormat),
      recommendedDifficulty: clampDifficultyForTrack(
        track,
        item.recommendedDifficulty
      ),
      targetScore: item.targetScore,
      status: "pending" as const,
    };
  });

  const insertedItems = await db
    .insert(learningPlanItems)
    .values(itemValues)
    .returning();

  const sortedItems = [...insertedItems].sort(
    (a, b) => a.orderIndex - b.orderIndex
  );

  return {
    id: createdPlan.id,
    title: createdPlan.title,
    goal: createdPlan.goal,
    summary: createdPlan.summary,
    createdAt: createdPlan.createdAt.toISOString(),
    items: sortedItems.map(serializePlanItem),
  };
}

export async function updateLearningPlanItemStatus(params: {
  userId: string;
  itemId: string;
  status: LearningPlanItemStatus;
}): Promise<LearningPlanItemDto> {
  if (!isValidUuid(params.itemId)) {
    throw new LearningPlanItemNotFoundError();
  }

  const db = getDb();
  const [owned] = await db
    .select({ id: learningPlanItems.id })
    .from(learningPlanItems)
    .innerJoin(learningPlans, eq(learningPlanItems.planId, learningPlans.id))
    .where(
      and(
        eq(learningPlanItems.id, params.itemId),
        eq(learningPlans.userId, params.userId)
      )
    )
    .limit(1);

  if (!owned) {
    throw new LearningPlanItemNotFoundError();
  }

  const [updated] = await db
    .update(learningPlanItems)
    .set({
      status: params.status,
      completedAt: params.status === "completed" ? new Date() : null,
    })
    .where(eq(learningPlanItems.id, owned.id))
    .returning();

  if (!updated) {
    throw new LearningPlanItemNotFoundError();
  }

  return serializePlanItem(updated);
}
