import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getDb, telegramLinkCodes } from "@/lib/db";

export async function POST() {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Войдите в аккаунт для привязки Telegram" },
        { status: 401 }
      );
    }

    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = randomBytes(6);
    let suffix = "";
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
    const code = `SF-${suffix}`;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const db = getDb();
    await db.insert(telegramLinkCodes).values({
      userId: current.id,
      code,
      expiresAt,
    });

    return NextResponse.json({
      code,
      expiresAt: expiresAt.toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка генерации кода";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
