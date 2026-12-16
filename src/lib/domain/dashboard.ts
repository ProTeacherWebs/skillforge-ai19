import { and, desc, eq } from "drizzle-orm";
import {
  evaluations,
  getDb,
  learningPlanItems,
  learningPlans,
  mistakeItems,
  skillProfiles,
  trainingSessions,
} from "@/lib/db";
import {
  summarizeTrackAdaptiveStatus,
  type TrackAdaptiveSummary,
} from "./adaptive";
import type { ConcreteDifficulty, Track, TrainingFormat } from "./training-types";

export interface DashboardTrendPoint {
  label: string;
  score: number;
  track: string;
}

export interface DashboardRadarPoint {
  skill: string;
  score: number;
  fullMark: number;
}

export interface DashboardRecentSession {
  id: string;
  topic: string;
  track: Track;
  format: TrainingFormat;
  status: "active" | "completed";
  difficultyEffective: ConcreteDifficulty;
  isExamMode: boolean;
  averageScore: number | null;
  currentStep: number;
  totalSteps: number;
  startedAt: string;
  completedAt: string | null;
}

export interface DashboardDto {
  kpis: {
    totalSessions: number;
    completedSessions: number;
    scoredSessionsCount: number;
    averageScore: number | null;
    scoreDelta: number | null;
    activeDays: number;
    streakDays: number;
    openMistakesCount: number;
    resolvedMistakesCount: number;
  };
  trendData: DashboardTrendPoint[];
  radarData: DashboardRadarPoint[];
  adaptive: {
    sales: TrackAdaptiveSummary;
    interview: TrackAdaptiveSummary;
  };
  recentSessions: DashboardRecentSession[];
  learningPlanProgress: {
    hasPlan: boolean;
    title: string | null;
    completedItems: number;
    totalItems: number;
  };
}

function toDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function computeStreakDays(
  dates: Date[],
  referenceDate: Date = new Date()
): number {
  if (dates.length === 0) return 0;
  const daySet = new Set(dates.map(toDayKey));

  const cursor = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    )
  );

  if (!daySet.has(toDayKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!daySet.has(toDayKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (daySet.has(toDayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export async function getUserDashboard(userId: string): Promise<DashboardDto> {
  const db = getDb();

  const [sessions, evalRows, profiles, mistakes, [activePlan]] =
    await Promise.all([
      db
        .select()
        .from(trainingSessions)
        .where(eq(trainingSessions.userId, userId))
        .orderBy(desc(trainingSessions.startedAt))
        .limit(100),
      db
        .select({
          skillTag: evaluations.skillTag,
          score: evaluations.score,
          sessionId: evaluations.sessionId,
          createdAt: evaluations.createdAt,
        })
        .from(evaluations)
        .where(eq(evaluations.userId, userId))
        .orderBy(desc(evaluations.createdAt))
        .limit(200),
      db
        .select()
        .from(skillProfiles)
        .where(eq(skillProfiles.userId, userId))
        .orderBy(desc(skillProfiles.updatedAt)),
      db
        .select({ status: mistakeItems.status })
        .from(mistakeItems)
        .where(eq(mistakeItems.userId, userId)),
      db
        .select()
        .from(learningPlans)
        .where(
          and(
            eq(learningPlans.userId, userId),
            eq(learningPlans.isActive, true)
          )
        )
        .orderBy(desc(learningPlans.createdAt))
        .limit(1),
    ]);

  const planItems = activePlan
    ? await db
        .select({ status: learningPlanItems.status })
        .from(learningPlanItems)
        .where(eq(learningPlanItems.planId, activePlan.id))
    : [];

  const completedSessions = sessions.filter((s) => s.status === "completed");
  const scoredSessions = sessions.filter(
    (s) =>
      s.averageScore !== null && !(s.isExamMode && s.status === "active")
  );

  const averageScore =
    scoredSessions.length > 0
      ? Math.round(
          scoredSessions.reduce((acc, s) => acc + (s.averageScore ?? 0), 0) /
            scoredSessions.length
        )
      : null;

  let scoreDelta: number | null = null;
  if (scoredSessions.length >= 2) {
    const recentSlice = scoredSessions.slice(
      0,
      Math.min(3, Math.floor(scoredSessions.length / 2))
    );
    const prevSlice = scoredSessions.slice(
      recentSlice.length,
      recentSlice.length * 2
    );
    if (prevSlice.length > 0) {
      const recentAvg =
        recentSlice.reduce((a, s) => a + (s.averageScore ?? 0), 0) /
        recentSlice.length;
      const prevAvg =
        prevSlice.reduce((a, s) => a + (s.averageScore ?? 0), 0) /
        prevSlice.length;
      scoreDelta = Math.round(recentAvg - prevAvg);
    }
  }

  const sessionDates = sessions.map((s) => s.startedAt);
  const activeDays = new Set(sessionDates.map(toDayKey)).size;
  const streakDays = computeStreakDays(sessionDates);

  const openMistakesCount = mistakes.filter((m) => m.status === "open").length;
  const resolvedMistakesCount = mistakes.filter(
    (m) => m.status === "resolved"
  ).length;

  const trendData: DashboardTrendPoint[] = [...scoredSessions]
    .slice(0, 12)
    .reverse()
    .map((s, idx) => ({
      label: `${s.startedAt.toLocaleDateString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
      })} #${idx + 1}`,
      score: s.averageScore ?? 0,
      track: s.track === "sales" ? "Продажи" : "Собеседование",
    }));

  let radarData: DashboardRadarPoint[] = [];
  if (profiles.length > 0) {
    radarData = [...profiles]
      .sort((a, b) => b.attemptsCount - a.attemptsCount)
      .slice(0, 6)
      .map((p) => ({
        skill: p.skillTag.slice(0, 16),
        score: p.avgScore,
        fullMark: 100,
      }));
  } else if (evalRows.length > 0) {
    const activeExamSessionIds = new Set(
      sessions
        .filter((s) => s.isExamMode && s.status === "active")
        .map((s) => s.id)
    );
    const buckets = new Map<string, number[]>();
    for (const ev of evalRows) {
      if (activeExamSessionIds.has(ev.sessionId)) continue;
      const list = buckets.get(ev.skillTag) ?? [];
      list.push(ev.score);
      buckets.set(ev.skillTag, list);
    }
    radarData = Array.from(buckets.entries())
      .slice(0, 6)
      .map(([tag, scores]) => ({
        skill: tag.slice(0, 16),
        score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
        fullMark: 100,
      }));
  }

  const recentSessions: DashboardRecentSession[] = sessions
    .slice(0, 5)
    .map((s) => {
      const hideScore = s.isExamMode && s.status === "active";
      return {
        id: s.id,
        topic: s.topic,
        track: s.track as Track,
        format: s.format as TrainingFormat,
        status: s.status as "active" | "completed",
        difficultyEffective: s.difficultyEffective as ConcreteDifficulty,
        isExamMode: s.isExamMode,
        averageScore: hideScore ? null : s.averageScore,
        currentStep: s.currentStep,
        totalSteps: s.totalSteps,
        startedAt: s.startedAt.toISOString(),
        completedAt: s.completedAt?.toISOString() ?? null,
      };
    });

  return {
    kpis: {
      totalSessions: sessions.length,
      completedSessions: completedSessions.length,
      scoredSessionsCount: scoredSessions.length,
      averageScore,
      scoreDelta,
      activeDays,
      streakDays,
      openMistakesCount,
      resolvedMistakesCount,
    },
    trendData,
    radarData,
    adaptive: {
      sales: summarizeTrackAdaptiveStatus(profiles, "sales"),
      interview: summarizeTrackAdaptiveStatus(profiles, "interview"),
    },
    recentSessions,
    learningPlanProgress: {
      hasPlan: Boolean(activePlan),
      title: activePlan?.title ?? null,
      completedItems: planItems.filter((i) => i.status === "completed").length,
      totalItems: planItems.length,
    },
  };
}
