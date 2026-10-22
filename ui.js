  (function () {
    "use strict";
    var PC = (typeof window !== "undefined") && window.PostureCoach;
    if (!PC) return;

    var STORE = "posture-coach-v1";
    var demo = document.body.hasAttribute("data-demo");
    var clock = demo ? PC.manualClock(12 * 3600) : PC.defaultClock();
    var s = PC.createScheduler(30, "night", clock, demo ? function (t) { return Math.floor(t / 60) % 1440; } : undefined);
    var tickTimer = null;
    var bc = null;
    try { if (!demo && typeof BroadcastChannel !== "undefined") bc = new BroadcastChannel("av-glass"); } catch (e) {}

    var $ = function (id) { return document.getElementById(id); };
    var clockEl = $("clock");
    var cueText = $("cue-text");
    var countdown = $("countdown");
    var progress = $("progress");
    var quietBadge = $("quiet-badge");
    var startBtn = $("start-btn");
    var resetBtn = $("reset-btn");
    var historyEl = $("history");
    var intGroup = $("interval-group");
    var quietGroup = $("quiet-group");

    function pad2(n) { return String(n).padStart(2, "0"); }

    function fmtRemaining(rem) {
      var m = Math.floor(rem / 60);
      var sc = Math.floor(rem % 60);
      return pad2(m) + ":" + pad2(sc);
    }

    function quietLabel() {
      return { night: "Night 23-07", evening: "Evening 22-08", none: "None" }[s.quietLabel] || "None";
    }

    function save() {
      if (demo) return;
      try { localStorage.setItem(STORE, JSON.stringify(s.toState())); } catch (e) {}
    }

    function restore() {
      if (demo) return;
      try {
        var str = localStorage.getItem(STORE);
        if (str) { s.fromState(JSON.parse(str)); }
      } catch (e) {}
    }

    function updateStart() {
      if (s.status === "active") { startBtn.textContent = "PAUSE"; startBtn.classList.add("selected"); }
      else { startBtn.textContent = "START"; startBtn.classList.remove("selected"); }
    }

    function escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
      });
    }

    function renderHistory() {
      var items = s.history.slice(-8).reverse();
      if (!items.length) { historyEl.innerHTML = '<li class="cue-muted">No cues fired yet.</li>'; return; }
      var html = "";
      for (var i = 0; i < items.length; i++) {
        var c = items[i];
        html += '<li><span class="clock">' + PC.formatHMLocal(c.t) + '</span> \u00B7 <span class="cue">' + escapeHtml(c.cue) + '</span></li>';
      }
      historyEl.innerHTML = html;
    }

    function showFired(cue) {
      cueText.textContent = cue;
      cueText.style.transition = "none";
      cueText.style.color = "var(--warn)";
      setTimeout(function () { cueText.style.color = ""; }, 1400);
    }

    function render() {
      clockEl.textContent = demo ? pad2(Math.floor(clock.now() / 3600) % 24) + ":" + pad2(Math.floor(clock.now() / 60) % 60) : PC.formatHMLocal(clock.now());
      var rest = s.currentRest();
      countdown.textContent = fmtRemaining(rest.remaining);
      progress.style.width = Math.round(rest.fraction * 100) + "%";
      quietBadge.style.display = rest.quieted ? "block" : "none";
      if (rest.quieted) quietBadge.textContent = "Quiet hours \u2014 reminders paused";
      if (s.status === "idle") {
        cueText.textContent = "Tap START to begin posture reminders.";
      } else {
        cueText.textContent = s.currentCue() || s.nextCue();
      }
      updateStart();
      [intGroup, quietGroup].forEach(function (group) {
        group.querySelectorAll("button").forEach(function (btn) {
          var selected = group === intGroup ? Number(btn.getAttribute("data-int")) === s.interval : btn.getAttribute("data-quiet") === s.quietLabel;
          btn.classList.toggle("selected", selected);
          btn.setAttribute("aria-pressed", String(selected));
        });
      });
      renderHistory();
    }

    function tickLoop() {
      var r = s.tick();
      if (r && r.fired) {
        showFired(r.cue);
        save();
      }
      render();
    }

    function startLoop() { if (tickTimer) return; tickTimer = setInterval(tickLoop, 250); }

    startBtn.addEventListener("click", function () {
      if (s.status === "active") s.pause(); else s.start();
      render(); save();
    });

    resetBtn.addEventListener("click", function () { s.reset(); render(); save(); });

    intGroup.addEventListener("click", function (e) {
      var t = e.target;
      if (t.tagName === "BUTTON") {
        s.setInterval(parseInt(t.getAttribute("data-int"), 10));
        if (s.status === "active") s.start();
        var btns = intGroup.querySelectorAll("button");
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("selected", btns[i] === t);
        render(); save();
      }
    });

    quietGroup.addEventListener("click", function (e) {
      var t = e.target;
      if (t.tagName === "BUTTON") {
        s.setQuiet(t.getAttribute("data-quiet"));
        var btns = quietGroup.querySelectorAll("button");
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("selected", btns[i] === t);
        render(); save();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.target.closest("button, input, select, textarea, a, [contenteditable]")) return;
      if (e.key === " ") { e.preventDefault(); startBtn.click(); }
      else if (e.key === "Escape") { e.preventDefault(); resetBtn.click(); }
    });

    if (bc) {
      bc.addEventListener("message", function (e) {
        var msg = e.data || {};
        if (msg && msg.cmd === "ping") {
          bc.postMessage({ v: 1, source: "posture-coach", app: "posture-coach", cmd: "pong",
            payload: { status: s.status, interval: s.interval, quietLabel: s.quietLabel, cueIndex: s.lastCue, nextDue: s.nextDue } });
        }
      });
    }

    if (!demo && typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }

    if (demo) {
      $("demo-controls").hidden = false;
      $("advance-btn").addEventListener("click", function () { clock.advance(300); tickLoop(); });
      function jumpTo(hour) {
        var day = Math.floor(clock.now() / 86400) * 86400;
        var target = day + hour * 3600;
        if (target <= clock.now()) target += 86400;
        clock.advance(target - clock.now()); tickLoop();
      }
      $("night-btn").addEventListener("click", function () { jumpTo(23); });
      $("day-btn").addEventListener("click", function () { jumpTo(12); });
      s.setInterval(5);
      s.start();
    }
    restore();
    render();
    startLoop();
  })();
