import { NextResponse } from "next/server";
import { z } from "zod";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { getCurrentUser } from "@/lib/auth/session";
import {
  listUserTrainingSessions,
  startTrainingSession,
} from "@/lib/domain/training-engine";
import { claimResumeBridgeForUser } from "@/lib/domain/resume-bridge";
import type { TrainingSessionConfig } from "@/lib/domain/training-types";

const StartTrainingSchema = z.object({
  track: z.enum(["sales", "interview"]),
  format: z.enum([
    "client_simulation",
    "objection_handling",
    "sales_copy",
    "product_pitch",
    "free_answer",
    "quiz",
    "real_interview",
    "case_study",
    "bug_hunt",
  ]),
  difficulty: z.enum(["junior", "middle", "senior", "lead", "adaptive"]),
  isExamMode: z.boolean().default(false),
  examTimeLimitSec: z.number().int().min(30).max(900).default(180),
  methodology: z
    .enum([
      "PAS",
      "AIDA",
      "BAB",
      "4P",
      "4U",
      "FAB",
      "ACCA",
      "PASTOR",
      "QUEST",
      "SLAP",
      "STAR",
      "HSO",
    ])
    .optional(),
  businessSphere: z.string().trim().max(150).optional(),
  clientPersona: z
    .enum(["skeptical", "aggressive", "doubting", "interested"])
    .optional(),
  customProduct: z.string().trim().max(1500).optional(),
  customAudience: z.string().trim().max(500).optional(),
  interviewDomain: z.string().trim().max(150).optional(),
  interviewSpecialization: z.string().trim().max(300).optional(),
  vacancyText: z.string().trim().max(12000).optional(),
  vacancyAnalysis: z
    .object({
      role: z.string(),
      grade: z.enum(["junior", "middle", "senior", "lead"]),
      mustHaveSkills: z.array(z.string()),
      niceToHaveSkills: z.array(z.string()),
      softSkills: z.array(z.string()),
      focusAreas: z.array(z.string()),
      interviewPlan: z.array(z.string()),
    })
    .optional(),
  customTopic: z.string().trim().max(2000).optional(),
  customScenarioId: z.string().trim().optional(),
  resumeBridgeId: z.string().trim().optional(),
  mistakeItemId: z.string().trim().optional(),
  learningPlanItemId: z.string().trim().optional(),
});

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ sessions: [], authenticated: false });
    }
    const { searchParams } = new URL(req.url);
    const rawTrack = searchParams.get("track");
    const rawStatus = searchParams.get("status");
    const rawQuery = searchParams.get("q") ?? undefined;
    const rawLimit = searchParams.get("limit");
    const rawOffset = searchParams.get("offset");

    const track =
      rawTrack === "sales" || rawTrack === "interview" ? rawTrack : undefined;
    const status =
      rawStatus === "active" || rawStatus === "completed"
        ? rawStatus
        : undefined;
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : undefined;
    const offset = rawOffset ? Number.parseInt(rawOffset, 10) : undefined;

    const sessions = await listUserTrainingSessions(user.id, {
      track,
      status,
      query: rawQuery,
      limit: Number.isFinite(limit) ? limit : undefined,
      offset: Number.isFinite(offset) ? offset : undefined,
    });
    return NextResponse.json({ sessions, authenticated: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка загрузки сессий";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = StartTrainingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные параметры тренировки" },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const { customScenarioId, resumeBridgeId, ...restConfig } = parsed.data;
    const config: TrainingSessionConfig = restConfig;

    const session = await startTrainingSession({
      userId: user?.id ?? null,
      customScenarioId: customScenarioId ?? null,
      resumeBridgeId: resumeBridgeId ?? null,
      sourceChannel: resumeBridgeId ? "resume_bridge" : "web",
      config,
    });

    if (user?.id && resumeBridgeId) {
      await claimResumeBridgeForUser(resumeBridgeId, user.id).catch(() => undefined);
    }

    return NextResponse.json({ session }, { status: 201 });
  } catch (err) {
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Ошибка старта тренировки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
