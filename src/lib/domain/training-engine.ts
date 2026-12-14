import { and, asc, desc, eq } from "drizzle-orm";
import { generateJsonWithSchema } from "@/lib/ai/client";
import {
  buildEvaluatePrompt,
  buildHintPrompt,
  buildInitialTaskPrompt,
  buildNextQuestionPrompt,
  buildSessionSummaryPrompt,
  SYSTEM_BASE_PROMPT,
} from "@/lib/ai/prompts";
import {
  EvaluateAndContinueSchema,
  GeneratedTaskSchema,
  HintAiSchema,
  SessionSummaryAiSchema,
} from "@/lib/ai/schemas";
import {
  evaluations,
  getDb,
  mistakeItems,
  skillProfiles,
  trainingMessages,
  trainingSessions,
} from "@/lib/db";
import { INTERVIEW_FORMATS } from "./interviews";
import { SALES_FORMATS } from "./methodologies";
import type {
  AnswerEvaluation,
  DifficultyLevel,
  MethodologyCheck,
  QuizOption,
  TrainingMessage,
  TrainingSessionConfig,
  TrainingSessionData,
  TrainingSessionSummary,
} from "./training-types";

export class ExamHintForbiddenError extends Error {
  readonly statusCode = 403;

  constructor() {
    super("Подсказки отключены в режиме экзамена.");
    this.name = "ExamHintForbiddenError";
  }
}

export class SessionNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Сессия тренировки не найдена.");
    this.name = "SessionNotFoundError";
  }
}

export class SessionCompletedError extends Error {
  readonly statusCode = 409;

