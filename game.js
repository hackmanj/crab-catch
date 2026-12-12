/* Crab Catch
   A family-friendly catch game for the El Dorado Hills Rotary crab feed.
   There is no build step. Edit the SETTINGS block, save, and refresh.
*/

// =============================================================================
// SETTINGS — change the event, tickets, colors, song, and difficulty here.
// Speeds are logical pixels per second. The canvas playing field is 480×640.
// =============================================================================
const SETTINGS = {
  // Words on the page. The browser-tab title also follows `title` after load.
  title: "Crab Catch",
  eventName: "Seas the Day Crab and Tri-Tip Feed",
  dateText: "Saturday, March 13, 2027",
  footer: "El Dorado Hills Rotary",
  instructions: "Slide the pot to catch crabs and tri-tip. Let old boots and seaweed fall past.",
  hint: "Arrow keys, A and D, mouse, or a finger.",

  // Opens in a new tab from the Get Tickets button.
  ticketUrl: "https://www.assistanceleague.org/chapter/sierrafoothills/crab-feed/",

  // Button and badge labels.
  startButton: "Tap to Start",
  againButton: "Play Again",
  ticketsButton: "Get Tickets",
  muteButton: "Mute",
  unmuteButton: "Sound",
  fullscreenButton: "Open full screen",
  pauseLabel: "Paused",

  // Cheerful nautical palette. Buttons and the page background use these too.
  colors: {
    navy: "#12315c",
    sea: "#1577b5",
    seaDeep: "#0c4e86",
    skyTop: "#8ecae6",
    skyBottom: "#e7f6fb",
    sand: "#f6d7a2",
    sandDeep: "#e4b56a",
    crab: "#e23d2b",
    crabDark: "#b42318",
    orange: "#f08a2c",
    paper: "#fffaf2",
    ink: "#12315c",
    triTip: "#4e2814",
    triTipPink: "#f3b2a6",
    boot: "#3e2a22",
    seaweed: "#1f7a43",
    seaweedLight: "#49a56c"
  },

  // Drop the music at this path (next to index.html) when it is ready.
  // Example: assets/song.mp3
  // If the file is missing, the game stays quiet and uses defaultRoundSeconds.
  // When the file is added, the round lasts as long as the song. No code change.
  songPath: "assets/song.mp3",
  defaultRoundSeconds: 75,

  // startingSpeed is the fall speed at the opening of the round.
  // At the end of the round the fall speed is startingSpeed × speedRamp.
  startingSpeed: 150,
  speedRamp: 2.3,
  // How fast the keyboard slides the pot.
  potSpeed: 700,

  // Points added when that item lands in the pot. Negative values subtract.
  // The score never goes below 0.
  // Seaweed takes one life first. After the last life, seaweed uses its points.
  // Boots only change the score. The round keeps going either way.
  startingLives: 3,
  points: {
    crab: 10,
    tritip: 25,
    boot: -8,
    seaweed: -5
  }
};

