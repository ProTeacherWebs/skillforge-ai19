import { randomBytes } from "crypto";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import {
  getDb,
  mistakeItems,
  telegramBotStates,
  telegramLinkCodes,
  telegramUsers,
  trainingSessions,
} from "@/lib/db";
import { getAppUrl, getTelegramConfig } from "@/lib/env";
import type {
  ClientPersona,
  DifficultyLevel,
  MethodologyCode,
  Track,
  TrainingFormat,
} from "@/lib/domain/training-types";
import { isValidUuid } from "@/lib/utils";

export type TelegramBotStateName =
  | "menu"
  | "awaiting_custom_topic"
  | "awaiting_skill_pick"
  | "awaiting_link_code"
  | "in_training";

export interface TelegramDraftConfig {
  track?: Track;
  methodology?: MethodologyCode;
  clientPersona?: ClientPersona;
  businessSphere?: string;
  interviewDomainId?: string;
  interviewDomain?: string;
  interviewSpecialization?: string;
  format?: TrainingFormat;
  difficulty?: DifficultyLevel;
  isExamMode?: boolean;
  customTopic?: string;
}

export async function ensureTelegramUser(from: {
  id: number;
  username?: string;
  first_name?: string;
}) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(telegramUsers)
    .where(eq(telegramUsers.telegramId, from.id))
    .limit(1);

  if (existing) {
    const nextUsername = from.username ?? null;
    const nextFirstName = from.first_name ?? null;
    if (
      existing.username !== nextUsername ||
      existing.firstName !== nextFirstName
    ) {
      const [updated] = await db
        .update(telegramUsers)
        .set({
          username: nextUsername,
          firstName: nextFirstName,
          updatedAt: new Date(),
        })
        .where(eq(telegramUsers.id, existing.id))
        .returning();
      return updated;
    }
    return existing;
  }

  const [created] = await db
    .insert(telegramUsers)
    .values({
      telegramId: from.id,
      username: from.username ?? null,
      firstName: from.first_name ?? null,
    })
    .returning();

  return created;
}

export async function getBotState(telegramId: number): Promise<{
  state: TelegramBotStateName;
  draftConfig: TelegramDraftConfig;
  activeSessionId: string | null;
}> {
  const db = getDb();
  const [row] = await db
    .select()
    .from(telegramBotStates)
    .where(eq(telegramBotStates.telegramId, telegramId))
    .limit(1);

  if (!row) {
    return {
      state: "menu",
      draftConfig: {},
      activeSessionId: null,
    };
  }

  return {
    state: row.state as TelegramBotStateName,
    draftConfig: (row.draftConfig ?? {}) as TelegramDraftConfig,
    activeSessionId: row.activeSessionId,
  };
}

export async function saveBotState(
  telegramId: number,
  patch: {
    state?: TelegramBotStateName;
    draftConfig?: TelegramDraftConfig;
    activeSessionId?: string | null;
  }
) {
  const db = getDb();
  const current = await getBotState(telegramId);
  const nextState = patch.state ?? current.state;
  const nextDraft = patch.draftConfig ?? current.draftConfig;
  const nextSessionId =
    patch.activeSessionId !== undefined
      ? patch.activeSessionId
      : current.activeSessionId;

  await db
    .insert(telegramBotStates)
    .values({
      telegramId,
      state: nextState,
      draftConfig: nextDraft as Record<string, unknown>,
      activeSessionId: nextSessionId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: telegramBotStates.telegramId,
      set: {
        state: nextState,
        draftConfig: nextDraft as Record<string, unknown>,
        activeSessionId: nextSessionId,
        updatedAt: new Date(),
      },
    });
}

export async function createTelegramLinkCodeForUser(userId: string) {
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
    userId,
    code,
    expiresAt,
  });

  const botUsername = getTelegramConfig().botUsername;
  const deepLinkUrl = botUsername
    ? `https://t.me/${botUsername}?start=link_${code}`
    : null;

  return {
    code,
    expiresAt: expiresAt.toISOString(),
    botUsername: botUsername || null,
    deepLinkUrl,
    appUrl: getAppUrl(),
  };
}

