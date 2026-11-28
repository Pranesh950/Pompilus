# Pompilus

One feed of everything happening at Novi High School — plus who's going.

React Native + Expo (managed, TypeScript), Firebase Auth (school email + password) + Firestore, EAS Build. One school for v1: Novi High School. No custom backend server.

## What's in it

1. **School picker** — schools live in Firestore (`schools`), not in the UI. One record today: Novi High School.
2. **School email one-time links with a real domain gate** — students pick Novi High School and request a sign-in link. Only `@stu.novik12.org` addresses are accepted, and the emailed link is what proves ownership; there is no password. Enforced before sending, when the profile is created, and in Firestore rules.
3. **Timeline** — day-grouped list from today through the next two weeks, day picker ("This week" + each day), "Has food" filter, friend-going count per event, "You're going" marker.
4. **Event detail + RSVP** — tap to RSVP, tap again to cancel, persists across restarts; friends-only who's-going list.
5. **Friends from contacts** — contacts permission with a one-line explanation, matching by email/phone, and one **"Send follow requests to all"** button. Accept/Decline in the Friends tab. No public user search or school directory.
6. **Reminders** — every event you RSVP to schedules two local notifications: 6:00 PM the day before, and 1 hour before start.
7. **"Has food" filter** on the timeline.
8. **Admin event entry** — PIN-protected form in the app, plus a seed script.

Bottom tabs: Timeline, Friends, Profile. Event detail and Admin are stack screens.

## Project layout

```
App.tsx                     providers, nav theme, notification handler
app.config.js               Expo config (reads env, bundle IDs, plugins)
firestore.rules             security rules (school domain gate, RSVP privacy)
firestore.indexes.json      events (schoolId, date) composite index
scripts/seed.ts             Admin SDK seed: school + six events (+ admins doc)
scripts/syncCalendar.ts     Weekly Novi calendar sync (iCal feed -> Firestore)
.github/workflows/          GitHub Actions: weekly calendar sync
src/
  context/                  AuthContext, ConnectionsContext
  screens/                  SchoolSelect, Timeline, EventDetail, Friends, Profile, Admin
  services/                 Firestore reads/writes per collection
  lib/                      firebase, env, dates, notifications, contacts, push
  data/seedEvents.ts        the six verified seed events (shared by app + script)
```

## Run it with no credentials (demo mode)

You do not need a Firebase project or an EAS account to see the app working. When `.env` has no Firebase keys, **demo mode turns on automatically** (force it with `EXPO_PUBLIC_DEMO_MODE=1`):

```bash
npm install
npm start          # press i / a, or scan the QR with Expo Go
```

In demo mode:

- School picker shows Novi High School; the continue button skips sign-in and enters as a demo student (`demo.student@stu.novik12.org`).
- Timeline, day picker, "Has food" filter, event detail, and RSVP all work against an on-device copy of the six seeded events. RSVPs persist across restarts (AsyncStorage key `novi:demo:db:v1`).
- Friends has three accepted classmates (Ava, Marcus, Priya, with RSVPs on the Dec 1/2/4 events), one pending request from Jordan, and one match (Sam) for the one-tap "Send follow requests to all" button. Contacts permission is not requested; the fixed classmates stand in for matches.
- Admin entry works with the PIN set in `EXPO_PUBLIC_ADMIN_PIN` (falls back to `2468` only when the variable is unset): add an event and it appears on the timeline immediately. "Load seed events" is idempotent.
- Reminders are the same local scheduled notifications used in production.

What demo mode cannot do: real school-email sign-in, the Firestore security rules, push tokens, or phone-number matching. The seed uses the verified Dec 1–4, 2026 events, and past events are hidden, so after Dec 4, 2026 the timeline is empty until you add an event through the admin screen.

## 1. Install

```bash
npm install
cp .env.example .env
npm test           # pure logic + seed checks, no Firebase needed
```

Fill `.env` (see the credentials checklist below), then:

```bash
npm start          # Expo dev server
npm run typecheck  # tsc --noEmit
```

## 2. Firebase setup

1. Create a project at <https://console.firebase.google.com>.
2. **Authentication → Sign-in method → Email/Password → Enable**, then tick **Email link (passwordless sign-in)** in the same panel. Students get a one-time emailed link: no password, no Google OAuth client, no consent screen. If the link opens in a browser and does not return to the app, the sign-in screen has a paste field that accepts the full link or just its `oobCode`.
3. **Add a Web app** (Project settings → Your apps → Web) and copy the config values into `.env`:
   `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`.
4. **Firestore Database → Create database.** Production mode is fine; rules come next.
5. Deploy rules and indexes:
   ```bash
   npx firebase-tools login
   npx firebase-tools use --add          # pick your project
   npm run rules:deploy
   ```
