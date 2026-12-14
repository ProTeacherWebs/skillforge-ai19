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
  Send,
  SkipForward,
  Sliders,
  Webhook,
} from "lucide-react";
import { createLocalBridgeSession } from "@/lib/client/workspace-preview-store";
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
import { Textarea } from "@/components/ui/textarea";

const CURL_EXAMPLE = `curl -X POST https://your-domain.vercel.app/api/integrations/resume-bridge \\
  -H "Content-Type: application/json" \\
  -d '{
    "position": "Middle Backend Developer (Node.js)",
    "matchPercent": 64,
    "missingSkills": ["PostgreSQL оптимизация", "System Design", "Docker"],
    "vacancyDescription": "Требуется Node.js разработчик с опытом PostgreSQL и Redis...",
    "candidateName": "Алексей"
  }'`;

export default function IntegrationsPage() {
  const [position, setPosition] = React.useState(
    "Middle Backend Developer (Node.js)"
  );
  const [matchPercent, setMatchPercent] = React.useState("64");
  const [missingSkillsText, setMissingSkillsText] = React.useState(
    "PostgreSQL оптимизация, System Design, Docker"
  );
  const [candidateName, setCandidateName] = React.useState("Алексей");
  const [vacancyDescription, setVacancyDescription] =
    React.useState(SAMPLE_VACANCY_TEXT);

  const [generated, setGenerated] = React.useState<{
    shortCode: string;
    webPath: string;
    telegramUrl: string;
    expiresAt: string;
  } | null>(null);
  const [copiedCurl, setCopiedCurl] = React.useState(false);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const skills = missingSkillsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = createLocalBridgeSession({
      position: position || "Целевая позиция",
      matchPercent: Number(matchPercent) || 50,
      missingSkills: skills.length > 0 ? skills : ["Профильные навыки"],
      vacancyDescription: vacancyDescription || SAMPLE_VACANCY_TEXT,
      candidateName,
    });

    setGenerated({
      shortCode: res.shortCode,
      webPath: `/r/${res.shortCode}`,
      telegramUrl: `https://t.me/SkillForgeAIBot?start=rb_${res.shortCode}`,
      expiresAt: res.expiresAt,
    });
  };

  const handleCopyCurl = async () => {
    try {
      await navigator.clipboard.writeText(CURL_EXAMPLE);
      setCopiedCurl(true);
      window.setTimeout(() => setCopiedCurl(false), 2000);
    } catch {
      // ignore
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
              ответы на задания отправляет текстом или голосовым сообщением.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="rounded-xl border border-border-default bg-canvas p-4 flex flex-col gap-3">
              <div className="text-xs font-medium text-ink-primary">
                Пример экрана активной тренировки в чате Telegram:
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
              <span>Vercel Webhook + локальный polling (Шаг 8).</span>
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
              <Button variant="outline" size="sm" onClick={handleCopyCurl}>
                {copiedCurl ? (
                  <Check className="h-3.5 w-3.5 text-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedCurl ? "Скопировано" : "Копировать cURL"}</span>
              </Button>
            </div>
            <CardDescription>
              Эндпоинт <code>POST /api/integrations/resume-bridge</code> принимает данные
              о вакансии и пробелах и выдаёт короткие ссылки на веб и Telegram-бота.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <pre className="overflow-x-auto rounded-lg border border-border-default bg-canvas p-3 font-mono text-[11px] text-ink-primary">
              <code>{CURL_EXAMPLE}</code>
            </pre>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
              <span>Пример готовой посадочной страницы по ссылке:</span>
              <Link
                href="/r/demo"
                className="inline-flex items-center gap-1 font-mono font-medium text-accent hover:underline"
              >
                <span>Открыть /r/demo</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Interactive Sandbox */}
      <Card>
        <CardHeader>
          <CardTitle>Песочница интеграции (проверка ссылки в Фазе 1)</CardTitle>
          <CardDescription>
            Смоделируйте запрос от внешнего конструктора резюме, чтобы получить короткую
            ссылку <code>/r/[code]</code> и проверить переход прямо к тренировке пробелов.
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

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Недостающие навыки (через запятую)"
                value={missingSkillsText}
                onChange={(e) => setMissingSkillsText(e.target.value)}
                required
              />
              <Input
                label="Имя кандидата (опционально)"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
              />
            </div>

            <Textarea
              label="Описание вакансии (vacancyDescription)"
              value={vacancyDescription}
              onChange={(e) => setVacancyDescription(e.target.value)}
              className="min-h-28"
              required
            />

            <div>
              <Button type="submit">
                <Send className="h-4 w-4" />
                <span>Сгенерировать персональные ссылки</span>
              </Button>
            </div>
          </form>

          <div className="lg:col-span-5">
            {generated ? (
              <div className="flex flex-col gap-4 rounded-xl border border-border-default bg-canvas p-4">
                <div className="flex items-center justify-between">
                  <Badge variant="success">201 Created (Preview)</Badge>
                  <span className="font-mono text-xs text-ink-tertiary">
                    code: {generated.shortCode}
                  </span>
                </div>

                <pre className="overflow-x-auto rounded-lg border border-border-default bg-surface p-3 font-mono text-[11px] text-ink-primary">
                  <code>
                    {JSON.stringify(
                      {
                        shortCode: generated.shortCode,
                        webUrl: generated.webPath,
                        telegramUrl: generated.telegramUrl,
                        expiresAt: generated.expiresAt,
                      },
                      null,
                      2
                    )}
                  </code>
                </pre>

                <Link
                  href={generated.webPath}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
                >
                  <span>Перейти по ссылке {generated.webPath}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border-strong bg-canvas p-6 text-center text-xs text-ink-secondary">
                Нажмите «Сгенерировать персональные ссылки», чтобы получить короткий
                маршрут <code>/r/[code]</code> и открыть экран старта по пробелам.
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
