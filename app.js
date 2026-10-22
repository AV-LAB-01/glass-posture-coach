/**
 * Glass Posture Coach — core reminder logic (interval scheduler, cue cards,
 * quiet-hours suppression, fired-cue history).
 *
 * Pure module: no DOM, no timers, no storage mutation, no Web Speech. Safe to
 * `require('./app.js')` from Node tests. Browser exposes window.PostureCoach (UMD).
 * Wellness coach — NOT a medical device.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PostureCoach = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // --- Cue cards (wellness, not medical) ---------------------------------
  var CUE_CARDS = [
    'Sit tall: shoulders back and down, feet flat on the floor.',
    'Stand: weight even on both feet, knees soft.',
    'Screen at eye level — keep your neck long.',
    'Blink slowly — every 20 seconds or so.',
    'Shoulder rolls: 5 slow circles each direction.',
    'Chin slightly tucked; ears over shoulders.',
    'Take 3 deep breaths and reset your posture.',
    'Stand and move for 1 minute — reset your shape.',
    'Hands relaxed — avoid gripping the mouse.',
    'Every 20 min, look 20 feet away for 20 seconds.'
  ];

  // Quiet-hours presets (minutes from midnight). start === end => quiet OFF.
  var QUIET_PRESETS = {
    'none':    { start: 0,   end: 0   },
    'night':   { start: 23 * 60, end: 7 * 60 },   // 23:00 -> 07:00 (overnight)
    'evening': { start: 22 * 60, end: 8 * 60 }     // 22:00 -> 08:00 (overnight)
  };

  var DEFAULT_INTERVAL = 30; // minutes

  // Convert an epoch (seconds) to local minutes-from-midnight for quiet checks.
  function wallMinutesFromLocal(epochSec) {
    var d = new Date(Math.floor(Number(epochSec) || 0) * 1000);
    return d.getHours() * 60 + d.getMinutes();
  }

  function inQuietHours(nowMinutes, quiet) {
    quiet = quiet || QUIET_PRESETS.none;
    var s = quiet.start, e = quiet.end;
    if (s === e) return false;            // quiet off
    nowMinutes = Number(nowMinutes) || 0;
    if (s < e) return nowMinutes >= s && nowMinutes < e;   // same-day range
    return nowMinutes >= s || nowMinutes < e;               // overnight range
  }

  function formatMinutes(mins) {
    mins = Math.max(0, Math.floor(Number(mins) || 0));
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    if (h > 0) return String(h) + 'h ' + String(m).padStart(2, '0') + 'm';
    return String(m) + 'm';
  }

  function formatHMLocal(epochSec) {
    var d = new Date(Math.floor(Number(epochSec) || 0) * 1000);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function clampInterval(min) {
    var n = parseInt(min, 10);
    if (isNaN(n) || n < 5) n = 5;
    if (n > 120) n = 120;
    return n;
  }

  function defaultClock() {
    return { now: function () { return Date.now() / 1000; } };
  }

  function manualClock(startSeconds) {
    var t = Number(startSeconds) || 0;
    return {
      now: function () { return t; },
      advance: function (secs) { t += Number(secs) || 0; return t; }
    };
  }

  // --- Scheduler ---------------------------------------------------------
  function createScheduler(intervalMin, quietPreset, clock, wallFn) {
    var interval = clampInterval(intervalMin || DEFAULT_INTERVAL);
    var quiet = (quietPreset && QUIET_PRESETS[quietPreset]) ? QUIET_PRESETS[quietPreset] : QUIET_PRESETS.none;
    var quietLabel = (quietPreset && QUIET_PRESETS[quietPreset]) ? quietPreset : 'none';
    var clk = clock || defaultClock();
    var wall = wallFn || wallMinutesFromLocal;

    // Single mutable state object (single source of truth).
    var st = {
      startedAt: 0,
      nextDue: 0,
      lastCue: -1,
      history: [],
      status: 'idle',
      intervalSec: interval * 60,
      cfg: { interval: interval, quiet: quiet, quietLabel: quietLabel }
    };

    function isQuiet(now) {
      return inQuietHours(wall(now), st.cfg.quiet);
    }

    var api = {
      cues: CUE_CARDS,
      clock: clk,

      get interval() { return st.cfg.interval; },
      get quiet() { return st.cfg.quiet; },
      set quiet(v) { st.cfg.quiet = v; },
      get quietLabel() { return st.cfg.quietLabel; },
      set quietLabel(v) { st.cfg.quietLabel = v; },
      get status() { return st.status; },
      get nextDue() { return st.nextDue; },
      get lastCue() { return st.lastCue; },
      get history() { return st.history; },

      setInterval: function (min) {
        st.cfg.interval = clampInterval(min);
        st.intervalSec = st.cfg.interval * 60;
        if (st.status === 'active') { st.startedAt = clk.now(); st.nextDue = st.startedAt + st.intervalSec; }
        return api;
      },

      setQuiet: function (preset) {
        st.cfg.quietLabel = (preset && QUIET_PRESETS[preset]) ? preset : 'none';
        st.cfg.quiet = QUIET_PRESETS[st.cfg.quietLabel] || QUIET_PRESETS.none;
        return api;
      },

      start: function () {
        if (st.status === 'active') return api;
        if (st.status === 'idle' || st.status === 'paused') {
          st.startedAt = clk.now();
          st.nextDue = st.startedAt + st.intervalSec;
        }
        st.status = 'active';
        return api;
      },

      pause: function () {
        if (st.status !== 'active') return api;
        st.status = 'paused';
        return api;
      },

      reset: function () {
        st.startedAt = 0; st.nextDue = 0; st.lastCue = -1; st.history = []; st.status = 'idle';
        return api;
      },

      // Drive the scheduler forward from the clock. Returns what happened.
      tick: function () {
        var now = clk.now();
        if (st.status !== 'active') return { fired: false, cue: null, suppressed: false, remaining: 0, fraction: 0, quieted: false };
        var quieted = isQuiet(now);
        var remaining = Math.max(0, st.nextDue - now);
        var fraction = st.intervalSec ? (st.intervalSec - remaining) / st.intervalSec : 0;
        if (quieted) {
          return { fired: false, cue: null, suppressed: true, remaining: remaining, fraction: fraction, quieted: true };
        }
        if (remaining <= 0) {
          st.lastCue = (st.lastCue + 1) % CUE_CARDS.length;
          var cue = CUE_CARDS[st.lastCue];
          st.history = st.history.concat([{ t: now, cue: cue, set: st.history.length + 1 }]);
          st.nextDue = now + st.intervalSec;
          return { fired: true, cue: cue, suppressed: false, remaining: 0, fraction: 1, quieted: false, ts: now };
        }
        return { fired: false, cue: null, suppressed: false, remaining: remaining, fraction: fraction, quieted: false };
      },

      currentRest: function () {
        var now = clk.now();
        if (st.status !== 'active') return { remaining: 0, total: st.intervalSec, fraction: 0, quieted: isQuiet(now) };
        var remaining = Math.max(0, st.nextDue - now);
        var fraction = st.intervalSec ? (st.intervalSec - remaining) / st.intervalSec : 0;
        if (fraction > 1) fraction = 1;
        return { remaining: remaining, total: st.intervalSec, fraction: fraction, quieted: isQuiet(now) };
      },

      nextCue: function () {
        return CUE_CARDS[(st.lastCue + 1) % CUE_CARDS.length];
      },

      currentCue: function () {
        return st.lastCue >= 0 ? CUE_CARDS[st.lastCue] : null;
      },

      toState: function () {
        return {
          startedAt: st.startedAt, nextDue: st.nextDue, lastCue: st.lastCue,
          history: st.history.slice(), status: st.status,
          interval: st.cfg.interval, quietLabel: st.cfg.quietLabel
        };
      },

      fromState: function (obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return api;
        st.startedAt = Number.isFinite(obj.startedAt) ? obj.startedAt : 0;
        st.nextDue = Number.isFinite(obj.nextDue) && obj.nextDue >= 0 ? obj.nextDue : clk.now() + st.intervalSec;
        st.lastCue = Number.isInteger(obj.lastCue) && obj.lastCue >= -1 && obj.lastCue < CUE_CARDS.length ? obj.lastCue : -1;
        st.history = Array.isArray(obj.history) ? obj.history.filter(function (item) { return item && Number.isFinite(item.t) && typeof item.cue === 'string'; }).slice() : [];
        st.status = ['idle', 'active', 'paused'].indexOf(obj.status) >= 0 ? obj.status : 'idle';
        if (typeof obj.interval === 'number') {
          st.cfg.interval = clampInterval(obj.interval);
          st.intervalSec = st.cfg.interval * 60;
        }
        if (obj.quietLabel) {
          api.setQuiet(obj.quietLabel);
        }
        return api;
      }
    };

    return api;
  }

  var PRIVACY_NOTE = 'Not a medical device. General wellness reminders, not medical advice. No camera/mic in V1; no data leaves your device.';

  return {
    CUE_CARDS: CUE_CARDS,
    QUIET_PRESETS: QUIET_PRESETS,
    DEFAULT_INTERVAL: DEFAULT_INTERVAL,
    PRIVACY_NOTE: PRIVACY_NOTE,
    formatMinutes: formatMinutes,
    formatHMLocal: formatHMLocal,
    inQuietHours: inQuietHours,
    wallMinutesFromLocal: wallMinutesFromLocal,
    clampInterval: clampInterval,
    defaultClock: defaultClock,
    manualClock: manualClock,
    createScheduler: createScheduler
  };
});
