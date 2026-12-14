"use client";

import * as React from "react";

export type DifficultyLevel = "junior" | "middle" | "senior" | "lead" | "adaptive";
export type InputMode = "text" | "voice";

export interface UserProfileState {
  id: string | null;
  name: string;
  email: string;
  targetRole: string;
  specialization: string;
  defaultDifficulty: DifficultyLevel;
  adaptiveEnabled: boolean;
  preferredInputMode: InputMode;
  examTimeLimitSec: number;
  preferredTheme: "system" | "light" | "dark";
  isAuthenticated: boolean;
  telegramLinked: boolean;
  telegramUsername: string | null;
  telegramCode: string | null;
}

const DEFAULT_PROFILE: UserProfileState = {
  id: null,
  name: "Гость SkillForge",
  email: "",
  targetRole: "Менеджер по продажам / Middle Frontend",
  specialization: "B2B SaaS · React / TypeScript",
  defaultDifficulty: "adaptive",
  adaptiveEnabled: true,
  preferredInputMode: "text",
  examTimeLimitSec: 180,
  preferredTheme: "system",
  isAuthenticated: false,
  telegramLinked: false,
  telegramUsername: null,
  telegramCode: null,
};

interface ApiUserPayload {
  id: string;
  email: string;
  name: string;
  targetRole: string;
  specialization: string;
  defaultDifficulty: string;
  adaptiveEnabled: boolean;
  preferredInputMode: string;
  examTimeLimitSec: number;
  preferredTheme: string;
  telegramLinked: boolean;
  telegramUsername: string | null;
}

function mapApiUser(u: ApiUserPayload): UserProfileState {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    targetRole: u.targetRole,
    specialization: u.specialization,
    defaultDifficulty: (u.defaultDifficulty as DifficultyLevel) || "adaptive",
    adaptiveEnabled: u.adaptiveEnabled,
    preferredInputMode: (u.preferredInputMode as InputMode) || "text",
    examTimeLimitSec: u.examTimeLimitSec || 180,
    preferredTheme:
      (u.preferredTheme as UserProfileState["preferredTheme"]) || "system",
    isAuthenticated: true,
    telegramLinked: u.telegramLinked,
    telegramUsername: u.telegramUsername,
    telegramCode: null,
  };
}

interface ProfileContextValue {
  profile: UserProfileState;
  hydrated: boolean;
  refreshMe: () => Promise<void>;
  login: (payload: { email: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    targetRole?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  saveProfile: (
    patch: Partial<UserProfileState>
  ) => Promise<{ ok: boolean; error?: string }>;
  generateTelegramCode: () => Promise<{ code?: string; error?: string }>;
}

const ProfileContext = React.createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<UserProfileState>(DEFAULT_PROFILE);
  const [hydrated, setHydrated] = React.useState(false);

  const refreshMe = React.useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setProfile(DEFAULT_PROFILE);
        return;
      }
      const data = (await res.json()) as { user: ApiUserPayload | null };
      if (data.user) {
        setProfile((prev) => ({
          ...mapApiUser(data.user!),
          telegramCode: prev.telegramCode,
        }));
      } else {
        setProfile(DEFAULT_PROFILE);
      }
    } catch {
      setProfile(DEFAULT_PROFILE);
    } finally {
      setHydrated(true);
    }
  }, []);

  React.useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = React.useCallback(
    async (payload: { email: string; password: string }) => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          user?: ApiUserPayload;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error ?? "Не удалось войти" };
        }
        setProfile(mapApiUser(data.user));
        return { ok: true };
      } catch {
        return { ok: false, error: "Ошибка сети при входе" };
      }
    },
    []
  );

  const register = React.useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      targetRole?: string;
    }) => {
      try {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          user?: ApiUserPayload;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error ?? "Не удалось зарегистрироваться" };
        }
        setProfile(mapApiUser(data.user));
        return { ok: true };
      } catch {
        return { ok: false, error: "Ошибка сети при регистрации" };
      }
    },
    []
  );

  const logout = React.useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setProfile(DEFAULT_PROFILE);
    }
  }, []);

  const saveProfile = React.useCallback(
    async (patch: Partial<UserProfileState>) => {
      if (!profile.isAuthenticated) {
        setProfile((prev) => ({ ...prev, ...patch }));
        return {
          ok: false,
          error: "Войдите в аккаунт, чтобы сохранить профиль в базе данных.",
        };
      }
      try {
        const res = await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: patch.name,
            targetRole: patch.targetRole,
            specialization: patch.specialization,
            defaultDifficulty: patch.defaultDifficulty,
            adaptiveEnabled: patch.adaptiveEnabled,
            preferredInputMode: patch.preferredInputMode,
            examTimeLimitSec: patch.examTimeLimitSec,
            preferredTheme: patch.preferredTheme,
          }),
        });
        const data = (await res.json()) as {
          user?: ApiUserPayload;
          error?: string;
        };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error ?? "Ошибка сохранения профиля" };
        }
        setProfile((prev) => ({
          ...mapApiUser(data.user!),
          telegramCode: prev.telegramCode,
        }));
        return { ok: true };
      } catch {
        return { ok: false, error: "Ошибка сети при сохранении" };
      }
    },
    [profile.isAuthenticated]
  );

  const generateTelegramCode = React.useCallback(async () => {
    try {
      const res = await fetch("/api/profile/telegram-code", { method: "POST" });
      const data = (await res.json()) as { code?: string; error?: string };
      if (!res.ok || !data.code) {
        return { error: data.error ?? "Войдите в аккаунт для генерации кода" };
      }
      setProfile((prev) => ({ ...prev, telegramCode: data.code! }));
      return { code: data.code };
    } catch {
      return { error: "Ошибка сети при генерации кода" };
    }
  }, []);

  const value = React.useMemo(
    () => ({
      profile,
      hydrated,
      refreshMe,
      login,
      register,
      logout,
      saveProfile,
      generateTelegramCode,
    }),
    [
      profile,
      hydrated,
      refreshMe,
      login,
      register,
      logout,
      saveProfile,
      generateTelegramCode,
    ]
  );

  return (
    <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = React.useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile must be used inside ProfileProvider");
  }
  return ctx;
}
