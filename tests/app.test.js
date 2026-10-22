// Glass Posture Coach — pure-logic tests (node --test).
// Run from the app dir: node --test tests/app.test.js
const assert = require('assert');
const test = require('node:test');
const PC = require('../app.js');

test('module exports expected surface', () => {
  assert.ok(PC, 'PostureCoach module loaded');
  assert.ok(Array.isArray(PC.CUE_CARDS), 'CUE_CARDS array');
  assert.ok(PC.QUIET_PRESETS, 'quiet presets present');
  assert.strictEqual(typeof PC.createScheduler, 'function');
  assert.strictEqual(typeof PC.inQuietHours, 'function');
  assert.strictEqual(typeof PC.formatMinutes, 'function');
});

test('cue cards are non-empty posture guidance', () => {
  assert.ok(PC.CUE_CARDS.length >= 8);
  PC.CUE_CARDS.forEach(c => assert.strictEqual(typeof c, 'string'));
});

test('default interval is 30 minutes and clamps to a safe range', () => {
  assert.strictEqual(PC.DEFAULT_INTERVAL, 30);
  assert.strictEqual(PC.clampInterval(0), 5);
  assert.strictEqual(PC.clampInterval(-3), 5);
  assert.strictEqual(PC.clampInterval(NaN), 5);
  assert.strictEqual(PC.clampInterval(480), 120);
  assert.strictEqual(PC.clampInterval(20), 20);
});

test('formatMinutes formats minutes and hours', () => {
  assert.strictEqual(PC.formatMinutes(0), '0m');
  assert.strictEqual(PC.formatMinutes(7), '7m');
  assert.strictEqual(PC.formatMinutes(90), '1h 30m');
  assert.strictEqual(PC.formatMinutes(1440), '24h 00m');
});

test('inQuietHours handles overnight range (23:00-07:00)', () => {
  const q = PC.QUIET_PRESETS.night;
  assert.strictEqual(PC.inQuietHours(23 * 60, q), true);          // 23:00 start - inclusive
  assert.strictEqual(PC.inQuietHours(23 * 60 + 30, q), true);      // 23:30
  assert.strictEqual(PC.inQuietHours(7 * 60, q), false);           // 07:00 end - inclusive-off
  assert.strictEqual(PC.inQuietHours(6 * 60 + 59, q), true);       // 06:59
  assert.strictEqual(PC.inQuietHours(12 * 60, q), false);          // midday
  assert.strictEqual(PC.inQuietHours(7 * 60 + 1, q), false);       // 07:01
});

test('inQuietHours handles same-day range (09:00-10:00)', () => {
  const q = { start: 9 * 60, end: 10 * 60 };
  assert.strictEqual(PC.inQuietHours(9 * 60, q), true);           // 09:00 inclusive
  assert.strictEqual(PC.inQuietHours(9 * 60 + 30, q), true);       // 09:30
  assert.strictEqual(PC.inQuietHours(10 * 60, q), false);         // 10:00 end inclusive-off
  assert.strictEqual(PC.inQuietHours(10 * 60 + 1, q), false);      // 10:01
  assert.strictEqual(PC.inQuietHours(8 * 60, q), false);          // 08:00
});

test('inQuietHours returns false when quiet is off (start===end) and with no arg', () => {
  const q = PC.QUIET_PRESETS.none;
  assert.strictEqual(PC.inQuietHours(12 * 60, q), false);
  assert.strictEqual(PC.inQuietHours(0, q), false);
  assert.strictEqual(PC.inQuietHours(23 * 60, q), false);
  assert.strictEqual(PC.inQuietHours(12 * 60), false); // default quiet = off
});

test('scheduler initial state is idle with a previewed next cue', () => {
  const s = PC.createScheduler(30, 'night');
  assert.strictEqual(s.status, 'idle');
  assert.strictEqual(s.nextDue, 0);
  assert.strictEqual(s.lastCue, -1);
  assert.strictEqual(s.history.length, 0);
  assert.strictEqual(s.currentCue(), null);
  assert.strictEqual(s.nextCue(), PC.CUE_CARDS[0]);
});

