i # Novi Events — v1 Build Prompt (one-shot)

Build this app. Do not ask clarifying questions. If a detail is not specified here, pick the simplest working option and keep going. Deliver a working app, not a plan.

## What you're building

**Novi Events** — one feed of everything happening at Novi High School (Novi, Michigan), plus who's going. Students open it, see today and this week, RSVP to events, and see which of their friends are going. That is the whole product.

One school only: Novi High School. ~2,141 students. Working title "Novi Events" (rename later is just a string change).

## Stack

- **React Native + Expo** (managed workflow, TypeScript). One codebase, iOS + Android.
- **Firebase**: Authentication (Google sign-in), Firestore (data), Cloud Messaging (push notifications). No custom backend server.
- **EAS Build** for builds. No other backend services.

## v1 features — build exactly these, nothing else

1. **School selection — just Novi for now.** On first launch, the user picks their school from a list. For v1 the list has exactly one school: Novi High School. Structure it so schools are data, not hardcoded UI — a `schools` collection in Firestore, and every user and event carries a `schoolId`. Adding a second school later means adding one record, not a rebuild. The selected school gates everything: the timeline only shows that school's events, and the email domain check (feature 2) uses that school's domain.

2. **School email verification — real, enforced.** Google sign-in only. The user's email domain must match the selected school's domain (`@stu.novik12.org` for Novi). Enforce this check, not just in the UI but in the auth flow — a user whose domain does not match cannot create an account or see any data. Display name is the user's real name from their Google account. No email/password, no other providers, no anonymous auth. If the domain check fails, show a clear error and do not let them in. This verification must be real, not cosmetic — the app's trust depends on it.

3. **Timeline view — the home screen.** A per-day timeline of events: today at the top, scrollable through the week. Each event row shows: title, time, location, category tag (Sports / School / Club), a "has food" badge when applicable, and the count of friends going. Tapping an event opens its detail screen. A "This week" view and a day picker. Events are sorted by time within each day.

