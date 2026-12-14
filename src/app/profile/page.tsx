"use client";

import * as React from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Bot,
  Check,
  Copy,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  Sliders,
  User as UserIcon,
} from "lucide-react";
import {
  useProfile,
  type DifficultyLevel,
  type InputMode,
} from "@/components/providers/profile-store";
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

export default function ProfilePage() {
  const {
    profile,
    hydrated,
    saveProfile,
    logout,
    generateTelegramCode,
  } = useProfile();
  const { theme, setTheme } = useTheme();

  const [name, setName] = React.useState(profile.name);
  const [email, setEmail] = React.useState(profile.email);
  const [targetRole, setTargetRole] = React.useState(profile.targetRole);
  const [specialization, setSpecialization] = React.useState(profile.specialization);
  const [defaultDifficulty, setDefaultDifficulty] = React.useState<DifficultyLevel>(
    profile.defaultDifficulty
  );
  const [adaptiveEnabled, setAdaptiveEnabled] = React.useState(
    profile.adaptiveEnabled
  );
  const [preferredInputMode, setPreferredInputMode] = React.useState<InputMode>(
    profile.preferredInputMode
  );
  const [examTimeLimitSec, setExamTimeLimitSec] = React.useState(
    String(profile.examTimeLimitSec)
  );
  const [saving, setSaving] = React.useState(false);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [tgError, setTgError] = React.useState<string | null>(null);
  const [generatingCode, setGeneratingCode] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);

  React.useEffect(() => {
    if (!hydrated) return;
    setName(profile.name);
    setEmail(profile.email);
    setTargetRole(profile.targetRole);
    setSpecialization(profile.specialization);
    setDefaultDifficulty(profile.defaultDifficulty);
    setAdaptiveEnabled(profile.adaptiveEnabled);
    setPreferredInputMode(profile.preferredInputMode);
    setExamTimeLimitSec(String(profile.examTimeLimitSec));
  }, [hydrated, profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSavedNotice(null);
    setSaving(true);

    const res = await saveProfile({
      name: name.trim() || "Пользователь SkillForge",
      targetRole: targetRole.trim(),
      specialization: specialization.trim(),
      defaultDifficulty,
      adaptiveEnabled,
      preferredInputMode,
      examTimeLimitSec: Number(examTimeLimitSec) || 180,
      preferredTheme:
        (theme as "system" | "light" | "dark" | undefined) ?? "system",
    });

    setSaving(false);

    if (!res.ok) {
      setSaveError(res.error ?? "Не удалось сохранить профиль.");
      return;
    }

    setSavedNotice("Настройки сохранены в PostgreSQL");
    window.setTimeout(() => setSavedNotice(null), 3000);
  };

  const handleGenerateCode = async () => {
    setTgError(null);
    setGeneratingCode(true);
    const res = await generateTelegramCode();
    setGeneratingCode(false);
    if (res.error) {
      setTgError(res.error);
    }
  };

  const handleCopyCode = async () => {
    if (!profile.telegramCode) return;
    try {
      await navigator.clipboard.writeText(profile.telegramCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink-primary">
            Личный кабинет и настройки
          </h2>
          <p className="text-sm text-ink-secondary">
            Управляйте профессиональной целью, адаптивной сложностью и подключением Telegram-бота.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {profile.isAuthenticated ? (
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              <LogOut className="h-4 w-4" />
              <span>Выйти</span>
            </Button>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Войти / Регистрация</span>
            </Link>
          )}
        </div>
      </div>

      {hydrated && !profile.isAuthenticated ? (
        <div className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-ink-primary flex flex-wrap items-center justify-between gap-2">
          <span>
            Вы в гостевом режиме. Войдите или зарегистрируйтесь, чтобы сохранять профиль,
            сценарии и историю в облачной БД Neon PostgreSQL.
          </span>
          <Link href="/login" className="font-semibold text-accent hover:underline">
            Перейти ко входу →
          </Link>
        </div>
      ) : null}

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-accent" />
                  <span>Профиль и профессиональная цель</span>
                </CardTitle>
                <Badge variant={profile.isAuthenticated ? "success" : "default"}>
                  {profile.isAuthenticated ? "Авторизован" : "Гостевой режим"}
                </Badge>
              </div>
              <CardDescription>
                AI учитывает целевую роль и специализацию при генерации вопросов и плана обучения.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Имя"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ваше имя"
              />
              <Input
                label="Email"
                type="email"
                value={email}
                disabled
                placeholder="Авторизуйтесь для привязки email"
              />
              <Input
                label="Целевая должность"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Например, Senior Account Manager"
              />
              <Input
                label="Специализация / сфера"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                placeholder="Например, B2B SaaS, Node.js, EdTech"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-accent" />
                <span>Параметры тренажёра по умолчанию</span>
              </CardTitle>
              <CardDescription>
                Значения подставляются автоматически при старте новой сессии.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Сложность по умолчанию"
                  value={defaultDifficulty}
                  onChange={(e) =>
                    setDefaultDifficulty(e.target.value as DifficultyLevel)
                  }
                  options={[
                    { value: "adaptive", label: "Адаптивная (рекомендуется)" },
                    { value: "junior", label: "Junior" },
                    { value: "middle", label: "Middle" },
                    { value: "senior", label: "Senior" },
                    { value: "lead", label: "Lead" },
                  ]}
                />

                <Select
                  label="Предпочитаемый способ ответа"
                  value={preferredInputMode}
                  onChange={(e) =>
                    setPreferredInputMode(e.target.value as InputMode)
                  }
                  options={[
                    { value: "text", label: "Текстовый ввод" },
                    { value: "voice", label: "Голосовой ввод (распознавание речи)" },
                  ]}
                />

                <Select
                  label="Таймер экзамена на вопрос"
                  value={examTimeLimitSec}
                  onChange={(e) => setExamTimeLimitSec(e.target.value)}
                  options={[
                    { value: "90", label: "1.5 минуты (90 сек)" },
                    { value: "120", label: "2 минуты (120 сек)" },
                    { value: "180", label: "3 минуты (180 сек)" },
                    { value: "300", label: "5 минут (300 сек)" },
                  ]}
                />

                <Select
                  label="Тема интерфейса"
                  value={theme ?? "system"}
                  onChange={(e) => setTheme(e.target.value)}
                  options={[
                    { value: "system", label: "Системная" },
                    { value: "light", label: "Светлая" },
                    { value: "dark", label: "Тёмная" },
                  ]}
                />
              </div>

              <label className="flex items-start gap-3 rounded-lg border border-border-default bg-canvas p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adaptiveEnabled}
                  onChange={(e) => setAdaptiveEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border-strong accent-accent"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-ink-primary">
                    Автоматически повышать и снижать сложность по результатам
                  </span>
                  <span className="text-xs text-ink-secondary">
                    При среднем балле ≥ 82 сложность растёт; при ≤ 55 — снижается с фокусом на пробелы.
                  </span>
                </span>
              </label>

              {saveError ? (
                <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                  {saveError}
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3 pt-2">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                    <ShieldCheck className="h-4 w-4" />
                    {savedNotice}
                  </span>
                ) : (
                  <span className="text-xs text-ink-tertiary">
                    Профиль синхронизируется с Neon PostgreSQL
                  </span>
                )}
                <Button type="submit" isLoading={saving}>
                  <Save className="h-4 w-4" />
                  <span>Сохранить настройки</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: Telegram binding */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-accent" />
                  <span>Привязка Telegram-бота</span>
                </CardTitle>
                <Badge variant={profile.telegramLinked ? "success" : "warning"}>
                  {profile.telegramLinked
                    ? profile.telegramUsername
                      ? `@${profile.telegramUsername}`
                      : "Подключён"
                    : "Не привязан"}
                </Badge>
              </div>
              <CardDescription>
                Тренировки в Telegram управляются полностью через кнопки и синхронизируются с
                вашим веб-профилем.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="rounded-lg border border-border-default bg-canvas p-4">
                <div className="text-xs font-medium text-ink-secondary">
                  Одноразовый код привязки (действует 15 минут)
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <code className="font-mono text-lg font-bold tracking-wider text-ink-primary">
                    {profile.telegramCode ?? "Не сгенерирован"}
                  </code>
                  {profile.telegramCode ? (
                    <Button variant="outline" size="sm" onClick={handleCopyCode}>
                      {copiedCode ? (
                        <Check className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>{copiedCode ? "Скопировано" : "Копировать"}</span>
                    </Button>
                  ) : null}
                </div>
              </div>

              {tgError ? (
                <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                  {tgError}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  isLoading={generatingCode}
                  onClick={() => void handleGenerateCode()}
                >
                  Сгенерировать код
                </Button>
                <Link
                  href="/integrations"
                  className="inline-flex h-10 items-center justify-center rounded-lg border border-border-default px-3.5 text-sm font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
                >
                  Подробнее о боте
                </Link>
              </div>

              <ol className="list-decimal list-inside flex flex-col gap-1.5 text-xs text-ink-secondary pt-1">
                <li>Откройте встроенного Telegram-бота SkillForge AI.</li>
                <li>Нажмите кнопку «Привязать веб-профиль» в главном меню.</li>
                <li>Отправьте сгенерированный код — история объединится.</li>
              </ol>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
