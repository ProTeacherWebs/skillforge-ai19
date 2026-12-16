import { and, desc, eq } from "drizzle-orm";
import { getDb, skillProfiles } from "@/lib/db";
import type {
  ConcreteDifficulty,
  DifficultyLevel,
  Track,
} from "./training-types";

export const INTERVIEW_DIFFICULTY_ORDER = [
  "junior",
  "middle",
  "senior",
  "lead",
] as const;

export const SALES_DIFFICULTY_ORDER = ["junior", "middle", "senior"] as const;

export const ADAPTIVE_WINDOW_SIZE = 5;
export const ADAPTIVE_MIN_ATTEMPTS = 2;
export const ADAPTIVE_UP_THRESHOLD = 82;
export const ADAPTIVE_DOWN_THRESHOLD = 55;

export interface AdaptiveTransitionResult {
  previousDifficulty: ConcreteDifficulty;
  nextDifficulty: ConcreteDifficulty;
  direction: "up" | "down" | "stay";
  windowAvg: number;
  windowSize: number;
  lastScores: number[];
  reason: string;
}

export interface AdaptiveResolution {
  effectiveDifficulty: ConcreteDifficulty;
  reason: string;
  avgScore: number | null;
  attemptsCount: number;
}

export interface AdaptiveSkillSummary {
  skillTag: string;
  currentDifficulty: ConcreteDifficulty;
  avgScore: number;
  attemptsCount: number;
}

export interface TrackAdaptiveSummary {
  level: ConcreteDifficulty;
  reason: string;
  avgScore: number | null;
  attemptsCount: number;
  skills: AdaptiveSkillSummary[];
}

export function clampDifficultyForTrack(
  track: Track,
  difficulty: ConcreteDifficulty
): ConcreteDifficulty {
  if (track === "sales" && difficulty === "lead") {
    return "senior";
  }
  return difficulty;
}

export function calculateAdaptiveTransition(params: {
  track: Track;
  currentDifficulty?: ConcreteDifficulty;
  lastScores: number[];
  newScore?: number;
}): AdaptiveTransitionResult {
  const previousDifficulty = clampDifficultyForTrack(
    params.track,
    params.currentDifficulty ?? "middle"
  );
  const combined =
    typeof params.newScore === "number"
      ? [...params.lastScores, params.newScore]
      : [...params.lastScores];
  const windowScores = combined.slice(-ADAPTIVE_WINDOW_SIZE);
  const windowAvg =
    windowScores.length > 0
      ? Math.round(
          windowScores.reduce((acc, s) => acc + s, 0) / windowScores.length
        )
      : 0;

  const order =
    params.track === "sales"
      ? SALES_DIFFICULTY_ORDER
      : INTERVIEW_DIFFICULTY_ORDER;
  const rawIdx = order.indexOf(previousDifficulty as never);
  const idx = rawIdx >= 0 ? rawIdx : 1;

  let nextIdx = idx;
  let direction: "up" | "down" | "stay" = "stay";
  let reason: string;

  if (windowScores.length < ADAPTIVE_MIN_ATTEMPTS) {
    reason =
      "Базовый уровень: для автосдвига нужно минимум 2 оценённые попытки";
  } else if (windowAvg >= ADAPTIVE_UP_THRESHOLD) {
    nextIdx = Math.min(order.length - 1, idx + 1);
    if (nextIdx > idx) {
      direction = "up";
      reason = `Средний балл ${windowAvg} ≥ 82 по последним ${windowScores.length} попыткам — сложность повышена до ${order[nextIdx]}`;
    } else {
      reason = `Средний балл ${windowAvg} ≥ 82 — достигнут максимальный уровень ${order[nextIdx]}`;
    }
  } else if (windowAvg <= ADAPTIVE_DOWN_THRESHOLD) {
    nextIdx = Math.max(0, idx - 1);
    if (nextIdx < idx) {
      direction = "down";
      reason = `Средний балл ${windowAvg} ≤ 55 по последним ${windowScores.length} попыткам — сложность снижена до ${order[nextIdx]} для закрепления базы`;
    } else {
      reason = `Средний балл ${windowAvg} ≤ 55 — удерживаем базовый уровень ${order[nextIdx]}`;
    }
  } else {
    reason = `Стабильный средний балл ${windowAvg} (коридор 56–81) — уровень ${previousDifficulty} сохранён`;
  }

  return {
    previousDifficulty,
    nextDifficulty: order[nextIdx] as ConcreteDifficulty,
    direction,
    windowAvg,
    windowSize: windowScores.length,
    lastScores: windowScores,
    reason,
  };
}

