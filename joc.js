/* Holy Molly · Puls — «Aceeași bătaie»
   Joc de ritm pentru două mâini (1 jucător) sau doi jucători pe același telefon.
   © EMS – www.europemultimediaservice.com */
'use strict';
(() => {
const N = window.NIVELL;

/* ---------------- configurare ---------------- */
const LINKS = {
  spotify: 'https://open.spotify.com/track/6jQArAOhpeC127gLsaX5mn',
  youtube: 'https://www.youtube.com/watch?v=Q6cHO8sdV5Y'
};
const MP3_OFF = 0;            // decalaj de decodare mp3 (s), măsurat la build
const RED = '#e3262b', PAPER = '#ebe8e2', INK = '#111111', BLK = '#121212';
const W = 390;
const BEAT = 60 / N.bpm, Q = BEAT / 4;
const WIN = { perf: 0.045, bine: 0.09, ok: 0.14 };
const LEAD = 1.55;            // s: drumul unei note de la inimă la cerc
const INTRO_END = 2.4;        // s: animația copertei la început
const OUTRO_LEN = 1.4;        // s: coperta se închide la final
const qs = new URLSearchParams(location.search);
const DBG = qs.has('dbg');    // timp virtual (teste)
const DEMO = qs.has('demo');  // joc automat

const $ = id => document.getElementById(id);
const stage = $('stage'), cv = $('c'), g = cv.getContext('2d'), ui = $('ui');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, u) => a + (b - a) * u;
const ease = u => { u = clamp(u, 0, 1); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
function Rr(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- stare ---------------- */
let H = 844, SC = 1, DPR = 1, SAT = 0, SAB = 0, CW = 390, VH = 844;
let LY = {};                 // geometrie
let state = 'load';          // load | title | play | final
let mode = 1;                // 1 = o persoană, două mâini · 2 = doi jucători
let calib = store.get('puls_calib', 0);       // ms
let showVers = store.get('puls_vers', true);
const IMG = {};
let BG = null, HEART = null, SLEEVE = null, CRACKS = [];

/* ================= geometrie ================= */
function layout() {
  const vw = window.innerWidth, vh = window.innerHeight;
  let cw = vw;
  if (cw > vh * 0.75) cw = Math.round(vh * 0.6);       // ecran lat: coloană verticală
  SC = cw / W; H = vh / SC;
  if (H < 600) { SC = vh / 600; cw = Math.round(W * SC); H = 600; }
  CW = cw; VH = vh;
  stage.style.width = cw + 'px';
  DPR = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(cw * DPR); cv.height = Math.round(vh * DPR);
  ui.style.transform = `scale(${SC})`; ui.style.height = H + 'px';
  const s = getComputedStyle($('safe'));
  SAT = (parseFloat(s.paddingTop) || 0) / SC; SAB = (parseFloat(s.paddingBottom) || 0) / SC;

  const zr = 42, zy = H - SAB - 128;
  const top = SAT + 150, avail = zy - top;
  const hh = Math.min(300, avail * 0.62);
  const hy = top + (avail - zr) * 0.36;
  const hx = W / 2;
  const tearX = y => W * (0.30 + 0.40 * y / H);
  LY = {
    zr, zy, hx, hy, hh, tearX,
    ZL: [W * 0.24, zy], ZR: [W * 0.77, zy],
    AL: [hx - 38, hy + hh * 0.40], AR: [hx + 44, hy + hh * 0.40],
    mid: W * 0.505,
    lettersTop: SAT + 34,
  };
  LY.lettersH = clamp(H - SAB - LY.lettersTop - 470, 140, 360);
  LY.lettersBot = LY.lettersTop + LY.lettersH;
  // jagged tear
  const r = Rr(11), tp = [];
  for (let y = -30; y <= H + 30; y += 4) tp.push([tearX(y) + (r() - .5) * 7 + Math.sin(y * .05) * 3, y]);
  LY.tp = tp;
  const pl = new Path2D(), pr = new Path2D();
  pl.moveTo(-60, -60); tp.forEach(p => pl.lineTo(p[0], p[1])); pl.lineTo(-60, H + 60); pl.closePath();
  pr.moveTo(W + 60, -60); tp.forEach(p => pr.lineTo(p[0], p[1])); pr.lineTo(W + 60, H + 60); pr.closePath();
  LY.pathL = pl; LY.pathR = pr;

  // UI positions
  const px = v => v + 'px';
  $('hL').style.top = px(SAT + 14); $('hR').style.top = px(SAT + 14); $('pauza').style.top = px(SAT + 10);
  $('hS').style.top = px(SAT + 58); $('sec').style.top = px(SAT + 96);
  $('ahead').style.top = px(SAT + 120); $('aheadT').style.top = px(SAT + 133);
  $('vers').style.bottom = px(SAB + 27);
  $('ems').style.bottom = px(SAB + 6);
  $('titlu').style.top = px(LY.lettersBot + 16);
  $('fCard').style.top = px(LY.lettersBot + 34);
  document.querySelectorAll('.ov').forEach(o => o.style.height = px(H));
  if (IMG.heart) prerender();
}

/* ================= imagini pre-randate ================= */
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
const M = 16;   // margine pentru cutremur
function prerender() {
  const k = DPR * SC;
  // ---- fundal: diagonala ruptă ----
  BG = mkCanvas((W + 2 * M) * k, (H + 2 * M) * k);
  const q = BG.getContext('2d'); q.setTransform(k, 0, 0, k, M * k, M * k);
  const r = Rr(5);
  q.fillStyle = PAPER; q.fillRect(-M, -M, W + 2 * M, H + 2 * M);
  for (let i = 0; i < 9000; i++) { q.fillStyle = `rgba(60,40,20,${r() * .06})`; q.fillRect(r() * (W + 2 * M) - M, r() * (H + 2 * M) - M, 1 + r(), 1); }
  q.save(); q.clip(LY.pathL);
  q.fillStyle = BLK; q.fillRect(-M, -M, W + 2 * M, H + 2 * M);
  for (let i = 0; i < 9000; i++) { q.fillStyle = `rgba(255,255,255,${r() * .05})`; q.fillRect(r() * (W + 2 * M) - M, r() * (H + 2 * M) - M, 1, 1); }
  // trandafirul, discret, pe partea neagră
  const rw = Math.min(300, W * 0.8);
  q.globalAlpha = .2; q.drawImage(IMG.rose, -70, LY.hy - LY.hh * 0.75, rw, rw * IMG.rose.height / IMG.rose.width); q.globalAlpha = 1;
  q.restore();
  // marginea fibroasă a rupturii
  const tp = LY.tp;
  q.strokeStyle = 'rgba(235,232,226,.8)'; q.lineWidth = 1;
  for (let i = 0; i < tp.length - 1; i++) { const p = tp[i]; for (let j = 0; j < 2; j++) { q.beginPath(); q.moveTo(p[0], p[1]); q.lineTo(p[0] - 2 - r() * 6, p[1] + r() * 4); q.stroke(); } }
  q.fillStyle = 'rgba(235,232,226,.92)'; q.beginPath(); q.moveTo(tp[0][0], tp[0][1]);
  tp.forEach(p => q.lineTo(p[0], p[1])); for (let i = tp.length - 1; i >= 0; i--) { const p = tp[i]; q.lineTo(p[0] - 1.5 - Math.abs(Math.sin(i * 1.7)) * 2.5, p[1]); } q.closePath(); q.fill();
  // cercuri fixe în jurul inimii
  q.strokeStyle = 'rgba(227,38,43,.30)'; q.lineWidth = 2; q.beginPath(); q.arc(LY.hx, LY.hy + 8, LY.hh * 0.5, 0, 7); q.stroke();
  q.strokeStyle = 'rgba(227,38,43,.15)'; q.lineWidth = 1.5; q.beginPath(); q.arc(LY.hx, LY.hy + 8, LY.hh * 0.61, 0, 7); q.stroke();

  // ---- inima: varianta neagră (hârtie) și albă (negru) ----
  const hh = LY.hh * 1.12, hw = hh * IMG.heart.width / IMG.heart.height;
  const hk = mkCanvas(hw * k, hh * k), hwc = mkCanvas(hw * k, hh * k);
  hk.getContext('2d').drawImage(IMG.heart, 0, 0, hk.width, hk.height);
  const q2 = hwc.getContext('2d'); q2.drawImage(IMG.heart, 0, 0, hwc.width, hwc.height); q2.globalCompositeOperation = 'source-in'; q2.fillStyle = '#f2efe9'; q2.fillRect(0, 0, hwc.width, hwc.height);
  HEART = { k: hk, w: hwc, aspect: IMG.heart.width / IMG.heart.height };

  // ---- coperta exterioară ștanțată: PULS ----
  SLEEVE = mkCanvas(W * k, H * k);
  const s = SLEEVE.getContext('2d'); s.setTransform(k, 0, 0, k, 0, 0);
  s.fillStyle = '#0e0e0e'; s.fillRect(0, 0, W, H);
  const r2 = Rr(9);
  for (let i = 0; i < 7000; i++) { s.fillStyle = `rgba(255,255,255,${r2() * .035})`; s.fillRect(r2() * W, r2() * H, 1, 1); }
  s.globalCompositeOperation = 'destination-out';
  lettersPath(s, 'fill');
  s.globalCompositeOperation = 'source-over';
  s.strokeStyle = 'rgba(255,255,255,.10)'; s.lineWidth = 1; lettersPath(s, 'stroke');
  s.strokeStyle = 'rgba(255,255,255,.07)'; s.strokeRect(10, LY.lettersTop - 10, W - 20, LY.lettersH + 20);
  s.fillStyle = PAPER; s.font = '700 11px Mono'; s.textAlign = 'center';
  if (s.letterSpacing !== undefined) s.letterSpacing = '3px';
  s.fillText('HOLY MOLLY · PULS', W / 2, LY.lettersBot + 2);
  // cracks pentru refren
  const rc = Rr(21); CRACKS = [];
  function crack(x, y, len, a, w, d) {
    if (d > 5 || len < 8) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    CRACKS.push([x, y, (x + x2) / 2 + (rc() - .5) * 10, (y + y2) / 2, x2, y2, w, d]);
    crack(x2, y2, len * .78, a + (rc() - .5) * .8, w * .8, d + 1); if (rc() < .55) crack(x2, y2, len * .6, a + (rc() < .5 ? -.9 : .9), w * .6, d + 1);
  }
  [[50, H], [140, H], [250, H], [345, H], [200, H], [0, H * .6], [W, H * .5]].forEach((p, i) => crack(p[0], p[1], 80 + rc() * 50, i === 5 ? -0.3 : i === 6 ? Math.PI + 0.3 : -Math.PI / 2 + (rc() - .5) * .6, 5, 0));
}
function lettersPath(s, how) {
  const top = LY.lettersTop + 6, h = LY.lettersH - 12, w = W - 44;
  s.save();
  s.font = '400 200px Anton'; s.textBaseline = 'alphabetic'; s.textAlign = 'left';
  if (s.letterSpacing !== undefined) s.letterSpacing = '0px';
  const m = s.measureText('PULS');
  const asc = m.actualBoundingBoxAscent || 160, des = m.actualBoundingBoxDescent || 0;
  const tw = (m.actualBoundingBoxRight || m.width) - (m.actualBoundingBoxLeft ? -m.actualBoundingBoxLeft : 0);
  s.translate(22, top); s.scale(w / tw, h / (asc + des)); s.translate(m.actualBoundingBoxLeft || 0, asc);
  if (how === 'fill') { s.fillStyle = '#000'; s.fillText('PULS', 0, 0); }
  else s.strokeText('PULS', 0, 0);
  s.restore();
}

/* ================= audio ================= */
let AC = null, BUF = null, SRC = null, T0 = 0, paused = false, pauseT = 0, base = null;
let vT = 0, vRun = false, vPerf0 = 0;   // timp virtual (DBG)
function ensureAC() {
  if (AC) return;
  const C = window.AudioContext || window.webkitAudioContext;
  AC = new C({ latencyHint: 'interactive' });
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
}
async function loadAudio(onProg) {
  const r = await fetch('puls.mp3');
  const total = +r.headers.get('content-length') || 6.8e6;
  let ab;
  if (r.body && r.body.getReader) {
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onProg(got / total); }
    const u = new Uint8Array(got); let o = 0; parts.forEach(p => { u.set(p, o); o += p.length; }); ab = u.buffer;
  } else ab = await r.arrayBuffer();
  ensureAC();
  BUF = await new Promise((ok, ko) => AC.decodeAudioData(ab, ok, ko));
}
function stopSrc() { if (SRC) { try { SRC.onended = null; SRC.stop(); } catch (e) {} try { SRC.disconnect(); } catch (e) {} SRC = null; } }
function startSong(from) {
  if (DBG) { vT = from; vRun = true; vPerf0 = performance.now() - from * 1000; paused = false; return; }
  ensureAC(); if (AC.state !== 'running') AC.resume();
  stopSrc();
  SRC = AC.createBufferSource(); SRC.buffer = BUF; SRC.connect(AC.destination);
  const when = AC.currentTime + 0.15;
  SRC.start(when, Math.max(0, from + MP3_OFF));
  T0 = when - from; base = null; paused = false;
}
function ctxAt(perf) {
  let est;
  if (AC.getOutputTimestamp) { const o = AC.getOutputTimestamp(); if (o && o.performanceTime > 0 && o.contextTime > 0) est = o.contextTime - o.performanceTime / 1000; }
  if (est === undefined) est = AC.currentTime - (AC.outputLatency || AC.baseLatency || 0) - performance.now() / 1000;
  if (base === null || Math.abs(est - base) > 0.035) base = est; else base += (est - base) * 0.04;
  return base + perf / 1000;
}
function fixPerf(ts) { const n = performance.now(); return (ts > 0 && Math.abs(ts - n) < 1000) ? ts : n; }
function songAt(perf) {
  if (paused) return pauseT;
  if (DBG) return vRun ? (perf - vPerf0) / 1000 : vT;
  if (!AC || !SRC) return -10;
  return ctxAt(perf) - T0 - calib / 1000;
}
function pause() {
  if (state !== 'play' || paused) return;
  pauseT = songAt(performance.now()); paused = true;
  if (DBG) vRun = false; else if (AC) AC.suspend();
  $('pauzaOv').classList.remove('hidden');
}
function resume() {
  $('pauzaOv').classList.add('hidden');
  if (DBG) { vPerf0 = performance.now() - pauseT * 1000; vRun = true; paused = false; return; }
  AC.resume().then(() => { base = null; paused = false; });
}

/* ================= notele ================= */
let heads = [], HL = [[], []], hIdx = [0, 0], pairs = [];
let ST = null, FX = [], pressed = [new Set(), new Set()], zoneT = [-9, -9];
let lastHit = -9, lastDouble = -9, pulsFlash = -9, redFlash = -9, bump = 0;
function newStats() {
  const h = () => ({ n: 0, sumS: 0, hits: 0, sumAbs: 0, perf: 0, bine: 0, ok: 0, miss: 0, pts: 0, combo: 0, maxCombo: 0 });
  return { h: [h(), h()], sync: { n: 0, sum: 0, both: 0, sumDs: 0, pts: 0 }, combo: 0, maxCombo: 0 };
}
function sectionAt(t) { for (const s of N.sect) if (t >= s[1] && t < s[2]) return s; return N.sect[N.sect.length - 1]; }
function buildHeads() {
  heads = []; HL = [[], []]; hIdx = [0, 0]; pairs = [];
  const src = mode === 2 ? N.n2 : N.n1;
  for (const [t, side, dur, tag] of src) {
    const sec = sectionAt(t)[3];
    const mk = hand => ({ t, hand, dur, tag, sec, j: false, miss: false, s: 0, err: 0, tHit: 0, holding: null, holdOK: false, broken: false, pair: null });
    if (side === 'B') {
      const a = mk(0), b = mk(1), p = { a, b, done: false, t };
      a.pair = p; b.pair = p; pairs.push(p); heads.push(a, b); HL[0].push(a); HL[1].push(b);
    } else { const h = mk(side === 'L' ? 0 : 1); heads.push(h); HL[h.hand].push(h); }
  }
}
function resetGame() {
  buildHeads(); ST = newStats(); FX = []; pressed = [new Set(), new Set()]; zoneT = [-9, -9];
  lastHit = -9; lastDouble = -9; pulsFlash = -9; redFlash = -9; bump = 0; hudCache = {};
  curLine = -2; $('vers').style.opacity = 0;
}
function gradeOf(a) { return a <= WIN.perf ? 'PERFECT' : a <= WIN.bine ? 'BINE' : 'OK'; }
function scoreOf(a) { return a <= 0.025 ? 1 : Math.max(0, 1 - (a - 0.025) / 0.115); }
function press(hand, ts, pid) {
  pressed[hand].add(pid); zoneT[hand] = ts;
  const L = HL[hand]; let best = null, bd = 1e9;
  for (let i = hIdx[hand]; i < L.length; i++) {
    const h = L[i]; if (h.t - ts > WIN.ok) break; if (h.j) continue;
    const d = Math.abs(h.t - ts); if (d <= WIN.ok && d < bd) { bd = d; best = h; }
  }
  if (best) judge(best, ts, pid);
}
function release(pid, ts) {
  pressed[0].delete(pid); pressed[1].delete(pid);
  for (const h of heads) {
    if (h.holding !== pid) continue;
    h.holding = null;
    if (ts < h.t + h.dur - 0.15) {
      h.broken = true; const st = ST.h[h.hand]; st.sumS -= h.s * 0.4; h.s *= 0.6;
      addFx('judge', { hand: h.hand, text: 'RUPT', col: RED });
    } else completeHold(h);
  }
}
function completeHold(h) {
  h.holdOK = true; h.holding = null;
  const st = ST.h[h.hand]; const add = 50; st.pts += add;
  zoneT[h.hand] = h.t + h.dur; lastHit = h.t + h.dur;
}
function judge(h, ts, pid) {
  const e = ts - h.t, a = Math.abs(e);
  h.j = true; h.err = e; h.tHit = ts; h.s = scoreOf(a);
  const st = ST.h[h.hand], gr = gradeOf(a);
  st.n++; st.sumS += h.s; st.hits++; st.sumAbs += a;
  if (gr === 'PERFECT') st.perf++; else if (gr === 'BINE') st.bine++; else st.ok++;
  // combo (comun la 1 jucător, separat la 2)
  if (mode === 1) { ST.combo++; ST.maxCombo = Math.max(ST.maxCombo, ST.combo); st.pts += Math.round(100 * h.s * (1 + Math.min(ST.combo, 50) / 50)); }
  else { st.combo++; st.maxCombo = Math.max(st.maxCombo, st.combo); st.pts += Math.round(100 * h.s * (1 + Math.min(st.combo, 50) / 50)); }
  if (h.dur > 0) h.holding = pid;
  lastHit = ts;
  addFx('judge', { hand: h.hand, text: gr, col: null });
  addFx('zone', { hand: h.hand, red: !!h.pair });
  if (h.pair) checkPair(h.pair);
}
function miss(h) {
  h.j = true; h.miss = true; h.s = 0;
  const st = ST.h[h.hand]; st.n++; st.miss++;
  if (mode === 1) ST.combo = 0; else st.combo = 0;
  addFx('judge', { hand: h.hand, text: 'RATAT', col: 'miss' });
  if (h.pair) checkPair(h.pair);
}
function checkPair(p) {
  if (p.done || !p.a.j || !p.b.j) return;
  p.done = true; const S = ST.sync; S.n++;
  if (p.a.miss || p.b.miss) return;
  const ds = Math.abs(p.a.tHit - p.b.tHit);
  const ss = ds <= 0.012 ? 1 : Math.max(0, 1 - (ds - 0.012) / 0.1);
  S.sum += ss; S.both++; S.sumDs += ds;
  const bonus = Math.round(60 * ss);
  if (mode === 1) S.pts += bonus; else { ST.h[0].pts += bonus / 2 | 0; ST.h[1].pts += bonus / 2 | 0; }
  const late = p.a.tHit > p.b.tHit ? 0 : 1;
  const who = mode === 1 ? (late === 0 ? 'S' : 'D') : (late === 0 ? 'J1' : 'J2');
  addFx('sync', { text: ds <= 0.025 ? 'SINCRON!' : `${who} +${Math.round(ds * 1000)} ms`, good: ds <= 0.025 });
  if (ss > 0.4) addFx('ring', { s: ss });
  lastDouble = Math.max(p.a.tHit, p.b.tHit);
  if (p.a.tag === 'puls' || p.a.tag === 'sus') pulsFlash = lastDouble;
  if (p.a.sec === 'drop' || p.a.sec === 'outro') { redFlash = lastDouble; bump = Math.min(1, bump + 0.5); }
}
function updateNotes(now) {
  for (let hand = 0; hand < 2; hand++) {
    const L = HL[hand];
    while (hIdx[hand] < L.length && L[hIdx[hand]].j && !L[hIdx[hand]].holding) hIdx[hand]++;
    for (let i = hIdx[hand]; i < L.length; i++) {
      const h = L[i]; if (h.t > now + 0.2) break;
      if (!h.j && now - h.t > WIN.ok) miss(h);
      if (h.holding !== null && now >= h.t + h.dur) completeHold(h);
    }
  }
}
/* joc automat (demo / teste) */
const DR = Rr(77);
function demo(now) {
  for (let hand = 0; hand < 2; hand++) {
    const L = HL[hand];
    for (let i = hIdx[hand]; i < L.length; i++) {
      const h = L[i]; if (h.t > now + 0.1) break;
      if (!h.j) {
        if (h.dErr === undefined) h.dErr = (DR() - .5) * 0.05 + (hand ? 0.006 : -0.004);
        if (now >= h.t + h.dErr) press(hand, h.t + h.dErr, 'demo' + hand);
      }
      if (h.holding === 'demo' + hand && now >= h.t + h.dur - 0.05) release('demo' + hand, now);
    }
    if (pressed[hand].has('demo' + hand) && !L.some(h => h.holding === 'demo' + hand)) pressed[hand].delete('demo' + hand);
  }
}

/* ================= efecte ================= */
function addFx(type, o) { o.type = type; o.t0 = nowR; FX.push(o); if (FX.length > 60) FX.shift(); }
let nowR = 0;   // timpul piesei pentru randare

/* ================= versuri ================= */
let LYR = [], curLine = -2, versText = null;
function norm(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function syl(s) { const m = s.toLowerCase().match(/[aăâeiîouy]+/g); return m ? m.length : 1; }
function headerKind(line) {
  const h = line.replace(/[\[\]():#*]/g, '').trim().toLowerCase();
  if (h.length > 28) return null;
  if (/^pre[\s-]?refren|^pre[\s-]?chorus/.test(h)) return 'pre';
  if (/^refren|^chorus|^hook/.test(h)) return 'refren';
  if (/^strof|^vers(e|ul)?\b|^verse/.test(h)) return 'strofa';
  if (/^outro/.test(h)) return 'outro';
  if (/^intro/.test(h)) return 'intro';
  if (/^(pod|bridge|punte)/.test(h)) return 'pod';
  return null;
}
function placeLines(lines, span) {
  // DP: liniile pe candidați (opturi cu voce), proporțional cu silabele
  const sy = lines.map(syl), tot = sy.reduce((a, b) => a + b, 0);
  const t0 = span.t0, t1 = span.t1, C = span.c, n = lines.length;
  const target = []; let cum = 0; for (let i = 0; i < n; i++) { target.push(t0 + (t1 - t0) * cum / tot); cum += sy[i]; }
  if (C.length < n) return target;
  const INF = 1e9, m = C.length;
  const cost = (i, j) => Math.abs(C[j][0] - target[i]) - 0.12 * C[j][1];
  let prev = new Array(m).fill(INF), from = [];
  for (let j = 0; j < m; j++) prev[j] = cost(0, j);
  from.push(new Array(m).fill(-1));
  for (let i = 1; i < n; i++) {
    const cur = new Array(m).fill(INF), fr = new Array(m).fill(-1);
    let bestV = INF, bestJ = -1;
    for (let j = 0; j < m; j++) {
      if (j > 0 && prev[j - 1] < bestV) { bestV = prev[j - 1]; bestJ = j - 1; }
      if (bestJ >= 0) { cur[j] = bestV + cost(i, j); fr[j] = bestJ; }
    }
    prev = cur; from.push(fr);
  }
  let j = 0; for (let k = 1; k < m; k++) if (prev[k] < prev[j]) j = k;
  const out = new Array(n);
  for (let i = n - 1; i >= 0; i--) { out[i] = C[j][0]; j = from[i][j]; }
  return out;
}
function buildLyrics(txt) {
  LYR = [];
  if (!txt) return;
  const blocks = []; let cur = null;
  for (const raw of txt.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const k = headerKind(line);
    if (k) { cur = { k, lines: [] }; blocks.push(cur); continue; }
    if (!cur) { cur = { k: null, lines: [] }; blocks.push(cur); }
    cur.lines.push(line);
  }
  // taulă fixă: dacă textul este cel al piesei (aceleași versuri, în aceeași ordine), se folosesc timpii măsurați pe voce
  const all = blocks.flatMap(b => b.lines);
  if (N.lt && all.length === N.lt.t.length && N.lt.sig.every(([i, w]) => norm(all[i]).includes(w))) {
    all.forEach((l, i) => LYR.push({ t: N.lt.t[i], text: l, end: N.lt.e[i] }));
    LYR.fixed = true;
    return;
  }
  const spans = N.lyr.map(s => Object.assign({ used: false }, s));
  const put = (lines, sp) => {
    const st = placeLines(lines, sp);
    lines.forEach((l, i) => LYR.push({ t: st[i], text: l, end: i < lines.length - 1 ? st[i + 1] : sp.t1 + 1.2 }));
  };
  const hasHeaders = blocks.some(b => b.k && b.k !== 'intro');
  if (hasHeaders) {
    let ptr = 0;
    for (const b of blocks) {
      if (!b.lines.length) continue;
      let idx = -1;
      for (let i = ptr; i < spans.length; i++) if (!spans[i].used && spans[i].k === b.k) { idx = i; break; }
      if (idx < 0) for (let i = ptr; i < spans.length; i++) if (!spans[i].used) { idx = i; break; }
      if (idx < 0) break;
      spans[idx].used = true; ptr = idx + 1; put(b.lines, spans[idx]);
    }
  } else {
    // fără titluri de secțiuni: liniile se împart pe toate zonele cu voce
    const lines = blocks.flatMap(b => b.lines), D = spans.reduce((a, s) => a + s.t1 - s.t0, 0);
    const sy = lines.map(syl), tot = sy.reduce((a, b) => a + b, 0);
    let i = 0, cumS = 0, cumD = 0;
    for (const sp of spans) {
      cumD += sp.t1 - sp.t0; const chunk = [];
      while (i < lines.length && (cumS + sy[i] / 2) / tot <= cumD / D + 1e-9) { chunk.push(lines[i]); cumS += sy[i]; i++; }
      if (chunk.length) put(chunk, sp);
    }
  }
  LYR.sort((a, b) => a.t - b.t);
}
function updateLyrics(now) {
  const el = $('vers');
  if (!showVers || !LYR.length || state !== 'play') { if (curLine !== -2) { el.style.opacity = 0; curLine = -2; } return; }
  let k = -1;
  for (let i = 0; i < LYR.length; i++) { if (LYR[i].t - 0.2 <= now && now < LYR[i].end - 0.05) k = i; if (LYR[i].t > now) break; }
  if (k !== curLine) {
    curLine = k;
    if (k < 0) el.style.opacity = 0; else { $('versT').textContent = LYR[k].text; el.style.opacity = 1; }
  }
}

/* ================= HUD ================= */
let hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
const pct = (a, n) => n ? Math.round(100 * a / n) + '%' : '—';
function updateHud(now) {
  const a = ST.h[0], b = ST.h[1], S = ST.sync;
  if (mode === 1) {
    setTxt('hL', `RITM S · ${pct(a.sumS, a.n)}`); setTxt('hR', `RITM D · ${pct(b.sumS, b.n)}`);
    setTxt('hS', S.n ? `SINCRONIE MÂINI ${pct(S.sum, S.n)} · ±${S.both ? Math.round(S.sumDs / S.both * 1000) : '—'} ms` : 'SINCRONIE MÂINI —');
  } else {
    setTxt('hL', `J1 · RITM ${pct(a.sumS, a.n)}`); setTxt('hR', `J2 · RITM ${pct(b.sumS, b.n)}`);
    setTxt('hS', S.n ? `SINCRONIE ÎNTRE VOI ${pct(S.sum, S.n)}` : 'SINCRONIE ÎNTRE VOI —');
    const ra = a.n ? a.sumS / a.n : 0.5, rb = b.n ? b.sumS / b.n : 0.5;
    const w = Math.round(100 * (0.5 + clamp((ra - rb) * 2.5, -0.5, 0.5)));
    if (hudCache.aw !== w) { hudCache.aw = w; $('ahead').firstElementChild.style.width = w + '%'; }
    setTxt('aheadT', a.n < 4 ? 'cine e mai aproape de ritm?' : Math.abs(ra - rb) < 0.005 ? 'egalitate' : `mai aproape de ritm: ${ra > rb ? 'J1' : 'J2'}`);
  }
  const s = sectionAt(now);
  setTxt('sec', s[3] === 'intro' ? '' : s[0]);
  const ho = now < 1.8 ? '0' : '1'; if (hudCache.ho !== ho) { hudCache.ho = ho; $('hud').style.opacity = ho; }
}

/* ================= desen ================= */
function circle(x, y, r, f, s, w) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.stroke(); } }
function glow(x, y, r, col, a) { if (a <= 0.01) return; g.save(); g.globalAlpha = Math.min(1, a); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(227,38,43,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); }
function ecgShape(dt) {   // dt în secunde față de bătaie
  const P = [[-0.07, 0], [-0.045, 0.12], [-0.03, 0], [-0.018, -0.22], [0, 1], [0.016, -0.5], [0.03, 0], [0.08, 0], [0.12, 0.2], [0.17, 0]];
  if (dt <= P[0][0] || dt >= P[P.length - 1][0]) return 0;
  for (let i = 1; i < P.length; i++) if (dt < P[i][0]) { const a = P[i - 1], b = P[i]; return lerp(a[1], b[1], (dt - a[0]) / (b[0] - a[0])); }
  return 0;
}
function ecgLine(A, Z, now, amp, col, w) {
  const n = 90, dx = Z[0] - A[0], dy = Z[1] - A[1], Ln = Math.hypot(dx, dy), nx = -dy / Ln, ny = dx / Ln;
  g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = i / n, tt = now + (1 - u) * LEAD;    // momentul care ajunge la cerc când punctul ajunge acolo
    const k = Math.round((tt - N.ph) / BEAT), bt = N.ph + k * BEAT;
    const d = amp * ecgShape(tt - bt) * Math.min(1, u * 4);
    const x = A[0] + dx * u + nx * d, y = A[1] + dy * u + ny * d;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
}
function notePos(hand, u) { const A = hand ? LY.AR : LY.AL, Z = hand ? LY.ZR : LY.ZL; return [lerp(A[0], Z[0], u), lerp(A[1], Z[1], u)]; }
function drawNote(x, y, r, hand, red, alpha) {
  g.globalAlpha = alpha;
  circle(x, y, r, red ? RED : (hand ? INK : PAPER));
  circle(x, y, r * .45, hand ? PAPER : BLK);
  g.globalAlpha = 1;
}
function drawScene(now, tReal) {
  const sec = sectionAt(now), kind = sec[3];
  // ---- intensitate cutremur ----
  let quake = kind === 'refren' ? 0.25 : 0;
  let holdQ = 0;
  for (const h of heads) {
    if (h.tag === 'acum' && now >= h.t - 0.05 && now <= h.t + h.dur + 0.3) {
      const u = clamp((now - h.t) / h.dur, 0, 1);
      holdQ = Math.max(holdQ, (h.holding !== null ? 0.35 + 0.65 * u : 0.25 * u) * (now > h.t + h.dur ? Math.max(0, 1 - (now - h.t - h.dur) / 0.3) : 1));
    }
  }
  quake = Math.max(quake, holdQ);
  bump *= 0.9;
  const shakeA = (quake * 5 + bump * 4) * (DBG && !vRun ? 0 : 1);
  const sx = (Math.random() - .5) * 2 * shakeA, sy = (Math.random() - .5) * 2 * shakeA;
  g.save(); g.translate(sx, sy);
  g.drawImage(BG, -M, -M, W + 2 * M, H + 2 * M);

  // ---- roșu pe drop ----
  const rf = Math.max(0, 1 - (now - redFlash) / 0.35);
  if (rf > 0) { g.fillStyle = `rgba(227,38,43,${0.12 * rf})`; g.fillRect(-M, -M, W + 2 * M, H + 2 * M); }

  // ---- inima ----
  const k = Math.floor((now - N.ph) / BEAT), bt = N.ph + k * BEAT, bdt = now - bt;
  const energy = { intro: .3, strofa: .45, pre: .6, refren: 1, drop: .9, respira: .35, outro: .85, end: .2 }[kind] || .4;
  const beatEnv = now > 0 ? Math.exp(-bdt * 7) : 0;
  const hitEnv = Math.max(0, Math.exp(-(now - lastHit) * 9));
  const dblEnv = Math.max(0, Math.exp(-(now - lastDouble) * 6));
  const hs = 1 + 0.03 * beatEnv * energy + 0.05 * hitEnv + 0.04 * dblEnv + quake * 0.02 * Math.sin(tReal * 40);
  glow(LY.hx, LY.hy, LY.hh * 1.0, 'rgba(227,38,43,.9)', 0.18 + 0.22 * energy * beatEnv + 0.3 * dblEnv + quake * 0.35);
  // inele
  circle(LY.hx, LY.hy + 8, LY.hh * (0.44 + 0.04 * beatEnv), null, `rgba(227,38,43,${0.25 + 0.55 * beatEnv * energy})`, 2.5);
  for (const f of FX) if (f.type === 'ring') {
    const a = (now - f.t0) / 0.9; if (a < 0 || a > 1) continue;
    circle(LY.hx, LY.hy + 8, LY.hh * 0.45 + a * 190, null, `rgba(227,38,43,${(1 - a) * 0.85 * f.s})`, 3 * (1 - a) + 1);
  }
  const hh = LY.hh * hs, hw = hh * HEART.aspect, hx = LY.hx - hw / 2, hy0 = LY.hy - hh / 2;
  g.save(); g.clip(LY.pathR); g.drawImage(HEART.k, hx, hy0, hw, hh); g.restore();
  g.save(); g.clip(LY.pathL); g.drawImage(HEART.w, hx, hy0, hw, hh); g.restore();

  // ---- fisuri (refren) ----
  if (quake > 0.05) {
    g.strokeStyle = RED; g.lineCap = 'round';
    for (const c of CRACKS) {
      const show = clamp(quake * 1.4 - c[7] * 0.22, 0, 0.85); if (show <= 0) continue;
      g.globalAlpha = show; g.lineWidth = c[6]; g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[2], c[3]); g.lineTo(c[4], c[5]); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // ---- PULS vertical ----
  const pf = Math.max(0, 1 - (now - pulsFlash) / 0.7);
  if (pf > 0 || (kind === 'refren' && quake > 0.3)) {
    const a = Math.max(pf, kind === 'refren' ? (quake - 0.3) * 0.6 : 0);
    g.save(); g.fillStyle = `rgba(227,38,43,${0.9 * a})`; g.font = '400 92px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.translate(48, LY.zy - 230); g.rotate(-Math.PI / 2); g.fillText('PULS', 0, 0); g.restore();
    g.save(); g.fillStyle = `rgba(227,38,43,${0.9 * a})`; g.font = '400 92px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.translate(W - 48, LY.hy - 40); g.rotate(Math.PI / 2); g.fillText('PULS', 0, 0); g.restore();
  }

  // ---- linii ECG ----
  const hot = kind === 'refren' || kind === 'drop' || kind === 'outro';
  const amp = hot ? 20 : 14;
  if (state === 'play' || state === 'final') {
    const fadeIn = clamp((now - 1.4) / 1.0, 0, 1);
    g.globalAlpha = fadeIn;
    g.save(); g.clip(LY.pathL); ecgLine(LY.AL, LY.ZL, now, amp, hot ? RED : 'rgba(235,232,226,.85)', hot ? 2.6 : 2); g.restore();
    g.save(); g.clip(LY.pathR); ecgLine(LY.AR, LY.ZR, now, amp, hot ? RED : 'rgba(17,17,17,.85)', hot ? 2.6 : 2); g.restore();
    g.globalAlpha = 1;

    // ---- note ----
    drawNotes(now);
    // ---- cercuri de atingere ----
    g.globalAlpha = fadeIn;
    drawZone(0, now); drawZone(1, now);
    g.globalAlpha = 1;
    drawFx(now);
  }
  g.restore();
}
function drawNotes(now) {
  const vis = [];
  for (let hand = 0; hand < 2; hand++) {
    const L = HL[hand];
    for (let i = Math.max(0, hIdx[hand] - 6); i < L.length; i++) {
      const h = L[i]; if (h.t - LEAD > now) break;
      const end = h.t + h.dur;
      if (h.j && !h.holding && !(h.miss && now < h.t + 0.35)) continue;
      vis.push(h);
    }
  }
  // fire roșii între notele duble
  g.save(); g.setLineDash([3, 4]); g.strokeStyle = RED; g.lineWidth = 2;
  for (const h of vis) if (h.pair && h.hand === 0 && !h.j && !h.pair.b.j) {
    const u = 1 - (h.t - now) / LEAD; if (u < 0.05) continue;
    const a = notePos(0, Math.min(u, 1)), b = notePos(1, Math.min(u, 1));
    g.globalAlpha = clamp(u * 2, 0, 1) * 0.9; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
  // note lungi
  for (const h of vis) if (h.dur > 0 && !h.broken && !h.holdOK) {
    const u0 = h.holding !== null ? 1 : clamp(1 - (h.t - now) / LEAD, 0, 1.15);
    const u1 = clamp(1 - (h.t + h.dur - now) / LEAD, 0, 1);
    if (h.miss) continue;
    const a = notePos(h.hand, Math.min(u0, 1)), b = notePos(h.hand, u1);
    const r = 6 + 7 * Math.min(1, u0);
    g.save(); g.clip(h.hand ? LY.pathR : LY.pathL);
    g.lineCap = 'round'; g.strokeStyle = h.pair ? 'rgba(227,38,43,.55)' : (h.hand ? 'rgba(17,17,17,.45)' : 'rgba(235,232,226,.5)');
    g.lineWidth = r * 1.3; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.restore();
    if (h.holding !== null) {
      const p = notePos(h.hand, 1), u = clamp((now - h.t) / h.dur, 0, 1);
      g.strokeStyle = RED; g.lineWidth = 4; g.beginPath(); g.arc(p[0], p[1], LY.zr + 6, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke();
    }
  }
  // capetele notelor
  for (const h of vis) {
    if (h.holding !== null) continue;
    const u = 1 - (h.t - now) / LEAD;
    if (u < 0 || u > 1.3) continue;
    const p = notePos(h.hand, u), r = 6 + 7 * Math.min(1, u);
    if (h.miss) { drawNote(p[0], p[1], r, h.hand, false, 0.35 * (1 - (now - h.t) / 0.35)); continue; }
    drawNote(p[0], p[1], r, h.hand, !!h.pair, clamp(u * 3, 0, 1) * (u > 1 ? clamp(1 - (u - 1) * 4, 0, 1) : 1));
  }
}
function drawZone(hand, now) {
  const Z = hand ? LY.ZR : LY.ZL, r = LY.zr, onBlack = hand === 0, c1 = onBlack ? PAPER : INK;
  const down = pressed[hand].size > 0;
  circle(Z[0], Z[1], r, down ? (onBlack ? 'rgba(235,232,226,.16)' : 'rgba(17,17,17,.12)') : (onBlack ? 'rgba(235,232,226,.05)' : 'rgba(17,17,17,.04)'), c1, 3);
  circle(Z[0], Z[1], r * .62, null, c1, 1.2);
  // inel care se închide pe bătaie
  const k = Math.round((now - N.ph) / BEAT), bdt = now - (N.ph + k * BEAT);
  if (bdt < 0 && bdt > -0.25) circle(Z[0], Z[1], r * (1 + (-bdt) * 1.6), null, onBlack ? 'rgba(235,232,226,.35)' : 'rgba(17,17,17,.3)', 1.5);
  for (const f of FX) if (f.type === 'zone' && f.hand === hand) {
    const a = (now - f.t0) / 0.3; if (a < 0 || a > 1) continue;
    circle(Z[0], Z[1], r * (1 + a * 0.45), null, f.red ? `rgba(227,38,43,${1 - a})` : (onBlack ? `rgba(235,232,226,${1 - a})` : `rgba(17,17,17,${1 - a})`), 4 * (1 - a) + 1);
    if (a < .5) glow(Z[0], Z[1], r * 1.5, 'rgba(227,38,43,.5)', (0.5 - a) * (f.red ? 1.4 : 0.6));
  }
  g.fillStyle = c1; g.font = '700 10px Mono'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (g.letterSpacing !== undefined) g.letterSpacing = '1px';
  g.fillText(mode === 2 ? (hand ? 'JUCĂTOR 2' : 'JUCĂTOR 1') : (hand ? 'DREAPTA' : 'STÂNGA'), Z[0], Z[1] + r + 17);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
}
function drawFx(now) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const f of FX) {
    const a = (now - f.t0); if (a < 0) continue;
    if (f.type === 'judge' && a < 0.55) {
      const Z = f.hand ? LY.ZR : LY.ZL, al = 1 - a / 0.55;
      g.font = '400 26px Anton'; g.globalAlpha = al;
      g.fillStyle = f.col === 'miss' ? (f.hand ? 'rgba(17,17,17,.55)' : 'rgba(235,232,226,.55)') : f.col ? f.col : (f.hand ? INK : PAPER);
      g.fillText(f.text, Z[0] + (f.hand ? -6 : 6), Z[1] - LY.zr - 40 - a * 30);
      g.globalAlpha = 1;
    } else if (f.type === 'sync' && a < 0.6) {
      const al = 1 - a / 0.6;
      g.font = f.good ? '400 32px Anton' : '400 22px Anton'; g.globalAlpha = al; g.fillStyle = RED;
      g.save(); g.translate(W / 2 + 4, LY.zy - LY.zr - 92 - a * 20); const s = f.good ? 1 + 0.25 * Math.max(0, 1 - a * 6) : 1; g.scale(s, s);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; g.fillText(f.text, 0, 0); g.restore();
      g.globalAlpha = 1;
    }
  }
}
function drawOverlayTexts(now) {
  // număr invers
  const cd = [[2.79, '3'], [3.48, '2'], [4.16, '1'], [4.85, 'PULS!']];
  for (const [t, s] of cd) {
    const a = now - t; if (a < 0 || a > 0.62) continue;
    const al = 1 - a / 0.62, sc = 1 + 0.4 * (1 - Math.min(1, a * 5));
    g.save(); g.globalAlpha = al; g.translate(LY.hx, LY.hy); g.scale(sc, sc);
    g.font = `400 ${s.length > 1 ? 54 : 84}px Anton`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = RED; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(s, 0, 0); g.restore();
  }
  // etichete sincronizate cu vocea (INSPIRĂ, EXPIRĂ, ACUM, CUTREMUR, DE JOS PÂNĂ SUS…)
  for (const [t0, t1, txt, st] of (N.lab || [])) {
    if (now < t0 - 0.15 || now > t1 + 0.35) continue;
    const al = now < t0 ? (now - t0 + 0.15) / 0.15 : now > t1 ? 1 - (now - t1) / 0.35 : 1;
    g.save(); g.globalAlpha = clamp(al, 0, 1); g.font = '400 28px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (g.letterSpacing !== undefined) g.letterSpacing = '3px';
    const jx = st === 'q' ? (Math.random() - .5) * 5 : 0, jy = st === 'q' ? (Math.random() - .5) * 3 : 0, tw = g.measureText(txt).width + 26;
    g.translate(LY.hx + jx, LY.hy + LY.hh * 0.05 + jy);
    g.fillStyle = st === 'k' ? 'rgba(17,17,17,.82)' : 'rgba(227,38,43,.92)';
    g.beginPath(); if (g.roundRect) g.roundRect(-tw / 2, -22, tw, 44, 4); else g.rect(-tw / 2, -22, tw, 44); g.fill();
    g.fillStyle = '#fff'; g.fillText(txt, 1, 2); g.restore();
    if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  }
  // puncte
  if (state === 'play' && now > 2.7) {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (mode === 1) {
      const tot = ST.h[0].pts + ST.h[1].pts + ST.sync.pts;
      g.font = '400 30px Anton'; g.fillStyle = '#fff'; g.shadowColor = '#000'; g.shadowBlur = 8;
      g.fillText(tot.toLocaleString('ro-RO'), W / 2, SAT + 132); g.shadowBlur = 0;
      if (ST.combo >= 10) { g.font = '700 11px Mono'; g.fillStyle = RED; g.fillText(`×${ST.combo}`, W / 2, SAT + 156); }
    } else {
      g.font = '400 24px Anton'; g.shadowBlur = 6;
      g.shadowColor = '#000'; g.fillStyle = PAPER; g.fillText(ST.h[0].pts.toLocaleString('ro-RO'), 52, SAT + 128);
      g.shadowColor = 'rgba(235,232,226,.9)'; g.fillStyle = INK; g.fillText(ST.h[1].pts.toLocaleString('ro-RO'), W - 52, SAT + 128);
      g.shadowBlur = 0;
    }
  }
}
function drawSleeve(off, coverA, tReal) {
  if (off <= -H - 5) return;
  const top = LY.lettersTop + off, h = LY.lettersH;
  if (coverA > 0.01) {
    const pulse = 1 + 0.015 * Math.exp(-((tReal / 1000) % BEAT) * 6);
    const s = Math.max(W - 20, h) * pulse, cx = W / 2, cy = top + h * 0.5;
    g.save(); g.globalAlpha = coverA; g.beginPath(); g.rect(0, top - 12, W, h + 24); g.clip();
    g.fillStyle = '#000'; g.fillRect(0, top - 12, W, h + 24);
    g.drawImage(IMG.cover, cx - s / 2, cy - s * 0.47, s, s); g.restore();
  }
  g.drawImage(SLEEVE, 0, off, W, H);
}

/* ================= bucla ================= */
let finalAt = null, wake = null;
function frame(tReal) {
  requestAnimationFrame(frame);
  if (!BG) return;
  const k = DPR * SC;
  g.setTransform(k, 0, 0, k, 0, 0);
  let now = state === 'play' || state === 'final' ? songAt(performance.now()) : -10;
  nowR = now;
  if (state === 'play') {
    if (DEMO && !paused) demo(now);
    if (!paused) updateNotes(now);
    if (finalAt === null) { updateHud(now); updateLyrics(now); }
    checkEnd(now);
  }
  if (state === 'title' || state === 'load') {
    g.fillStyle = '#0e0e0e'; g.fillRect(0, 0, W, H);
    drawSleeve(0, 1, tReal);
    return;
  }
  drawScene(now, tReal / 1000);
  drawOverlayTexts(now);
  // copertă: se deschide la început, se închide la final
  let off = -H - 10, coverA = 0;
  if (now < INTRO_END) { off = -ease((now - 0.5) / (INTRO_END - 0.6)) * (H + 10); coverA = 1 - clamp((now - 0.1) / 0.7, 0, 1); }
  if (finalAt !== null) { const p = (now - finalAt) / OUTRO_LEN; off = -(1 - ease(p)) * (H + 10); coverA = clamp((p - 0.5) / 0.5, 0, 1); }
  if (state === 'final' && finalAt === null) { off = 0; coverA = 1; }
  drawSleeve(off, coverA, tReal);
  if (state === 'final') { /* cardul e în DOM */ }
}

/* ================= fluxul jocului ================= */
function show(id, on) { $(id).classList.toggle('hidden', !on); }
function toTitle() {
  stopSrc(); paused = false; vRun = false; state = 'title'; finalAt = null;
  show('hud', false); show('final', false); show('pauzaOv', false); show('titlu', true); show('ems', true);
  releaseWake();
}
function startGame(m) {
  if (!BUF && !DBG) { const l = $('incarca'); l.style.color = '#e3262b'; setTimeout(() => l.style.color = '', 400); return; }
  mode = m; resetGame();
  show('titlu', false); show('final', false); show('pauzaOv', false);
  hudCache.ho = '0'; $('hud').style.transition = 'none'; $('hud').style.opacity = '0';
  show('hud', true); show('ahead', mode === 2); show('aheadT', mode === 2);
  void $('hud').offsetWidth; $('hud').style.transition = '';
  $('hS').style.fontSize = mode === 2 ? '12px' : '12.5px';
  state = 'play'; finalAt = null;
  const from = DBG || DEMO ? +(qs.get('t') || 0) : 0;
  startSong(from);
  askWake();
  if (matchMedia('(pointer:coarse)').matches && document.documentElement.requestFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('portrait').catch(() => {}); } catch (e) {} }).catch(() => {});
  }
}
function endGame() {
  // coperta se închide; rezultatele apar în checkEnd()
  show('hud', false);
  releaseWake();
}
function checkEnd(now) {
  if (now >= N.end && finalAt === null) { finalAt = now; endGame(); }
  if (finalAt !== null && state === 'play' && now >= finalAt + OUTRO_LEN + 0.05) { state = 'final'; finalAt = null; showResults(); }
}
function fid(st) { return st.n ? Math.round(100 * st.sumS / st.n) : 0; }
function showResults() {
  show('hud', false);
  const a = ST.h[0], b = ST.h[1], S = ST.sync;
  const fa = fid(a), fb = fid(b), fs = S.n ? Math.round(100 * S.sum / S.n) : 0;
  const ms = st => st.hits ? `fidel ritmului · ±${Math.round(st.sumAbs / st.hits * 1000)} ms` : 'fidel ritmului';
  const dsMs = S.both ? Math.round(S.sumDs / S.both * 1000) : 0;
  $('fL2').textContent = fa + '%'; $('fR2').textContent = fb + '%';
  $('fL3').textContent = ms(a); $('fR3').textContent = ms(b);
  $('fS2').textContent = `${fs}% · ±${dsMs} ms`;
  if (mode === 1) {
    $('fL1').textContent = 'MÂNA STÂNGĂ'; $('fR1').textContent = 'MÂNA DREAPTĂ'; $('fS1').textContent = 'SINCRONIE MÂINI';
    const tot = a.pts + b.pts + S.pts, best = store.get('puls_best', 0);
    if (tot > best) store.set('puls_best', tot);
    const v = fs >= 90 ? 'Aceeași bătaie: mâinile tale bat ca o singură inimă.' : fs >= 75 ? 'Aproape aceeași bătaie. Încă o dată?' : fs >= 55 ? 'Mâinile se caută… dar încă nu se găsesc.' : 'Două inimi diferite. Mai încearcă!';
    $('fV').innerHTML = `<b>${tot.toLocaleString('ro-RO')}</b> puncte${tot > best ? ' · <b style="color:#e3262b">RECORD NOU</b>' : best ? ` · record ${best.toLocaleString('ro-RO')}` : ''}<br>${v}`;
  } else {
    $('fL1').textContent = 'JUCĂTOR 1'; $('fR1').textContent = 'JUCĂTOR 2'; $('fS1').textContent = 'SINCRONIE ÎNTRE VOI';
    const ra = a.n ? a.sumS / a.n : 0, rb = b.n ? b.sumS / b.n : 0;
    const who = Math.abs(ra - rb) < 0.005 ? 'Egalitate: același ritm.' : `Mai fidel ritmului: <b>Jucătorul ${ra > rb ? 1 : 2}</b>`;
    const v = fs >= 85 ? 'Aceeași bătaie. Sunteți sincron!' : fs >= 65 ? 'Bateți aproape împreună.' : 'Fiecare cu pulsul lui… încă o dată?';
    $('fV').innerHTML = `${who}<br>${v}`;
  }
  show('final', true);
}
function askWake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {}); } catch (e) {} }
function releaseWake() { try { if (wake) wake.release(); } catch (e) {} wake = null; }