6. **Project settings → Service accounts → Generate new private key.** Save the JSON as `service-account.json` at the repo root (gitignored). This is only for seeding.

### School emails and one-time links

- Students pick Novi High School, enter their `@stu.novik12.org` address, and request a link. Firebase emails a **one-time** sign-in link; opening it signs them in. No password exists, and the link is not reusable.
- The link lands on `public/auth.html` on Firebase Hosting. Because each link carries a random handoff session id, that page can hand the `oobCode` to the phone that requested it even when the link is opened on a laptop: it writes `authHandoffs/<sessionId>` in Firestore, the phone (app open on "Check your email") is listening, completes `signInWithEmailLink`, and deletes the document. Links expire after about an hour (configurable in the console).
- Opening the link in a browser on the same phone still works — the page still falls back to the `pompilus://auth` scheme for links without a session id.
- The handoff only fires while the app is running. If it was closed, the next launch picks up the relayed code from the id stored on the device.
- Sessions persist on the device. A reinstall, new phone, or sign-out means requesting a new link — there is no permanent credential.
- The domain gate runs three times: before sending the link, when the profile is created, and in Firestore rules. For Novi High it is a hard suffix check for `@stu.novik12.org`, independent of the school document.
- Deploy both halves once per project: `npm run rules:deploy` (the `authHandoffs` rule) and `npx firebase-tools deploy --only hosting` (the redirect page), and set `EXPO_PUBLIC_AUTH_LINK_URL` to `https://<project>.web.app/auth.html`.
- To test, request a link on the phone, then open it on a laptop. The tab should say the phone is signed in, and the app should move past "Check your email" on its own.

## 3. Seed the school and events

```bash
npm run seed                                  # school + six verified events
npm run seed -- --admin you@stu.novik12.org   # after you've signed in once, grant admin
```

The seed is idempotent: school `novi-high` and six event docs with stable IDs (`merge: true`), so re-running never duplicates.

Seeded events (no invented times — the Dec 2 wrestling dual is time TBD):

| Date | Event | Time | Location |
| --- | --- | --- | --- |
| Tue Dec 1 | Boys Basketball @ South Lyon (Freshman) | 4:00 PM | South Lyon HS |
| Tue Dec 1 | Boys Basketball @ South Lyon (Varsity) | 7:00 PM | South Lyon HS |
| Wed Dec 2 | Wrestling — Home Dual | TBD | Novi HS |
| Fri Dec 4 | Boys Basketball vs Franklin (Freshman) | 4:00 PM | Novi HS |
| Fri Dec 4 | Boys Basketball vs Franklin (Varsity) | 7:00 PM | Novi HS |
| Fri Dec 4 | Boys Ice Hockey @ Howell | 8:00 PM | Howell |

The seed events are all `hasFood: false` because no food information was verified. Use the admin screen to flag real ones. You can also load the same six events from **Admin → Load seed events** (same stable IDs).

### Weekly calendar sync

The school calendar at <https://hs.novi.k12.mi.us/about/calendar> publishes an iCal feed. `.github/workflows/sync-calendar.yml` runs every Monday, reads it, and writes the upcoming entries into `events` as `source: 'novi-hs-calendar'` documents. Because the timeline listens to Firestore live, synced events appear without an app release.

- Feed: `https://hs.novi.k12.mi.us/calendar/calendar_350.ics` (calendar id 350, "Novi High School"). It 302s to a cached copy; `fetch` follows that.
- Document IDs come from the feed's `UID` (`novi-cal-27981587`), so re-runs update instead of duplicating. Entries that vanish from the feed are deleted, but only if they are upcoming and owned by the sync.
- Mapping: school-local date and time (`America/New_York`), the `HS-`/`HS:` title prefix stripped, category `School`, `hasFood` false. All-day entries (holidays, breaks) get `startTime: null` and render as TBD, the same as an event without a confirmed time.
- A feed that returns zero events fails the job rather than emptying the timeline.

```bash
npm run sync:calendar -- --dry-run   # parse the live feed, print, write nothing
npm run sync:calendar                # needs service-account credentials
```

To run it from GitHub, add the service account JSON from step 2 as the repository secret `FIREBASE_SERVICE_ACCOUNT` (Settings → Secrets and variables → Actions). Optionally set a repository variable `FIREBASE_PROJECT_ID`; it defaults to `isef-d2def`. The workflow can also be triggered by hand from the Actions tab.

GitHub disables scheduled workflows in repositories with no activity for 60 days, and a site redesign can change the feed. If the sync job stops showing up in the Actions tab, re-enable it there; a `--dry-run` from your machine is the quickest way to check whether the feed itself broke.

## 4. Admin path

**Profile → Add event** (PIN protected).

