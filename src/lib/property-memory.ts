export type PropertyMeasures = {
  interieursM2: number;
  windows: number;
  windowsHeight: number;
  terrasseM2: number;
  lawnM2: number;
  hedgeLengthM: number;
  hedgeHeightM: number;
  hedgeSides: 1 | 2;
  shrubCount: number;
  shrubHeightM: number;
};

export type PropertyNote = {
  at: string;
  text: string;
};

export type PropertyMemory = {
  /** Clé stable : adresse normalisée (minuscules, espaces collapsés). */
  id: string;
  addressLabel: string;
  measures: PropertyMeasures;
  notes: PropertyNote[];
  alerts: string[];
};

/** Fiche entrante : notes et alertes absentes signifient « ne pas les remplacer ». */
export type PropertyMemoryInput = Omit<PropertyMemory, "id" | "notes" | "alerts"> & {
  id?: string;
  notes?: PropertyNote[];
  alerts?: string[];
};

/** Minuscules, bords rognés, suites d'espaces réduites à une seule. */
export function addressKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}

function sheetId(memory: PropertyMemoryInput): string {
  const fromLabel = addressKey(memory.addressLabel);
  if (fromLabel) return fromLabel;
  return memory.id ? addressKey(memory.id) : "";
}

export function remember(list: readonly PropertyMemory[], memory: PropertyMemoryInput): PropertyMemory[] {
  const id = sheetId(memory);
  const index = list.findIndex((item) => item.id === id);
  const previous = index === -1 ? undefined : list[index];
  const next: PropertyMemory = {
    id,
    addressLabel: memory.addressLabel.trim(),
    measures: { ...memory.measures },
    notes: memory.notes !== undefined ? [...memory.notes] : [...(previous?.notes ?? [])],
    alerts: memory.alerts !== undefined ? [...memory.alerts] : [...(previous?.alerts ?? [])],
  };
  if (index === -1) return [...list, next];
  return list.map((item, i) => (i === index ? next : item));
}

export function addNote(
  list: readonly PropertyMemory[],
  id: string,
  text: string,
  at: string,
): PropertyMemory[] {
  const trimmed = text.trim();
  if (!trimmed) return list;
  const key = addressKey(id);
  return list.map((item) =>
    item.id === key ? { ...item, notes: [...item.notes, { at, text: trimmed }] } : item,
  );
}
