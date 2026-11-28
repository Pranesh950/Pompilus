/**
 * Accepts a pasted email link, the hosted redirect URL, an app-scheme link, or
 * a bare `oobCode`, and returns a URL that `signInWithEmailLink` can parse.
 * Returns null for empty input.
 */
export function normalizeEmailLink(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  const oobCode = value.match(/[?&#]oobCode=([^&#]+)/)?.[1];
  if (oobCode) return buildLink(decodeURIComponent(oobCode));

  // No URL scheme: treat the whole paste as the code from the link.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) return buildLink(value);

  return value;
}

function buildLink(code: string): string {
  return `pompilus://auth?mode=signIn&oobCode=${encodeURIComponent(code)}`;
}

/**
 * Adds the handoff session id to the hosted page URL. When the link is opened
 * on another device, that page writes the one-time code to Firestore under this
 * id so the phone that asked for the link can finish signing in.
 */
export function withHandoffParams(url: string, sessionId: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}sessionId=${encodeURIComponent(sessionId)}`;
}
