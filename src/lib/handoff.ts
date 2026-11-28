import * as Crypto from 'expo-crypto';

/**
 * Firestore collection the hosted sign-in page writes to when a one-time link
 * is opened on a different device than the one that requested it. The document
 * id is the random session id carried in the link; it is deleted after use.
 */
export const HANDOFF_COLLECTION = 'authHandoffs';

/**
 * Random 128-bit id that ties one emailed link to the phone that asked for it.
 * It never leaves the phone except inside the link the student clicks.
 */
export function createHandoffId(): string {
  return Crypto.randomUUID();
}
