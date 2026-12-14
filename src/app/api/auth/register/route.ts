import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, setSessionCookie, getCurrentUser } from "@/lib/auth/session";
import { getDb, users } from "@/lib/db";

const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Имя должно содержать минимум 2 символа").max(80),
  email: z.string().trim().email("Некорректный email").toLowerCase(),
  password: z.string().min(8, "Пароль должен содержать минимум 8 символов").max(128),
  targetRole: z.string().trim().max(120).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "Пользователь с таким email уже зарегистрирован" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        targetRole: parsed.data.targetRole ?? "",
      })
      .returning({ id: users.id });

    await setSessionCookie(created.id);
    const user = await getCurrentUser();

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка регистрации";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
