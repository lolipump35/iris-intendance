import type { AdminSession } from "../types/auth";

const COOKIE = "iris_admin";
const DEV_SECRET = "iris-dev-only-admin-session";
const MAX_AGE = 60 * 60 * 8;

export interface AdminAccess extends AdminSession {
  editMode: boolean;
}

function envValue(name: string): string {
  if (typeof process === "undefined") return "";
  return process.env[name]?.trim() ?? "";
}

function sessionSecret(): string {
  const configured = envValue("ADMIN_SESSION_SECRET");
  if (configured) return configured;
  if (import.meta.env.DEV) return DEV_SECRET;
  return "";
}

function allowedEmails(): string[] | null {
  const configured = envValue("ADMIN_EMAILS");
  if (configured) {
    return configured
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
  }
  if (import.meta.env.DEV) return ["admin@iris-intendance.fr"];
  return null;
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

export function readCookie(header: string | null): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=");
  }
  return null;
}

export async function readAdminAccess(cookieHeader: string | null): Promise<AdminAccess | null> {
  const secret = sessionSecret();
  const token = readCookie(cookieHeader);
  if (!secret || !token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!sameText(signature, await hmac(payload, secret))) return null;
  const bytes = decode(payload);
  if (!bytes) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<AdminAccess> & { exp?: number };
    if (parsed.role !== "admin" || parsed.provider !== "google" || typeof parsed.email !== "string") return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    if (parsed.editMode !== true && parsed.editMode !== false) return null;
    return {
      provider: "google",
      email: parsed.email,
      subject: parsed.subject || parsed.email,
      role: "admin",
      editMode: parsed.editMode,
    };
  } catch {
    return null;
  }
}

export async function issueAdminCookie(email: string, editMode: boolean): Promise<string | null> {
  const secret = sessionSecret();
  const allowlist = allowedEmails();
  const normalized = email.trim().toLowerCase();
  if (!secret || !allowlist || !allowlist.includes(normalized)) return null;
  const access: AdminAccess & { exp: number } = {
    provider: "google",
    email: normalized,
    subject: normalized,
    role: "admin",
    editMode,
    exp: Date.now() + MAX_AGE * 1000,
  };
  const payload = encode(new TextEncoder().encode(JSON.stringify(access)));
  const signature = await hmac(payload, secret);
  const secure = "";
  return `${COOKIE}=${payload}.${signature}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${MAX_AGE}${secure}`;
}

export function clearAdminCookie(): string {
  return `${COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export function canEdit(access: AdminAccess | null): access is AdminAccess & { editMode: true } {
  return access?.role === "admin" && access.editMode === true;
}
