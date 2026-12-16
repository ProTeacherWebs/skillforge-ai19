import { NextResponse } from "next/server";
import { z } from "zod";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { getCurrentUser } from "@/lib/auth/session";
import {
  generateLearningPlan,
  getActiveLearningPlan,
  LearningPlanItemNotFoundError,
  updateLearningPlanItemStatus,
} from "@/lib/domain/learning-plan";

const GeneratePlanSchema = z.object({
  goal: z.string().trim().max(400).optional(),
});

const PatchPlanItemSchema = z.object({
  itemId: z.string().trim().min(1),
  status: z.enum(["pending", "in_progress", "completed"]),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ plan: null, authenticated: false });
    }
    const plan = await getActiveLearningPlan(user.id);
    return NextResponse.json({ plan, authenticated: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка загрузки плана обучения";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Необходима авторизация." },
        { status: 401 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = GeneratePlanSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректная цель плана" },
        { status: 400 }
      );
    }

    const plan = await generateLearningPlan({
      userId: user.id,
      customGoal: parsed.data.goal,
    });

    return NextResponse.json({ plan }, { status: 201 });
  } catch (err) {
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message =
      err instanceof Error ? err.message : "Ошибка генерации плана обучения";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Необходима авторизация." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = PatchPlanItemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные параметры" },
        { status: 400 }
      );
    }

    const item = await updateLearningPlanItemStatus({
      userId: user.id,
      itemId: parsed.data.itemId,
      status: parsed.data.status,
    });

    return NextResponse.json({ item });
  } catch (err) {
    if (err instanceof LearningPlanItemNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message =
      err instanceof Error ? err.message : "Ошибка обновления модуля плана";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