4. **Event detail + RSVP.** Event detail shows title, date/time, location, category, description, and a "who's going" list (friends who RSVP'd, with names). One big RSVP button: tap to RSVP, tap again to cancel. RSVP state persists per user per event. Only friends' RSVPs are visible to each other (see friends below) — there is no public directory of all users.

5. **Friends from contacts — one-tap bulk follow requests.** On first launch after sign-in, ask for contacts permission and explain why in one sentence ("find your friends who are already on the app"). Match contacts by phone number and email against registered users. Show a single screen listing matched contacts with one button: "Send follow requests to all" — one tap sends requests to every matched contact at once, not one by one. A follow request must be accepted before two users see each other's RSVPs. Pending requests show in a Friends screen with Accept / Decline. No public user search, no suggested strangers, no school-wide directory. If contacts permission is denied, the app still works fully (timeline + RSVP + notifications), just without the friend layer.

6. **Notifications — day before + one hour before.** For every event the user RSVP'd to, schedule two push notifications: one the day before at 6:00 PM local, one 1 hour before the event starts. Notification text: event title, time, location. Use Firebase Cloud Messaging. If push setup blocks progress, fall back to local scheduled notifications (expo-notifications) so the feature still ships, and note it in the README.

7. **"Has food" filter.** A toggle on the timeline: "Has food" — filters to events flagged as serving food. Events have a boolean `hasFood` field. The admin (event entry) sets it.

8. **Admin event entry (manual curation).** Events are entered manually for v1 — no scraping, no automation. Build a simple admin path: a password-protected screen in the app (hardcode a single admin PIN the owner sets in config) OR a simple Firestore-backed admin form. Either is fine — pick the faster one. Fields: title, date, start time, end time, location, category (Sports / School / Club), description, hasFood (boolean). The owner will provide data source details to the coding agent separately — do not invent data sources; manual entry is the mechanism for v1.

## Data model (Firestore)

- `schools/{schoolId}`: name ("Novi High School"), domain ("stu.novik12.org"), city, createdAt. Seed with one record: Novi High School.
- `users/{uid}`: displayName, email, photoURL (from Google), schoolId, createdAt.
- `events/{eventId}`: schoolId, title, date (YYYY-MM-DD), startTime, endTime, location, category, description, hasFood (boolean), createdBy, createdAt.
- `rsvps/{eventId}_{uid}`: eventId, userId, createdAt. (Or a subcollection under events — pick one, be consistent.)
- `follows/{fromUid}_{toUid}`: fromUid, toUid, status ("pending" | "accepted" | "declined"), createdAt.
- `pushTokens/{uid}`: fcmToken, platform, updatedAt.

Security rules: a user can read events; a user can read/write only their own RSVPs; a user can read follows where they are fromUid or toUid; a user can only see another user's RSVP if there is an accepted follow in either direction. Keep rules simple but enforce these.

## Screens

1. **School selection + sign-in** — pick your school (only Novi High School for v1), then Google sign-in with school-domain verification, one-line explanation of the app.
2. **Timeline (home)** — per-day list, day picker, "Has food" toggle, event rows with friend-going count.
3. **Event detail** — full info, who's-going (friends only), RSVP button.
4. **Friends** — matched contacts + bulk send button, pending requests (Accept/Decline), accepted friends list.
5. **Profile / Settings** — name, email, notification preferences (on/off for the two reminders), sign out.

Bottom tab bar: Timeline, Friends, Profile. Keep navigation simple (React Navigation).

## Seed data — enter these real events on first run

Seed the Firestore `events` collection with these verified Nov 30–Dec 6, 2026 events so the timeline is not empty:

- Tue Dec 1, 2026 — Boys Basketball @ South Lyon, Freshman 4:00 PM, Novi High School away (South Lyon High School). Category: Sports.
- Tue Dec 1, 2026 — Boys Basketball @ South Lyon, Varsity 7:00 PM, South Lyon High School. Category: Sports.
- Wed Dec 2, 2026 — Wrestling, Home Dual, home, Novi High School. Time TBD — do NOT seed a time. Source: Novi HS Wrestling (@novihs_wrestling) 2026 schedule, posted Oct 16, 2026, lists Dec 2 as a Home Dual with times TBD. Add the time manually once confirmed on the official Novi Athletics schedule. Category: Sports.
- Fri Dec 4, 2026 — Boys Basketball vs Franklin, Freshman 4:00 PM, home, Novi High School. Category: Sports.
- Fri Dec 4, 2026 — Boys Basketball vs Franklin, Varsity 7:00 PM, home, Novi High School. Category: Sports.
- Fri Dec 4, 2026 — Boys Ice Hockey @ Howell, Varsity 8:00 PM, Howell. Category: Sports. Source: MaxPreps Novi ice hockey schedule, verified Nov 26, 2026.

Write a seed script (or a one-time admin action) that inserts these. Do not hardcode them into the UI — they live in Firestore like any other event.

## Design

- Clean, fast, mobile-first. White background, dark text, one accent color (pick a strong school-spirit blue or orange and use it consistently for the RSVP button, active tabs, and the "has food" badge).
- Event rows: generous touch targets, time on the left, title + location in the middle, friend count on the right.
- No decorative animation, no onboarding carousel, no tutorial screens. The app opens straight to the timeline after sign-in.
- Loading states and empty states for every list ("No events today", "No friends yet — send follow requests").

## What NOT to build

- No photos after events. No photo upload, no feed, no comments.
- No organizer claiming or posting. No club accounts.
- No ticket sales, no payments, no boosts, no sponsors, no school subscription.
- No class features (tests, assignments, Q&A).
- No in-app chat or messaging.
- No scraping or automation. Manual event entry only for v1. (The owner will provide data source details to the coding agent separately — do not invent data sources.)
- No web version. Mobile app only.

## Build order

1. Expo project + Firebase setup (Auth, Firestore, FCM) + navigation skeleton.
2. School selection + school email verification (Google sign-in + domain gate).
3. Timeline + event detail + seed data + admin event entry.
4. RSVP + who's-going (friends only).
5. Friends from contacts (permission, matching, one-tap bulk send, accept/decline).
6. Notifications (day-before + 1-hour-before).
7. "Has food" filter + polish + README.

## Acceptance criteria — the build is done when all of these are true

- First launch shows a school picker with exactly one school: Novi High School. The selected school gates the timeline and the email domain check.
- A Novi student can sign in with their school Google account (@stu.novik12.org); a Google account from any other domain is rejected and cannot see any data.
- The timeline shows the 5 timed seeded Dec 1–4 events on the correct days with correct times, plus the Dec 2 home wrestling dual listed with time TBD (no invented time).
- RSVP toggles on/off and persists after app restart; the friend count on the event row updates.
- Two users who have accepted each other's follow requests see each other's RSVPs on an event; a stranger sees no names.
- The bulk follow-request button sends requests to all matched contacts in one tap.
- An RSVP'd event produces a notification the day before at 6:00 PM and 1 hour before start (push, or local scheduled notification if push is blocked).
- The "Has food" toggle filters the timeline correctly.
- The owner can add a new event through the admin path and it appears on the timeline immediately.
- The app builds with EAS for both iOS and Android without errors.

## README

Write a short README at the repo root: how to install, the Firebase setup steps, how to run locally, how to build with EAS, how to seed the events, and the admin PIN / admin path. List every key, token, and account the owner needs to provide (Firebase config, EAS account, Apple Developer account, APNs key) — do not commit any secrets to the repo; use `.env` and `app.config.js` / `eas.json` for config, and `.gitignore` the secrets.
