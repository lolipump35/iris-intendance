import { passwordStrength } from "../lib/contact";

type AccountIo = {
  read: (path: string) => Promise<string>;
  write: (path: string, body: string) => Promise<void>;
};

interface StoredAccount {
  email: string;
  name: string;
  provider?: "password" | "google";
  salt?: string;
  hash?: string;
}

export type AuthFailure = "INVALID" | "GOOGLE" | "EMAIL_TAKEN";

let accounts: StoredAccount[] | null = null;
let io: AccountIo | null = null;

export function setAccountsIo(next: AccountIo): void {
  io = next;
  accounts = null;
}

function sourceFile(): string | null {
  const root = (globalThis as { __irisProjectRoot?: string }).__irisProjectRoot;
  if (!root) return null;
  return `${root.replace(/[\\/]$/, "")}/src/data/accounts.json`;
}

function encode(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function decode(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function load(): Promise<StoredAccount[]> {
  if (accounts) return accounts;
  const path = sourceFile();
  if (!path || !io) {
    accounts = [];
    return accounts;
  }
  try {
    const parsed = JSON.parse(await io.read(path)) as StoredAccount[];
    accounts = Array.isArray(parsed) ? parsed : [];
  } catch {
    accounts = [];
  }
  return accounts;
}

async function save(next: StoredAccount[]): Promise<void> {
  accounts = next;
  const path = sourceFile();
  if (!path || !io) return;
  await io.write(path, `${JSON.stringify(next, null, 2)}\n`);
}

async function passwordHash(password: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 120_000, hash: "SHA-256" },
    key,
    256,
  );
  return encode(new Uint8Array(bits));
}

function cleanEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isGoogleAccount(account: StoredAccount): boolean {
  return account.provider === "google" || !account.hash || !account.salt;
}

export async function registerAccount(
  name: string,
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; code: AuthFailure; message: string }> {
  const cleanName = name.trim().replace(/\s+/g, " ");
  const emailKey = cleanEmail(email);
  if (cleanName.length < 2) return { ok: false, code: "INVALID", message: "Indiquez votre nom." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailKey)) return { ok: false, code: "INVALID", message: "Cette adresse e-mail n'est pas valide." };
  if (!passwordStrength(password).ok) {
    return {
      ok: false,
      code: "INVALID",
      message: "Le mot de passe doit contenir 8 caractères, une majuscule, une minuscule, un chiffre et un caractère spécial.",
    };
  }
  const current = await load();
  if (current.some((account) => account.email === emailKey)) {
    return {
      ok: false,
      code: "EMAIL_TAKEN",
      message: "Un compte existe déjà avec cette adresse e-mail. Connectez-vous pour continuer.",
    };
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  current.push({
    email: emailKey,
    name: cleanName,
    provider: "password",
    salt: encode(salt),
    hash: await passwordHash(password, salt),
  });
  await save(current);
  return { ok: true };
}

export async function authenticateAccount(
  email: string,
  password: string,
): Promise<{ ok: true; email: string; name: string } | { ok: false; code: "INVALID" | "GOOGLE"; message: string }> {
  const emailKey = cleanEmail(email);
  const account = (await load()).find((item) => item.email === emailKey);
  if (!account) return { ok: false, code: "INVALID", message: "Adresse e-mail ou mot de passe incorrect." };
  if (isGoogleAccount(account)) {
    return {
      ok: false,
      code: "GOOGLE",
      message: "Ce compte a été ouvert avec Google. Utilisez le bouton « Continuer avec Google ».",
    };
  }
  const hash = await passwordHash(password, decode(account.salt ?? ""));
  if (hash !== account.hash) return { ok: false, code: "INVALID", message: "Adresse e-mail ou mot de passe incorrect." };
  return { ok: true, email: account.email, name: account.name };
}

/** Conserve un compte Google sans mot de passe, sans remplacer un compte déjà protégé par mot de passe. */
export async function rememberGoogleAccount(email: string, name: string): Promise<void> {
  const emailKey = cleanEmail(email);
  if (!emailKey) return;
  const current = await load();
  const found = current.find((account) => account.email === emailKey);
  if (found) return;
  current.push({ email: emailKey, name: name.trim().replace(/\s+/g, " ") || emailKey, provider: "google" });
  await save(current);
}
