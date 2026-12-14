// MELTING GALLERY — a spot-the-difference game where every difference you
// find melts the painting, and the melt breeds a new difference.
// Static files only: no network, no assets, keyboard + mouse.
import { GALLERIES, PAINTINGS, PW, PH, buildScene, makeDifferences, renderPanel, shade } from './art.js';
import { makeRng, hashSeed, pick } from './rng.js';
import { sfx, setMuted, isMuted } from './audio.js';

const W = 1280, H = 720;
const FRAME = { w: 590, h: 556, y: 84, xs: [30, 660], inset: 22 };
const INNER = FRAME.xs.map((x) => ({ x: x + FRAME.inset, y: FRAME.y + FRAME.inset }));
const SERIF = "Georgia, 'Palatino Linotype', 'Times New Roman', serif";
const SANS = "system-ui, 'Segoe UI', Helvetica, Arial, sans-serif";
const CREAM = '#f4ead2';
const GILT = '#c9a45c';
const VERMILION = '#e4572e';

const DIFFICULTIES = {
  apprentice: { label: 'Apprentice', start: [5, 5, 6], spawnCap: 2, spawnEvery: 3, hints: 3, penalty: 3, parMul: 1.35 },
  curator: { label: 'Curator', start: [6, 6, 7], spawnCap: 3, spawnEvery: 2, hints: 3, penalty: 5, parMul: 1 },
  master: { label: 'Master of Melt', start: [7, 8, 8], spawnCap: 4, spawnEvery: 2, hints: 2, penalty: 8, parMul: 0.8 },
};

// ---------- persistence ----------
const store = { bests: {}, difficulty: 'curator', muted: false, endlessBest: 0 };
try {
  const raw = localStorage.getItem('melting-gallery-v1');
  if (raw) Object.assign(store, JSON.parse(raw));
} catch { /* private mode: play without saving */ }
function save() {
  try { localStorage.setItem('melting-gallery-v1', JSON.stringify(store)); } catch { /* ignore */ }
}
setMuted(!!store.muted);

// ---------- canvas ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  view = {
    scale: scale * dpr,
    ox: (window.innerWidth - W * scale) / 2 * dpr,
    oy: (window.innerHeight - H * scale) / 2 * dpr,
  };
}
window.addEventListener('resize', resize);
resize();

// ---------- game state ----------
const G = {
  screen: 'title', // title | gallery | play | complete
  overlay: null, // null | 'pause' | 'howto' | 'clear'
  howtoReturn: 'title',
  difficulty: DIFFICULTIES[store.difficulty] ? store.difficulty : 'curator',
  run: null,
  buttons: [],
  focus: 0,
  mouse: { x: -99, y: -99, panel: -1 },
  keys: new Set(),
  time: 0,
  shot: null,
  lastClear: null,
};

function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(str, x, y, { font = `16px ${SANS}`, color = CREAM, align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}
function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawWall() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a2733');
  g.addColorStop(0.7, '#121c26');
  g.addColorStop(1, '#0b1219');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // subtle wall stripes
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let x = 0; x < W; x += 64) ctx.fillRect(x, 0, 30, H);
  // spotlights
  for (const fx of FRAME.xs) {
    const cx = fx + FRAME.w / 2;
    const rg = ctx.createRadialGradient(cx, 40, 10, cx, 40, 560);
    rg.addColorStop(0, 'rgba(255,230,180,0.16)');
    rg.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - 560, 0, 1120, 700);
  }
  // floor shadow
  const fg = ctx.createLinearGradient(0, H - 90, 0, H);
  fg.addColorStop(0, 'rgba(0,0,0,0)');
  fg.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, H - 90, W, 90);
}

function drawFrame(fx, fy, fw, fh) {
  // drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(fx + 8, fy + 12, fw, fh, 6); ctx.fill();
  // gilt frame
  const g = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  g.addColorStop(0, '#e8c87e');
  g.addColorStop(0.35, '#a87f3d');
  g.addColorStop(0.55, '#d9b264');
  g.addColorStop(1, '#8a652c');
  ctx.fillStyle = g;
  rr(fx, fy, fw, fh, 6); ctx.fill();
  // carved inner steps
  ctx.strokeStyle = 'rgba(70,48,16,0.85)';
  ctx.lineWidth = 2;
  rr(fx + 7, fy + 7, fw - 14, fh - 14, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,0.5)';
  rr(fx + 12, fy + 12, fw - 24, fh - 24, 3); ctx.stroke();
  // cream mat
  ctx.fillStyle = '#efe3c8';
  ctx.fillRect(fx + 16, fy + 16, fw - 32, fh - 32);
  ctx.strokeStyle = 'rgba(90,64,24,0.6)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(fx + FRAME.inset - 1.5, fy + FRAME.inset - 1.5, fw - FRAME.inset * 2 + 3, fh - FRAME.inset * 2 + 3);
}

function drawPlaque(cx, cy, w, title, sub) {
  const g = ctx.createLinearGradient(cx - w / 2, cy - 20, cx + w / 2, cy + 20);
  g.addColorStop(0, '#d9b264');
  g.addColorStop(0.5, '#b08a42');
  g.addColorStop(1, '#8a652c');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(cx - w / 2 + 3, cy - 17, w, 42, 5); ctx.fill();
  ctx.fillStyle = g;
  rr(cx - w / 2, cy - 20, w, 42, 5); ctx.fill();
  text(title, cx, cy - 6, { font: `italic 600 16px ${SERIF}`, color: '#2c1e08', align: 'center' });
  text(sub, cx, cy + 12, { font: `11px ${SANS}`, color: '#4a3410', align: 'center' });
}