  constructor() {
    super("Сессия уже завершена.");
    this.name = "SessionCompletedError";
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(id: string): boolean {
  return UUID_REGEX.test(id);
}

function resolveSkillTag(config: TrainingSessionConfig): string {
  if (config.track === "sales") {
    return config.methodology ?? "sales_general";
  }
  return (
    config.interviewSpecialization?.trim() ||
    config.interviewDomain?.trim() ||
    config.vacancyAnalysis?.role ||
    "interview_general"
  );
}

function buildSessionTopic(config: TrainingSessionConfig): string {
  if (config.track === "sales") {
    const fmt =
      SALES_FORMATS.find((f) => f.id === config.format)?.title ?? "Продажи";
    return `${config.methodology ?? "PAS"} · ${fmt} (${config.businessSphere || "B2B"})`;
  }
  if (config.vacancyAnalysis?.role) {
    return `Вакансия: ${config.vacancyAnalysis.role}`;
  }
  const fmt =
    INTERVIEW_FORMATS.find((f) => f.id === config.format)?.title ?? "Интервью";
  return `${config.interviewSpecialization || config.interviewDomain || "Собеседование"} · ${fmt}`;
}

async function resolveEffectiveDifficulty(
  userId: string | null | undefined,
  config: TrainingSessionConfig
): Promise<Exclude<DifficultyLevel, "adaptive">> {
  if (config.difficulty !== "adaptive") {
    return config.difficulty;
  }

  if (!userId) return "middle";

  const db = getDb();
  const skillTag = resolveSkillTag(config);
  const [profile] = await db
    .select()
    .from(skillProfiles)
    .where(
      and(
        eq(skillProfiles.userId, userId),
        eq(skillProfiles.track, config.track),
        eq(skillProfiles.skillTag, skillTag)
      )
    )
    .limit(1);

  if (!profile) return "middle";
  const diff = profile.currentDifficulty as Exclude<DifficultyLevel, "adaptive">;
  if (config.track === "sales" && diff === "lead") return "senior";
  return diff;
}

function serializeMessage(
  row: typeof trainingMessages.$inferSelect,
  hideQuizAnswers: boolean
): TrainingMessage {
  const meta = (row.metadata ?? {}) as Record<string, unknown>;
  const rawQuiz = Array.isArray(meta.quizOptions)
    ? (meta.quizOptions as QuizOption[])
    : undefined;

  const quizOptions = rawQuiz
    ? rawQuiz.map((opt) =>
        hideQuizAnswers ? { id: opt.id, text: opt.text } : opt
      )
    : undefined;

  return {
    id: row.id,
    stepNumber: row.stepNumber,
    role: row.role as TrainingMessage["role"],
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    inputMode:
      meta.inputMode === "voice" || meta.inputMode === "text"
        ? meta.inputMode
        : undefined,
    quizOptions,
    correctOptionId: hideQuizAnswers
      ? undefined
      : typeof meta.correctOptionId === "string"
        ? meta.correctOptionId
        : undefined,
    selectedOptionId:
      typeof meta.selectedOptionId === "string"
        ? meta.selectedOptionId
        : undefined,
    buggySnippet:
      typeof meta.buggySnippet === "string" ? meta.buggySnippet : undefined,
    snippetLanguage:
      typeof meta.snippetLanguage === "string"
        ? meta.snippetLanguage
        : undefined,
  };
}

function computeNormalizedScore(
  criteria: Array<{ score: number; maxScore?: number }>
): number {
  const totalScore = criteria.reduce((acc, c) => acc + c.score, 0);
  const totalMax = criteria.reduce((acc, c) => acc + (c.maxScore ?? 25), 0);
  if (totalMax <= 0) return 0;
  const normalized = Math.round((totalScore / totalMax) * 100);
  return Math.max(0, Math.min(100, normalized));
}

export async function getTrainingSessionDto(
  sessionId: string
): Promise<TrainingSessionData> {
  if (!isValidUuid(sessionId)) {
    throw new SessionNotFoundError();
  }

  const db = getDb();
  const [session] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (!session) {
    throw new SessionNotFoundError();
  }

  const msgRows = await db
    .select()
    .from(trainingMessages)
    .where(eq(trainingMessages.sessionId, session.id))
    .orderBy(asc(trainingMessages.createdAt));

  const evalRows = await db
    .select()
    .from(evaluations)
    .where(eq(evaluations.sessionId, session.id))
    .orderBy(asc(evaluations.createdAt));

  const hideExamEvaluations =
    session.isExamMode && session.status === "active";

  const msgById = new Map(msgRows.map((m) => [m.id, m]));

  const serializedEvaluations: AnswerEvaluation[] = hideExamEvaluations
    ? []
    : evalRows.map((ev) => {
        const userMsg = msgById.get(ev.messageId);
        return {
          id: ev.id,
          stepNumber: userMsg?.stepNumber ?? 1,
          score: ev.score,
          criteria: ev.criteria as unknown as AnswerEvaluation["criteria"],
          methodologyChecks:
            (ev.methodologyChecks as unknown as MethodologyCheck[] | null) ??
            undefined,
          strengths: ev.strengths,
          weaknesses: ev.weaknesses,
          recommendations: ev.recommendations,
          userAnswer: userMsg?.content ?? "",
          improvedAnswer: ev.improvedAnswer,
          reasoning: ev.reasoning,
        };
      });

  return {
    id: session.id,
    topic: session.topic,
    status: session.status as "active" | "completed",
    config: session.config as unknown as TrainingSessionConfig,
    difficultyEffective: session.difficultyEffective as Exclude<
      DifficultyLevel,
      "adaptive"
    >,
    currentStep: session.currentStep,
    totalSteps: session.totalSteps,
    messages: msgRows.map((m) => serializeMessage(m, hideExamEvaluations)),
    evaluations: serializedEvaluations,
    averageScore: hideExamEvaluations ? null : session.averageScore,
    summary: hideExamEvaluations
      ? null
      : ((session.summary as unknown as TrainingSessionSummary | null) ?? null),
    startedAt: session.startedAt.toISOString(),
    completedAt: session.completedAt?.toISOString() ?? null,
  };
}

export async function startTrainingSession(params: {
  userId?: string | null;
  telegramUserId?: string | null;
  resumeBridgeId?: string | null;
  customScenarioId?: string | null;
  sourceChannel?: "web" | "telegram" | "resume_bridge";
  config: TrainingSessionConfig;
}): Promise<TrainingSessionData> {
  const effectiveDifficulty = await resolveEffectiveDifficulty(
    params.userId,
    params.config
  );
  const totalSteps = params.config.format === "sales_copy" ? 3 : 5;

  const { data: initialTask } = await generateJsonWithSchema({
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: buildInitialTaskPrompt(params.config, effectiveDifficulty),
    schema: GeneratedTaskSchema,
  });

  const db = getDb();
  const [createdSession] = await db
    .insert(trainingSessions)
    .values({
      userId: params.userId ?? null,
      telegramUserId: params.telegramUserId ?? null,
      resumeBridgeId: params.resumeBridgeId ?? null,
      customScenarioId:
        params.customScenarioId && isValidUuid(params.customScenarioId)
          ? params.customScenarioId
          : null,
      track: params.config.track,
      format: params.config.format,
      status: "active",
      isExamMode: params.config.isExamMode,
      examTimeLimitSec: params.config.isExamMode
        ? params.config.examTimeLimitSec || 180
        : null,
      difficultyRequested: params.config.difficulty,
      difficultyEffective: effectiveDifficulty,
      topic: buildSessionTopic(params.config),
      config: params.config as unknown as Record<string, unknown>,
      currentStep: 1,
      totalSteps,
      sourceChannel: params.sourceChannel ?? "web",
    })
    .returning();

  await db.insert(trainingMessages).values({
    sessionId: createdSession.id,
    stepNumber: 1,
    role: "assistant",
    content: initialTask.content,
    metadata: {
      quizOptions: initialTask.quizOptions,
      correctOptionId: initialTask.correctOptionId,
      buggySnippet: initialTask.buggySnippet,
      snippetLanguage: initialTask.snippetLanguage,
    },
  });

  return getTrainingSessionDto(createdSession.id);
}

export async function submitTrainingAnswer(params: {
  sessionId: string;
  answer: string;
  inputMode: "text" | "voice";
  selectedOptionId?: string;
}): Promise<TrainingSessionData> {
  if (!isValidUuid(params.sessionId)) {
    throw new SessionNotFoundError();
  }

  const db = getDb();
  const [session] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, params.sessionId))
    .limit(1);

