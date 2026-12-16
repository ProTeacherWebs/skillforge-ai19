import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createTelegramLinkCodeForUser } from "@/lib/telegram/state";

export async function POST() {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Войдите в аккаунт для привязки Telegram" },
        { status: 401 }
      );
    }

    const result = await createTelegramLinkCodeForUser(current.id);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка генерации кода";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