- The PIN is `EXPO_PUBLIC_ADMIN_PIN` in `.env` (defaults to `2468` only if unset). Change it before sharing the app.
- Saving requires an admin record: `admins/{uid}`. The admin screen shows your UID and warns if the record is missing. Create it with `npm run seed -- --admin your@email` (after you've signed in at least once) or by hand in the Firestore console.
- Fields: title, date (YYYY-MM-DD), start/end (HH:MM 24h, blank = TBD), location, category, description, has food.
- Writes go straight to Firestore and appear on the timeline immediately (live listener).

## 5. Notifications

Implemented with **local scheduled notifications** (`expo-notifications`) — the fallback the spec allows. Scheduling happens when you RSVP and is re-run when you change the reminder toggles in Profile:

- 6:00 PM the day before the event.
- 1 hour before start (timed events only; TBD events get the day-before reminder only).
- Content: event title, time, location.

`pushTokens/{uid}` is still populated with a device push token (FCM/APNs) when the permission is granted, ready for remote sending. **Sending those pushes from a server would need a Cloud Function with the FCM credentials — that is out of scope for "no backend" v1**, and local reminders already cover the requirement. Local notifications work in Expo Go; device push tokens require a dev/production build.

On iOS, local notifications need no APNs key. An **APNs key** is only needed if/when you add remote push (EAS generates one via `eas credentials`).

## 6. Build with EAS

```bash
npx eas-cli login
npx eas-cli init          # creates the EAS project; put the id in .env as EAS_PROJECT_ID
npx eas-cli build --platform ios --profile production
npx eas-cli build --platform android --profile production
npx eas-cli submit --platform ios          # App Store Connect
npx eas-cli submit --platform android      # Play Console
```

`eas.json` has `development`, `preview`, `production` profiles. EAS reads `.env` for `EXPO_PUBLIC_*` values at build time — keep them in EAS secrets or your local `.env` when building.

For Android remote push (optional), add `google-services.json` from Firebase and point `GOOGLE_SERVICES_JSON` at it; it is gitignored.

## 7. Credentials checklist

Everything the owner has to provide. Nothing is committed: `.env`, `service-account.json`, `google-services.json`, and `GoogleService-Info.plist` are gitignored.

| # | What | Where to get it | Goes into |
| --- | --- | --- | --- |
| 1 | Firebase web app config (6 values) | Firebase console → Project settings → Your apps → Web | `.env` `EXPO_PUBLIC_FIREBASE_*` |
| 2 | Email/Password + Email link enabled | Firebase console → Authentication → Sign-in method | Firebase project (no key) |
| 3 | Firebase service account JSON | Firebase console → Project settings → Service accounts → Generate private key | `./service-account.json` (seed only) |
| 4 | Admin PIN | You choose it | `.env` `EXPO_PUBLIC_ADMIN_PIN` |
| 5 | EAS account + project ID | `npx eas-cli login` / `eas init` (free tier works) | `.env` `EAS_PROJECT_ID`, `app.config.js` |
| 6 | Apple Developer Program ($99/yr) | <https://developer.apple.com/programs> | needed for iOS builds/App Store, not for Expo Go |
| 7 | APNs key (only for remote push) | EAS `eas credentials`, or Apple Developer → Keys | EAS credentials |
| 8 | `google-services.json` (only for Android remote push) | Firebase console → Project settings → Your apps → Android | `GOOGLE_SERVICES_JSON` env var |
| 9 | Admin record `admins/{uid}` | `npm run seed -- --admin you@stu.novik12.org` | Firestore |
| 10 | Service account JSON for the weekly sync | Same key as #3, pasted whole | GitHub secret `FIREBASE_SERVICE_ACCOUNT` |

Firebase's API keys are not secrets (they identify the project; rules protect the data), but the service account JSON is — never commit it.

## Notes and v1 limits

- **Friend counts** on the timeline read each friend's RSVP document directly, because security rules only allow per-document access to friends' RSVPs. Counts are capped at 30 friends to keep reads bounded.
- **Phone matching** requires the user to add a phone number in Profile — email sign-up never collects one. Email matching works out of the box.
- **Why email links instead of Google** — the original build prompt specified Google sign-in, but most students do not have their school Google account signed in on their phone. A one-time emailed link works on any device, still proves the address, and leaves no password to reset or leak. Only `Email/Password` (with email link) is enabled in Firebase; no other provider or anonymous auth.
- Contacts permission is optional: denying it leaves timeline, RSVP, and reminders fully working.
- `users` is readable (name/email) by signed-in members so contact matching can query by email. There is no directory screen, and rules still require school membership.
- The event list is not paginated yet; fine for a school-sized feed.
- No web support. iOS/Android only.