  if (!session) throw new SessionNotFoundError();
  if (session.status === "completed") throw new SessionCompletedError();

  const msgRows = await db
    .select()
    .from(trainingMessages)
    .where(eq(trainingMessages.sessionId, session.id))
    .orderBy(asc(trainingMessages.createdAt));

  const config = session.config as unknown as TrainingSessionConfig;
  const effectiveDifficulty = session.difficultyEffective as Exclude<
    DifficultyLevel,
    "adaptive"
  >;
  const history = msgRows.map((m) => serializeMessage(m, false));

  const answerText = params.answer.trim() || "(Выбран вариант ответа)";

  const [savedUserMsg] = await db
    .insert(trainingMessages)
    .values({
      sessionId: session.id,
      stepNumber: session.currentStep,
      role: "user",
      content: answerText,
      metadata: {
        inputMode: params.inputMode,
        selectedOptionId: params.selectedOptionId,
      },
    })
    .returning();

  const { data: aiResult } = await generateJsonWithSchema({
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: buildEvaluatePrompt({
      config,
      effectiveDifficulty,
      history,
      currentStep: session.currentStep,
      totalSteps: session.totalSteps,
      userAnswer: answerText,
      selectedOptionId: params.selectedOptionId,
    }),
    schema: EvaluateAndContinueSchema,
  });

  const normalizedScore = computeNormalizedScore(aiResult.evaluation.criteria);
  const skillTag = resolveSkillTag(config);

  const [savedEval] = await db
    .insert(evaluations)
    .values({
      sessionId: session.id,
      messageId: savedUserMsg.id,
      userId: session.userId,
      skillTag,
      score: normalizedScore,
      criteria: aiResult.evaluation.criteria as unknown as Array<
        Record<string, unknown>
      >,
      methodologyChecks:
        (aiResult.evaluation.methodologyChecks as unknown as Array<
          Record<string, unknown>
        >) ?? null,
      strengths: aiResult.evaluation.strengths,
      weaknesses: aiResult.evaluation.weaknesses,
      recommendations: aiResult.evaluation.recommendations,
      improvedAnswer: aiResult.evaluation.improvedAnswer,
      reasoning: aiResult.evaluation.reasoning,
    })
    .returning();