// ---------- buttons ----------
function addButton(x, y, w, h, label, action, opts = {}) {
  G.buttons.push({ x, y, w, h, label, action, ...opts });
}
function drawButtons() {
  G.buttons.forEach((b, i) => {
    const hover = G.mouse.x >= b.x && G.mouse.x <= b.x + b.w && G.mouse.y >= b.y && G.mouse.y <= b.y + b.h;
    const focused = i === G.focus && G.keyboardNav;
    if (b.invisible) {
      if (focused) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 2;
        rr(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 12); ctx.stroke();
        ctx.restore();
      }
      return;
    }
    ctx.save();
    if (b.disabled) ctx.globalAlpha = 0.45;
    const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    if (b.primary) {
      g.addColorStop(0, hover ? '#f06a3d' : '#d9532b');
      g.addColorStop(1, hover ? '#c94f30' : '#a83e22');
    } else if (b.selected) {
      g.addColorStop(0, '#3d5a6b');
      g.addColorStop(1, '#2a4250');
    } else {
      g.addColorStop(0, hover ? '#2a4250' : '#1d2f3a');
      g.addColorStop(1, hover ? '#1d2f3a' : '#14222b');
    }
    ctx.fillStyle = g;
    rr(b.x, b.y, b.w, b.h, 9); ctx.fill();
    ctx.strokeStyle = b.selected ? '#ffd98a' : GILT;
    ctx.lineWidth = b.selected ? 2.2 : 1.4;
    rr(b.x, b.y, b.w, b.h, 9); ctx.stroke();
    if (focused) {
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      rr(b.x - 4, b.y - 4, b.w + 8, b.h + 8, 11); ctx.stroke();
      ctx.setLineDash([]);
    }
    text(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, {
      font: `${b.fontSize || 16}px ${b.serif ? SERIF : SANS}`,
      color: b.primary ? '#fff6e8' : CREAM, align: 'center',
    });
    ctx.restore();
  });
}
function hitButton(x, y) {
  return G.buttons.find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}

// ---------- run setup ----------
function panelCanvas() {
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  return c;
}

function startRun({ mode, painting, level = 1 }) {
  const gallery = GALLERIES[painting.gallery];
  const diff = DIFFICULTIES[G.difficulty];
  const seed = mode === 'endless'
    ? hashSeed('endless', level, Math.floor(Math.random() * 1e9))
    : hashSeed(painting.seed, G.difficulty);
  const scene = buildScene(gallery, painting.tier, seed, mode === 'endless' ? 1.05 : 1);
  const rng = makeRng(hashSeed(seed, 'diffs'));
  let startCount, spawnCap, spawnEvery, hints, penalty, par;
  if (mode === 'endless') {
    startCount = 5 + Math.min(4, Math.floor(level / 2));
    spawnCap = 2 + Math.min(3, Math.floor(level / 3));
    spawnEvery = level === 1 ? 3 : 2;
    hints = 3; penalty = 5; par = 70 + level * 8;
  } else {
    startCount = diff.start[painting.tier];
    spawnCap = diff.spawnCap;
    spawnEvery = diff.spawnEvery;
    hints = diff.hints;
    penalty = diff.penalty;
    par = Math.round(painting.par * diff.parMul);
  }
  const run = {
    mode, painting, gallery, level, scene, rng,
    diffs: makeDifferences(scene, startCount, rng),
    startCount, spawnCap, spawnEvery, spawnsUsed: 0,
    finds: 0, mistakes: 0, hintsLeft: hints, hintsUsed: 0, penalty, par,
    elapsed: 0, cleared: false, clearAt: 0,
    toast: null, floaters: [], ringFx: [], mistakesFx: [], drips: [],
    shake: 0, hintPulse: null,
    magnifier: { x: PW / 2, y: PH / 2, active: false },
    left: panelCanvas(), right: panelCanvas(),
  };
  renderPanel(run.left.getContext('2d'), scene, run.diffs, 'left');
  renderPanel(run.right.getContext('2d'), scene, run.diffs, 'right');
  G.run = run;
  G.screen = 'play';
  G.overlay = null;
  G.focus = 0;
  announce(`${painting.title}. ${remaining(run)} differences to find.`);
  return run;
}

function remaining(run) { return run.diffs.filter((d) => !d.found).length; }
function meltFrac(run) { return Math.min(1, run.finds / (run.startCount + run.spawnCap)); }

function toast(run, msg, secs = 2.6) {
  run.toast = { msg, born: G.time, until: G.time + secs };
}

function findDiff(run, d, silent = false) {
  d.found = true;
  d.foundAt = G.time;
  run.finds += 1;
  const el = run.scene.elements.find((e) => e.id === d.elId);
  const color = d.type === 'add' ? d.addedEl.color : (d.mut.color || (el && el.color) || VERMILION);
  run.drips.push({ x: d.cx, y: d.cy, color, seed: (d.cx * 7 + d.cy * 13) % 1, born: G.time });
  run.ringFx.push({ x: d.cx, y: d.cy, r: markerR(d), born: G.time });
  if (!silent) sfx.find();
  // The melt breeds a new difference.
  if (remaining(run) > 0 && run.spawnsUsed < run.spawnCap && run.finds % run.spawnEvery === 0) {
    const spawned = makeDifferences(run.scene, 1, run.rng, run.diffs);
    if (spawned.length) {
      run.diffs.push(spawned[0]);
      run.spawnsUsed += 1;
      renderPanel(run.right.getContext('2d'), run.scene, run.diffs, 'right');
      toast(run, 'The melt bred a new difference!');
      if (!silent) sfx.spawn();
      announce(`Found one. The melt bred a new difference. ${remaining(run)} remain.`);
    }
  }
  if (remaining(run) === 0 && !run.cleared) clearRun(run, silent);
}

function clearRun(run, silent = false) {
  run.cleared = true;
  run.clearAt = G.time;
  const time = Math.round(run.elapsed);
  const medal = time <= run.par ? 'gold' : time <= run.par * 1.6 ? 'silver' : 'bronze';
  G.lastClear = { time, par: run.par, medal, mistakes: run.mistakes, hintsUsed: run.hintsUsed, total: run.diffs.length };
  if (!G.shot) {
    if (run.mode === 'campaign') {
      const prev = store.bests[run.painting.id];
      const rank = { gold: 3, silver: 2, bronze: 1 };
      if (!prev || time < prev.time || rank[medal] > rank[prev.medal]) {
        store.bests[run.painting.id] = { time, medal };
      }
    } else if (run.level > store.endlessBest) {
      store.endlessBest = run.level;
    }
    save();
  }
  if (!silent) { sfx.clear(); setTimeout(() => sfx.medal(), 520); }
  announce(`Painting restored in ${fmtTime(time)}. ${medal} medal.`);
}

function attemptMark(px, py) {
  const run = G.run;
  if (!run || run.cleared || G.overlay) return;
  const hit = run.diffs.find((d) => !d.found && (
    Math.hypot(d.cx - px, d.cy - py) <= d.r ||
    (d.cx2 != null && Math.hypot(d.cx2 - px, d.cy2 - py) <= d.r)
  ));
  if (hit) {
    findDiff(run, hit);
    if (!run.cleared) announce(`Found. ${remaining(run)} differences remain.`);
  } else {
    run.mistakes += 1;
    run.elapsed += run.penalty;
    run.shake = G.time;
    run.mistakesFx.push({ x: px, y: py, born: G.time });
    run.floaters.push({ x: px, y: py - 26, msg: `+${run.penalty}s`, born: G.time, color: '#ff9d7a' });
    sfx.mistake();
    announce(`Not a difference. Plus ${run.penalty} seconds.`);
  }
}

