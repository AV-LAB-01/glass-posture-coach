# AGENTS.md — glass-posture-coach

## 1. What it is
Interval posture/form-reminder PWA for general wellness (not medical advice):
scheduler fires short cue cards on an interval, with quiet hours and pause, plus
self-report check-ins planned for M2. Targets a phone-companion PWA first, with
BroadcastChannel `av-glass` hooks for the hub's av-protocol (notifications to
Even Realities / MentraOS later). Vanilla HTML/CSS/JS, 600x600 HUD, no accounts,
state in localStorage (`posture-coach-v1`). Currently M1 (milestone 1) complete.

## 2. Stack and layout
- Stack: vanilla HTML/CSS/JS PWA, zero npm dependencies, node:test. No frameworks.
- `index.html` — the app/HUD (keyboard: Space=PAUSE/START, Escape=RESET; interval +
  quiet-hour presets; BroadcastChannel `av-glass` ping/pong).
- `app.js` — scheduler/state core; `ui.js` — browser wiring (extracted from
  index.html round 1); `styles.css` — HUD + responsive phone layout.
- `build.js` (repo root, not scripts/) — copies an explicit file allowlist to
  `dist/` and generates `dist/demo.html` from index.html with a `data-demo`
  attribute (isolated manual-clock demo with its own storage).
- No `scripts/` folder, no `serve` script, no `demo.html` in the repo root (demo
  only exists after build). No `locales/` or `store-art/` yet at M1. `SOUL.md` is
  absent (unlike sibling apps) — `PRD.md` is the product reference.
- Docs/status: `PRD.md`, `status.json`, `GLASS-LOOP-STATUS.json`, `ISSUES.md`,
  `checklist.md`, `BUILD_LOG.md`.

## 3. Run, build, test
Verified on this machine:
- `npm test` — `node --test tests/*.test.js`, **26/26 pass** (verified 2026-10-28).
- `npm run build` — builds `dist/index.html` + `dist/demo.html` (verified 2026-10-28).
- Serve: **none found** — no serve script exists; serve `dist/` from any static
  file server (e.g. any sub-path host) if you need a browser round.
- Demo (after build): open `dist/demo.html` directly — starts at simulated noon,
  "Advance 5 min" fires the next reminder; "Jump to 23:00" exercises quiet hours.

## 4. Current state
- Works (M1): interval scheduler + cue cards + quiet hours + pause/reset, HUD,
  responsive layout + preset aria-pressed + keyboard focus, stored-state
  sanitisation, relative PWA paths, scoped cache, 26 node tests incl.
  corruption/blocked-storage/channel-failure regressions.
- Explicitly NOT implemented (per PRD/checklist): M2 check-ins/streaks/self-report
  log; M3 phone sensors and opt-in camera/mic (consent required when attempted);
  no TTS — reminders are silent/visual only for now; background delivery is not
  reliable on phones (timers suspended) and no glasses integration is wired.
- `store-art/` folder exists but checklist marks store-art/store listing as open.
- Git: yes — branch `main`, origin `git@github.com:AV-LAB-01/glass-posture-coach.git`,
  clean except untracked `source-of-truth.htm`.

## 5. Next 3 steps
1. Serve `dist/` and click through `demo.html` in a real phone browser (everything
   so far is VM-DOM-verified only) — confirm layout/keyboard/presets feel right.
2. Start M2 per `checklist.md`: self-report check-in (post-cue two-button log) +
   streak counter persisted to `posture-coach-v1`, smallest first, with one
   node:test for the streak logic.
3. Only after M2: point check-in content through the usual new-content pipeline
   (hub content rules) — keep cue copy in `content/`-style data files, not
   hardcoded strings.

## 6. Human-only
- Device test with a real phone/any glasses notification channel; visual review.
- Any privacy review before camera/mic sensor work (PRD requires it).
- Store/developer accounts, store listing submission, any publishing/deploy.
M2/M3 exist to fill `checklist.md` gaps; nothing is published anywhere today.

## 7. Rules
Code changes follow `D:\AV-HUB\HUB-DASHBOARD\HUB-OPS\fleet\rules\PONYTAIL.md`; hub
rules live in `D:\AV-HUB\HUB-DASHBOARD\HUB-VRXR\GLASS\AGENTS.md`. Wellness-only
wording (never health/medical claims). No publishing, store submit, payments or
account creation without a human yes. Secrets never staged or committed. Log
changes in `BUILD_LOG.md` / `JOURNAL.md`.
