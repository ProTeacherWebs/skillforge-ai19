import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { customScenarios, getDb } from "@/lib/db";

const ScenarioUpdateSchema = z.object({
  track: z.enum(["sales", "interview"]).optional(),
  title: z.string().trim().min(3).max(160).optional(),
  businessSphere: z.string().trim().max(120).optional().nullable(),
  productDescription: z.string().trim().max(1500).optional().nullable(),
  targetAudience: z.string().trim().max(300).optional().nullable(),
  methodology: z.string().trim().max(32).optional().nullable(),
  clientPersona: z.string().trim().max(32).optional().nullable(),
  interviewDomain: z.string().trim().max(120).optional().nullable(),
  interviewSpecialization: z.string().trim().max(200).optional().nullable(),
  difficulty: z.enum(["junior", "middle", "senior", "lead", "adaptive"]).optional(),
  format: z.string().trim().min(2).max(64).optional(),
  promptContext: z.string().trim().min(10).max(2000).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Требуется авторизация" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();
    const parsed = ScenarioUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [updated] = await db
      .update(customScenarios)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(
        and(eq(customScenarios.id, id), eq(customScenarios.userId, current.id))
      )
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Сценарий не найден или нет прав на изменение" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      scenario: { ...updated, isSystemTemplate: false },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка обновления";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json({ error: "Требуется авторизация" }, { status: 401 });
    }

    const { id } = await context.params;
    const db = getDb();
    const [deleted] = await db
      .delete(customScenarios)
      .where(
        and(eq(customScenarios.id, id), eq(customScenarios.userId, current.id))
      )
      .returning({ id: customScenarios.id });

    if (!deleted) {
      return NextResponse.json(
        { error: "Сценарий не найден или нет прав на удаление" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, id: deleted.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка удаления";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