(function () {
  "use strict";

  var LOGICAL_W = 480;
  var LOGICAL_H = 640;
  var PLAY_RIM = 552;
  var MOUTH_HALF = 52;
  var FONT = '"Trebuchet MS", "Segoe UI", "Gill Sans", "DejaVu Sans", sans-serif';
  var HIGH_KEY = "crabCatchHighScore";
  var MUTE_KEY = "crabCatchMuted";
  var COLORS = SETTINGS.colors;

  var stage = document.getElementById("stage");
  var canvas = document.getElementById("canvas");
  var ctx = canvas.getContext("2d");
  var app = document.getElementById("app");

  var state = "start";
  var paused = false;
  var muted = false;
  var score = 0;
  var high = 0;
  var lives = 3;
  var elapsed = 0;
  var duration = 75;
  var decor = 0;
  var potX = LOGICAL_W / 2;
  var potRimY = PLAY_RIM;
  var potVx = 0;
  var shake = 0;
  var items = [];
  var popups = [];
  var particles = [];
  var spawns = 0;
  var spawnIn = 0.45;
  var keys = {};
  var pointerWanted = false;
  var pointerLogical = LOGICAL_W / 2;
  var lastNow = 0;
  var scaleX = 1;
  var scaleY = 1;
  var hudStamp = "";
  var reduceMotion = false;

  var music = null;
  var songSeconds = 0;
  var audioCtx = null;
  var songReady = false;

  var pebbles = [];

  try {
    reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (err) {
    reduceMotion = false;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (err) {}
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makePebbles() {
    var rand = mulberry32(2027);
    var colors = ["#d7b07a", "#c9845a", "#efe0c2", "#b7c4ce", "#e7c48a"];
    var i;
    pebbles = [];
    for (i = 0; i < 16; i++) {
      pebbles.push({
        x: rand() * LOGICAL_W,
        y: 575 + rand() * 55,
        rx: 2 + rand() * 5,
        ry: 1.4 + rand() * 2.4,
        color: colors[(rand() * colors.length) | 0]
      });
    }
  }

  function applyTheme() {
    var root = document.documentElement.style;
    root.setProperty("--navy", COLORS.navy);
    root.setProperty("--sea", COLORS.sea);
    root.setProperty("--sea-deep", COLORS.seaDeep);
    root.setProperty("--sky-top", COLORS.skyTop);
    root.setProperty("--sky-bottom", COLORS.skyBottom);
    root.setProperty("--sand", COLORS.sand);
    root.setProperty("--sand-deep", COLORS.sandDeep);
    root.setProperty("--crab", COLORS.crab);
    root.setProperty("--orange", COLORS.orange);
    root.setProperty("--paper", COLORS.paper);
    root.setProperty("--ink", COLORS.ink);
  }

  function applyCopy() {
    document.title = SETTINGS.title;
    $("game-title").textContent = SETTINGS.title;
    $("instructions").textContent = SETTINGS.instructions;
    $("hint").textContent = SETTINGS.hint;
    $("start").textContent = SETTINGS.startButton;
    $("again").textContent = SETTINGS.againButton;
    $("tickets").textContent = SETTINGS.ticketsButton;
    $("event-name").textContent = SETTINGS.eventName;
    $("event-date").textContent = SETTINGS.dateText;
    $("club-start").textContent = SETTINGS.footer;
    $("club-end").textContent = SETTINGS.footer;
    $("pause-badge").textContent = SETTINGS.pauseLabel;
    $("open-full").textContent = SETTINGS.fullscreenButton;
    if (/^https?:\/\//i.test(SETTINGS.ticketUrl)) {
      $("tickets").href = SETTINGS.ticketUrl;
    }
    $("tickets").target = "_blank";
    $("tickets").rel = "noopener";
  }

  function inIframe() {
    try {
      return window.self !== window.top;
    } catch (err) {
      return true;
    }
  }

  function setupFullscreenLink() {
    var link = $("open-full");
    if (!inIframe()) {
      link.hidden = true;
      return;
    }
    stage.classList.add("framed");
    link.hidden = false;
    link.href = window.location.href.split("#")[0];
    link.target = "_blank";
    link.rel = "noopener";
  }

  function readProgress() {
    var n = parseInt(storageGet(HIGH_KEY) || "0", 10);
    high = n > 0 && n < 10000000 ? n : 0;
    muted = storageGet(MUTE_KEY) === "1";
    showBest();
    updateMuteButton();
  }

  function showBest() {
    var el = $("best-start");
    if (high > 0) {
      el.hidden = false;
      el.textContent = "Best " + high;
    } else {
      el.hidden = true;
      el.textContent = "";
    }
  }

  function updateMuteButton() {
    var btn = $("mute");
    btn.textContent = muted ? SETTINGS.unmuteButton : SETTINGS.muteButton;
    btn.setAttribute("aria-pressed", muted ? "true" : "false");
    btn.setAttribute("aria-label", muted ? "Turn sound on" : "Mute sound");
  }

  function announce(text) {
    $("live").textContent = text;
  }

  function formatTime(seconds) {
    var s = Math.ceil(Math.max(0, seconds));
    var m = (s / 60) | 0;
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function updateHud() {
    var remain = Math.max(0, duration - elapsed);
    var stamp = score + "|" + Math.ceil(remain) + "|" + lives;
    $("hud-score-value").textContent = String(score);
    $("hud-time").textContent = formatTime(remain);
    if (stamp === hudStamp) return;
    hudStamp = stamp;
    var total = SETTINGS.startingLives > 0 ? SETTINGS.startingLives : 0;
    var box = $("hud-lives");
    var html = "";
    var i;
    for (i = 0; i < total; i++) {
      html += '<span class="life' + (i < lives ? " on" : "") + '"></span>';
    }
    box.innerHTML = html;
    box.setAttribute("aria-label", lives + (lives === 1 ? " life left" : " lives left"));
  }

  function fit() {
    var vw = app.clientWidth || window.innerWidth;
    var vh = app.clientHeight || window.innerHeight;
    var aspect = LOGICAL_W / LOGICAL_H;
    var cssW = vw;
    var cssH = Math.floor(cssW / aspect);
    if (cssH > vh) {
      cssH = vh;
      cssW = Math.floor(cssH * aspect);
    }
    cssW = Math.max(1, cssW);
    cssH = Math.max(1, cssH);
    stage.style.width = cssW + "px";
    stage.style.height = cssH + "px";
    app.style.alignItems = vh > vw ? "flex-end" : "center";
    var dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    scaleX = canvas.width / LOGICAL_W;
    scaleY = canvas.height / LOGICAL_H;
  }

  function ensureSW() {
    if (!("serviceWorker" in navigator)) return Promise.resolve(false);
    if (navigator.serviceWorker.controller) return Promise.resolve(true);
    return new Promise(function (resolve) {
      var done = false;
      function finish(ok) {
        if (done) return;
        done = true;
        resolve(ok);
      }
      var timer = setTimeout(function () {
        finish(!!navigator.serviceWorker.controller);
      }, 4000);
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        clearTimeout(timer);
        finish(true);
      });
      var swUrl = new URL("sw.js", document.baseURI).href;
      navigator.serviceWorker.register(swUrl, { updateViaCache: "none" }).catch(function () {
        clearTimeout(timer);
        finish(false);
      });
    });
  }

  function loadSong() {
    var url = new URL(SETTINGS.songPath, document.baseURI).href;
    return ensureSW()
      .then(function (controlled) {
        // Only ask for the file through sw.js. A direct request for a missing
        // song shows up as a browser console error, and an insecure parent
        // frame cannot register the worker. In that case the round stays quiet.
        if (!controlled) return null;
        return fetch(url, {
          cache: "no-store",
          headers: { "X-Crab-Song": "1" }
        });
      })
      .then(function (res) {
        if (!res) return;
        if (res.status === 204 || res.headers.get("X-Crab-Missing") === "1" || !res.ok) {
          if (res.body && res.body.cancel) {
            res.body.cancel().catch(function () {});
          }
          return;
        }
        var type = (res.headers.get("content-type") || "").toLowerCase();
        if (type.indexOf("text/") !== -1 || type.indexOf("html") !== -1 || type.indexOf("json") !== -1) {
          return;
        }
        return res.blob();
      })
      .then(function (blob) {
        if (!blob || blob.size < 128) return;
        return new Promise(function (resolve) {
          var objectUrl = URL.createObjectURL(blob);
          var el = new Audio();
          var settled = false;
          function finish(ok) {
            if (settled) return;
            settled = true;
            if (!ok) {
              URL.revokeObjectURL(objectUrl);
              resolve();
              return;
            }
            el.loop = false;
            el.preload = "auto";
            el.volume = 0.85;
            music = el;
            songSeconds = el.duration;
            songReady = true;
            el.addEventListener("ended", function () {
              if (state === "play" && !paused && elapsed > 0.5) finishRound();
            });
            resolve();
          }
          el.addEventListener("loadedmetadata", function () {
            if (isFinite(el.duration) && el.duration > 0.4) finish(true);
            else finish(false);
          });
          el.addEventListener("error", function () {
            finish(false);
          });
          el.src = objectUrl;
        });
      })
      .catch(function () {})
      .then(function () {
        if (state === "play" && songSeconds > 1) {
          duration = songSeconds;
          if (elapsed >= duration) finishRound();
          else if (!muted && !paused) startMusic();
        }
      });
  }

  function unlockAudio() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(function () {});
      }
    } catch (err) {
      audioCtx = null;
    }
  }

  function startMusic() {
    if (!music || muted || paused || state !== "play") return;
    if (!music.paused) return;
    try {
      var dur = (isFinite(music.duration) && music.duration) || songSeconds || 0;
      var t = elapsed;
      if (dur > 0.3) t = Math.min(Math.max(0, t), Math.max(0, dur - 0.05));
      if (Math.abs((music.currentTime || 0) - t) > 0.2) music.currentTime = t;
    } catch (err) {}
    var pending = music.play();
    if (pending && typeof pending.catch === "function") pending.catch(function () {});
  }

  function stopMusic() {
    if (!music) return;
    music.pause();
    try {
      music.currentTime = 0;
    } catch (err) {}
  }

  function beep(kind) {
    if (muted || !audioCtx) return;
    try {
      var o = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      o.connect(g);
      g.connect(audioCtx.destination);
      var t = audioCtx.currentTime;
      if (kind === "catch") {
        o.type = "sine";
        o.frequency.setValueAtTime(540, t);
        o.frequency.exponentialRampToValueAtTime(880, t + 0.08);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.start(t);
        o.stop(t + 0.13);
      } else {
        o.type = "triangle";
        o.frequency.setValueAtTime(196, t);
        o.frequency.exponentialRampToValueAtTime(110, t + 0.14);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.start(t);
        o.stop(t + 0.18);
      }
      o.onended = function () {
        o.disconnect();
        g.disconnect();
      };
    } catch (err) {}
  }

  function toggleMute() {
    muted = !muted;
    storageSet(MUTE_KEY, muted ? "1" : "0");
    updateMuteButton();
    if (!music) return;
    if (muted || state !== "play" || paused) music.pause();
    else startMusic();
  }

  function userPoke() {
    unlockAudio();
    if (state === "play" && !muted && !paused) startMusic();
  }

  function startRound() {
    score = 0;
    lives = SETTINGS.startingLives > 0 ? SETTINGS.startingLives | 0 : 0;
    elapsed = 0;
    items = [];
    popups = [];
    particles = [];
    spawns = 0;
    spawnIn = 0.35;
    shake = 0;
    potX = LOGICAL_W / 2;
    potVx = 0;
    pointerWanted = false;
    hudStamp = "";
    duration = songSeconds > 1 ? songSeconds : SETTINGS.defaultRoundSeconds;
    if (!(duration > 1)) duration = 75;
    state = "play";
    paused = false;
    $("start-screen").hidden = true;
    $("end-screen").hidden = true;
    $("pause-badge").hidden = true;
    $("hud").hidden = false;
    lastNow = 0;
    updateHud();
    announce("Round started. Score 0.");
    startMusic();
  }

  function finishRound() {
    if (state !== "play") return;
    state = "end";
    paused = false;
    items = [];
    popups = [];
    particles = [];
    stopMusic();
    $("pause-badge").hidden = true;
    $("hud").hidden = true;
    var isNew = score > high;
    if (isNew) {
      high = score;
      storageSet(HIGH_KEY, String(high));
    }
    showBest();
    $("final-score").textContent = String(score);
    $("best-score").textContent = String(high);
    $("end-kicker").textContent = score > 0 ? "Nice catch!" : "The tide rolled on!";
    $("new-best").hidden = !isNew;
    $("end-screen").hidden = false;
    announce("Final score " + score + ". Best " + high + ".");
  }

  function popup(text, x, y, color) {
    popups.push({ text: text, x: x, y: y, color: color, age: 0, life: 0.85 });
    if (popups.length > 8) popups.shift();
  }

  function burst(x, y, color) {
    var i;
    for (i = 0; i < 8; i++) {
      var a = (Math.PI * 2 * i) / 8 + Math.random() * 0.2;
      var sp = 50 + Math.random() * 90;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        age: 0,
        life: 0.4 + Math.random() * 0.15,
        color: color,
        r: 2 + Math.random() * 2
      });
    }
    if (particles.length > 48) particles.splice(0, particles.length - 48);
  }

  function formatPoints(pts) {
    if (pts > 0) return "+" + pts;
    if (pts < 0) return "\u2212" + Math.abs(pts);
    return "0";
  }

  function catchItem(it) {
    it.gone = true;
    var pts = SETTINGS.points[it.type] || 0;
    if (it.type === "seaweed" && lives > 0) {
      lives -= 1;
      popup("\u22121 life", it.x, it.y, COLORS.seaweed);
      beep("oops");
      shake = 0.28;
    } else {
      score = Math.max(0, score + pts);
      var good = it.type === "crab" || it.type === "tritip";
      popup(formatPoints(pts), it.x, it.y, good ? (it.type === "tritip" ? COLORS.orange : COLORS.crab) : COLORS.boot);
      if (good && pts >= 0) {
        beep("catch");
        burst(it.x, it.y, it.type === "tritip" ? COLORS.orange : COLORS.crab);
      } else {
        beep("oops");
        shake = 0.22;
      }
    }
    announce("Score " + score);
  }

  function spawnItem() {
    spawns += 1;
    var type = "crab";
    var x = 40 + Math.random() * (LOGICAL_W - 80);
    var progress = duration > 0 ? elapsed / duration : 0;
    if (spawns === 1) {
      type = "crab";
      x = LOGICAL_W / 2;
    } else if (spawns === 2) {
      type = "tritip";
      x = LOGICAL_W * 0.28;
    } else if (spawns === 3) {
      type = "crab";
      x = LOGICAL_W * 0.72;
    } else if (spawns === 4) {
      type = "boot";
      x = LOGICAL_W * 0.16;
    } else if (spawns === 5) {
      type = "seaweed";
      x = LOGICAL_W * 0.86;
    } else {
      var r = Math.random();
      var early = progress < 0.18;
      if (early) {
        if (r < 0.62) type = "crab";
        else if (r < 0.8) type = "tritip";
        else if (r < 0.9) type = "boot";
        else type = "seaweed";
      } else if (r < 0.46) type = "crab";
      else if (r < 0.64) type = "tritip";
      else if (r < 0.82) type = "boot";
      else type = "seaweed";
    }
    items.push({
      type: type,
      x: x,
      y: -40,
      age: 0,
      phase: Math.random() * Math.PI * 2,
      gone: false,
      resolved: false,
      radius: type === "crab" ? 24 : type === "seaweed" ? 18 : 20
    });
  }

  function fallSpeed() {
    var p = duration > 0 ? Math.min(1, elapsed / duration) : 0;
    var ramp = SETTINGS.speedRamp > 0 ? SETTINGS.speedRamp : 1;
    var start = SETTINGS.startingSpeed > 0 ? SETTINGS.startingSpeed : 150;
    return start * (1 + (ramp - 1) * p);
  }

  function updatePot(dt) {
    var dir = 0;
    if (keys.arrowleft || keys.a) dir -= 1;
    if (keys.arrowright || keys.d) dir += 1;
    var prev = potX;
    if (dir !== 0) {
      potX += dir * (SETTINGS.potSpeed || 700) * dt;
      pointerWanted = false;
    } else if (pointerWanted) {
      var follow = 1 - Math.exp(-22 * dt);
      potX += (pointerLogical - potX) * follow;
    }
    var half = 64;
    if (potX < half) potX = half;
    if (potX > LOGICAL_W - half) potX = LOGICAL_W - half;
    potVx = (potX - prev) / (dt || 0.016);
  }

  function update(dt) {
    elapsed += dt;
    potRimY = PLAY_RIM;
    updatePot(dt);
    var speed = fallSpeed();
    spawnIn -= dt;
    if (spawnIn <= 0 && items.length < 8) {
      spawnItem();
      var progress = duration > 0 ? Math.min(1, elapsed / duration) : 0;
      var gap = 1.02 - progress * 0.58;
      spawnIn = gap * (0.78 + Math.random() * 0.4);
    }
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.gone) continue;
      it.y += speed * dt;
      it.age += dt;
      var bandTop = potRimY - 6;
      var bandBottom = potRimY + 28;
      if (!it.resolved && it.y >= bandTop && it.y <= bandBottom && Math.abs(it.x - potX) <= MOUTH_HALF) {
        catchItem(it);
      } else if (!it.resolved && it.y > bandBottom) {
        it.resolved = true;
      }
    }
    items = items.filter(function (it) {
      return !it.gone && it.y < LOGICAL_H + 50;
    });
    for (i = 0; i < popups.length; i++) popups[i].age += dt;
    popups = popups.filter(function (p) { return p.age < p.life; });
    for (i = 0; i < particles.length; i++) {
      var part = particles[i];
      part.age += dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vy += 220 * dt;
    }
    particles = particles.filter(function (p) { return p.age < p.life; });
    if (shake > 0) shake -= dt;
    updateHud();
    if (elapsed >= duration) finishRound();
  }

  function fillRoundRect(context, x, y, w, h, r) {
    context.beginPath();
    if (typeof context.roundRect === "function") context.roundRect(x, y, w, h, r);
    else context.rect(x, y, w, h);
    context.fill();
  }

  function traceRoundRect(context, x, y, w, h, r) {
    context.beginPath();
    if (typeof context.roundRect === "function") context.roundRect(x, y, w, h, r);
    else context.rect(x, y, w, h);
  }

  function drawCloud(context, x, y, sc) {
    context.save();
    context.translate(x, y);
    context.scale(sc, sc);
    context.fillStyle = "rgba(255,255,255,0.92)";
    context.beginPath();
    context.arc(0, 0, 18, 0, Math.PI * 2);
    context.arc(20, 4, 14, 0, Math.PI * 2);
    context.arc(-18, 6, 12, 0, Math.PI * 2);
    context.arc(8, -8, 10, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBird(context, x, y, sc) {
    context.save();
    context.translate(x, y);
    context.scale(sc, sc);
    context.strokeStyle = "rgba(18,49,92,0.55)";
    context.lineWidth = 1.7;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-8, 2);
    context.quadraticCurveTo(-4, -6, 0, 0);
    context.quadraticCurveTo(4, -6, 8, 2);
    context.stroke();
    context.restore();
  }

  function drawBackground(context, time) {
    var sky = context.createLinearGradient(0, 0, 0, 280);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(1, COLORS.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, LOGICAL_W, 280);

    var sunX = state === "start" ? 424 : 404;
    var sunY = state === "start" ? 196 : 78;
    context.fillStyle = "rgba(255, 233, 168, 0.45)";
    context.beginPath();
    context.arc(sunX, sunY, state === "start" ? 40 : 48, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ffe7a3";
    context.beginPath();
    context.arc(sunX, sunY, state === "start" ? 24 : 28, 0, Math.PI * 2);
    context.fill();

    var drift = reduceMotion ? 0 : time;
    var cloudBase = state === "start" ? 150 : 0;
    drawCloud(context, 70 + Math.sin(drift * 0.15) * 12, 62 + cloudBase, state === "start" ? 0.85 : 1);
    drawCloud(context, 214 + Math.sin(drift * 0.12 + 1) * 16, 44 + cloudBase, 0.7);
    var birdBase = state === "start" ? 70 : 0;
    drawBird(context, ((drift * 22) % (LOGICAL_W + 50)) - 20, 108 + birdBase, 1);
    drawBird(context, ((drift * 14 + 180) % (LOGICAL_W + 50)) - 20, 142 + birdBase, 0.75);

    var sea = context.createLinearGradient(0, 250, 0, 540);
    sea.addColorStop(0, "#8ecff0");
    sea.addColorStop(0.35, COLORS.sea);
    sea.addColorStop(1, COLORS.seaDeep);
    context.fillStyle = sea;
    context.fillRect(0, 250, LOGICAL_W, 290);

    context.fillStyle = "#1d7a4e";
    context.beginPath();
    context.moveTo(0, 268);
    context.quadraticCurveTo(36, 236, 92, 262);
    context.quadraticCurveTo(128, 282, 156, 266);
    context.lineTo(0, 266);
    context.fill();
    context.fillStyle = "#16643f";
    context.beginPath();
    context.moveTo(0, 274);
    context.lineTo(120, 274);
    context.lineTo(90, 266);
    context.lineTo(0, 270);
    context.fill();

    context.strokeStyle = COLORS.navy;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(318, 272);
    context.lineTo(318, 238);
    context.stroke();
    context.fillStyle = "rgba(255,250,242,0.95)";
    context.beginPath();
    context.moveTo(318, 242);
    context.lineTo(336, 262);
    context.lineTo(318, 266);
    context.fill();

    var waves = [
      { y: 320, c: "rgba(255,255,255,0.28)", a: 6, s: 1.3 },
      { y: 368, c: "rgba(255,255,255,0.24)", a: 8, s: 1.6 },
      { y: 424, c: "rgba(214,244,255,0.28)", a: 7, s: 1.15 },
      { y: 478, c: "rgba(255,255,255,0.2)", a: 9, s: 1.7 }
    ];
    context.lineWidth = 2;
    context.lineCap = "round";
    var w;
    for (w = 0; w < waves.length; w++) {
      var line = waves[w];
      context.strokeStyle = line.c;
      context.beginPath();
      var x;
      for (x = 0; x <= LOGICAL_W; x += 8) {
        var y = line.y + Math.sin(x * 0.02 + time * line.s + w) * line.a;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }

    var b;
    for (b = 0; b < 7; b++) {
      var by = 520 - ((time * (16 + b * 4) + b * 48) % 230);
      var bx = (30 + b * 68 + Math.sin(time * 0.8 + b) * 14) % LOGICAL_W;
      context.strokeStyle = "rgba(255,255,255,0.4)";
      context.lineWidth = 1.2;
      context.beginPath();
      context.arc(bx, by, 2 + (b % 3), 0, Math.PI * 2);
      context.stroke();
    }

    var sand = context.createLinearGradient(0, 520, 0, LOGICAL_H);
    sand.addColorStop(0, "#f8e6c4");
    sand.addColorStop(0.25, COLORS.sand);
    sand.addColorStop(1, COLORS.sandDeep);
    context.fillStyle = sand;
    context.fillRect(0, 520, LOGICAL_W, LOGICAL_H - 520);

    context.fillStyle = "rgba(255,255,255,0.55)";
    context.beginPath();
    context.moveTo(0, 534);
    for (x = 0; x <= LOGICAL_W; x += 12) {
      context.lineTo(x, 524 + Math.sin(x * 0.05 + time * 2) * 3);
    }
    context.lineTo(LOGICAL_W, 546);
    context.lineTo(0, 546);
    context.fill();

    for (b = 0; b < pebbles.length; b++) {
      var pebble = pebbles[b];
      if (pebble.x > potX - 70 && pebble.x < potX + 70 && state === "play") continue;
      context.fillStyle = pebble.color;
      context.beginPath();
      context.ellipse(pebble.x, pebble.y, pebble.rx, pebble.ry, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCrab(context, scale, time) {
    context.save();
    context.scale(scale, scale);
    var pinch = Math.sin(time * 7) * 0.5 + 0.5;
    context.lineCap = "round";
    context.strokeStyle = COLORS.crabDark;
    context.lineWidth = 3;
    var side;
    var i;
    for (side = -1; side <= 1; side += 2) {
      for (i = 0; i < 3; i++) {
        context.beginPath();
        context.moveTo(side * 8, 1 + i * 3);
        context.quadraticCurveTo(side * 20, -4 + i * 8, side * (22 + i * 2), 8 + i * 3);
        context.stroke();
      }
    }
    for (side = -1; side <= 1; side += 2) {
      context.save();
      context.translate(side * 14, -10);
      context.rotate(side * (0.45 + pinch * 0.4));
      context.fillStyle = COLORS.crab;
      context.beginPath();
      context.ellipse(0, 0, 9, 6.2, side * 0.35, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(side * 1.5, -5 - pinch * 2, 6.5, 3.2, side * -0.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.fillStyle = COLORS.crab;
    context.beginPath();
    context.ellipse(0, 3, 16, 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#ffb199";
    context.beginPath();
    context.ellipse(0, 8, 8, 5.2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(255,255,255,0.28)";
    context.beginPath();
    context.ellipse(-5, -1, 5, 2.8, -0.5, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = COLORS.crabDark;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-5, -7);
    context.lineTo(-7, -16);
    context.moveTo(5, -7);
    context.lineTo(7, -16);
    context.stroke();
    context.fillStyle = "#fff";
    context.beginPath();
    context.arc(-7, -17, 3.2, 0, Math.PI * 2);
    context.arc(7, -17, 3.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#1c1c1c";
    context.beginPath();
    context.arc(-6.2, -17, 1.45, 0, Math.PI * 2);
    context.arc(7.8, -17, 1.45, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = COLORS.crabDark;
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(0, 6, 4, 0.15 * Math.PI, 0.85 * Math.PI);
    context.stroke();
    context.restore();
  }

  function drawTritip(context, scale) {
    context.save();
    context.scale(scale, scale);
    // A board under the roast so it reads as food, not a coconut.
    context.fillStyle = "#e7c48a";
    fillRoundRect(context, -22, 8, 44, 12, 3);
    context.fillStyle = "#c9956a";
    context.fillRect(-22, 17, 44, 3);
    context.fillStyle = COLORS.triTip;
    context.beginPath();
    context.moveTo(0, -20);
    context.lineTo(16, 9);
    context.lineTo(-16, 9);
    context.closePath();
    context.fill();
    context.fillStyle = COLORS.triTipPink;
    context.beginPath();
    context.moveTo(0, -9);
    context.lineTo(10, 5);
    context.lineTo(-10, 5);
    context.closePath();
    context.fill();
    context.fillStyle = "#f7ead4";
    context.beginPath();
    context.moveTo(-13, 4);
    context.lineTo(-16, 9);
    context.lineTo(16, 9);
    context.lineTo(12, 4);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(78, 40, 20, 0.85)";
    context.lineWidth = 1.6;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(-7, -2);
    context.lineTo(2, 5);
    context.moveTo(-3, -6);
    context.lineTo(6, 1);
    context.moveTo(1, -10);
    context.lineTo(9, -2);
    context.stroke();
    context.strokeStyle = COLORS.seaweed;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(9, -14);
    context.quadraticCurveTo(17, -20, 14, -8);
    context.stroke();
    context.fillStyle = COLORS.seaweedLight;
    context.beginPath();
    context.ellipse(15, -16, 3, 1.5, -0.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBoot(context, scale) {
    context.save();
    context.scale(scale, scale);
    context.fillStyle = COLORS.boot;
    context.beginPath();
    context.moveTo(-6, -18);
    context.lineTo(8, -18);
    context.quadraticCurveTo(13, -18, 13, -11);
    context.lineTo(13, 2);
    context.lineTo(20, 5);
    context.quadraticCurveTo(24, 8, 22, 14);
    context.lineTo(-14, 14);
    context.quadraticCurveTo(-18, 14, -18, 8);
    context.lineTo(-18, -10);
    context.quadraticCurveTo(-18, -18, -6, -18);
    context.closePath();
    context.fill();
    context.fillStyle = "#2a1c16";
    context.beginPath();
    context.moveTo(-18, 12);
    context.lineTo(23, 12);
    context.quadraticCurveTo(24, 18, 16, 18);
    context.lineTo(-14, 18);
    context.quadraticCurveTo(-20, 18, -18, 12);
    context.fill();
    context.fillStyle = "#5c4336";
    context.fillRect(-8, -18, 17, 5);
    context.fillStyle = "#d5ecf6";
    context.beginPath();
    context.ellipse(15, 7, 3.1, 2.2, 0.3, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#6a4b38";
    context.lineWidth = 1.4;
    context.strokeRect(-3, -4, 8, 6);
    context.restore();
  }

  function drawSeaweed(context, scale, time) {
    context.save();
    context.scale(scale, scale);
    var fronds = [
      { color: COLORS.seaweed, bend: -0.9, width: 5 },
      { color: "#2f9a58", bend: 0.15, width: 4.2 },
      { color: COLORS.seaweedLight, bend: 1.05, width: 3.4 }
    ];
    var i;
    for (i = 0; i < fronds.length; i++) {
      var f = fronds[i];
      var sway = Math.sin(time * 2.2 + i * 1.3) * 6;
      context.strokeStyle = f.color;
      context.lineWidth = f.width;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(0, 16);
      context.quadraticCurveTo(f.bend * 18 + sway, 0, f.bend * 10 + sway * 0.35, -18 - i * 2);
      context.stroke();
      context.fillStyle = f.color;
      context.beginPath();
      context.ellipse(f.bend * 8 + sway * 0.25, -4, 5, 2.3, f.bend, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawSprite(context, type, scale, time) {
    if (type === "crab") drawCrab(context, scale, time);
    else if (type === "tritip") drawTritip(context, scale);
    else if (type === "boot") drawBoot(context, scale);
    else drawSeaweed(context, scale, time);
  }

  function drawPot(context, x, y, wobble, tilt) {
    context.save();
    context.translate(x + wobble, y);
    context.rotate(tilt || 0);
    context.fillStyle = "rgba(90, 60, 20, 0.22)";
    context.beginPath();
    context.ellipse(6, 50, 56, 9, 0, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "#f7f3ea";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-30, -4);
    context.lineTo(-42, -42);
    context.stroke();
    context.fillStyle = COLORS.orange;
    context.beginPath();
    context.ellipse(-42, -52, 9, 11, 0.15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#fff8ee";
    context.fillRect(-51, -54, 18, 4.5);

    context.fillStyle = "#1f4e68";
    fillRoundRect(context, -58, -2, 116, 46, 12);
    context.save();
    traceRoundRect(context, -58, -2, 116, 46, 12);
    context.clip();
    context.strokeStyle = "rgba(190, 232, 242, 0.45)";
    context.lineWidth = 1.4;
    var i;
    for (i = -4; i <= 4; i++) {
      context.beginPath();
      context.moveTo(i * 13, -2);
      context.lineTo(i * 13, 44);
      context.stroke();
    }
    for (i = 0; i < 4; i++) {
      context.beginPath();
      context.moveTo(-58, i * 12 + 2);
      context.lineTo(58, i * 12 + 2);
      context.stroke();
    }
    context.restore();

    context.fillStyle = "#d09255";
    context.beginPath();
    context.ellipse(0, -4, 60, 14, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#8b5528";
    context.beginPath();
    context.ellipse(0, -4, 48, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(8, 28, 48, 0.45)";
    context.beginPath();
    context.ellipse(0, -2, 40, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawLabel(context, text, x, y) {
    context.font = "700 15px " + FONT;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.lineWidth = 4;
    context.strokeStyle = "rgba(255,255,255,0.88)";
    context.strokeText(text, x, y);
    context.fillStyle = COLORS.navy;
    context.fillText(text, x, y);
  }

  function drawStartArt(context) {
    var topEl = document.querySelector(".start-top");
    var botEl = document.querySelector(".start-bottom");
    var stageRect = stage.getBoundingClientRect();
    if (!topEl || !botEl || !stageRect.height) return;
    var top = ((topEl.getBoundingClientRect().bottom - stageRect.top) / stageRect.height) * LOGICAL_H;
    var bottom = ((botEl.getBoundingClientRect().top - stageRect.top) / stageRect.height) * LOGICAL_H;
    if (!(bottom - top > 90)) return;
    var bob = reduceMotion ? 0 : Math.sin(decor * 2) * 6;
    var itemY = top + (bottom - top) * 0.46;
    // Keep the samples in the water, below the headland.
    if (itemY < 348 && bottom - top > 220) itemY = 348;
    var potY = bottom - 64;
    if (potY < itemY + 88) potY = itemY + 96;
    var spots = [
      { type: "crab", x: 96, y: itemY + bob, label: "+" + (SETTINGS.points.crab || 0), ly: 36 },
      { type: "tritip", x: 196, y: itemY + 6 - bob, label: "+" + (SETTINGS.points.tritip || 0), ly: 42 },
      { type: "boot", x: 300, y: itemY + bob * 0.4, label: "dodge", ly: 36 },
      { type: "seaweed", x: 398, y: itemY + 4 + bob, label: "life", ly: 36 }
    ];
    var s;
    for (s = 0; s < spots.length; s++) {
      var spot = spots[s];
      context.save();
      context.translate(spot.x, spot.y);
      drawSprite(context, spot.type, 0.92, decor + s);
      context.restore();
      drawLabel(context, spot.label, spot.x, spot.y + spot.ly);
    }
    drawPot(context, LOGICAL_W / 2, potY, 0, Math.sin(decor * 1.4) * 0.03);
  }

  function drawItems(context) {
    var i;
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      var wobble = Math.sin(decor * 3 + it.phase) * 0.16;
      context.save();
      context.translate(it.x, it.y + 16);
      context.fillStyle = "rgba(8, 30, 50, 0.16)";
      context.beginPath();
      context.ellipse(0, 0, it.radius * 0.62, it.radius * 0.22, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.save();
      context.translate(it.x, it.y);
      context.rotate(wobble);
      drawSprite(context, it.type, 1, decor + it.phase);
      context.restore();
    }
  }

  function drawFx(context) {
    var i;
    for (i = 0; i < particles.length; i++) {
      var part = particles[i];
      var alpha = 1 - part.age / part.life;
      context.globalAlpha = Math.max(0, alpha);
      context.fillStyle = part.color;
      context.beginPath();
      context.arc(part.x, part.y, part.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (i = 0; i < popups.length; i++) {
      var pop = popups[i];
      var a = 1 - pop.age / pop.life;
      context.globalAlpha = Math.max(0, a);
      context.font = "800 22px " + FONT;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.lineWidth = 4;
      context.strokeStyle = "rgba(255,255,255,0.9)";
      context.strokeText(pop.text, pop.x, pop.y - pop.age * 46);
      context.fillStyle = pop.color;
      context.fillText(pop.text, pop.x, pop.y - pop.age * 46);
    }
    context.globalAlpha = 1;
  }

  function drawFooter(context) {
    context.font = "700 13px " + FONT;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    context.fillStyle = "rgba(90, 58, 24, 0.82)";
    context.fillText(SETTINGS.footer, 14, LOGICAL_H - 12);
  }

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    drawBackground(ctx, decor);
    if (state === "start") {
      drawStartArt(ctx);
    } else {
      drawItems(ctx);
      var wob = shake > 0 ? Math.sin(shake * 80) * 5 : 0;
      var tilt = Math.max(-0.08, Math.min(0.08, potVx * 0.00012));
      drawPot(ctx, potX, PLAY_RIM, wob, tilt);
      drawFx(ctx);
      if (state === "play") drawFooter(ctx);
      if (state === "end") {
        ctx.fillStyle = "rgba(10, 32, 58, 0.28)";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!lastNow) lastNow = now;
    var raw = (now - lastNow) / 1000;
    lastNow = now;
    if (!(raw >= 0)) raw = 0;
    if (raw > 0.5) raw = 0.5;
    if (!reduceMotion && !(state === "play" && paused)) decor += raw;
    if (state === "play" && !paused) {
      var left = raw;
      while (left > 0.0001 && state === "play") {
        var step = left > 0.05 ? 0.05 : left;
        update(step);
        left -= step;
      }
    }
    draw();
  }

  function setPointer(clientX) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    pointerLogical = ((clientX - rect.left) / rect.width) * LOGICAL_W;
    pointerWanted = true;
  }

  function onPointer(e) {
    var interactive = e.target && e.target.closest && e.target.closest("a, button");
    if (interactive) return;
    if (e.pointerType === "touch") e.preventDefault();
    if (state !== "play" || paused) return;
    setPointer(e.clientX);
    if (e.type === "pointerdown") userPoke();
  }

  function bind() {
    $("start").addEventListener("click", function () {
      if (state === "play") return;
      unlockAudio();
      startRound();
    });
    $("again").addEventListener("click", function () {
      unlockAudio();
      startRound();
    });
    $("mute").addEventListener("click", function () {
      unlockAudio();
      toggleMute();
    });

    window.addEventListener("keydown", function (e) {
      keys[e.key.toLowerCase()] = true;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
      }
      if ((e.key === "m" || e.key === "M") && !e.repeat) {
        toggleMute();
      }
      if (!e.repeat) userPoke();
    });
    window.addEventListener("keyup", function (e) {
      keys[e.key.toLowerCase()] = false;
    });
    window.addEventListener("blur", function () {
      keys = {};
    });

    window.addEventListener("pointerdown", onPointer, { passive: false });
    window.addEventListener("pointermove", onPointer, { passive: false });
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    canvas.addEventListener("touchstart", function (e) { e.preventDefault(); }, { passive: false });
    document.addEventListener("touchmove", function (e) {
      var t = e.target;
      if (t && t.closest && t.closest("a, button")) return;
      e.preventDefault();
    }, { passive: false });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); }, { passive: false });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (state === "play" && !paused) {
          paused = true;
          keys = {};
          if (music) music.pause();
          $("pause-badge").hidden = false;
          lastNow = 0;
        }
      } else if (paused && state === "play") {
        paused = false;
        $("pause-badge").hidden = true;
        lastNow = 0;
        if (!muted) startMusic();
      }
    });

    window.addEventListener("resize", fit);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", fit);
  }

  makePebbles();
  applyTheme();
  applyCopy();
  readProgress();
  setupFullscreenLink();
  bind();
  fit();
  loadSong();
  requestAnimationFrame(loop);
})();
