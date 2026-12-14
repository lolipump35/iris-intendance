export function isEmail(value: string): boolean {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(value.trim());
}

/** 01 à 05, 06, 07, 09, ou +33 suivi des 9 chiffres. Les 08 et les numéros trop courts sont refusés. */
export function isFrenchPhone(value: string): boolean {
  const compact = value.replace(/[\s.\-()]/g, "");
  return /^(?:0[1-79]\d{8}|\+33[1-79]\d{8})$/.test(compact);
}

export function isPostalCode(value: string): boolean {
  return /^\d{5}$/.test(value.trim());
}

export interface PasswordStrength {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  special: boolean;
  score: number;
  label: "Faible" | "Moyen" | "Fort" | "Très fort";
  ok: boolean;
}

export function passwordStrength(password: string): PasswordStrength {
  const length = password.length >= 8;
  const upper = /[A-Z]/.test(password);
  const lower = /[a-z]/.test(password);
  const digit = /\d/.test(password);
  const special = /[^A-Za-z0-9]/.test(password);
  const score = [length, upper, lower, digit, special].filter(Boolean).length;
  const label = score <= 2 ? "Faible" : score === 3 ? "Moyen" : score === 4 ? "Fort" : "Très fort";
  return { length, upper, lower, digit, special, score, label, ok: score === 5 };
}
