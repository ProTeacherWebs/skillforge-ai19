import { randomBytes } from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb, resumeBridgeSessions } from "@/lib/db";
import { getAppUrl, getTelegramConfig } from "@/lib/env";
import { isValidUuid } from "@/lib/utils";
import type {
  InterviewFormat,
  SalesFormat,
  Track,
  TrainingFormat,
  TrainingSessionConfig,
} from "./training-types";

export class ResumeBridgeNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super("Сессия интеграции по указанному коду не найдена.");
    this.name = "ResumeBridgeNotFoundError";
  }
}

export class ResumeBridgeExpiredError extends Error {
  readonly statusCode = 410;

  constructor() {
    super("Срок действия ссылки интеграции истёк.");
    this.name = "ResumeBridgeExpiredError";
  }
}

export const ResumeBridgeInputSchema = z.object({
  position: z.string().trim().min(2).max(200),
  matchPercent: z.number().min(0).max(100),
  missingSkills: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
  vacancyDescription: z.string().trim().min(10).max(15000),
  candidateName: z.string().trim().max(120).optional(),
  externalUserId: z.string().trim().max(120).optional(),
  preferredMode: z.enum(["interview", "sales", "auto"]).default("auto"),
});

export type ResumeBridgeInput = z.infer<typeof ResumeBridgeInputSchema>;

export interface ResumeBridgeSessionDto {
  id: string;
  shortCode: string;
  position: string;
  matchPercent: number;
  missingSkills: string[];
  vacancyDescription: string;
  candidateName: string | null;
  externalUserId: string | null;
  preferredMode: "interview" | "sales" | "auto";
  suggestedTrack: Track;
  expiresAt: string;
  createdAt: string;
}

const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateShortCode(length = 8): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += SHORT_CODE_ALPHABET[bytes[i] % SHORT_CODE_ALPHABET.length];
  }
  return out;
}

export function inferBridgeTrack(
  position: string,
  missingSkills: string[],
  preferredMode: "interview" | "sales" | "auto" = "auto"
): Track {
  if (preferredMode === "sales" || preferredMode === "interview") {
    return preferredMode;
  }
  const text = `${position} ${missingSkills.join(" ")}`.toLowerCase();
  const salesPattern =
    /(sales|b2b|b2c|продаж|маркетинг|копирайт|аккаунт|account|sdr|ae|pas|aida|fab)/i;
  return salesPattern.test(text) ? "sales" : "interview";
}

export function buildBridgeUrls(shortCode: string, requestOrigin?: string) {
  const appUrl = getAppUrl(requestOrigin);
  const webUrl = `${appUrl}/r/${shortCode}`;
  const botUsername = getTelegramConfig().botUsername;
  const effectiveBotUsername = botUsername || "SkillForgeAIBot";
  const telegramUrl = `https://t.me/${effectiveBotUsername}?start=rb_${shortCode}`;
  return {
    webUrl,
    telegramUrl,
    botConfigured: Boolean(botUsername),
  };
}

export async function createResumeBridgeSession(params: {
  input: ResumeBridgeInput;
  requestOrigin?: string;
}) {
  const db = getDb();
  const suggestedTrack = inferBridgeTrack(
    params.input.position,
    params.input.missingSkills,
    params.input.preferredMode
  );
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const matchPercent = Math.round(params.input.matchPercent);

  let created: typeof resumeBridgeSessions.$inferSelect | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const shortCode = generateShortCode(8);
    try {
      const [row] = await db
        .insert(resumeBridgeSessions)
        .values({
          shortCode,
          position: params.input.position,
          matchPercent,
          missingSkills: params.input.missingSkills,
          vacancyDescription: params.input.vacancyDescription,
          candidateName: params.input.candidateName?.trim() || null,
          externalUserId: params.input.externalUserId?.trim() || null,
          aiBriefing: {
            preferredMode: params.input.preferredMode,
            suggestedTrack,
          },
          expiresAt,
        })
        .returning();
      created = row;
      break;
    } catch (err) {
      if (attempt === 2) throw err;
    }
  }

  if (!created) {
    throw new Error("Не удалось создать уникальный код bridge-сессии.");
  }

  const urls = buildBridgeUrls(created.shortCode, params.requestOrigin);
  return {
    sessionId: created.id,
    shortCode: created.shortCode,
    webUrl: urls.webUrl,
    telegramUrl: urls.telegramUrl,
    expiresAt: created.expiresAt.toISOString(),
    suggestedTrack,
    botConfigured: urls.botConfigured,
  };
}

