function assertServerOnly() {
  if (typeof window !== "undefined") {
    throw new Error("Server environment helper cannot be imported in client code.");
  }
}

export function getDatabaseUrl(): string {
  assertServerOnly();
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return url;
}

export function getJwtSecret(): Uint8Array {
  assertServerOnly();
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET must be configured (at least 16 characters).");
  }
  return new TextEncoder().encode(secret);
}

export function getAppUrl(requestOrigin?: string): string {
  if (process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return process.env.NEXT_PUBLIC_APP_URL.trim().replace(/\/+$/, "");
  }
  if (process.env.VERCEL_URL?.trim()) {
    return `https://${process.env.VERCEL_URL.trim()}`;
  }
  if (requestOrigin) {
    return requestOrigin.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function getAiConfig() {
  assertServerOnly();
  return {
    provider: (process.env.AI_PROVIDER?.trim() || "groq").toLowerCase(),
    groqApiKey: process.env.GROQ_API_KEY?.trim() || "",
    groqModel: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen",
    openrouterApiKey: process.env.OPENROUTER_API_KEY?.trim() || "",
    openrouterModel:
      process.env.OPENROUTER_MODEL?.trim() ||
      "meta-llama/llama-3.3-70b-instruct:free",
    openaiApiKey: process.env.OPENAI_API_KEY?.trim() || "",
  };
}

export function getTelegramConfig() {
  assertServerOnly();
  return {
    botToken: process.env.TELEGRAM_BOT_TOKEN?.trim() || "",
    botUsername: process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, "") || "",
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "",
  };
}
