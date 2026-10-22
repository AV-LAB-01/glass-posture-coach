# glass-posture-coach — PRD

- **What:** Interval posture and form reminders with short cue cards and self-report check-ins; phone sensors later. Wellness, not medical.
- **Targets:** phone-companion PWA; Even Realities / MentraOS notifications.
- **Effort:** Low (timer + prompts).
- **Stack:** vanilla HTML/CSS/JS PWA, no build tools (same as the other glass apps); reuse WEARABLES `shared/av-protocol.js` via BroadcastChannel `av-glass`.
- **Privacy:** no accounts; state in localStorage; camera/mic only with explicit consent and on-device processing where possible; never store faces.
- **Milestones:** M1 interval scheduler + cue cards + quiet hours → M2 streaks + self-report log → M3 sensor experiments (opt-in) + store listing.
- **Source:** Muse research `../_research/GLASS-MARKET-2026-10.md` §4 (demand marked UNVERIFIED).
