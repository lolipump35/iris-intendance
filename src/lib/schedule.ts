export interface PassageSlot {
  title: string;
  when: string;
}

const months = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function shift(date: Date, days: number) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return next;
}

function dayLabel(date: Date) {
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Deux passages à partir de la date du devis.
 * Le premier est toujours rapproché (semaine suivante).
 * Le second vise le printemps (mars à fin juin). S'il est déjà dans cette fenêtre,
 * le second passe à l'automne. Après juin, le printemps retenu est celui de l'année suivante.
 */
export function annualSlots(today = new Date()): [PassageSlot, PassageSlot] {
  const start = shift(today, 7);
  const first: PassageSlot = {
    title: "Premier passage",
    when: `Dès que possible, dans la semaine du ${dayLabel(start)}`,
  };
  const month = today.getMonth();
  const year = today.getFullYear();
  if (month < 2) {
    return [first, { title: "Second passage", when: `Au printemps ${year}, entre mars et fin juin` }];
  }
  if (month <= 5) {
    return [first, { title: "Second passage", when: `À l'automne ${year}, entre septembre et fin novembre` }];
  }
  return [first, { title: "Second passage", when: `Au printemps ${year + 1}, entre mars et fin juin` }];
}
