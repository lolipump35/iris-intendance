/**
 * Client Agenda Google, compte de service, côté serveur uniquement.
 * La clé privée et l'e-mail du compte ne sortent jamais vers le navigateur.
 */

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar";
const TIME_ZONE = "Europe/Paris";

export class GoogleCalendarError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
}

export interface PrestationEventInput {
  title: string;
  clientName: string;
  address: string;
  notes?: string;
  start: string;
  end: string;
  prestationId?: string;
}

export interface SlotConflictResult {
  status: "ok" | "conflict";
  conflicts: CalendarEvent[];
}

interface GoogleEventResource {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

function envValue(name: string): string {
  const fromFile = (globalThis as { __irisEnv?: Record<string, string> }).__irisEnv?.[name];
  let value = (fromFile ?? (typeof process !== "undefined" ? process.env[name] : "") ?? "").trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return value;
}

function privateKey(): string {
  return envValue("GOOGLE_PRIVATE_KEY").replace(/\\n/g, "\n");
}

function calendarId(): string {
  const id = envValue("GOOGLE_CALENDAR_ID");
  if (!id) throw new GoogleCalendarError("Agenda Google non configuré.", 501, "NOT_CONFIGURED");
  return id;
}

function requireCredentials(): { email: string; key: string; calendar: string } {
  const email = envValue("GOOGLE_CLIENT_EMAIL");
  const key = privateKey();
  const calendar = calendarId();
  if (!email || !key.includes("BEGIN PRIVATE KEY")) {
    throw new GoogleCalendarError("Agenda Google non configuré.", 501, "NOT_CONFIGURED");
  }
  return { email, key, calendar };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function textToBase64Url(value: string): string {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function safeDetail(message: string): string {
  if (/PRIVATE KEY|BEGIN |GOOGLE_PRIVATE_KEY|client_email/i.test(message)) return "Identifiants Google refusés.";
  return message.replace(/\s+/g, " ").slice(0, 240);
}

function parisOffset(instant: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(instant)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - instant.getTime();
}

/** Minuit à Paris pour une date civile AAAA-MM-JJ. */
export function parisMidnight(date: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return new Date(NaN);
  const guess = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  let instant = guess;
  for (let pass = 0; pass < 2; pass += 1) instant = guess - parisOffset(new Date(instant));
  return new Date(instant);
}

function eventBounds(resource: GoogleEventResource): { start: Date; end: Date; allDay: boolean } | null {
  if (resource.start?.dateTime && resource.end?.dateTime) {
    const start = new Date(resource.start.dateTime);
    const end = new Date(resource.end.dateTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
    return { start, end, allDay: false };
  }
  if (resource.start?.date && resource.end?.date) {
    const start = parisMidnight(resource.start.date);
    const end = parisMidnight(resource.end.date);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null;
    return { start, end, allDay: true };
  }
  return null;
}

function toCalendarEvent(resource: GoogleEventResource): CalendarEvent | null {
  if (!resource.id || resource.status === "cancelled") return null;
  const bounds = eventBounds(resource);
  if (!bounds) return null;
  return {
    id: resource.id,
    title: resource.summary?.trim() || "Sans titre",
    description: resource.description?.trim() || "",
    location: resource.location?.trim() || "",
    start: bounds.start.toISOString(),
    end: bounds.end.toISOString(),
    allDay: bounds.allDay,
  };
}

function assertRange(startIso: string, endIso: string): { start: Date; end: Date } {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new GoogleCalendarError("Le créneau est invalide : la fin doit être après le début.", 400, "INVALID_SLOT");
  }
  return { start, end };
}

/** Chevauchement avec une marge avant et après chaque événement déjà posé. */
export function findSlotConflicts(input: {
  start: string;
  end: string;
  events: CalendarEvent[];
  bufferMinutes?: number;
  excludeEventId?: string;
}): SlotConflictResult {
  const { start, end } = assertRange(input.start, input.end);
  const bufferMs = Math.max(0, input.bufferMinutes ?? 30) * 60_000;
  const conflicts = input.events.filter((event) => {
    if (input.excludeEventId && event.id === input.excludeEventId) return false;
    const eventStart = new Date(event.start).getTime();
    const eventEnd = new Date(event.end).getTime();
    if (Number.isNaN(eventStart) || Number.isNaN(eventEnd)) return false;
    return start.getTime() < eventEnd + bufferMs && end.getTime() > eventStart - bufferMs;
  });
  return { status: conflicts.length > 0 ? "conflict" : "ok", conflicts };
}

let tokenCache: { value: string; expiresAt: number } | null = null;

async function serviceToken(): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 60_000) return tokenCache.value;
  const { email, key } = requireCredentials();
  const header = textToBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const issued = Math.floor(now / 1000);
  const payload = textToBase64Url(
    JSON.stringify({
      iss: email,
      scope: CALENDAR_SCOPE,
      aud: TOKEN_URL,
      iat: issued,
      exp: issued + 3600,
    }),
  );
  const unsigned = `${header}.${payload}`;
  let signature: ArrayBuffer;
  try {
    const cryptoKey = await crypto.subtle.importKey("pkcs8", pemToPkcs8(key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
    signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, new TextEncoder().encode(unsigned));
  } catch {
    throw new GoogleCalendarError("La clé privée du compte de service est illisible.", 401, "GOOGLE_AUTH");
  }
  const assertion = `${unsigned}.${bytesToBase64Url(new Uint8Array(signature))}`;
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const body = (await response.json().catch(() => null)) as { access_token?: string; expires_in?: number; error_description?: string } | null;
  if (!response.ok || !body?.access_token) {
    throw new GoogleCalendarError(
      `Connexion au compte de service refusée. ${safeDetail(body?.error_description || "Jeton non délivré.")}`,
      401,
      "GOOGLE_AUTH",
    );
  }
  tokenCache = { value: body.access_token, expiresAt: now + (body.expires_in ?? 3600) * 1000 };
  return body.access_token;
}

function explainGoogleStatus(status: number, message: string, missingEvent = false): GoogleCalendarError {
  const detail = safeDetail(message);
  if (status === 401) return new GoogleCalendarError(`Google refuse le jeton. ${detail}`, 401, "GOOGLE_AUTH");
  if (status === 403) {
    return new GoogleCalendarError(
      "L'agenda n'est pas partagé en modification avec le compte de service, ou l'API Agenda n'est pas autorisée.",
      403,
      "GOOGLE_FORBIDDEN",
    );
  }
  if (status === 404) {
    return new GoogleCalendarError(
      missingEvent
        ? "Événement déjà absent de l'agenda."
        : "Agenda introuvable. Vérifiez GOOGLE_CALENDAR_ID, et partagez cet agenda avec le compte de service (droit de modifier les événements).",
      404,
      missingEvent ? "EVENT_MISSING" : "CALENDAR_MISSING",
    );
  }
  if (status === 400) return new GoogleCalendarError(`Créneau refusé par Google. ${detail}`, 400, "INVALID_SLOT");
  return new GoogleCalendarError(`Agenda Google indisponible. ${detail}`, 502, "GOOGLE_ERROR");
}

async function calendarFetch(path: string, init: RequestInit, missingEvent = false): Promise<Response> {
  const token = await serviceToken();
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId())}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (response.ok) return response;
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  throw explainGoogleStatus(response.status, body?.error?.message || response.statusText, missingEvent);
}

