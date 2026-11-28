/**
 * Seeds Pompilus.
 *
 *   npm run seed                                   # school + six events
 *   npm run seed -- --admin you@stu.novik12.org    # also grant admin access
 *
 * Auth: set GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json, or
 * drop a service-account.json file at the repo root (gitignored).
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { SEED_EVENTS, SEED_SCHOOL } from '../src/data/seedEvents';

function initAdmin() {
  if (getApps().length > 0) return;

  const credentialsPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ?? resolve(process.cwd(), 'service-account.json');

  if (existsSync(credentialsPath)) {
    const serviceAccount = JSON.parse(readFileSync(credentialsPath, 'utf8'));
    initializeApp({ credential: cert(serviceAccount) });
    console.log(`Using service account: ${credentialsPath}`);
    return;
  }

  initializeApp();
  console.log('Using application default credentials.');
}

async function main() {
  initAdmin();
  const db = getFirestore();

  await db
    .collection('schools')
    .doc(SEED_SCHOOL.id)
    .set(
      {
        name: SEED_SCHOOL.name,
        domain: SEED_SCHOOL.domain,
        city: SEED_SCHOOL.city,
        createdAt: new Date().toISOString(),
      },
      { merge: true },
    );
  console.log(`School ready: ${SEED_SCHOOL.name} (${SEED_SCHOOL.id})`);

  const batch = db.batch();
  SEED_EVENTS.forEach((seedEvent) => {
    const { id, ...fields } = seedEvent;
    batch.set(
      db.collection('events').doc(id),
      {
        ...fields,
        schoolId: SEED_SCHOOL.id,
        createdBy: 'seed-script',
        createdAt: new Date().toISOString(),
      },
      { merge: true },
    );
  });
  await batch.commit();
  console.log(`Seeded ${SEED_EVENTS.length} events for ${SEED_SCHOOL.name}.`);

  const adminFlagIndex = process.argv.indexOf('--admin');
  const adminEmail = adminFlagIndex >= 0 ? process.argv[adminFlagIndex + 1] : undefined;

  if (adminEmail) {
    const snapshot = await db.collection('users').where('email', '==', adminEmail.toLowerCase()).get();
    if (snapshot.empty) {
      console.warn(
        `No user profile found for ${adminEmail}. Sign in to the app once, then run this again.`,
      );
    } else {
      for (const userDoc of snapshot.docs) {
        await db.collection('admins').doc(userDoc.id).set(
          { schoolId: SEED_SCHOOL.id, email: adminEmail.toLowerCase(), grantedAt: new Date().toISOString() },
          { merge: true },
        );
        console.log(`Granted admin access to ${adminEmail} (${userDoc.id}).`);
      }
    }
  }

  console.log('Done.');
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
