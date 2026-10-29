# PUBLISH-READINESS - Posture (glass-posture-coach)

Checked 2026-10-29 by file inspection, plus `npm test` and `node --check` (no install, no download, nothing published or submitted). Stage on disk: V1 (status.json, 2026-10-07).

**Target marketplace:** GlassApps catalogue (human account and submission, needs a public listing URL) plus adding the HUD URL in Ray-Ban Display Developer Mode (human, on the headset). Meta's own store does not exist yet (GLASS/SHIP.md). Apple App Store and Google Play are not targets for these folders.

## Test evidence (run 2026-10-29)
- `npm test`: 26 tests, 26 pass.
- `node --check` on app.js, ui.js, build.js, sw.js and tests: pass.

## Present
- Web HUD: `index.html`, `app.js`, `ui.js`, `styles.css`, `sw.js`, `manifest.json`, icons, `dist/` build (dist/demo.html only)
- Interval scheduler, ten written cue cards (sit tall, shoulder rolls, 20-20-20 eye break and similar), quiet-hours presets
- Store art, `STORE-LISTING.md` draft, `listing.html`, PRD.md, ISSUES.md, AGENTS.md
- Own git repo (origin AV-LAB-01/glass-posture-coach, private)

## Missing
- `privacy-policy.html` and `terms.html`
- Locales (English only)
- Audio cues (V1 is silent and visual only, per ISSUES.md)
- Any posture sensing: there is no camera or sensor code, the cards run on a timer
- Public listing URL: the AV-LAB-01 repos are private and GitHub Pages is off (SHIP.md); the live copy is on av-linux, tailnet and LAN only
- Live support contact (STORE-LISTING says a human must set it)
- GlassApps account and submission (human only)
- Device test on Ray-Ban Display and screenshots captured from the real device

## Flags (listing or draft claims against the code)
- The name 'Posture' and the category suggest detection. The app only shows timed written reminders; the listing's 'Interval cues, not a clinic' is accurate, so keep that wording and avoid 'detects' or 'corrects'.
- Reminders fire only while the page runs; mobile browsers may suspend timers (GLASS-LOOP-STATUS).
- Notes name FitXR mobility as a rival; that is a different product class, so do not use it in marketing comparisons.

## Single next human step
Write the privacy page and test on the Ray-Ban Display; decide whether the product stays a reminder or gains sensing.
