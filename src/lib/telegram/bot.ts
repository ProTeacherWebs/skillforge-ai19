import { Bot } from "grammy";
import { getTelegramConfig } from "@/lib/env";
import { registerTelegramHandlers } from "./handlers";

export class TelegramConfigError extends Error {
  readonly statusCode = 503;

  constructor(
    message = "Не настроен TELEGRAM_BOT_TOKEN в переменных окружения."
  ) {
    super(message);
    this.name = "TelegramConfigError";
  }
}

let cachedBot: Bot | null = null;
let cachedToken = "";

export function createTelegramBot(tokenOverride?: string): Bot {
  const token = tokenOverride?.trim() || getTelegramConfig().botToken;
  if (!token) {
    throw new TelegramConfigError();
  }
  const bot = new Bot(token);
  registerTelegramHandlers(bot);
  return bot;
}

export function getTelegramBot(): Bot {
  const token = getTelegramConfig().botToken;
  if (!token) {
    throw new TelegramConfigError();
  }
  if (!cachedBot || cachedToken !== token) {
    cachedBot = createTelegramBot(token);
    cachedToken = token;
  }
  return cachedBot;
}
