# Glass Posture Coach

A local, visual reminder PWA for general wellness. Not medical advice.

Run with an existing Node.js installation; no dependency installation is needed:

- npm test — core, distribution, service-worker and UI simulation checks.
- npm run build — copy the public allowlist into dist/ and generate dist/demo.html.

Open dist/demo.html for an offline simulation. It starts at simulated noon with a five-minute interval. Advance 5 min fires the next reminder; Jump to 23:00 exercises quiet hours; Jump to 12:00 resumes daytime behaviour. START/PAUSE, RESET and the interval/quiet presets are interactive. Demo state is separate from normal local storage and does not request camera or microphone access.

Serve dist/ from any static sub-path to use the normal PWA and service worker. The build requires no network access. Normal settings and cue history use the existing posture-coach-v1 localStorage key. Pause suppresses cues; starting again begins a fresh interval.

Reminder delivery is visual while the page runs. Mobile browsers can suspend background timers; background notifications and real glasses integration have not been implemented or verified. M2 check-ins/streaks and M3 sensors remain outside this M1 review. PRD.md is the product reference; SOUL.md is absent.

Verification uses Node's test runner and a VM DOM harness. Phone layout is checked from CSS and viewport rules; visual rendering and hardware behaviour still need human testing.
