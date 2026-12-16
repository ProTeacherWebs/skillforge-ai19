"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  Copy,
  ExternalLink,
  Flag,
  Lightbulb,
  Loader2,
  Send,
  SkipForward,
  Sliders,
  Webhook,
} from "lucide-react";
import { SAMPLE_VACANCY_TEXT } from "@/lib/domain/interviews";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const CURL_EXAMPLE = `curl -X POST https://your-domain.vercel.app/api/integrations/resume-bridge \\
  -H "Content-Type: application/json" \\
  -d '{
    "position": "Middle Backend Developer (Node.js)",
    "matchPercent": 64,
    "missingSkills": ["PostgreSQL оптимизация", "System Design", "Docker"],
    "vacancyDescription": "Требуется Node.js разработчик с опытом PostgreSQL и Redis...",
    "candidateName": "Алексей",
    "preferredMode": "auto"
  }'`;

interface GeneratedBridgeResponse {
  sessionId: string;
  shortCode: string;
  webUrl: string;
  telegramUrl: string;
  expiresAt: string;
  suggestedTrack: "sales" | "interview";
  botConfigured: boolean;
}

export default function IntegrationsPage() {
  const [position, setPosition] = React.useState(
    "Middle Backend Developer (Node.js)"
  );
  const [matchPercent, setMatchPercent] = React.useState("64");
  const [missingSkillsText, setMissingSkillsText] = React.useState(
    "PostgreSQL оптимизация, System Design, Docker"
  );
  const [candidateName, setCandidateName] = React.useState("Алексей");
  const [preferredMode, setPreferredMode] = React.useState<
    "auto" | "interview" | "sales"
  >("auto");
  const [vacancyDescription, setVacancyDescription] =
    React.useState(SAMPLE_VACANCY_TEXT);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [generated, setGenerated] =
    React.useState<GeneratedBridgeResponse | null>(null);
  const [copiedCurl, setCopiedCurl] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState<"web" | "tg" | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const skills = missingSkillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/integrations/resume-bridge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position: position.trim() || "Целевая позиция",
          matchPercent: Math.max(0, Math.min(100, Number(matchPercent) || 50)),
          missingSkills: skills.length > 0 ? skills : ["Профильные навыки"],
          vacancyDescription: vacancyDescription.trim() || SAMPLE_VACANCY_TEXT,
          candidateName: candidateName.trim() || undefined,
          preferredMode,
        }),
      });

      const data = (await res.json()) as GeneratedBridgeResponse & {
        error?: string;
      };

      if (!res.ok || !data.shortCode) {
        setError(data.error ?? "Не удалось создать bridge-сессию.");
        return;
      }

      setGenerated(data);
    } catch {
      setError("Ошибка сети при обращении к /api/integrations/resume-bridge.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(CURL_EXAMPLE);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  const handleCopyValue = async (kind: "web" | "tg", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(kind);
      window.setTimeout(() => setCopiedLink(null), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">Telegram Bot</Badge>
          <Badge variant="outline">Resume Bridge Open API</Badge>
        </div>
        <h2 className="mt-2 text-xl font-bold tracking-tight text-ink-primary">
          Telegram-бот и интеграция с конструктором резюме
        </h2>
        <p className="text-sm text-ink-secondary">
          Полностью кнопочный бот для тренировок в Telegram и открытый REST-мост для
          мгновенного перехода из внешнего конструктора резюме к отработке пробелов.
        </p>
      </div>

      {/* Telegram Bot Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-accent" />
              <span>Встроенный Telegram-бот (100% через кнопки)</span>
            </CardTitle>
            <CardDescription>
              Управление без текстовых команд: пользователь нажимает Inline-кнопки, а
              ответы на задания отправляет текстом или голосовым сообщением (Whisper STT).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="rounded-xl border border-border-default bg-canvas p-4 flex flex-col gap-3">
              <div className="text-xs font-medium text-ink-primary">
                Экран активной тренировки в чате Telegram:
              </div>
              <div className="rounded-lg border border-border-default bg-surface p-3 text-xs text-ink-secondary">
                <span className="font-semibold text-ink-primary">SkillForge AI Bot:</span>{" "}
                Клиент сомневается: «Мы боимся, что внедрение затянется и команда
                перегрузится». Отработайте возражение по методике BAB.
              </div>
              <div className="grid grid-cols-2 gap-2">
                <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink-primary">
                  <Lightbulb className="h-3.5 w-3.5 text-warning" />
                  Подсказка
                </span>
                <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink-primary">
                  <SkipForward className="h-3.5 w-3.5" />
                  Следующий вопрос
                </span>
                <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink-primary">
                  <Sliders className="h-3.5 w-3.5 text-accent" />
                  Сменить навык
                </span>
                <span className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-ink-primary">
                  <Flag className="h-3.5 w-3.5 text-danger" />
                  Завершить и итоги
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
              <span>Vercel Webhook + локальный polling (npm run bot:dev).</span>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
              >
                <span>Привязать свой Telegram в профиле</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Open API Doc */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-accent" />
                <span>Open API конструктора резюме</span>
              </CardTitle>
              <Button variant="outline" size="sm" onClick={() => void handleCopyCurl()}>
                {copiedCurl ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedCurl ? "Скопировано" : "Копировать cURL"}</span>
              </Button>
            </div>
            <CardDescription>
              Публичный CORS-эндпоинт <code>POST /api/integrations/resume-bridge</code>{" "}
              принимает данные о вакансии и пробелах и выдаёт короткие ссылки на веб и
              Telegram-бота.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <pre className="overflow-x-auto rounded-lg border border-border-default bg-canvas p-3 font-mono text-[11px] text-ink-primary">
              <code>{CURL_EXAMPLE}</code>
            </pre>
            <div className="text-xs text-ink-secondary">
              Deep-link для Telegram-бота формируется автоматически в формате{" "}
              <code>https://t.me/&lt;bot&gt;?start=rb_&lt;shortCode&gt;</code>.
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Sandbox */}
      <Card>
        <CardHeader>
          <CardTitle>Интерактивная песочница Resume Bridge API</CardTitle>
          <CardDescription>
            Отправьте реальный POST-запрос в <code>/api/integrations/resume-bridge</code>{" "}
            с сохранением в PostgreSQL, чтобы получить рабочие ссылки <code>/r/[code]</code>{" "}
            и <code>telegramUrl</code>.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleGenerate} className="flex flex-col gap-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  label="Целевая должность (position)"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  required
                />
              </div>
              <Input
                label="Совпадение % (matchPercent)"
                type="number"
                min={0}
                max={100}
                value={matchPercent}
                onChange={(e) => setMatchPercent(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input
                  label="Недостающие навыки (через запятую)"
                  value={missingSkillsText}
                  onChange={(e) => setMissingSkillsText(e.target.value)}
                  required
                />
              </div>
              <Select
                label="Режим (preferredMode)"
                value={preferredMode}
                onChange={(e) =>
                  setPreferredMode(e.target.value as "auto" | "interview" | "sales")
                }
                options={[
                  { value: "auto", label: "Auto (по должности)" },
                  { value: "interview", label: "Interview" },
                  { value: "sales", label: "Sales" },
                ]}
              />
            </div>

            <Input
              label="Имя кандидата (опционально)"
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
            />

            <Textarea
              label="Описание вакансии (vacancyDescription)"
              value={vacancyDescription}
              onChange={(e) => setVacancyDescription(e.target.value)}
              className="min-h-28"
              required
            />

            {error ? (
              <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                {error}
              </div>
            ) : null}

            <div>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>
                  {submitting
                    ? "Отправка в API..."
                    : "Сгенерировать персональные ссылки"}
                </span>
              </Button>
            </div>
          </form>

          <div className="lg:col-span-5">
            {generated ? (
              <div className="flex flex-col gap-4 rounded-xl border border-border-default bg-canvas p-4">
                <div className="flex items-center justify-between">
                  <Badge variant="success">201 Created</Badge>
                  <span className="font-mono text-xs text-ink-tertiary">
                    code: {generated.shortCode}
                  </span>
                </div>

                <pre className="overflow-x-auto rounded-lg border border-border-default bg-surface p-3 font-mono text-[11px] text-ink-primary">
                  <code>
                    {JSON.stringify(
                      {
                        sessionId: generated.sessionId,
                        shortCode: generated.shortCode,
                        webUrl: generated.webUrl,
                        telegramUrl: generated.telegramUrl,
                        expiresAt: generated.expiresAt,
                      },
                      null,
                      2
                    )}
                  </code>
                </pre>

                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <Link
                      href={`/r/${generated.shortCode}`}
                      className="inline-flex flex-1 h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                    >
                      <span>Открыть /r/{generated.shortCode}</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10"
                      onClick={() => void handleCopyValue("web", generated.webUrl)}
                    >
                      {copiedLink === "web" ? (
                        <Check className="h-4 w-4 text-success" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <a
                      href={generated.telegramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 h-9 items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3 text-xs font-medium text-ink-primary hover:bg-subtle transition-colors"
                    >
                      <Bot className="h-3.5 w-3.5 text-accent" />
                      <span>Открыть в Telegram</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9"
                      onClick={() =>
                        void handleCopyValue("tg", generated.telegramUrl)
                      }
                    >
                      {copiedLink === "tg" ? (
                        <Check className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center text-xs text-ink-secondary">
                Отправьте форму, чтобы создать реальную запись в{" "}
                <code>resume_bridge_sessions</code> и получить рабочие ссылки для веба и
                Telegram-бота.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
