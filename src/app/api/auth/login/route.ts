import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCurrentUser,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth/session";
import { getDb, users } from "@/lib/db";

const LoginSchema = z.object({
  email: z.string().trim().email("Введите корректный email").toLowerCase(),
  password: z.string().min(1, "Введите пароль"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [found] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.data.email))
      .limit(1);

    if (!found) {
      return NextResponse.json(
        { error: "Неверный email или пароль" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, found.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Неверный email или пароль" },
        { status: 401 }
      );
    }

    await setSessionCookie(found.id);
    const user = await getCurrentUser();

    return NextResponse.json({ user }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка входа";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