function eventBody(input: PrestationEventInput, prestationId: string | undefined) {
  assertRange(input.start, input.end);
  const notes = input.notes?.trim();
  const description = [`Client : ${input.clientName.trim()}`, `Adresse : ${input.address.trim()}`, notes ? `Notes : ${notes}` : ""]
    .filter(Boolean)
    .join("\n");
  return {
    summary: input.title.trim() || input.clientName.trim(),
    description,
    location: input.address.trim(),
    start: { dateTime: new Date(input.start).toISOString(), timeZone: TIME_ZONE },
    end: { dateTime: new Date(input.end).toISOString(), timeZone: TIME_ZONE },
    extendedProperties: prestationId ? { private: { irisPrestationId: prestationId } } : undefined,
  };
}

export async function listCalendarEvents(timeMin: string, timeMax: string): Promise<CalendarEvent[]> {
  assertRange(timeMin, timeMax);
  const events: CalendarEvent[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      timeMin: new Date(timeMin).toISOString(),
      timeMax: new Date(timeMax).toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const response = await calendarFetch(`/events?${params.toString()}`, { method: "GET" });
    const body = (await response.json()) as { items?: GoogleEventResource[]; nextPageToken?: string };
    for (const item of body.items ?? []) {
      const event = toCalendarEvent(item);
      if (event) events.push(event);
    }
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return events;
}

export async function checkSlotConflicts(input: {
  start: string;
  end: string;
  bufferMinutes?: number;
  excludeEventId?: string;
}): Promise<SlotConflictResult> {
  const { start, end } = assertRange(input.start, input.end);
  const bufferMs = Math.max(0, input.bufferMinutes ?? 30) * 60_000;
  const events = await listCalendarEvents(new Date(start.getTime() - bufferMs).toISOString(), new Date(end.getTime() + bufferMs).toISOString());
  return findSlotConflicts({ ...input, events });
}

export async function createCalendarEvent(prestation: PrestationEventInput): Promise<{ googleEventId: string }> {
  const response = await calendarFetch("/events", {
    method: "POST",
    body: JSON.stringify(eventBody(prestation, prestation.prestationId)),
  });
  const created = (await response.json()) as { id?: string };
  if (!created.id) throw new GoogleCalendarError("Google n'a pas renvoyé l'identifiant de l'événement.", 502, "GOOGLE_ERROR");
  return { googleEventId: created.id };
}

export async function updateCalendarEvent(googleEventId: string, prestation: PrestationEventInput): Promise<{ googleEventId: string }> {
  const id = googleEventId.trim();
  if (!id) throw new GoogleCalendarError("Événement agenda manquant.", 400, "INVALID_SLOT");
  await calendarFetch(`/events/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(eventBody(prestation, prestation.prestationId)),
  }, true);
  return { googleEventId: id };
}

export async function deleteCalendarEvent(googleEventId: string): Promise<{ deleted: true }> {
  const id = googleEventId.trim();
  if (!id) throw new GoogleCalendarError("Événement agenda manquant.", 400, "INVALID_SLOT");
  const token = await serviceToken();
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId())}/events/${encodeURIComponent(id)}`,
    { method: "DELETE", headers: { authorization: `Bearer ${token}` } },
  );
  if (response.status === 404 || response.status === 410) return { deleted: true };
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw explainGoogleStatus(response.status, body?.error?.message || response.statusText, true);
  }
  return { deleted: true };
}