test('scheduler fires a cue at the interval boundary (5-min floor)', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk); // 5 min = 300s, quiet off
  assert.strictEqual(s.interval, 5);
  s.start();
  assert.strictEqual(s.status, 'active');
  assert.strictEqual(s.nextDue, 300);

  clk.advance(150);
  let r = s.tick();
  assert.strictEqual(r.fired, false);
  assert.strictEqual(r.suppressed, false);
  assert.ok(Math.abs(r.remaining - 150) < 1e-6);
  assert.ok(Math.abs(r.fraction - 0.5) < 1e-9);

  clk.advance(150); // now 300 -> due
  r = s.tick();
  assert.strictEqual(r.fired, true);
  assert.strictEqual(r.cue, PC.CUE_CARDS[0]);
  assert.strictEqual(r.remaining, 0);
  assert.strictEqual(r.fraction, 1);
  assert.strictEqual(s.history.length, 1);
  assert.strictEqual(s.lastCue, 0);
  assert.strictEqual(s.nextDue, 600); // rescheduled
});

test('scheduler cycles cue cards and wraps around', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk);
  s.start();
  for (let i = 0; i < PC.CUE_CARDS.length; i++) {
    clk.advance(300);
    const r = s.tick();
    assert.strictEqual(r.fired, true);
    assert.strictEqual(r.cue, PC.CUE_CARDS[i % PC.CUE_CARDS.length]);
    assert.strictEqual(s.lastCue, i % PC.CUE_CARDS.length);
  }
  clk.advance(300); // one more fires cue 0 again (wrap)
  const r = s.tick();
  assert.strictEqual(r.cue, PC.CUE_CARDS[0]);
  assert.strictEqual(s.lastCue, 0);
});

test('scheduler suppresses cues during quiet hours and keeps due time', () => {
  const clk = PC.manualClock(0);
  // wall maps epoch-seconds -> minutes-of-day (1 epoch minute = 1 wall minute)
  const wall = (epochSec) => Math.floor((Number(epochSec) || 0) / 60) % 1440;
  const quietOverride = { start: 540, end: 600 }; // 09:00-10:00 same-day
  const s = PC.createScheduler(5, 'none', clk, wall);
  s.setQuiet('none');
  s.quiet = quietOverride;                 // inject same-day quiet window
  s.start();
  assert.strictEqual(s.nextDue, 300);

  // advance to 09:30 (wall minute 570 => quiet); still past due
  clk.advance(570 * 60);
  let r = s.tick();
  assert.strictEqual(r.fired, false);
  assert.strictEqual(r.suppressed, true);
  assert.strictEqual(r.quieted, true);
  assert.strictEqual(s.nextDue, 300);        // due time NOT advanced while quiet
  assert.strictEqual(s.history.length, 0);
});

test('scheduler fires once quiet hours end', () => {
  const clk = PC.manualClock(0);
  const wall = (epochSec) => Math.floor((Number(epochSec) || 0) / 60) % 1440;
  const quietOverride = { start: 540, end: 600 };
  const s = PC.createScheduler(5, 'none', clk, wall);
  s.setQuiet('none');
  s.quiet = quietOverride;
  s.start();

  clk.advance(570 * 60); // 09:30 quiet -> suppressed
  s.tick();
  assert.strictEqual(s.history.length, 0);

  // jump well past quiet (20:00 = minute 1200, not quiet) and past overdue due
  clk.advance(1200 * 60);
  let r = s.tick();
  assert.strictEqual(r.fired, true);
  assert.ok(r.cue.length > 0);
});

test('currentRest reports fraction and quiet flag', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk); // 300s interval
  s.start();
  assert.strictEqual(s.nextDue, 300);
  let rest = s.currentRest();
  assert.strictEqual(rest.total, 300);
  assert.strictEqual(rest.remaining, 300);
  assert.strictEqual(rest.fraction, 0);
  assert.strictEqual(rest.quieted, false);

  clk.advance(75);
  rest = s.currentRest();
  assert.strictEqual(rest.remaining, 225);
  assert.ok(Math.abs(rest.fraction - 75 / 300) < 1e-9);
});

