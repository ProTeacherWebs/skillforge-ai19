import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getTelegramConfig } from "@/lib/env";
import { createTelegramLinkCodeForUser } from "@/lib/telegram/state";

export async function GET() {
  try {
    const user = await getCurrentUser();
    const tg = getTelegramConfig();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        telegramLinked: false,
        telegramUsername: null,
        botUsername: tg.botUsername || null,
        botConfigured: Boolean(tg.botToken),
      });
    }

    return NextResponse.json({
      authenticated: true,
      telegramLinked: user.telegramLinked,
      telegramUsername: user.telegramUsername,
      botUsername: tg.botUsername || null,
      botConfigured: Boolean(tg.botToken),
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Ошибка проверки привязки Telegram";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Войдите в аккаунт для привязки Telegram" },
        { status: 401 }
      );
    }

    const result = await createTelegramLinkCodeForUser(user.id);
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка генерации кода привязки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
