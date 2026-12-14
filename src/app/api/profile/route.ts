import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, users } from "@/lib/db";

const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  targetRole: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(120).optional(),
  defaultDifficulty: z
    .enum(["junior", "middle", "senior", "lead", "adaptive"])
    .optional(),
  adaptiveEnabled: z.boolean().optional(),
  preferredInputMode: z.enum(["text", "voice"]).optional(),
  examTimeLimitSec: z.number().int().min(30).max(900).optional(),
  preferredTheme: z.enum(["system", "light", "dark"]).optional(),
});

export async function PATCH(req: Request) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Требуется авторизация" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const db = getDb();
    await db
      .update(users)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id));

    const updated = await getCurrentUser();
    return NextResponse.json({ user: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка обновления профиля";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