export async function resolveAdaptiveDifficulty(params: {
  userId?: string | null;
  track: Track;
  skillTag: string;
  requestedDifficulty: DifficultyLevel;
}): Promise<AdaptiveResolution> {
  if (params.requestedDifficulty !== "adaptive") {
    return {
      effectiveDifficulty: clampDifficultyForTrack(
        params.track,
        params.requestedDifficulty
      ),
      reason: "Уровень выбран вручную",
      avgScore: null,
      attemptsCount: 0,
    };
  }

  if (!params.userId) {
    return {
      effectiveDifficulty: "middle",
      reason: "Гостевой режим — базовый уровень middle",
      avgScore: null,
      attemptsCount: 0,
    };
  }

  const db = getDb();
  const [profile] = await db
    .select()
    .from(skillProfiles)
    .where(
      and(
        eq(skillProfiles.userId, params.userId),
        eq(skillProfiles.track, params.track),
        eq(skillProfiles.skillTag, params.skillTag)
      )
    )
    .limit(1);

  if (!profile) {
    return {
      effectiveDifficulty: "middle",
      reason: "Новый навык — старт с уровня middle",
      avgScore: null,
      attemptsCount: 0,
    };
  }

  const clamped = clampDifficultyForTrack(
    params.track,
    profile.currentDifficulty as ConcreteDifficulty
  );
  const transition = calculateAdaptiveTransition({
    track: params.track,
    currentDifficulty: clamped,
    lastScores: profile.lastScores,
  });

  return {
    effectiveDifficulty: clamped,
    reason: transition.reason,
    avgScore: profile.avgScore,
    attemptsCount: profile.attemptsCount,
  };
}

export async function recordSkillProfileScore(params: {
  userId: string;
  track: Track;
  skillTag: string;
  score: number;
  sessionDifficulty: ConcreteDifficulty;
}) {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(skillProfiles)
    .where(
      and(
        eq(skillProfiles.userId, params.userId),
        eq(skillProfiles.track, params.track),
        eq(skillProfiles.skillTag, params.skillTag)
      )
    )
    .limit(1);

  const prevAttempts = existing?.attemptsCount ?? 0;
  const prevTotal = (existing?.avgScore ?? 0) * prevAttempts;
  const attemptsCount = prevAttempts + 1;
  const avgScore = Math.round((prevTotal + params.score) / attemptsCount);

  const transition = calculateAdaptiveTransition({
    track: params.track,
    currentDifficulty: existing
      ? (existing.currentDifficulty as ConcreteDifficulty)
      : params.sessionDifficulty,
    lastScores: existing?.lastScores ?? [],
    newScore: params.score,
  });

  const [profile] = await db
    .insert(skillProfiles)
    .values({
      userId: params.userId,
      track: params.track,
      skillTag: params.skillTag,
      currentDifficulty: transition.nextDifficulty,
      attemptsCount,
      avgScore,
      lastScores: transition.lastScores,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [
        skillProfiles.userId,
        skillProfiles.track,
        skillProfiles.skillTag,
      ],
      set: {
        currentDifficulty: transition.nextDifficulty,
        attemptsCount,
        avgScore,
        lastScores: transition.lastScores,
        updatedAt: new Date(),
      },
    })
    .returning();

  return { profile, transition };
}

export async function listUserSkillProfiles(userId: string) {
  const db = getDb();
  return db
    .select()
    .from(skillProfiles)
    .where(eq(skillProfiles.userId, userId))
    .orderBy(desc(skillProfiles.updatedAt));
}

export function summarizeTrackAdaptiveStatus(
  profiles: Array<typeof skillProfiles.$inferSelect>,
  track: Track
): TrackAdaptiveSummary {
  const trackProfiles = profiles.filter((p) => p.track === track);
  if (trackProfiles.length === 0) {
    return {
      level: "middle",
      reason:
        "Нет завершённых оценок — базовый старт Middle (нужно ≥ 2 попытки для автосдвига)",
      avgScore: null,
      attemptsCount: 0,
      skills: [],
    };
  }

  const sortedByRecent = [...trackProfiles].sort(
    (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()
  );
  const latest = sortedByRecent[0];
  const level = clampDifficultyForTrack(
    track,
    latest.currentDifficulty as ConcreteDifficulty
  );

  const totalAttempts = trackProfiles.reduce(
    (acc, p) => acc + p.attemptsCount,
    0
  );
  const weightedSum = trackProfiles.reduce(
    (acc, p) => acc + p.avgScore * Math.max(1, p.attemptsCount),
    0
  );
  const denom = trackProfiles.reduce(
    (acc, p) => acc + Math.max(1, p.attemptsCount),
    0
  );
  const avgScore = denom > 0 ? Math.round(weightedSum / denom) : latest.avgScore;

  const transition = calculateAdaptiveTransition({
    track,
    currentDifficulty: level,
    lastScores: latest.lastScores,
  });

  return {
    level,
    reason: `${latest.skillTag}: ${transition.reason}`,
    avgScore,
    attemptsCount: totalAttempts,
    skills: sortedByRecent.slice(0, 5).map((p) => ({
      skillTag: p.skillTag,
      currentDifficulty: clampDifficultyForTrack(
        track,
        p.currentDifficulty as ConcreteDifficulty
      ),
      avgScore: p.avgScore,
      attemptsCount: p.attemptsCount,
    })),
  };
}