test('nextCue previews the upcoming tip; currentCue is last fired', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk);
  s.start();
  assert.strictEqual(s.nextCue(), PC.CUE_CARDS[0]);
  assert.strictEqual(s.currentCue(), null);           // none fired yet
  clk.advance(300); s.tick();
  assert.strictEqual(s.currentCue(), PC.CUE_CARDS[0]);
  assert.strictEqual(s.nextCue(), PC.CUE_CARDS[1]);  // preview next
});

test('pause stops firing; start is idempotent', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk);
  s.start();
  s.start(); // no-op
  assert.strictEqual(s.status, 'active');
  s.pause();
  assert.strictEqual(s.status, 'paused');
  clk.advance(300);
  let r = s.tick();
  assert.strictEqual(r.fired, false);
  assert.strictEqual(s.history.length, 0);
});

test('reset clears everything', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk);
  s.start();
  clk.advance(300); s.tick();
  clk.advance(300); s.tick();
  assert.strictEqual(s.history.length, 2);
  assert.strictEqual(s.status, 'active');
  s.reset();
  assert.strictEqual(s.history.length, 0);
  assert.strictEqual(s.lastCue, -1);
  assert.strictEqual(s.nextDue, 0);
  assert.strictEqual(s.status, 'idle');
});

test('setQuiet toggles quiet preset and updates api.quiet', () => {
  const s = PC.createScheduler(30, 'night');
  assert.strictEqual(s.quietLabel, 'night');
  assert.deepStrictEqual(s.quiet, PC.QUIET_PRESETS.night);

  s.setQuiet('evening');
  assert.strictEqual(s.quietLabel, 'evening');
  assert.deepStrictEqual(s.quiet, PC.QUIET_PRESETS.evening);

  s.setQuiet('none');
  assert.strictEqual(s.quietLabel, 'none');
  assert.strictEqual(s.quiet.start, 0);
  assert.strictEqual(s.quiet.end, 0);
});

test('setInterval updates interval and nextDue', () => {
  const clk = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clk);
  s.start();
  assert.strictEqual(s.nextDue, 300);
  s.setInterval(10);
  assert.strictEqual(s.interval, 10);
  assert.strictEqual(s.nextDue, 600); // rebuilt from startAt(0) + 600
});

test('toState / fromState round-trip and restore config', () => {
  const clk = PC.manualClock(0);
  const wall = () => 720; // midday -> never inside the 'night' quiet window (TZ-independent)
  const s = PC.createScheduler(5, 'night', clk, wall);
  s.start();
  clk.advance(300); s.tick();
  const snap = s.toState();
  assert.strictEqual(snap.history.length, 1);
  assert.strictEqual(snap.interval, 5);
  assert.strictEqual(snap.quietLabel, 'night');

  const s2 = PC.createScheduler(30, 'none');
  s2.fromState(snap);
  assert.strictEqual(s2.history.length, 1);
  assert.strictEqual(s2.lastCue, 0);
  assert.strictEqual(s2.interval, 5);          // restored interval
  assert.strictEqual(s2.quietLabel, 'night');  // restored quiet preset
  assert.deepStrictEqual(s2.toState(), snap);
});

test('privacy note is present and non-medical', () => {
  assert.ok(typeof PC.PRIVACY_NOTE === 'string' && PC.PRIVACY_NOTE.length > 0);
  assert.ok(/not a medical device/i.test(PC.PRIVACY_NOTE));
});


test('changing interval after multiple cues schedules from the change time', () => {
  const clock = PC.manualClock(0);
  const s = PC.createScheduler(5, 'none', clock).start();
  clock.advance(900); s.tick();
  clock.advance(60); s.setInterval(10);
  assert.strictEqual(s.nextDue, 1560);
  assert.strictEqual(s.tick().fired, false);
});

test('malformed stored state cannot break history or cue rendering', () => {
  const s = PC.createScheduler(30, 'none');
  s.fromState({status:'unexpected', lastCue:999, nextDue:'bad', startedAt:{}, quietLabel:'bad', history:[null, 4, {t:1}, {t:2, cue:'valid'}]});
  assert.strictEqual(s.status, 'idle');
  assert.strictEqual(s.currentCue(), null);
  assert.strictEqual(s.nextCue(), PC.CUE_CARDS[0]);
  assert.strictEqual(s.history.length, 1);
  assert.strictEqual(s.quietLabel, 'none');
  assert.ok(Number.isFinite(s.nextDue));
});
