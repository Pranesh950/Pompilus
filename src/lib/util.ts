export function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Digits only, with a leading US country code stripped: used for contact matching. */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
  return digits;
}

/** "ava.chen@stu.novik12.org" -> "Ava Chen" — used when email sign-in has no Google name. */
export function displayNameFromEmail(email: string): string {
  const local = normalizeEmail(email).split('@')[0] ?? '';
  const words = local.split(/[._-]+/).filter(Boolean);
  if (words.length === 0) return 'Novi student';
  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const NOVI_SCHOOL_ID = 'novi-high';
export const NOVI_DOMAIN = 'stu.novik12.org';

/**
 * Hard domain gate. Novi High only accepts addresses ending in
 * @stu.novik12.org, regardless of what the school document says; any other
 * school falls back to its own `domain` field.
 */
export function isSchoolEmail(email: string, school: { id: string; domain: string }): boolean {
  const normalized = normalizeEmail(email);
  const at = normalized.lastIndexOf('@');
  if (at <= 0) return false;

  if (school.id === NOVI_SCHOOL_ID) {
    return normalized.endsWith(`@${NOVI_DOMAIN}`);
  }

  return emailMatchesDomain(normalized, school.domain);
}

export function emailMatchesDomain(email: string, domain: string): boolean {
  const normalizedEmail = normalizeEmail(email);
  const normalizedDomain = domain.trim().toLowerCase().replace(/^@/, '');
  if (!normalizedEmail.includes('@') || !normalizedDomain) return false;
  return normalizedEmail.split('@')[1] === normalizedDomain;
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    // Firebase prefixes its messages with "Firebase: Error (auth/...)."
    return error.message.replace(/^Firebase:\s*/, '').replace(/\s*\(auth\/[^)]+\)\.?$/, '');
  }
  return fallback;
}
