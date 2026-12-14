"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { BrandMark } from "@/components/layout/app-shell";
import { useProfile } from "@/components/providers/profile-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function LoginPage() {
  const router = useRouter();
  const { login, register } = useProfile();

  const [tab, setTab] = React.useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Login form
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [loginError, setLoginError] = React.useState<string | null>(null);

  // Register form
  const [regName, setRegName] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regRole, setRegRole] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = React.useState("");
  const [regError, setRegError] = React.useState<string | null>(null);

  const validateEmail = (email: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!validateEmail(loginEmail)) {
      setLoginError("Введите корректный email.");
      return;
    }
    if (loginPassword.length < 8) {
      setLoginError("Пароль должен содержать минимум 8 символов.");
      return;
    }

    setSubmitting(true);
    const res = await login({ email: loginEmail, password: loginPassword });
    setSubmitting(false);

    if (!res.ok) {
      setLoginError(res.error ?? "Неверный email или пароль.");
      return;
    }

    router.push("/profile");
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);

    if (regName.trim().length < 2) {
      setRegError("Укажите имя (минимум 2 символа).");
      return;
    }
    if (!validateEmail(regEmail)) {
      setRegError("Введите корректный email.");
      return;
    }
    if (regPassword.length < 8) {
      setRegError("Пароль должен содержать минимум 8 символов.");
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setRegError("Пароли не совпадают.");
      return;
    }

    setSubmitting(true);
    const res = await register({
      name: regName,
      email: regEmail,
      password: regPassword,
      targetRole: regRole,
    });
    setSubmitting(false);

    if (!res.ok) {
      setRegError(res.error ?? "Не удалось зарегистрироваться.");
      return;
    }

    router.push("/profile");
  };

  return (
    <div className="min-h-screen bg-canvas text-ink-primary flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-border-default bg-surface px-4 sm:px-8">
        <BrandMark />
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-default bg-surface px-3 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink-primary transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>На главную</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 items-center gap-8 px-4 py-10 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Badge variant="primary" className="w-fit">
            Личный прогресс и адаптивность
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight text-ink-primary">
            Вход в рабочий кабинет SkillForge AI
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Аккаунт сохраняет историю тренировок, персональный план обучения, очередь
            работы над ошибками, собственные сценарии и синхронизируется с Telegram-ботом
            через Neon PostgreSQL.
          </p>

          <ul className="flex flex-col gap-3 pt-2">
            {[
              "Адаптивная сложность по скользящему окну последних оценок",
              "Сохранение всех разборов 0–100 и улучшенных вариантов ответов",
              "Привязка Telegram-бота к веб-профилю в один клик",
              "Импорт сессий из внешнего конструктора резюме",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-ink-secondary"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <Card>
            <CardHeader>
              <CardTitle>Доступ к платформе</CardTitle>
              <CardDescription>
                Данные защищены bcrypt-хешированием и HttpOnly JWT-сессией.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs
                value={tab}
                onValueChange={(val) => setTab(val as "login" | "register")}
              >
                <TabsList className="w-full grid grid-cols-2">
                  <TabsTrigger value="login">Вход</TabsTrigger>
                  <TabsTrigger value="register">Регистрация</TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="flex flex-col gap-4">
                    <Input
                      label="Email"
                      type="email"
                      placeholder="you@company.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />

                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink-primary">
                        Пароль
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Минимум 8 символов"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          autoComplete="current-password"
                          required
                          className="h-10 w-full rounded-lg border border-border-default bg-surface pl-3 pr-10 text-sm text-ink-primary placeholder:text-ink-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label="Показать или скрыть пароль"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink-primary cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {loginError ? (
                      <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                        {loginError}
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      size="lg"
                      isLoading={submitting}
                      className="w-full mt-1"
                    >
                      <Lock className="h-4 w-4" />
                      <span>Войти в аккаунт</span>
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register">
                  <form onSubmit={handleRegister} className="flex flex-col gap-4">
                    <Input
                      label="Имя"
                      placeholder="Например, Алексей Смирнов"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      autoComplete="name"
                      required
                    />
                    <Input
                      label="Email"
                      type="email"
                      placeholder="you@company.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      autoComplete="email"
                      required
                    />
                    <Input
                      label="Целевая роль (необязательно)"
                      placeholder="Например, B2B Account Executive или Backend Node.js"
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value)}
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Input
                        label="Пароль"
                        type={showPassword ? "text" : "password"}
                        placeholder="От 8 символов"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                      <Input
                        label="Повторите пароль"
                        type={showPassword ? "text" : "password"}
                        placeholder="Повтор пароля"
                        value={regPasswordConfirm}
                        onChange={(e) => setRegPasswordConfirm(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                    </div>

                    {regError ? (
                      <div className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
                        {regError}
                      </div>
                    ) : null}

                    <Button
                      type="submit"
                      size="lg"
                      isLoading={submitting}
                      className="w-full mt-1"
                    >
                      <User className="h-4 w-4" />
                      <span>Создать профиль</span>
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>

              <div className="mt-5 flex items-center justify-between border-t border-border-default pt-4 text-xs text-ink-tertiary">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-success" />
                  Подключено к Neon PostgreSQL
                </span>
                <Link href="/sales" className="text-accent hover:underline">
                  Тренироваться без входа →
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