export async function getResumeBridgeByCode(
  shortCode: string
): Promise<ResumeBridgeSessionDto> {
  const cleanCode = shortCode.trim();
  if (!cleanCode) {
    throw new ResumeBridgeNotFoundError();
  }

  const db = getDb();
  const [row] = await db
    .select()
    .from(resumeBridgeSessions)
    .where(eq(resumeBridgeSessions.shortCode, cleanCode))
    .limit(1);

  if (!row) {
    throw new ResumeBridgeNotFoundError();
  }

  if (row.expiresAt.getTime() < Date.now()) {
    throw new ResumeBridgeExpiredError();
  }

  const briefing = (row.aiBriefing ?? {}) as Record<string, unknown>;
  const preferredMode =
    briefing.preferredMode === "sales" ||
    briefing.preferredMode === "interview" ||
    briefing.preferredMode === "auto"
      ? briefing.preferredMode
      : "auto";
  const suggestedTrack: Track =
    briefing.suggestedTrack === "sales" ||
    briefing.suggestedTrack === "interview"
      ? briefing.suggestedTrack
      : inferBridgeTrack(row.position, row.missingSkills, preferredMode);

  return {
    id: row.id,
    shortCode: row.shortCode,
    position: row.position,
    matchPercent: row.matchPercent,
    missingSkills: row.missingSkills,
    vacancyDescription: row.vacancyDescription,
    candidateName: row.candidateName,
    externalUserId: row.externalUserId,
    preferredMode,
    suggestedTrack,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function claimResumeBridgeForUser(
  bridgeId: string,
  userId: string
): Promise<void> {
  if (!isValidUuid(bridgeId) || !isValidUuid(userId)) return;
  const db = getDb();
  await db
    .update(resumeBridgeSessions)
    .set({ claimedByUserId: userId })
    .where(
      and(
        eq(resumeBridgeSessions.id, bridgeId),
        isNull(resumeBridgeSessions.claimedByUserId)
      )
    );
}

const SALES_FORMAT_SET = new Set<SalesFormat>([
  "client_simulation",
  "objection_handling",
  "sales_copy",
  "product_pitch",
]);

const INTERVIEW_FORMAT_SET = new Set<InterviewFormat>([
  "free_answer",
  "quiz",
  "real_interview",
  "case_study",
  "bug_hunt",
]);

function inferGradeFromPosition(
  position: string
): "junior" | "middle" | "senior" | "lead" {
  const lower = position.toLowerCase();
  if (/\blead\b|\bprincipal\b|\bтимлид\b|\bруководитель\b/.test(lower)) {
    return "lead";
  }
  if (/\bsenior\b|\bстарший\b/.test(lower)) {
    return "senior";
  }
  if (/\bjunior\b|\bмладший\b|\bстаж[её]р\b/.test(lower)) {
    return "junior";
  }
  return "middle";
}

export function buildTrainingConfigFromBridge(
  bridge: ResumeBridgeSessionDto,
  overrides?: {
    format?: TrainingFormat;
    isExamMode?: boolean;
    examTimeLimitSec?: number;
  }
): TrainingSessionConfig {
  const isExamMode = Boolean(overrides?.isExamMode);
  const examTimeLimitSec = overrides?.examTimeLimitSec ?? 180;

  if (bridge.suggestedTrack === "sales") {
    const format: SalesFormat =
      overrides?.format && SALES_FORMAT_SET.has(overrides.format as SalesFormat)
        ? (overrides.format as SalesFormat)
        : "objection_handling";

    return {
      track: "sales",
      format,
      difficulty: "adaptive",
      isExamMode,
      examTimeLimitSec,
      methodology: "PAS",
      businessSphere: bridge.position,
      clientPersona: "skeptical",
      customProduct: bridge.position,
      customTopic: `Совпадение резюме с позицией: ${bridge.matchPercent}%. Фокус на пробелах: ${bridge.missingSkills.join(", ")}.\nКонтекст вакансии: ${bridge.vacancyDescription.slice(0, 1200)}`,
    };
  }

  const format: InterviewFormat =
    overrides?.format &&
    INTERVIEW_FORMAT_SET.has(overrides.format as InterviewFormat)
      ? (overrides.format as InterviewFormat)
      : "real_interview";

  const grade = inferGradeFromPosition(bridge.position);

  return {
    track: "interview",
    format,
    difficulty: "adaptive",
    isExamMode,
    examTimeLimitSec,
    interviewDomain: bridge.position,
    interviewSpecialization: bridge.missingSkills.join(", "),
    vacancyText: bridge.vacancyDescription,
    vacancyAnalysis: {
      role: bridge.position,
      grade,
      mustHaveSkills: bridge.missingSkills,
      niceToHaveSkills: [],
      softSkills: [],
      focusAreas: bridge.missingSkills.slice(0, 4),
      interviewPlan: bridge.missingSkills
        .slice(0, 5)
        .map((skill, idx) => `Шаг ${idx + 1}: Отработка пробела «${skill}»`),
    },
    customTopic: `Совпадение резюме с вакансией: ${bridge.matchPercent}%. Ключевые пробелы для отработки: ${bridge.missingSkills.join(", ")}.`,
  };
}
