const COOKIE = "iris_session";
const STATE_COOKIE = "iris_oauth_state";
const MAX_AGE = 60 * 60 * 24 * 14;
const STATE_MAX_AGE = 60 * 10;

export interface UserSession {
  email: string;
  name: string;
  subject: string;
  provider: "google" | "password";
}

function envValue(name: string): string {
  const fromDev = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  if (fromDev?.trim()) return fromDev.trim();
  const fromMeta = (import.meta.env as Record<string, string | undefined> | undefined)?.[name];
  if (typeof fromMeta === "string" && fromMeta.trim()) return fromMeta.trim();
  if (typeof process !== "undefined" && process.env[name]?.trim()) return process.env[name].trim();
  return "";
}

function sessionSecret(): string {
  return envValue("AUTH_SECRET") || (import.meta.env?.DEV ? "iris-dev-only-user-session" : "");
}

export function isAdminEmail(email: string): boolean {
  const configured = envValue("ADMIN_EMAILS")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  if (import.meta.env?.DEV) configured.push("admin@iris-intendance.fr");
  return configured.includes(email.trim().toLowerCase());
}

export function googleClient(): { id: string; secret: string } | null {
  const id = envValue("GOOGLE_CLIENT_ID");
  const secret = envValue("GOOGLE_CLIENT_SECRET");
  if (!id || !secret) return null;
  return { id, secret };
}

function encode(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function decode(value: string): Uint8Array | null {
  try {
    const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (value.length % 4)) % 4);
    const binary = atob(padded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return encode(new Uint8Array(signature));
}

function sameText(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return diff === 0;
}

function readNamedCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [cookieName, ...rest] = part.trim().split("=");
    if (cookieName === name) return rest.join("=");
  }
  return null;
}

function secureFlag(request: Request): string {
  return new URL(request.url).protocol === "https:" ? "; Secure" : "";
}

async function sign(value: unknown, secret: string): Promise<string> {
  const payload = encode(new TextEncoder().encode(JSON.stringify(value)));
  return `${payload}.${await hmac(payload, secret)}`;
}

async function open<T>(token: string | null, secret: string): Promise<T | null> {
  if (!secret || !token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || !sameText(signature, await hmac(payload, secret))) return null;
  const bytes = decode(payload);
  if (!bytes) return null;
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export async function readUserSession(cookieHeader: string | null): Promise<UserSession | null> {
  const parsed = await open<Partial<UserSession> & { exp?: number }>(
    readNamedCookie(cookieHeader, COOKIE),
    sessionSecret(),
  );
  if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
  if (parsed.provider !== "google" && parsed.provider !== "password") return null;
  if (typeof parsed.email !== "string" || typeof parsed.name !== "string") return null;
  return {
    email: parsed.email,
    name: parsed.name,
    subject: typeof parsed.subject === "string" ? parsed.subject : parsed.email,
    provider: parsed.provider,
  };
}

export async function issueUserCookie(request: Request, user: UserSession): Promise<string | null> {
  const secret = sessionSecret();
  if (!secret) return null;
  const token = await sign({ ...user, exp: Date.now() + MAX_AGE * 1000 }, secret);
  return `${COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE}${secureFlag(request)}`;
}

export function clearUserCookie(): string {
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export async function issueStateCookie(request: Request): Promise<{ state: string; cookie: string } | null> {
  const secret = sessionSecret();
  if (!secret) return null;
  const state = encode(crypto.getRandomValues(new Uint8Array(24)));
  const token = await sign({ state, exp: Date.now() + STATE_MAX_AGE * 1000 }, secret);
  return {
    state,
    cookie: `${STATE_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${STATE_MAX_AGE}${secureFlag(request)}`,
  };
}

export async function readState(cookieHeader: string | null): Promise<string | null> {
  const parsed = await open<{ state?: string; exp?: number }>(readNamedCookie(cookieHeader, STATE_COOKIE), sessionSecret());
  if (!parsed || parsed.exp === undefined || parsed.exp < Date.now() || typeof parsed.state !== "string") return null;
  return parsed.state;
}

export function clearStateCookie(): string {
  return `${STATE_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}
