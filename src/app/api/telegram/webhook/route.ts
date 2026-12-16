import { webhookCallback } from "grammy";
import { NextResponse } from "next/server";
import { getTelegramConfig } from "@/lib/env";
import { getTelegramBot } from "@/lib/telegram/bot";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = getTelegramConfig();
  return NextResponse.json({
    ok: true,
    configured: Boolean(cfg.botToken),
    webhookSecretConfigured: Boolean(cfg.webhookSecret),
  });
}

export async function POST(req: Request) {
  const cfg = getTelegramConfig();
  if (!cfg.botToken) {
    return NextResponse.json(
      { error: "TELEGRAM_BOT_TOKEN is not configured." },
      { status: 503 }
    );
  }

  if (cfg.webhookSecret) {
    const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (headerSecret !== cfg.webhookSecret) {
      return NextResponse.json(
        { error: "Invalid Telegram webhook secret token." },
        { status: 401 }
      );
    }
  }

  try {
    const bot = getTelegramBot();
    const handleUpdate = webhookCallback(bot, "std/http");
    return await handleUpdate(req);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Telegram webhook error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