export async function consumeTelegramLinkCode(params: {
  telegramId: number;
  code: string;
  username?: string;
  firstName?: string;
}): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const normalized = params.code.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, error: "Пустой код привязки." };
  }

  const db = getDb();
  const [linkRow] = await db
    .select()
    .from(telegramLinkCodes)
    .where(
      and(
        eq(telegramLinkCodes.code, normalized),
        isNull(telegramLinkCodes.usedAt),
        gt(telegramLinkCodes.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!linkRow) {
    return {
      ok: false,
      error: "Код привязки не найден, уже использован или истёк.",
    };
  }

  const tgUser = await ensureTelegramUser({
    id: params.telegramId,
    username: params.username,
    first_name: params.firstName,
  });

  await db
    .update(telegramUsers)
    .set({
      userId: linkRow.userId,
      updatedAt: new Date(),
    })
    .where(eq(telegramUsers.id, tgUser.id));

  await db
    .update(telegramLinkCodes)
    .set({ usedAt: new Date() })
    .where(eq(telegramLinkCodes.id, linkRow.id));

  // Backfill earlier Telegram sessions/mistakes to the linked web profile
  await Promise.all([
    db
      .update(trainingSessions)
      .set({ userId: linkRow.userId })
      .where(
        and(
          eq(trainingSessions.telegramUserId, tgUser.id),
          isNull(trainingSessions.userId)
        )
      ),
    db
      .update(mistakeItems)
      .set({ userId: linkRow.userId })
      .where(
        and(
          eq(mistakeItems.telegramUserId, tgUser.id),
          isNull(mistakeItems.userId)
        )
      ),
  ]);

  return { ok: true, userId: linkRow.userId };
}

function buildOwnerMistakeFilter(tgUser: { id: string; userId: string | null }) {
  if (tgUser.userId) {
    return or(
      eq(mistakeItems.userId, tgUser.userId),
      eq(mistakeItems.telegramUserId, tgUser.id)
    );
  }
  return eq(mistakeItems.telegramUserId, tgUser.id);
}

function buildOwnerSessionFilter(tgUser: { id: string; userId: string | null }) {
  if (tgUser.userId) {
    return or(
      eq(trainingSessions.userId, tgUser.userId),
      eq(trainingSessions.telegramUserId, tgUser.id)
    );
  }
  return eq(trainingSessions.telegramUserId, tgUser.id);
}

export async function listTelegramOpenMistakes(tgUser: {
  id: string;
  userId: string | null;
}) {
  const db = getDb();
  return db
    .select()
    .from(mistakeItems)
    .where(
      and(buildOwnerMistakeFilter(tgUser), eq(mistakeItems.status, "open"))
    )
    .orderBy(desc(mistakeItems.createdAt))
    .limit(5);
}

export async function getMistakeForTelegramRetry(
  mistakeId: string,
  tgUser: { id: string; userId: string | null }
) {
  if (!isValidUuid(mistakeId)) return null;
  const db = getDb();
  const [row] = await db
    .select({
      mistake: mistakeItems,
      sessionConfig: trainingSessions.config,
    })
    .from(mistakeItems)
    .leftJoin(
      trainingSessions,
      eq(mistakeItems.sessionId, trainingSessions.id)
    )
    .where(and(eq(mistakeItems.id, mistakeId), buildOwnerMistakeFilter(tgUser)))
    .limit(1);

  return row ?? null;
}

export async function getTelegramStatsSummary(tgUser: {
  id: string;
  userId: string | null;
}) {
  const db = getDb();
  const [sessions, mistakes] = await Promise.all([
    db
      .select({
        status: trainingSessions.status,
        averageScore: trainingSessions.averageScore,
      })
      .from(trainingSessions)
      .where(buildOwnerSessionFilter(tgUser)),
    db
      .select({ status: mistakeItems.status })
      .from(mistakeItems)
      .where(buildOwnerMistakeFilter(tgUser)),
  ]);

  const completed = sessions.filter((s) => s.status === "completed");
  const scored = sessions.filter((s) => s.averageScore !== null);
  const averageScore =
    scored.length > 0
      ? Math.round(
          scored.reduce((acc, s) => acc + (s.averageScore ?? 0), 0) /
            scored.length
        )
      : null;

  return {
    totalSessions: sessions.length,
    completedSessions: completed.length,
    averageScore,
    openMistakesCount: mistakes.filter((m) => m.status === "open").length,
    resolvedMistakesCount: mistakes.filter((m) => m.status === "resolved")
      .length,
  };
}
