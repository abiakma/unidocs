// Students log in with "Surname_Name" (e.g. Сейітова_Айгерім), staff with their email.
// Both are stored as a normalized "login key" so that letter case, spaces and
// underscores do not matter: "  СЕЙІТОВА  Айгерім " and "сейітова_айгерім" are the same login.

export const LOGIN_MAX_LENGTH = 200;

export function normalizeLoginKey(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/ё/gu, "е")
    .replace(/[\s_]+/gu, "_");
}

// "Сейітова Айгерім Нұрланқызы" → "Сейітова_Айгерім" (surname and first name, no patronymic).
export function studentLoginName(fullName: string): string {
  const [surname, firstName] = fullName.normalize("NFC").trim().split(/\s+/u);
  if (!surname || !firstName) throw new Error(`Full name needs a surname and a first name: "${fullName}"`);
  return `${surname}_${firstName}`;
}
