import dotenv from "dotenv";
import { Bot } from "grammy";
import { getAppUrl, getTelegramConfig } from "@/lib/env";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  const tg = getTelegramConfig();
  if (!tg.botToken) {
    throw new Error("TELEGRAM_BOT_TOKEN не задан в .env.local / окружении.");
  }

  const rawBase = process.argv[2]?.trim() || getAppUrl();
  const baseUrl = rawBase.replace(/\/+$/, "");
  if (!baseUrl.startsWith("https://")) {
    throw new Error(
      `Telegram Webhook требует HTTPS URL. Передайте URL аргументом или в NEXT_PUBLIC_APP_URL (получено: ${baseUrl}).`
    );
  }

  const webhookUrl = `${baseUrl}/api/telegram/webhook`;
  const bot = new Bot(tg.botToken);

  await bot.api.setWebhook(webhookUrl, {
    secret_token: tg.webhookSecret || undefined,
    allowed_updates: ["message", "callback_query"],
  });

  const info = await bot.api.getWebhookInfo();
  console.log("[SkillForge Bot] Webhook успешно зарегистрирован:", {
    url: info.url,
    hasCustomCertificate: info.has_custom_certificate,
    pendingUpdateCount: info.pending_update_count,
  });
}

main().catch((err) => {
  console.error("[SkillForge Bot] Ошибка регистрации webhook:", err);
  process.exit(1);
});
