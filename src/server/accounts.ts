type AccountIo = {
  read: (path: string) => Promise<string>;
  write: (path: string, body: string) => Promise<void>;
};

interface StoredAccount {
  email: string;
  name: string;
  salt: string;
  hash: string;
}

let accounts: StoredAccount[] | null = null;
let io: AccountIo | null = null;

export function setAccountsIo(next: AccountIo): void {
  io = next;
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

export async function registerAccount(name: string, email: string, password: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const cleanName = name.trim().replace(/\s+/g, " ");
  const cleanEmail = email.trim().toLowerCase();
  if (cleanName.length < 2) return { ok: false, message: "Indiquez votre nom." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { ok: false, message: "Cette adresse e-mail n'est pas valide." };
  if (password.length < 8) return { ok: false, message: "Le mot de passe doit contenir au moins 8 caractères." };
  const current = await load();
  if (current.some((account) => account.email === cleanEmail)) {
    return { ok: false, message: "Un compte existe déjà avec cette adresse." };
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  current.push({
    email: cleanEmail,
    name: cleanName,
    salt: encode(salt),
    hash: await passwordHash(password, salt),
  });
  await save(current);
  return { ok: true };
}

export async function authenticateAccount(
  email: string,
  password: string,
): Promise<{ email: string; name: string } | null> {
  const cleanEmail = email.trim().toLowerCase();
  const account = (await load()).find((item) => item.email === cleanEmail);
  if (!account) return null;
  const hash = await passwordHash(password, decode(account.salt));
  if (hash !== account.hash) return null;
  return { email: account.email, name: account.name };
}
