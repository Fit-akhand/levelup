# Level Up: roadmap to production

Written 22 December 2026, from a read of the code at commit `9ba8060`.

**Goal:** the best app for someone who has never trained before. It plans, teaches, watches how the
workout went, and adjusts. We do not try to beat MyFitnessPal on database size.

## Where we are

Working: 132 exercises, rule-based workout plans, workout player, XP/levels/streaks, 7-day Indian meal
plans (40 foods, 61 meals), teen safety rules, 75 passing tests. Payments are built but switched off.

Main gaps found in the code:

| Gap | Why it matters |
|---|---|
| The player saves only "day finished, sets done, XP". No weight or reps. | The plan cannot react to the user, and there is no strength progress to show. |
| Everything lives in one browser's localStorage. | Clearing the browser or changing phone loses all progress. |
| Meals can be planned but not logged. | Food logging is the core of MyFitnessPal and Healthify. |
| No body-weight log (it was in the original spec). | Users cannot see results. |
| No reminders, offline mode or install. | People forget the app, and gyms have poor signal. |
| ~~63 of 132 exercises have no demo.~~ Done: all 132 have one. | Beginners need to see the movement. |
| No AI anywhere yet. | Plans come from fixed rules. |
| No privacy policy, terms, error monitoring, CI or rate limits. | Needed before real users. |

## Phase 1: a coach that adapts (no accounts, no running cost)

- [x] Log weight and reps for every set, showing last time's numbers
- [x] "Too easy / right / too hard" after each exercise, which changes the next session
- [x] Swap an exercise (no equipment, pain, dislike)
- [x] Exercises stay the same for 4 weeks (they changed weekly, so nobody could progress)
- [x] Workout history, personal records, strength and body-weight charts
- [x] Record repeated workouts in history (today they are not saved)
- [x] Installable offline web app, screen stays awake, sound at the end of rest
- [ ] Remaining demos, starting with the exercises beginners get most
- [x] Home page wording: "for beginners", not "ages 15 to 20"
- [ ] Trainer review of the coaching rules in `src/lib/training.ts` (they are draft numbers)

Done when: a user can train for 4 weeks and see the plan change because of what they logged.

## Phase 2: safe to launch

- [x] Accounts stage 1: sign-in, backup and sync on the website, switched off until launch (see `ACCOUNTS.md`)
- [ ] Accounts in the phone apps; hosted database
- [ ] Export my data, delete my account
- [ ] Privacy policy, terms, health disclaimer, age and consent flow
- [ ] Error monitoring, rate limits, security headers, backups
- [x] CI that runs types, lint, tests and builds on every push
- [ ] Browser tests of the main flow
- [ ] Update dependencies flagged by `npm audit` (development tools only; production has 0)
- [ ] Accessibility pass and tests on real low-cost Android phones
- [ ] **Certified trainer and dietitian review all content** (start early: it takes other people's time)

Done when: 20 to 50 beginners have used a private beta for a few weeks.

## Phase 3: food logging

- [ ] Food diary with search, recent foods, favourites and one-tap "I ate the planned meal"
- [ ] Much larger Indian food database with katori, roti and glass portions, from a licensed source
- [ ] Packaged food by barcode
- [ ] Water log; teens log food groups and habits, never calories

## Phase 4: AI coach

Rules keep control of sets, calories and safety limits. AI explains, understands and suggests. It cannot
override a safety rule, and the app still works if the AI is down.

- [ ] Log food by typing or speaking ("2 roti, dal, ek katori chawal"), matched to our database
- [ ] Weekly review: what went well, what changes next week and why
- [ ] Coach chat that knows the user's plan and history, in English, Hindi and Hinglish
- [ ] Meal photo logging, always with a step to correct it
- [ ] Later, adults only, on the device: form check with the camera
- [ ] Daily limits, a spending cap, and tests for pain, injury and eating-disorder messages

Adults first. AI for under-18s waits for legal and safety review.

## Phase 5: grow

- [x] Android and iPhone projects, with reminders (see `MOBILE.md`)
- [ ] Test on real phones and publish in both stores
- [ ] Health Connect and Apple Health
- [ ] Switch payments on (webhook, refunds, Razorpay live keys); check app-store billing rules first
- [ ] Friends and private challenges, without body comparisons

## Teens and Indian law

The DPDP rules' main duties are reported to apply from mid-May 2027. They include verifiable parental
consent before processing data of anyone under 18, and limits on tracking children. Safest start:
accounts and AI for 18+, while teens keep the current on-device mode. Confirm with a lawyer.
