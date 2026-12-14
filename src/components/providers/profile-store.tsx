"use client";

import * as React from "react";

export type DifficultyLevel = "junior" | "middle" | "senior" | "lead" | "adaptive";
export type InputMode = "text" | "voice";

export interface UserProfileState {
  name: string;
  email: string;
  targetRole: string;
  specialization: string;
  defaultDifficulty: DifficultyLevel;
  adaptiveEnabled: boolean;
  preferredInputMode: InputMode;
  examTimeLimitSec: number;
  isAuthenticated: boolean;
  telegramLinked: boolean;
  telegramUsername: string | null;
  telegramCode: string | null;
}

const DEFAULT_PROFILE: UserProfileState = {
  name: "Гость SkillForge",
  email: "",
  targetRole: "Менеджер по продажам / Middle Frontend",
  specialization: "B2B SaaS · React / TypeScript",
  defaultDifficulty: "adaptive",
  adaptiveEnabled: true,
  preferredInputMode: "text",
  examTimeLimitSec: 180,
  isAuthenticated: false,
  telegramLinked: false,
  telegramUsername: null,
  telegramCode: null,
};

const STORAGE_KEY = "skillforge_profile_v1";

interface ProfileContextValue {
  profile: UserProfileState;
  hydrated: boolean;
  updateProfile: (patch: Partial<UserProfileState>) => void;
  loginMock: (payload: { name?: string; email: string; targetRole?: string }) => void;
  logout: () => void;
  generateTelegramCode: () => string;
}

const ProfileContext = React.createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<UserProfileState>(DEFAULT_PROFILE);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserProfileState>;
        setProfile((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore invalid storage state
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = React.useCallback((next: UserProfileState) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }, []);

  const updateProfile = React.useCallback(
    (patch: Partial<UserProfileState>) => {
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const loginMock = React.useCallback(
    (payload: { name?: string; email: string; targetRole?: string }) => {
      const derivedName =
        payload.name?.trim() ||
        payload.email.split("@")[0].replace(/[._-]+/g, " ") ||
        "Пользователь";
      updateProfile({
        name: derivedName,
        email: payload.email.trim(),
        targetRole: payload.targetRole?.trim() || profile.targetRole,
        isAuthenticated: true,
      });
    },
    [profile.targetRole, updateProfile]
  );

  const logout = React.useCallback(() => {
    const resetState: UserProfileState = {
      ...DEFAULT_PROFILE,
    };
    setProfile(resetState);
    persist(resetState);
  }, [persist]);

  const generateTelegramCode = React.useCallback(() => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "SF-";
    for (let i = 0; i < 6; i += 1) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    updateProfile({ telegramCode: code });
    return code;
  }, [updateProfile]);

  const value = React.useMemo(
    () => ({
      profile,
      hydrated,
      updateProfile,
      loginMock,
      logout,
      generateTelegramCode,
    }),
    [profile, hydrated, updateProfile, loginMock, logout, generateTelegramCode]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = React.useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile must be used inside ProfileProvider");
  }
  return ctx;
}
