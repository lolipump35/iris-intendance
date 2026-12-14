import { describe, expect, it } from "vitest";
import { findSlotConflicts, parisMidnight, type CalendarEvent } from "../src/lib/google-calendar";

function event(partial: Partial<CalendarEvent> & Pick<CalendarEvent, "id" | "start" | "end">): CalendarEvent {
  return { title: partial.id, description: "", location: "", allDay: false, ...partial };
}

describe("conflits d'agenda", () => {
  const placed = event({
    id: "evt-1",
    title: "Concarneau",
    start: "2026-06-15T08:00:00.000Z",
    end: "2026-06-15T10:00:00.000Z",
  });

  it("laisse passer un créneau au-delà de la marge de 30 minutes", () => {
    const result = findSlotConflicts({
      start: "2026-06-15T10:45:00.000Z",
      end: "2026-06-15T12:00:00.000Z",
      events: [placed],
      bufferMinutes: 30,
    });
    expect(result.status).toBe("ok");
    expect(result.conflicts).toHaveLength(0);
  });

  it("signale un créneau trop proche pour le déplacement", () => {
    const result = findSlotConflicts({
      start: "2026-06-15T10:20:00.000Z",
      end: "2026-06-15T11:30:00.000Z",
      events: [placed],
      bufferMinutes: 30,
    });
    expect(result.status).toBe("conflict");
    expect(result.conflicts.map((item) => item.id)).toEqual(["evt-1"]);
  });

  it("ignore l'événement en cours de déplacement", () => {
    const result = findSlotConflicts({
      start: "2026-06-15T08:30:00.000Z",
      end: "2026-06-15T09:30:00.000Z",
      events: [placed],
      excludeEventId: "evt-1",
    });
    expect(result.status).toBe("ok");
  });

  it("refuse une fin qui précède le début", () => {
    expect(() => findSlotConflicts({ start: "2026-06-15T12:00:00.000Z", end: "2026-06-15T11:00:00.000Z", events: [] })).toThrow(/invalide/);
  });

  it("place minuit de Paris en heure d'été", () => {
    expect(parisMidnight("2026-06-15").toISOString()).toBe("2026-06-14T22:00:00.000Z");
  });
});