function useHint() {
  const run = G.run;
  if (!run || run.cleared || G.overlay || run.hintsLeft <= 0) return;
  const open = run.diffs.filter((d) => !d.found);
  if (!open.length) return;
  const d = open[Math.floor(Math.random() * open.length)];
  run.hintsLeft -= 1;
  run.hintsUsed += 1;
  run.hintPulse = { x: d.cx, y: d.cy, born: G.time };
  sfx.hint();
}

function markerR(d) { return Math.max(24, Math.min(46, d.r * 0.82)); }

// ---------- play screen ----------
function drawMarker(x, y, r, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = 'rgba(20,10,10,0.55)';
  ctx.lineWidth = 5.5;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#fff6e8';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = VERMILION;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, r - 3.4, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2));
    ctx.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
    ctx.stroke();
  }
  ctx.restore();
}

function drawDrip(x, y, len, w, color, alpha = 0.88) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x + w / 2, y);
  ctx.lineTo(x + w * 0.32, y + len);
  ctx.quadraticCurveTo(x, y + len + w * 0.9, x - w * 0.32, y + len);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + len + w * 0.55, w * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(x - w * 0.28, y + 4, w * 0.2, Math.max(0, len - 8));
  ctx.restore();
}

function drawPlay() {
  const run = G.run;
  drawWall();
  const shakeAge = G.time - run.shake;
  const shakeX = shakeAge < 0.32 ? Math.sin(shakeAge * 70) * 5 * (1 - shakeAge / 0.32) : 0;

  // paintings
  FRAME.xs.forEach((fx, i) => {
    drawFrame(fx + shakeX, FRAME.y, FRAME.w, FRAME.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(INNER[i].x + shakeX, INNER[i].y, PW, PH);
    ctx.clip();
    ctx.drawImage(i === 0 ? run.left : run.right, INNER[i].x + shakeX, INNER[i].y);
    const ox = INNER[i].x + shakeX, oy = INNER[i].y;
    // melt drips from found spots
    const melt = meltFrac(run);
    for (const drip of run.drips) {
      const age = Math.min(1, (G.time - drip.born) / 1.4);
      const len = (22 + melt * 118 * (0.55 + drip.seed * 0.7)) * age;
      drawDrip(ox + drip.x, oy + drip.y, Math.min(len, PH - drip.y - 6), 9 + drip.seed * 5, drip.color);
    }
    // hint pulse
    if (run.hintPulse) {
      const age = G.time - run.hintPulse.born;
      if (age < 1.7) {
        const r = 86 - 38 * (age / 1.7);
        ctx.save();
        ctx.globalAlpha = 0.9 - age / 1.7 * 0.5;
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 3.4;
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.arc(ox + run.hintPulse.x, oy + run.hintPulse.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // found markers
    for (const d of run.diffs) {
      if (!d.found) continue;
      const age = G.time - (d.foundAt ?? G.time);
      const scale = age < 0.35 ? 1.45 - 0.45 * (age / 0.35) : 1;
      drawMarker(ox + d.cx, oy + d.cy, markerR(d), scale);
    }
    // mistake X marks
    for (const fx2 of run.mistakesFx) {
      const age = G.time - fx2.born;
      if (age > 0.7) continue;
      ctx.save();
      ctx.globalAlpha = 1 - age / 0.7;
      ctx.strokeStyle = '#ff5a3c';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      const r = 13;
      ctx.beginPath();
      ctx.moveTo(ox + fx2.x - r, oy + fx2.y - r); ctx.lineTo(ox + fx2.x + r, oy + fx2.y + r);
      ctx.moveTo(ox + fx2.x + r, oy + fx2.y - r); ctx.lineTo(ox + fx2.x - r, oy + fx2.y + r);
      ctx.stroke();
      ctx.restore();
    }
    // magnifier / hover ring
    if (run.magnifier.active && !run.cleared) {
      const mx = ox + run.magnifier.x, my = oy + run.magnifier.y;
      ctx.save();
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(mx, my, 30, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,217,138,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(mx, my, 36, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k += 1) {
        const a = k * Math.PI / 2;
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(a) * 24, my + Math.sin(a) * 24);
        ctx.lineTo(mx + Math.cos(a) * 34, my + Math.sin(a) * 34);
        ctx.stroke();
      }
      ctx.restore();
    } else if (G.mouse.panel >= 0 && !run.cleared && !G.overlay) {
      const hx = G.mouse.x - INNER[G.mouse.panel].x;
      const hy = G.mouse.y - INNER[G.mouse.panel].y;
      ctx.save();
      ctx.globalAlpha = i === G.mouse.panel ? 0.75 : 0.35;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(ox + hx, oy + hy, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // floaters
    for (const f of run.floaters) {
      const age = G.time - f.born;
      if (age > 1.1) continue;
      text(f.msg, ox + f.x, oy + f.y - age * 34, {
        font: `700 21px ${SANS}`, color: f.color, align: 'center', alpha: 1 - age / 1.1,
      });
    }
    ctx.restore();
    // drips spilling over the frame bottom when melt runs high
    const meltNow = meltFrac(run);
    if (meltNow > 0.45) {
      run.drips.slice(0, 5).forEach((drip, k) => {
        const x = fx + 70 + k * 112 + drip.seed * 40;
        drawDrip(x, FRAME.y + FRAME.h - 4, (meltNow - 0.45) * 74 * (0.6 + drip.seed * 0.6), 8, drip.color, 0.9);
      });
    }
  });

  drawPlayHud(run);
  const best = store.bests[run.painting.id];
  drawPlaque(325, 672, 520,
    run.mode === 'endless' ? `Endless Gallery — Level ${run.level}` : `“${run.painting.title}”`,
    run.mode === 'endless'
      ? `${run.gallery.name} · best level reached: ${Math.max(store.endlessBest, run.level)}`
      : `${run.gallery.name} · ${DIFFICULTIES[G.difficulty].label}${best ? ` · best ${fmtTime(best.time)} (${best.medal})` : ' · not yet restored'}`);

  // toast
  if (run.toast && G.time < run.toast.until) {
    const alpha = Math.min(1, (G.time - run.toast.born) / 0.25, (run.toast.until - G.time) / 0.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.font = `italic 600 21px ${SERIF}`;
    const w = ctx.measureText(run.toast.msg).width + 64;
    ctx.fillStyle = 'rgba(24,14,20,0.88)';
    rr(W / 2 - w / 2, 92, w, 44, 22); ctx.fill();
    ctx.strokeStyle = VERMILION;
    ctx.lineWidth = 1.6;
    rr(W / 2 - w / 2, 92, w, 44, 22); ctx.stroke();
    text(run.toast.msg, W / 2, 115, { font: `italic 600 21px ${SERIF}`, color: '#ffd9c4', align: 'center' });
    ctx.restore();
  }

  // bottom controls
  const bw = 114, bh = 40, gap = 10;
  const labels = [
    [`Hint ×${run.hintsLeft}`, () => useHint(), run.hintsLeft <= 0],
    ['Pause', () => { G.overlay = 'pause'; G.focus = 0; }],
    ['Restart', () => startRun({ mode: run.mode, painting: run.painting, level: run.level })],
    ['Gallery', () => { G.screen = 'gallery'; G.overlay = null; G.focus = 0; }],
    [isMuted() ? 'Sound Off' : 'Sound On', () => toggleMute()],
  ];
  const totalW = labels.length * bw + (labels.length - 1) * gap;
  labels.forEach(([label, action, disabled], i) => {
    addButton(W - 30 - totalW + i * (bw + gap), 652, bw, bh, label, action, { disabled: !!disabled, fontSize: 15 });
  });
}

function drawPlayHud(run) {
  // left: title block
  text('MELTING GALLERY', 36, 26, { font: `700 19px ${SERIF}`, color: CREAM });
  text(run.mode === 'endless' ? `Endless · Level ${run.level}` : run.painting.title, 36, 52,
    { font: `italic 16px ${SERIF}`, color: '#cbb98f' });
  // centre: counter
  const rem = remaining(run);
  const label = rem === 1 ? 'difference remains' : 'differences remain';
  ctx.font = `700 46px ${SERIF}`;
  const numW = ctx.measureText(String(rem)).width;
  ctx.font = `17px ${SANS}`;
  const labW = ctx.measureText(label).width;
  const startX = W / 2 - (numW + 12 + labW) / 2;
  text(String(rem), startX, 34, { font: `700 46px ${SERIF}`, color: rem === 0 ? '#9fe8b0' : '#ffd98a' });
  text(label, startX + numW + 12, 42, { font: `17px ${SANS}`, color: CREAM });
  // pips: found filled, remaining hollow, spawned ringed
  const total = run.diffs.length;
  const pipGap = 17;
  const pipX = W / 2 - ((total - 1) * pipGap) / 2;
  run.diffs.forEach((d, i) => {
    const x = pipX + i * pipGap, y = 66;
    ctx.beginPath(); ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    if (d.found) { ctx.fillStyle = VERMILION; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(244,234,210,0.75)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (d.spawned) {
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
    }
  });
  // right: timer + melt meter
  text(fmtTime(run.elapsed), W - 36, 26, { font: `700 30px ${SANS}`, color: CREAM, align: 'right' });
  text(`par ${fmtTime(run.par)}${run.mistakes ? ` · ${run.mistakes} miss` : ''}`, W - 36, 52,
    { font: `14px ${SANS}`, color: '#b8c4cc', align: 'right' });
  const meterW = 250, meterX = W - 36 - meterW, meterY = 62;
  text('MELT', meterX - 10, meterY + 6, { font: `700 12px ${SANS}`, color: '#ffb37a', align: 'right' });
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(meterX, meterY, meterW, 11, 5.5); ctx.fill();
  const melt = meltFrac(run);
  if (melt > 0) {
    const g = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
    g.addColorStop(0, '#7fb5d5');
    g.addColorStop(0.55, '#e88ca0');
    g.addColorStop(1, VERMILION);
    ctx.fillStyle = g;
    rr(meterX, meterY, Math.max(11, meterW * melt), 11, 5.5); ctx.fill();
  }
  // spawn threshold ticks
  ctx.fillStyle = '#ffd98a';
  for (let k = 1; k <= run.spawnCap; k += 1) {
    const at = (k * run.spawnEvery) / (run.startCount + run.spawnCap);
    if (at >= 1) break;
    ctx.fillRect(meterX + meterW * at - 1, meterY - 3, 2, 17);
  }
  ctx.strokeStyle = 'rgba(244,234,210,0.4)';
  ctx.lineWidth = 1;
  rr(meterX, meterY, meterW, 11, 5.5); ctx.stroke();
}

function toggleMute() {
  const next = !isMuted();
  setMuted(next);
  store.muted = next;
  save();
  if (!next) sfx.click();
}

// ---------- thumbnails & hero art (cached renders of the real scenes) ----------
const thumbCache = new Map();
function paintingThumb(painting) {
  if (thumbCache.has(painting.id)) return thumbCache.get(painting.id);
  const gallery = GALLERIES[painting.gallery];
  const scene = buildScene(gallery, painting.tier, hashSeed(painting.seed, 'curator'));
  const c = panelCanvas();
  renderPanel(c.getContext('2d'), scene, [], 'left');
  thumbCache.set(painting.id, c);
  return c;
}
let heroCache = null;
function heroArt() {
  if (heroCache) return heroCache;
  const painting = PAINTINGS[0];
  const gallery = GALLERIES[painting.gallery];
  const seed = hashSeed(painting.seed, 'curator');
  const scene = buildScene(gallery, painting.tier, seed);
  const rng = makeRng(hashSeed(seed, 'diffs'));
  const diffs = makeDifferences(scene, 6, rng);
  const left = panelCanvas(); const right = panelCanvas();
  renderPanel(left.getContext('2d'), scene, diffs, 'left');
  renderPanel(right.getContext('2d'), scene, diffs, 'right');
  heroCache = { left, right, diffs };
  return heroCache;
}

function tri(x1, y1, x2, y2, x3, y3, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
  ctx.closePath(); ctx.fill();
}
function drawMedal(cx, cy, r, medal) {
  const cols = { gold: ['#ffe9a3', '#d9a441'], silver: ['#f2f5f7', '#9fb2bd'], bronze: ['#f0c09a', '#b06a3b'] }[medal];
  // ribbons
  tri(ctx, cx - r * 0.55, cy + r * 0.55, cx - r * 0.1, cy + r * 0.8, cx - r * 0.42, cy + r * 1.55, '#a83e22');
  tri(ctx, cx + r * 0.55, cy + r * 0.55, cx + r * 0.1, cy + r * 0.8, cx + r * 0.42, cy + r * 1.55, '#c94f30');
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, cols[0]);
  g.addColorStop(1, cols[1]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = shade(cols[1], -0.3);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, Math.PI * 2); ctx.stroke();
  // star
  ctx.fillStyle = shade(cols[1], -0.18);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r * 0.58 : r * 0.26;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
}

function clearedCount() { return PAINTINGS.filter((p) => store.bests[p.id]).length; }
function medalCounts() {
  const counts = { gold: 0, silver: 0, bronze: 0 };
  for (const p of PAINTINGS) {
    const b = store.bests[p.id];
    if (b) counts[b.medal] += 1;
  }
  return counts;
}
function nextPaintingIndex() {
  const idx = PAINTINGS.findIndex((p) => !store.bests[p.id]);
  return idx === -1 ? 0 : idx;
}

function difficultyPills(cx, y) {
  const keys = Object.keys(DIFFICULTIES);
  const bw = 168, bh = 38, gap = 10;
  const totalW = keys.length * bw + (keys.length - 1) * gap;
  keys.forEach((key, i) => {
    addButton(cx - totalW / 2 + i * (bw + gap), y, bw, bh, DIFFICULTIES[key].label, () => {
      G.difficulty = key;
      store.difficulty = key;
      save();
      sfx.click();
    }, { selected: G.difficulty === key, fontSize: 15 });
  });
}

// ---------- title screen ----------
function drawTitle() {
  drawWall();
  text('MELTING GALLERY', W / 2, 74, { font: `700 72px ${SERIF}`, color: CREAM, align: 'center' });
  // gilt rule with drip
  ctx.fillStyle = GILT;
  ctx.fillRect(W / 2 - 300, 116, 600, 2.5);
  drawDrip(W / 2 + 236, 118, 34, 7, VERMILION);
  drawDrip(W / 2 - 252, 118, 22, 6, '#e88ca0');
  text('Every difference you find melts the painting — and the melt breeds a new one.',
    W / 2, 146, { font: `italic 21px ${SERIF}`, color: '#ffd9c4', align: 'center' });

  // hero paintings
  const hero = heroArt();
  const scale = 0.5;
  const fw = (PW + FRAME.inset * 2) * scale, fh = (PH + FRAME.inset * 2) * scale;
  const hy = 172;
  [hero.left, hero.right].forEach((img, i) => {
    const fx = W / 2 + (i === 0 ? -fw - 26 : 26);
    ctx.save();
    ctx.translate(fx, hy);
    ctx.scale(scale, scale);
    drawFrame(0, 0, FRAME.w, FRAME.h);
    ctx.drawImage(img, FRAME.inset, FRAME.inset);
    hero.diffs.slice(0, 3).forEach((d) => {
      drawMarker(FRAME.inset + d.cx, FRAME.inset + d.cy, markerR(d));
    });
    ctx.restore();
  });
  text('3 found · 3 remain — and the melt is already breeding the next',
    W / 2, hy + fh + 26, { font: `15px ${SANS}`, color: '#b8c4cc', align: 'center' });

  const by = hy + fh + 52;
  const cleared = clearedCount();
  addButton(W / 2 - 330, by, 210, 52, cleared ? 'Continue' : 'Play Campaign',
    () => startRun({ mode: 'campaign', painting: PAINTINGS[nextPaintingIndex()] }),
    { primary: true, fontSize: 18, serif: true });
  addButton(W / 2 - 105, by, 210, 52, 'The Galleries',
    () => { G.screen = 'gallery'; G.focus = 0; }, { fontSize: 18, serif: true });
  addButton(W / 2 + 120, by, 210, 52, 'Endless Melt',
    () => startRun({ mode: 'endless', painting: endlessPainting(1), level: 1 }),
    { fontSize: 18, serif: true });
  difficultyPills(W / 2, by + 66);
  addButton(W / 2 - 330, by + 116, 210, 40, 'How to Play',
    () => { G.overlay = 'howto'; G.howtoReturn = 'title'; G.focus = 0; }, { fontSize: 15 });
  const counts = medalCounts();
  text(`Paintings restored ${cleared}/12 · gold ${counts.gold} · silver ${counts.silver} · bronze ${counts.bronze}` +
    (store.endlessBest ? ` · endless best ${store.endlessBest}` : ''),
    W / 2 - 100, by + 137, { font: `14.5px ${SANS}`, color: '#9fb2bd' });
  addButton(W - 150, 24, 118, 38, isMuted() ? 'Sound Off' : 'Sound On', () => toggleMute(), { fontSize: 14 });
}

function endlessPainting(level) {
  const gallery = Math.floor(Math.random() * GALLERIES.length);
  const tier = Math.min(2, Math.floor((level - 1) / 2));
  return {
    id: `endless-${level}`, gallery, tier,
    title: pick(Math.random, GALLERIES[gallery].paintings),
    par: 70 + level * 8, seed: hashSeed('endless-painting', level, Date.now()),
  };
}

// ---------- gallery screen ----------
function drawGallery() {
  drawWall();
  text('THE GALLERIES', W / 2, 48, { font: `700 40px ${SERIF}`, color: CREAM, align: 'center' });
  text('Twelve paintings. Every find melts the canvas — and breeds the next difference.',
    W / 2, 84, { font: `italic 17px ${SERIF}`, color: '#ffd9c4', align: 'center' });
  const colW = 292, gapX = 18;
  const startX = W / 2 - (colW * 4 + gapX * 3) / 2;
  GALLERIES.forEach((gallery, gi) => {
    const x = startX + gi * (colW + gapX);
    text(gallery.name, x + colW / 2, 122, { font: `700 20px ${SERIF}`, color: gallery.accent, align: 'center' });
    text(gallery.tagline, x + colW / 2, 146, { font: `italic 13px ${SERIF}`, color: '#9fb2bd', align: 'center' });
    for (let pi = 0; pi < 3; pi += 1) {
      const painting = PAINTINGS[gi * 3 + pi];
      const y = 164 + pi * 146;
      const best = store.bests[painting.id];
      const hover = G.mouse.x >= x && G.mouse.x <= x + colW && G.mouse.y >= y && G.mouse.y <= y + 136;
      ctx.save();
      ctx.fillStyle = hover ? 'rgba(61,90,107,0.55)' : 'rgba(29,47,58,0.55)';
      rr(x, y, colW, 136, 10); ctx.fill();
      ctx.strokeStyle = hover ? '#ffd98a' : 'rgba(201,164,92,0.55)';
      ctx.lineWidth = hover ? 2 : 1.3;
      rr(x, y, colW, 136, 10); ctx.stroke();
      // thumbnail with mini frame
      const tw = 118, th = 110;
      ctx.fillStyle = '#a87f3d';
      rr(x + 12, y + 13, tw + 8, th + 8, 3); ctx.fill();
      ctx.drawImage(paintingThumb(painting), x + 16, y + 17, tw, th);
      let titleSize = 16;
      ctx.font = `italic 600 ${titleSize}px ${SERIF}`;
      while (ctx.measureText(painting.title).width > colW - 154 && titleSize > 11.5) {
        titleSize -= 0.5;
        ctx.font = `italic 600 ${titleSize}px ${SERIF}`;
      }
      text(painting.title, x + 146, y + 34, { font: `italic 600 ${titleSize}px ${SERIF}`, color: CREAM });
      text(`Par ${fmtTime(Math.round(painting.par * DIFFICULTIES[G.difficulty].parMul))} · ${DIFFICULTIES[G.difficulty].start[painting.tier]} + ${DIFFICULTIES[G.difficulty].spawnCap} bred`,
        x + 146, y + 58, { font: `12.5px ${SANS}`, color: '#b8c4cc' });
      if (best) {
        drawMedal(x + 162, y + 92, 17, best.medal);
        text(`Best ${fmtTime(best.time)}`, x + 190, y + 92, { font: `14px ${SANS}`, color: '#ffd98a' });
      } else {
        text('Not yet restored', x + 146, y + 92, { font: `13px ${SANS}`, color: '#7e93a1' });
      }
      ctx.restore();
      addButton(x, y, colW, 136, '', () => startRun({ mode: 'campaign', painting }), { invisible: true });
    }
  });
  const by = 622;
  addButton(W / 2 - 330, by, 200, 48, 'Back', () => { G.screen = 'title'; G.focus = 0; }, { fontSize: 17, serif: true });
  addButton(W / 2 - 115, by, 230, 48, 'Endless Melt',
    () => startRun({ mode: 'endless', painting: endlessPainting(1), level: 1 }),
    { primary: true, fontSize: 17, serif: true });
  addButton(W / 2 + 130, by, 200, 48, 'How to Play',
    () => { G.overlay = 'howto'; G.howtoReturn = 'gallery'; G.focus = 0; }, { fontSize: 17, serif: true });
  difficultyPills(W / 2, by + 58);
}

// ---------- overlays ----------
function dimScreen(alpha = 0.62) {
  ctx.fillStyle = `rgba(6,10,16,${alpha})`;
  ctx.fillRect(0, 0, W, H);
}
function card(w, h) {
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(x + 6, y + 10, w, h, 16); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#22384a');
  g.addColorStop(1, '#15242f');
  ctx.fillStyle = g;
  rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = GILT;
  ctx.lineWidth = 1.8;
  rr(x, y, w, h, 16); ctx.stroke();
  return { x, y };
}

function drawPause() {
  dimScreen();
  const { y } = card(440, 380);
  text('Paused', W / 2, y + 56, { font: `700 38px ${SERIF}`, color: CREAM, align: 'center' });
  text('The paint holds its breath.', W / 2, y + 94, { font: `italic 16px ${SERIF}`, color: '#b8c4cc', align: 'center' });
  const bw = 280, bh = 50, bx = W / 2 - bw / 2;
  addButton(bx, y + 124, bw, bh, 'Resume', () => { G.overlay = null; }, { primary: true, fontSize: 18, serif: true });
  addButton(bx, y + 186, bw, bh, 'Restart Painting',
    () => startRun({ mode: G.run.mode, painting: G.run.painting, level: G.run.level }), { fontSize: 17, serif: true });
  addButton(bx, y + 248, bw, bh, 'How to Play',
    () => { G.overlay = 'howto'; G.howtoReturn = 'play'; G.focus = 0; }, { fontSize: 17, serif: true });
  addButton(bx, y + 310, bw, bh, 'Leave to Gallery',
    () => { G.screen = 'gallery'; G.overlay = null; G.focus = 0; }, { fontSize: 17, serif: true });
}

function drawHowto() {
  dimScreen(0.72);
  const { x, y } = card(760, 560);
  text('How to Play', W / 2, y + 48, { font: `700 36px ${SERIF}`, color: CREAM, align: 'center' });
  const lines = [
    ['The rule', 'Every difference you find melts the painting — and when the MELT meter crosses a gold tick, the melt breeds a brand-new difference somewhere on the canvas. The counter can go back up. It cannot do so forever: each painting breeds only a few.'],
    ['Finding', 'Click a difference on either painting. A ring marks it on both, and paint drips from the spot. A wrong click costs time (+3s / +5s / +8s by difficulty).'],
    ['Keyboard', 'Arrow keys or WASD move the brass magnifier (mirrored on both paintings); Enter or Space marks. Shift moves slowly. H uses a hint, P pauses, R restarts, Esc leaves.'],
    ['Hints', 'A hint pulses a dashed ring around one unfound difference. You carry 3 (2 as Master of Melt).'],
    ['Medals', 'Beat par for gold, finish within 1.6× par for silver, restore the painting at all for bronze. Best times are kept on this device.'],
    ['Endless Melt', 'Generated paintings, level after level: more differences, more breeding. How deep does the melt go?'],
  ];
  let ly = y + 96;
  for (const [head, body] of lines) {
    text(head, x + 48, ly, { font: `700 17px ${SERIF}`, color: '#ffd98a' });
    ctx.font = `15.5px ${SANS}`;
    const words = body.split(' ');
    let line = '';
    let first = true;
    for (const word of words) {
      if (ctx.measureText(`${line} ${word}`).width > 664 && line) {
        text(line, x + 48, ly + (first ? 24 : 22), { font: `15.5px ${SANS}`, color: '#d8e2e8' });
        ly += 22;
        line = word;
        first = false;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) { text(line, x + 48, ly + (first ? 24 : 22), { font: `15.5px ${SANS}`, color: '#d8e2e8' }); ly += 22; }
    ly += 34;
  }
  addButton(W / 2 - 130, y + 560 - 68, 260, 48, 'Back', () => {
    G.overlay = G.howtoReturn === 'play' ? 'pause' : null;
    if (G.howtoReturn !== 'play') G.screen = G.howtoReturn;
    G.focus = 0;
  }, { primary: true, fontSize: 17, serif: true });
}

function drawClear() {
  const run = G.run;
  const c = G.lastClear;
  dimScreen(0.45);
  const { y } = card(560, 470);
  text(run.mode === 'endless' ? `Level ${run.level} Restored` : 'Painting Restored',
    W / 2, y + 50, { font: `700 38px ${SERIF}`, color: CREAM, align: 'center' });
  text(run.mode === 'endless' ? run.gallery.name : `“${run.painting.title}” · ${run.gallery.name}`,
    W / 2, y + 86, { font: `italic 16px ${SERIF}`, color: '#b8c4cc', align: 'center' });
  drawMedal(W / 2, y + 168, 52, c.medal);
  text(`${c.medal[0].toUpperCase()}${c.medal.slice(1)} medal`, W / 2, y + 248,
    { font: `700 21px ${SERIF}`, color: '#ffd98a', align: 'center' });
  const rows = [
    ['Time', `${fmtTime(c.time)}  (par ${fmtTime(c.par)})`],
    ['Differences found', `${c.total} — including ${run.spawnsUsed} bred by the melt`],
    ['Misses', String(c.mistakes)],
    ['Hints used', String(c.hintsUsed)],
  ];
  rows.forEach(([k, v], i) => {
    text(k, W / 2 - 210, y + 288 + i * 30, { font: `15px ${SANS}`, color: '#9fb2bd' });
    text(v, W / 2 + 210, y + 288 + i * 30, { font: `600 15px ${SANS}`, color: CREAM, align: 'right' });
  });
  const by = y + 470 - 68;
  const isLast = run.mode === 'campaign' && PAINTINGS.indexOf(run.painting) === PAINTINGS.length - 1;
  addButton(W / 2 - 262, by, 168, 50, 'Gallery',
    () => { G.screen = 'gallery'; G.overlay = null; G.focus = 0; }, { fontSize: 16, serif: true });
  addButton(W / 2 - 84, by, 168, 50, 'Replay',
    () => startRun({ mode: run.mode, painting: run.painting, level: run.level }), { fontSize: 16, serif: true });
  addButton(W / 2 + 94, by, 168, 50,
    run.mode === 'endless' ? 'Next Level' : (isLast ? 'Finish' : 'Next Painting'),
    () => {
      if (run.mode === 'endless') {
        const level = run.level + 1;
        startRun({ mode: 'endless', painting: endlessPainting(level), level });
      } else if (isLast) {
        G.screen = 'complete'; G.overlay = null; G.focus = 0;
      } else {
        startRun({ mode: 'campaign', painting: PAINTINGS[PAINTINGS.indexOf(run.painting) + 1] });
      }
    }, { primary: true, fontSize: 16, serif: true });
}

function drawComplete() {
  drawWall();
  text('THE GALLERY IS RESTORED', W / 2, 120, { font: `700 52px ${SERIF}`, color: CREAM, align: 'center' });
  text('Twelve paintings, and every last drip accounted for. The melt, for now, sleeps.',
    W / 2, 168, { font: `italic 19px ${SERIF}`, color: '#ffd9c4', align: 'center' });
  const counts = medalCounts();
  const totalTime = PAINTINGS.reduce((sum, p) => sum + (store.bests[p.id]?.time || 0), 0);
  [['gold', counts.gold], ['silver', counts.silver], ['bronze', counts.bronze]].forEach(([medal, n], i) => {
    const cx = W / 2 - 220 + i * 220;
    drawMedal(cx, 300, 56, medal);
    text(`× ${n}`, cx, 392, { font: `700 26px ${SERIF}`, color: CREAM, align: 'center' });
  });
  text(`Combined best time ${fmtTime(totalTime)} across ${clearedCount()} restored paintings`,
    W / 2, 452, { font: `17px ${SANS}`, color: '#b8c4cc', align: 'center' });
  addButton(W / 2 - 330, 510, 210, 52, 'The Galleries',
    () => { G.screen = 'gallery'; G.focus = 0; }, { fontSize: 17, serif: true });
  addButton(W / 2 - 105, 510, 210, 52, 'Endless Melt',
    () => startRun({ mode: 'endless', painting: endlessPainting(1), level: 1 }),
    { primary: true, fontSize: 17, serif: true });
  addButton(W / 2 + 120, 510, 210, 52, 'Title',
    () => { G.screen = 'title'; G.focus = 0; }, { fontSize: 17, serif: true });
}

// ---------- input ----------
function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = (e.clientX - rect.left) * dpr;
  const py = (e.clientY - rect.top) * dpr;
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
function panelAt(x, y) {
  for (let i = 0; i < 2; i += 1) {
    if (x >= INNER[i].x && x <= INNER[i].x + PW && y >= INNER[i].y && y <= INNER[i].y + PH) return i;
  }
  return -1;
}
canvas.addEventListener('pointermove', (e) => {
  const { x, y } = toGameCoords(e);
  G.mouse.x = x; G.mouse.y = y;
  G.mouse.panel = G.screen === 'play' && !G.overlay ? panelAt(x, y) : -1;
  canvas.style.cursor = hitButton(x, y) || G.mouse.panel >= 0 ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', (e) => {
  const { x, y } = toGameCoords(e);
  G.mouse.x = x; G.mouse.y = y;
  const b = hitButton(x, y);
  if (b) {
    G.focus = G.buttons.indexOf(b);
    if (!b.invisible) sfx.click();
    b.action();
    return;
  }
  if (G.screen === 'play' && !G.overlay) {
    const panel = panelAt(x, y);
    if (panel >= 0) attemptMark(x - INNER[panel].x, y - INNER[panel].y);
  }
});

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  G.keys.add(key);
  const navKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  if (G.screen === 'play' && !G.overlay && navKeys.includes(key)) {
    G.run.magnifier.active = true;
    e.preventDefault();
    return;
  }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === 'tab') { e.preventDefault(); cycleFocus(e.shiftKey ? -1 : 1); return; }
  if (G.screen === 'play' && !G.overlay) {
    if (key === 'enter' || key === ' ') {
      if (G.run.magnifier.active) attemptMark(G.run.magnifier.x, G.run.magnifier.y);
      return;
    }
    if (key === 'h') { useHint(); return; }
    if (key === 'p') { G.overlay = 'pause'; G.focus = 0; return; }
    if (key === 'r') { startRun({ mode: G.run.mode, painting: G.run.painting, level: G.run.level }); return; }
    if (key === 'escape') { G.screen = 'gallery'; G.focus = 0; return; }
    if (key === 'm') { toggleMute(); return; }
  }
  if (key === 'escape') {
    if (G.overlay === 'pause') G.overlay = null;
    else if (G.overlay === 'howto') {
      G.overlay = G.howtoReturn === 'play' ? 'pause' : null;
      if (G.howtoReturn !== 'play') G.screen = G.howtoReturn;
    } else if (G.screen === 'gallery' || G.screen === 'complete') G.screen = 'title';
    G.focus = 0;
    return;
  }
  if (key === 'p' && G.overlay === 'pause') { G.overlay = null; return; }
  if (navKeys.includes(key) && G.screen !== 'play') {
    G.keyboardNav = true;
    cycleFocus(key === 'arrowup' || key === 'arrowleft' || key === 'w' || key === 'a' ? -1 : 1);
    return;
  }
  if ((key === 'enter' || key === ' ') && G.buttons.length) {
    const b = G.buttons[G.focus];
    if (b && !b.disabled) { sfx.click(); b.action(); }
  }
});
window.addEventListener('keyup', (e) => G.keys.delete(e.key.toLowerCase()));
function cycleFocus(dir) {
  if (!G.buttons.length) return;
  G.keyboardNav = true;
  let i = G.focus;
  for (let n = 0; n < G.buttons.length; n += 1) {
    i = (i + dir + G.buttons.length) % G.buttons.length;
    if (!G.buttons[i].disabled) break;
  }
  G.focus = i;
}

// ---------- screenshot staging (?shot=play|gallery|late|clear) ----------
function stageShot(name) {
  G.shot = name;
  G.difficulty = 'curator';
  if (name === 'gallery') {
    const fake = [['gold', 68], ['silver', 121], ['gold', 97], ['bronze', 188], ['silver', 112]];
    fake.forEach(([medal, time], i) => { store.bests[PAINTINGS[i].id] = { medal, time }; });
    store.endlessBest = 4;
    G.screen = 'gallery';
    return;
  }
  if (name === 'late') {
    const run = startRun({ mode: 'campaign', painting: PAINTINGS[8] });
    run.elapsed = 96;
    run.mistakes = 2;
    run.hintsLeft = 1; run.hintsUsed = 2;
    for (let i = 0; i < 5; i += 1) findDiff(run, run.diffs.find((d) => !d.found), true);
    run.diffs.forEach((d) => { if (d.found) d.foundAt = G.time - 2; });
    run.drips.forEach((d) => { d.born = G.time - 2; });
    toast(run, 'The melt bred a new difference!', 999);
    run.toast.born = G.time - 0.6;
    return;
  }
  if (name === 'clear') {
    const run = startRun({ mode: 'campaign', painting: PAINTINGS[1] });
    // Find everything, letting the melt breed its full allowance first.
    let guard = 0;
    while (remaining(run) > 0 && guard < 40) {
      guard += 1;
      findDiff(run, run.diffs.find((d) => !d.found), true);
    }
    run.elapsed = run.par - 14;
    run.mistakes = 1;
    run.hintsUsed = 1; run.hintsLeft = 2;
    clearRun(run, true);
    run.diffs.forEach((d) => { d.foundAt = G.time - 2; });
    run.drips.forEach((d) => { d.born = G.time - 2; });
    run.toast = null;
    G.overlay = 'clear';
    return;
  }
  // default: play (cover shot)
  const run = startRun({ mode: 'campaign', painting: PAINTINGS[0] });
  run.elapsed = 47;
  run.mistakes = 1;
  run.hintsLeft = 2; run.hintsUsed = 1;
  for (let i = 0; i < 3; i += 1) findDiff(run, run.diffs.find((d) => !d.found), true);
  run.diffs.forEach((d) => { if (d.found) d.foundAt = G.time - 2; });
  run.drips.forEach((d) => { d.born = G.time - 2; });
  run.toast = null;
  const open = run.diffs.find((d) => !d.found);
  run.magnifier = { x: Math.min(PW - 40, open.cx + 90), y: Math.max(40, open.cy - 70), active: true };
}

// ---------- main loop ----------
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!G.shot) G.time += dt;
  const run = G.run;
  if (G.screen === 'play' && run && !G.overlay && !G.shot) {
    if (!run.cleared) run.elapsed += dt;
    if (run.cleared && G.time - run.clearAt > 1.0 && G.overlay !== 'clear') {
      G.overlay = 'clear';
      G.focus = 2;
    }
    // magnifier movement
    if (run.magnifier.active) {
      const speed = (G.keys.has('shift') ? 95 : 285) * dt;
      if (G.keys.has('arrowleft') || G.keys.has('a')) run.magnifier.x -= speed;
      if (G.keys.has('arrowright') || G.keys.has('d')) run.magnifier.x += speed;
      if (G.keys.has('arrowup') || G.keys.has('w')) run.magnifier.y -= speed;
      if (G.keys.has('arrowdown') || G.keys.has('s')) run.magnifier.y += speed;
      run.magnifier.x = Math.max(8, Math.min(PW - 8, run.magnifier.x));
      run.magnifier.y = Math.max(8, Math.min(PH - 8, run.magnifier.y));
    }
    run.floaters = run.floaters.filter((f) => G.time - f.born < 1.2);
    run.mistakesFx = run.mistakesFx.filter((f) => G.time - f.born < 0.8);
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1219';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);

  G.buttons = [];
  if (G.screen === 'title') drawTitle();
  else if (G.screen === 'gallery') drawGallery();
  else if (G.screen === 'complete') drawComplete();
  else if (G.screen === 'play') drawPlay();
  if (G.overlay === 'pause') { G.buttons = []; drawPause(); }
  else if (G.overlay === 'howto') { G.buttons = []; drawHowto(); }
  else if (G.overlay === 'clear') { G.buttons = []; drawClear(); }
  if (G.focus >= G.buttons.length) G.focus = Math.max(0, G.buttons.length - 1);
  drawButtons();

  requestAnimationFrame(frame);
}

const params = new URLSearchParams(location.search);
if (params.has('shot')) stageShot(params.get('shot') || 'play');
requestAnimationFrame(frame);

// Small hook for automated verification (read-only state + scripted marks).
window.__game = {
  get screen() { return G.screen; },
  get overlay() { return G.overlay; },
  get run() {
    const r = G.run;
    if (!r) return null;
    return {
      title: r.painting.title, mode: r.mode, level: r.level,
      remaining: remaining(r), finds: r.finds, mistakes: r.mistakes,
      spawnsUsed: r.spawnsUsed, spawnCap: r.spawnCap, hintsLeft: r.hintsLeft,
      elapsed: r.elapsed, cleared: r.cleared,
      diffs: r.diffs.map((d) => ({ cx: d.cx, cy: d.cy, cx2: d.cx2, cy2: d.cy2, r: d.r, found: d.found, type: d.type, spawned: d.spawned })),
      magnifier: { ...r.magnifier },
    };
  },
  startPainting(i) { startRun({ mode: 'campaign', painting: PAINTINGS[i] }); },
  markAt(x, y) { attemptMark(x, y); },
  setMagnifier(x, y) { if (G.run) G.run.magnifier = { x, y, active: true }; },
  inner: INNER, pw: PW, ph: PH,
};
