import {
  GoogleCalendarError,
  checkSlotConflicts,
  createCalendarEvent,
  deleteCalendarEvent,
  listCalendarEvents,
  updateCalendarEvent,
} from "../lib/google-calendar";
import { json } from "../modules/http";
import { findPrestation, listPrestations, removePrestation, savePrestation, type PlannedPrestation } from "./agenda-store";
import { isAdminEmail, readUserSession } from "./user-session";

function text(value: unknown, max = 500): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function agendaFailureResponse(error: unknown): Response {
  if (error instanceof GoogleCalendarError) return json({ ok: false, code: error.code, message: error.message }, error.status);
  console.error(error);
  return json({ ok: false, code: "AGENDA", message: "Agenda indisponible." }, 500);
}

function normalizeSlot(start: string, end: string): { start: string; end: string } | { error: string } {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (!start || !end || Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return { error: "Indiquez un début et une fin valides." };
  }
  if (endDate <= startDate) return { error: "Le créneau est invalide : la fin doit être après le début." };
  return { start: startDate.toISOString(), end: endDate.toISOString() };
}

async function requireAdmin(request: Request): Promise<Response | null> {
  const user = await readUserSession(request.headers.get("cookie"));
  if (!user) return json({ ok: false, code: "FORBIDDEN", message: "Connexion nécessaire." }, 401);
  if (!isAdminEmail(user.email)) return json({ ok: false, code: "FORBIDDEN", message: "Réservé à l'administration." }, 403);
  return null;
}

function readPrestation(body: Record<string, unknown> | null, current?: PlannedPrestation) {
  const title = text(body?.title, 160) || current?.title || "";
  const clientName = text(body?.clientName, 160) || current?.clientName || "";
  const address = text(body?.address, 240) || current?.address || "";
  const notes = body && "notes" in body ? text(body.notes, 2000) : (current?.notes ?? "");
  const start = text(body?.start, 40) || current?.start || "";
  const end = text(body?.end, 40) || current?.end || "";
  const dossierId = body && "dossierId" in body ? text(body.dossierId, 80) || null : (current?.dossierId ?? null);
  const slot = normalizeSlot(start, end);
  if ("error" in slot) return slot;
  if (!title || !clientName || !address) return { error: "Titre, client, adresse et créneau sont nécessaires." };
  return { title, clientName, address, notes, start: slot.start, end: slot.end, dossierId };
}

export async function handleAgenda(request: Request, path: string): Promise<Response | null> {
  if (path !== "/api/admin/agenda" && !path.startsWith("/api/admin/agenda/")) return null;
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    if (path === "/api/admin/agenda" && request.method === "GET") return await listAgenda(request);
    if (path === "/api/admin/agenda/conflicts" && request.method === "POST") return await conflicts(request);
    if (path === "/api/admin/agenda" && request.method === "POST") return await createPrestation(request);
    const item = /^\/api\/admin\/agenda\/([^/]+)$/.exec(path);
    if (item && request.method === "PATCH") return await updatePrestation(request, decodeURIComponent(item[1]));
    if (item && request.method === "DELETE") return await deletePrestation(decodeURIComponent(item[1]));
  } catch (error) {
    return agendaFailureResponse(error);
  }
  return json({ ok: false, code: "METHOD_NOT_ALLOWED" }, 405);
}

async function listAgenda(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const now = new Date();
  const timeMin = url.searchParams.get("timeMin") || new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const timeMax = url.searchParams.get("timeMax") || new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const events = await listCalendarEvents(timeMin, timeMax);
  const prestations = await listPrestations();
  return json({ ok: true, timeMin, timeMax, events, prestations });
}

async function conflicts(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const start = text(body?.start, 40);
  const end = text(body?.end, 40);
  const bufferMinutes = typeof body?.bufferMinutes === "number" ? body.bufferMinutes : 30;
  const excludeEventId = text(body?.excludeEventId, 120) || undefined;
  const result = await checkSlotConflicts({ start, end, bufferMinutes, excludeEventId });
  return json({ ok: true, ...result });
}

async function createPrestation(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const fields = readPrestation(body);
  if ("error" in fields) return json({ ok: false, code: "INVALID", message: fields.error }, 400);
  const clash = await checkSlotConflicts({ start: fields.start, end: fields.end });
  if (clash.status === "conflict") {
    return json(
      { ok: false, code: "CONFLICT", message: "Ce créneau touche une autre prestation, ou la marge de déplacement.", conflicts: clash.conflicts },
      409,
    );
  }
  const now = new Date().toISOString();
  const id = `pst-${Date.now().toString(36)}`;
  const created = await createCalendarEvent({ ...fields, prestationId: id });
  const prestation: PlannedPrestation = {
    id,
    dossierId: fields.dossierId,
    title: fields.title,
    clientName: fields.clientName,
    address: fields.address,
    notes: fields.notes,
    start: new Date(fields.start).toISOString(),
    end: new Date(fields.end).toISOString(),
    googleEventId: created.googleEventId,
    createdAt: now,
    updatedAt: now,
  };
  const saved = await savePrestation(prestation);
  return json({ ok: true, prestation: saved.prestation, persisted: saved.persisted, googleEventId: created.googleEventId });
}

async function updatePrestation(request: Request, id: string): Promise<Response> {
  const current = await findPrestation(id);
  if (!current) return json({ ok: false, code: "NOT_FOUND", message: "Prestation introuvable." }, 404);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const fields = readPrestation(body, current);
  if ("error" in fields) return json({ ok: false, code: "INVALID", message: fields.error }, 400);
  const clash = await checkSlotConflicts({
    start: fields.start,
    end: fields.end,
    excludeEventId: current.googleEventId ?? undefined,
  });
  if (clash.status === "conflict") {
    return json(
      { ok: false, code: "CONFLICT", message: "Ce créneau touche une autre prestation, ou la marge de déplacement.", conflicts: clash.conflicts },
      409,
    );
  }
  const googleEventId = current.googleEventId
    ? (await updateCalendarEvent(current.googleEventId, { ...fields, prestationId: current.id })).googleEventId
    : (await createCalendarEvent({ ...fields, prestationId: current.id })).googleEventId;
  const prestation: PlannedPrestation = {
    ...current,
    ...fields,
    start: new Date(fields.start).toISOString(),
    end: new Date(fields.end).toISOString(),
    googleEventId,
    updatedAt: new Date().toISOString(),
  };
  const saved = await savePrestation(prestation);
  return json({ ok: true, prestation: saved.prestation, persisted: saved.persisted, googleEventId });
}

async function deletePrestation(id: string): Promise<Response> {
  const current = await findPrestation(id);
  if (!current) return json({ ok: false, code: "NOT_FOUND", message: "Prestation introuvable." }, 404);
  if (current.googleEventId) await deleteCalendarEvent(current.googleEventId);
  await removePrestation(id);
  return json({ ok: true, deleted: true });
}