/* ================= intrare ================= */
function toLogical(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / SC, (e.clientY - r.top) / SC]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (state !== 'play' || paused) return;
  const [x] = toLogical(e);
  const t = songAt(fixPerf(e.timeStamp));
  if (t < 1.5) return;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  press(x < LY.mid ? 0 : 1, t, 'p' + e.pointerId);
}, { passive: false });
const up = e => { if (state !== 'play') return; release('p' + e.pointerId, songAt(fixPerf(e.timeStamp))); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchstart', e => { if (e.target === cv) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
document.addEventListener('dblclick', e => e.preventDefault());
const KEYL = ['KeyF', 'KeyD', 'KeyS', 'KeyA', 'ArrowLeft'], KEYR = ['KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'ArrowRight'];
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') paused ? resume() : pause(); return; }
  if (state !== 'play' || paused || e.repeat) return;
  const hand = KEYL.includes(e.code) ? 0 : KEYR.includes(e.code) ? 1 : -1; if (hand < 0) return;
  e.preventDefault(); press(hand, songAt(fixPerf(e.timeStamp)), 'k' + e.code);
});
window.addEventListener('keyup', e => { if (state === 'play') release('k' + e.code, songAt(fixPerf(e.timeStamp))); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

/* ================= butoane ================= */
$('b1').onclick = () => startGame(1);
$('b2').onclick = () => startGame(2);
$('bAj').onclick = () => show('ajutor', true);
$('ajOk').onclick = () => show('ajutor', false);
$('bVers').onclick = () => { showVers = !showVers; store.set('puls_vers', showVers); setVersBtn(); };
function setVersBtn() { $('bVers').textContent = versText ? `VERSURI: ${showVers ? 'DA' : 'NU'}` : 'VERSURI: —'; $('bVers').disabled = !versText; $('bVers').style.opacity = versText ? 1 : .45; }
$('pauza').onclick = pause;
$('pCont').onclick = resume;
$('pRe').onclick = () => { show('pauzaOv', false); paused = false; if (AC && AC.state === 'suspended') AC.resume(); startGame(mode); };
$('pMen').onclick = () => { if (AC && AC.state === 'suspended') AC.resume(); toTitle(); };
$('fDin').onclick = () => startGame(mode);
$('fMen').onclick = toTitle;
$('lSp').href = LINKS.spotify; $('lYt').href = LINKS.youtube;

/* ---- sincronizare audio ---- */
let CAL = null;
function setCalTxt() { $('sVal').textContent = (calib >= 0 ? '+' : '−') + Math.abs(Math.round(calib)) + ' ms'; }
$('bSync').onclick = () => { show('sincro', true); setCalTxt(); dots(0, 0); };
$('sOk').onclick = () => { show('sincro', false); CAL = null; store.set('puls_calib', calib); };
$('sMin').onclick = () => { calib = clamp(calib - 10, -400, 400); setCalTxt(); store.set('puls_calib', calib); };
$('sPlus').onclick = () => { calib = clamp(calib + 10, -400, 400); setCalTxt(); store.set('puls_calib', calib); };
function dots(n, on) { $('sDots').innerHTML = Array.from({ length: 12 }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join(''); }
$('sTest').onclick = () => {
  ensureAC(); AC.resume();
  const t = AC.currentTime + 0.6, clicks = [];
  for (let i = 0; i < 12; i++) {
    const c = t + i * BEAT; clicks.push(c);
    const o = AC.createOscillator(), gn = AC.createGain();
    o.type = 'square'; o.frequency.value = i % 4 ? 880 : 1320;
    gn.gain.setValueAtTime(0, c); gn.gain.linearRampToValueAtTime(0.35, c + 0.002); gn.gain.exponentialRampToValueAtTime(0.001, c + 0.06);
    o.connect(gn).connect(AC.destination); o.start(c); o.stop(c + 0.08);
  }
  CAL = { clicks, errs: [] }; base = null; dots(12, 0);
};
$('tapcal').addEventListener('pointerdown', e => {
  e.preventDefault(); if (!CAL) return;
  const el = $('tapcal'); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 90);
  const tc = ctxAt(fixPerf(e.timeStamp));
  let bi = 0; CAL.clicks.forEach((c, i) => { if (Math.abs(c - tc) < Math.abs(CAL.clicks[bi] - tc)) bi = i; });
  const err = tc - CAL.clicks[bi];
  if (Math.abs(err) < 0.35) CAL.errs.push(err);
  dots(12, CAL.errs.length);
  if (CAL.errs.length >= 10) {
    const e2 = CAL.errs.slice(2).sort((a, b) => a - b), med = e2[e2.length >> 1];
    calib = clamp(Math.round(med * 1000), -400, 400); setCalTxt(); store.set('puls_calib', calib); CAL = null;
  }
}, { passive: false });

/* ================= pornire ================= */
function loadImg(k, src) { return new Promise((ok, ko) => { const i = new Image(); i.onload = () => { IMG[k] = i; ok(); }; i.onerror = ko; i.src = src; }); }
async function boot() {
  layout();
  window.addEventListener('resize', () => { layout(); });
  await Promise.all([
    loadImg('heart', 'art/inima.png'), loadImg('rose', 'art/trandafir.png'), loadImg('cover', 'art/coperta.jpg'),
    document.fonts ? Promise.all(['400 40px Anton', '700 11px Mono', '400 11px Mono'].map(f => document.fonts.load(f, 'AaĂăÂâÎîȘșȚț'))).catch(() => {}) : 0
  ]);
  prerender();
  state = 'title';
  requestAnimationFrame(frame);
  fetch('versuri.txt', { cache: 'no-cache' }).then(r => r.ok ? r.text() : null).then(t => { versText = t && t.trim() ? t : null; buildLyrics(versText); setVersBtn(); }).catch(() => setVersBtn());
  setVersBtn();
  const lab = $('incarca');
  if (DBG) { lab.textContent = ''; }
  else {
    try {
      await loadAudio(p => { lab.textContent = `SE ÎNCARCĂ… ${Math.min(99, Math.round(p * 100))}%`; });
      lab.textContent = '';
    } catch (e) { lab.textContent = 'EROARE LA ÎNCĂRCAREA SUNETULUI'; }
  }
  if (qs.has('auto') || DEMO) { /* pornire automată pentru teste */ }
}
boot();

/* ---- acces pentru teste ---- */
window.__puls = {
  get state() { return state; }, now: () => songAt(performance.now()), ac: () => AC && { st: AC.state, ct: AC.currentTime, ol: AC.outputLatency, bl: AC.baseLatency }, get stats() { return ST; }, get lyr() { return LYR; }, get heads() { return heads; },
  start: m => startGame(m || 1),
  setT: t => { vT = t; vRun = false; },
  run: () => { vPerf0 = performance.now() - vT * 1000; vRun = true; },
  tap: (hand, t, pid) => press(hand, t, pid || 'x' + hand), rel: (pid, t) => release(pid, t),
  step: t => { vT = t; vRun = false; if (state !== 'play') return; updateNotes(t); if (DEMO) demo(t); if (finalAt === null) { updateHud(t); updateLyrics(t); } checkEnd(t); },
  results: () => { state = 'final'; finalAt = null; showResults(); },
  lyrics: t => { versText = t; buildLyrics(t); setVersBtn(); },
};
})();
