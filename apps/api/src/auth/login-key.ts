// Students log in with their full name, staff with their email. Both are stored as a
// normalized "login key" so that letter case and extra spaces do not matter:
// "  СЕЙІТОВА  Айгерім Нұрланқызы " → "сейітова айгерім нұрланқызы".

export const LOGIN_MAX_LENGTH = 200;

export function normalizeLoginKey(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase().replace(/ё/gu, "е");
}