  const hasMissedStep = Boolean(
    aiResult.evaluation.methodologyChecks?.some((c) => c.status === "missed")
  );
  if (normalizedScore < 70 || hasMissedStep) {
    const promptMsg = [...history]
      .reverse()
      .find(
        (m) => m.role === "assistant" && m.stepNumber === session.currentStep
      );
    await db.insert(mistakeItems).values({
      userId: session.userId,
      telegramUserId: session.telegramUserId,
      sessionId: session.id,
      evaluationId: savedEval.id,
      track: session.track,
      skillTag,
      questionPrompt: promptMsg?.content ?? session.topic,
      userAnswer: answerText,
      weaknesses:
        aiResult.evaluation.weaknesses.length > 0
          ? aiResult.evaluation.weaknesses
          : ["Оценка ниже порога 70 или пропущен обязательный этап методики"],
      targetGuidance:
        aiResult.evaluation.recommendations[0] ??
        aiResult.evaluation.improvedAnswer,
      lastScore: normalizedScore,
      status: "open",
    });
  }

  const isLastStep = session.currentStep >= session.totalSteps;

  if (!isLastStep) {
    let nextTask = aiResult.nextTask;
    if (!nextTask) {
      const generated = await generateJsonWithSchema({
        systemPrompt: SYSTEM_BASE_PROMPT,
        userPrompt: buildNextQuestionPrompt(
          config,
          effectiveDifficulty,
          [...history, serializeMessage(savedUserMsg, false)],
          session.currentStep + 1
        ),
        schema: GeneratedTaskSchema,
      });
      nextTask = generated.data;
    }

    await db.insert(trainingMessages).values({
      sessionId: session.id,
      stepNumber: session.currentStep + 1,
      role: "assistant",
      content: nextTask.content,
      metadata: {
        quizOptions: nextTask.quizOptions,
        correctOptionId: nextTask.correctOptionId,
        buggySnippet: nextTask.buggySnippet,
        snippetLanguage: nextTask.snippetLanguage,
      },
    });

    await db
      .update(trainingSessions)
      .set({
        currentStep: session.currentStep + 1,
      })
      .where(eq(trainingSessions.id, session.id));

    return getTrainingSessionDto(session.id);
  }

  return completeTrainingSession(session.id);
}

export async function requestTrainingHint(
  sessionId: string
): Promise<TrainingSessionData> {
  if (!isValidUuid(sessionId)) {
    throw new SessionNotFoundError();
  }

  const db = getDb();
  const [session] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (!session) throw new SessionNotFoundError();
  if (session.status === "completed") throw new SessionCompletedError();
  if (session.isExamMode) throw new ExamHintForbiddenError();

  const msgRows = await db
    .select()
    .from(trainingMessages)
    .where(eq(trainingMessages.sessionId, session.id))
    .orderBy(asc(trainingMessages.createdAt));

  const config = session.config as unknown as TrainingSessionConfig;
  const effectiveDifficulty = session.difficultyEffective as Exclude<
    DifficultyLevel,
    "adaptive"
  >;
  const history = msgRows.map((m) => serializeMessage(m, false));

  const { data } = await generateJsonWithSchema({
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: buildHintPrompt(config, effectiveDifficulty, history),
    schema: HintAiSchema,
  });

  await db.insert(trainingMessages).values({
    sessionId: session.id,
    stepNumber: session.currentStep,
    role: "hint",
    content: data.hint,
    metadata: {},
  });

  return getTrainingSessionDto(session.id);
}

