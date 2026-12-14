import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getDb, telegramUsers, users } from "@/lib/db";
import { getJwtSecret } from "@/lib/env";

export const SESSION_COOKIE_NAME = "sf_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SafeUserDto {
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

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export async function signSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = await signSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SafeUserDto | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const db = getDb();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, verified.userId))
    .limit(1);

  if (!user) return null;

  const [tg] = await db
    .select()
    .from(telegramUsers)
    .where(eq(telegramUsers.userId, user.id))
    .limit(1);

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    targetRole: user.targetRole,
    specialization: user.specialization,
    defaultDifficulty: user.defaultDifficulty,
    adaptiveEnabled: user.adaptiveEnabled,
    preferredInputMode: user.preferredInputMode,
    examTimeLimitSec: user.examTimeLimitSec,
    preferredTheme: user.preferredTheme,
    telegramLinked: Boolean(tg),
    telegramUsername: tg?.username ?? null,
  };
}
