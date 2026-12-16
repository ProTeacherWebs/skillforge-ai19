import dotenv from "dotenv";
import { getDatabaseUrl, getTelegramConfig } from "@/lib/env";
import { createTelegramBot } from "@/lib/telegram/bot";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function main() {
  getDatabaseUrl();
  const tg = getTelegramConfig();
  if (!tg.botToken) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN не задан. Добавьте токен бота от @BotFather в .env.local."
    );
  }

  const bot = createTelegramBot(tg.botToken);
  await bot.api.deleteWebhook({ drop_pending_updates: false });
  const me = await bot.api.getMe();
  console.log(
    `[SkillForge Bot] Запущен в режиме long-polling: @${me.username} (id=${me.id})`
  );

  const stop = () => {
    console.log("\n[SkillForge Bot] Остановка polling...");
    void bot.stop();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  await bot.start({
    allowed_updates: ["message", "callback_query"],
  });
}

main().catch((err) => {
  console.error("[SkillForge Bot] Ошибка запуска:", err);
  process.exit(1);
});
