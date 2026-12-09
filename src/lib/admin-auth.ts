import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "wedding_admin";
const MIN_PASSWORD_LENGTH = 8;
const SESSION_DAYS = 30;

/** Every password that can sign in: ADMIN_PASSWORD plus an optional ADMIN_PASSWORD_2. */
function passwords() {
  return [process.env.ADMIN_PASSWORD, process.env.ADMIN_PASSWORD_2].filter(
    (p): p is string => typeof p === "string" && p.length >= MIN_PASSWORD_LENGTH,
  );
}

/** Signing key for sessions, so changing any password signs everyone out. */
function secret() {
  return passwords().join("\n");
}

/** Admin is only available once a password is set to something sensible. */
export function isAdminConfigured() {
  return passwords().length > 0;
}

function sign(expiresAt: number) {
  return createHmac("sha256", secret()).update(`wedding-admin-session-v2:${expiresAt}`).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(password: string) {
  // Check every password, so timing doesn't reveal which one matched.
  return passwords().reduce((ok, p) => safeEqual(password, p) || ok, false);
}

/**
 * Session cookie is `<expiry>.<hmac>`: it expires on its own, and changing
 * either admin password invalidates every existing session.
 */
export async function isAdmin() {
  if (!isAdminConfigured()) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const [expiryText, mac] = value.split(".");
  const expiresAt = Number(expiryText);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !mac) return false;
  return safeEqual(mac, sign(expiresAt));
}

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/admin",
};

export async function startAdminSession() {
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  (await cookies()).set(COOKIE, `${expiresAt}.${sign(expiresAt)}`, {
    ...cookieOptions,
    expires: new Date(expiresAt),
  });
}

export async function endAdminSession() {
  (await cookies()).set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