export async function advanceTrainingStep(
  sessionId: string
): Promise<TrainingSessionData> {
  if (!isValidUuid(sessionId)) {
    throw new SessionNotFoundError();
  }

  const db = getDb();
  const [session] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (!session) throw new SessionNotFoundError();
  if (session.status === "completed") throw new SessionCompletedError();

  if (session.currentStep >= session.totalSteps) {
    return completeTrainingSession(session.id);
  }

  const msgRows = await db
    .select()
    .from(trainingMessages)
    .where(eq(trainingMessages.sessionId, session.id))
    .orderBy(asc(trainingMessages.createdAt));

  const config = session.config as unknown as TrainingSessionConfig;
  const effectiveDifficulty = session.difficultyEffective as Exclude<
    DifficultyLevel,
    "adaptive"
  >;
  const history = msgRows.map((m) => serializeMessage(m, false));
  const nextStep = session.currentStep + 1;

  const { data: nextTask } = await generateJsonWithSchema({
    systemPrompt: SYSTEM_BASE_PROMPT,
    userPrompt: buildNextQuestionPrompt(
      config,
      effectiveDifficulty,
      history,
      nextStep
    ),
    schema: GeneratedTaskSchema,
  });

  await db.insert(trainingMessages).values({
    sessionId: session.id,
    stepNumber: nextStep,
    role: "assistant",
    content: nextTask.content,
    metadata: {
      quizOptions: nextTask.quizOptions,
      correctOptionId: nextTask.correctOptionId,
      buggySnippet: nextTask.buggySnippet,
      snippetLanguage: nextTask.snippetLanguage,
    },
  });

  await db
    .update(trainingSessions)
    .set({ currentStep: nextStep })
    .where(eq(trainingSessions.id, session.id));

  return getTrainingSessionDto(session.id);
}

export async function completeTrainingSession(
  sessionId: string
): Promise<TrainingSessionData> {
  if (!isValidUuid(sessionId)) {
    throw new SessionNotFoundError();
  }

  const db = getDb();
  const [session] = await db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.id, sessionId))
    .limit(1);

  if (!session) throw new SessionNotFoundError();
  if (session.status === "completed") {
    return getTrainingSessionDto(session.id);
  }

  const evalRows = await db
    .select()
    .from(evaluations)
    .where(eq(evaluations.sessionId, session.id))
    .orderBy(asc(evaluations.createdAt));

  const avgScore =
    evalRows.length > 0
      ? Math.round(
          evalRows.reduce((acc, item) => acc + item.score, 0) / evalRows.length
        )
      : null;

  let summary: TrainingSessionSummary | null = null;
  if (evalRows.length > 0) {
    try {
      const config = session.config as unknown as TrainingSessionConfig;
      const effectiveDifficulty = session.difficultyEffective as Exclude<
        DifficultyLevel,
        "adaptive"
      >;
      const dtoEvals: AnswerEvaluation[] = evalRows.map((ev, idx) => ({
        id: ev.id,
        stepNumber: idx + 1,
        score: ev.score,
        criteria: ev.criteria as unknown as AnswerEvaluation["criteria"],
        methodologyChecks:
          (ev.methodologyChecks as unknown as MethodologyCheck[] | null) ??
          undefined,
        strengths: ev.strengths,
        weaknesses: ev.weaknesses,
        recommendations: ev.recommendations,
        userAnswer: "",
        improvedAnswer: ev.improvedAnswer,
        reasoning: ev.reasoning,
      }));
      const { data } = await generateJsonWithSchema({
        systemPrompt: SYSTEM_BASE_PROMPT,
        userPrompt: buildSessionSummaryPrompt(
          config,
          effectiveDifficulty,
          dtoEvals
        ),
        schema: SessionSummaryAiSchema,
      });
      summary = data;
    } catch {
      summary = null;
    }
  }

  await db
    .update(trainingSessions)
    .set({
      status: "completed",
      averageScore: avgScore,
      summary: summary as unknown as Record<string, unknown> | null,
      completedAt: new Date(),
    })
    .where(eq(trainingSessions.id, session.id));

  return getTrainingSessionDto(session.id);
}

export async function listUserTrainingSessions(userId: string) {
  const db = getDb();
  return db
    .select()
    .from(trainingSessions)
    .where(eq(trainingSessions.userId, userId))
    .orderBy(desc(trainingSessions.startedAt))
    .limit(50);
}
