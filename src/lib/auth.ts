import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "badhon_session";
export const ADMIN_COOKIE_NAME = "badhon_admin_session";
const DEV_FALLBACK_SECRET = "badhon-du-dev-only-secret-key-32-chars!";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("AUTH_SECRET environment variable is required in production.");
    }
    return new TextEncoder().encode(DEV_FALLBACK_SECRET);
  }
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  id?: string;
  username: string;
  name: string;
  role: string;
  hallUnit: string;
  universityId?: string;
  universitySlug?: string;
  unitId?: string;
}

export interface AdminSessionPayload {
  username: string;
  role: "SUPER_ADMIN";
}

export async function signSession(payload: SessionPayload, remember = false): Promise<string> {
  const expiration = remember ? "30d" : "24h";
  const normalized = {
    ...payload,
    id: payload.userId || payload.id,
    userId: payload.userId || payload.id,
  };
  return await new SignJWT({ ...normalized })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const data = payload as unknown as SessionPayload;
    const uid = data.userId || data.id || "";
    return {
      ...data,
      id: uid,
      userId: uid,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

export async function setSessionCookie(token: string, remember = false) {
  const cookieStore = await cookies();
  const maxAge = remember ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function signAdminSession(username: string): Promise<string> {
  return await new SignJWT({ username, role: "SUPER_ADMIN" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getSecretKey());
}

export async function verifyAdminSessionToken(token: string): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (payload.role !== "SUPER_ADMIN") return null;
    return {
      username: String(payload.username || "admin"),
      role: "SUPER_ADMIN",
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifyAdminSessionToken(token);
}

export async function setAdminSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 24 * 60 * 60,
  });
}

export async function clearAdminSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}
