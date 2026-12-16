"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ProgressBar } from "@/components/ui/progress-bar";

export interface ScoreTrendPoint {
  label: string;
  score: number;
  track: string;
}

export interface SkillRadarPoint {
  skill: string;
  score: number;
  fullMark: number;
}

export function ProgressCharts({
  trendData,
  radarData,
}: {
  trendData: ScoreTrendPoint[];
  radarData: SkillRadarPoint[];
}) {
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-72 rounded-xl border border-border-default bg-surface lg:col-span-7" />
        <div className="h-72 rounded-xl border border-border-default bg-surface lg:col-span-5" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Score Dynamics */}
      <div className="rounded-xl border border-border-default bg-surface p-5 sm:p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-ink-primary">
              Динамика оценок (0–100)
            </h3>
            <p className="text-xs text-ink-secondary">
              Средний балл по последним оценённым сессиям
            </p>
          </div>
        </div>

        {trendData.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border-strong bg-canvas px-6 text-center text-xs text-ink-secondary">
            Пройдите и завершите первую тренировку, чтобы увидеть график динамики оценок.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={trendData}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--text-tertiary)" }}
                  axisLine={{ stroke: "var(--border-default)" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "var(--text-tertiary)" }}
                  axisLine={{ stroke: "var(--border-default)" }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "var(--text-primary)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  name="Балл"
                  stroke="var(--accent-primary)"
                  strokeWidth={2}
                  fill="var(--accent-primary)"
                  fillOpacity={0.14}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Skill Radar */}
      <div className="rounded-xl border border-border-default bg-surface p-5 sm:p-6 lg:col-span-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-ink-primary">
            Профиль навыков
          </h3>
          <p className="text-xs text-ink-secondary">
            Сбалансированность ключевых компетенций
          </p>
        </div>

        {radarData.length === 0 ? (
          <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border-strong bg-canvas px-6 text-center text-xs text-ink-secondary">
            Навыки появятся на радаре после первых оценённых тренировок.
          </div>
        ) : radarData.length < 3 ? (
          <div className="flex h-64 flex-col justify-center gap-4 rounded-lg border border-border-default bg-canvas p-4">
            <p className="text-xs text-ink-secondary">
              Для радар-диаграммы нужно минимум 3 разных навыка. Текущие показатели:
            </p>
            <div className="flex flex-col gap-3">
              {radarData.map((point) => (
                <ProgressBar
                  key={point.skill}
                  value={point.score}
                  max={100}
                  label={point.skill}
                  showPercent
                  tone="interview"
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="70%">
                <PolarGrid stroke="var(--border-default)" />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "var(--text-primary)",
                  }}
                />
                <Radar
                  name="Оценка"
                  dataKey="score"
                  stroke="var(--accent-interview)"
                  fill="var(--accent-interview)"
                  fillOpacity={0.22}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
