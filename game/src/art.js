// MELTING GALLERY — procedural painting art.
// Every painting is a seeded scene: a painted background plus a list of
// vector elements. The left panel draws the scene as-is; the right panel
// draws it with difference mutations applied. No image assets anywhere.
import { makeRng, hashSeed, range, intRange, pick, shuffle } from './rng.js';

export const PW = 546; // painting inner width  (logical px)
export const PH = 512; // painting inner height

// ---------- colour helpers ----------
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function alpha(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- galleries ----------
export const GALLERIES = [
  {
    id: 'harbor', name: 'Harbor of Indigo', accent: '#e88ca0',
    tagline: 'Lanterns on a dusk tide',
    colors: ['#ffb347', '#e4572e', '#f2e3c6', '#2ec4b6', '#e88ca0', '#ffd166', '#7fb5d5'],
    kinds: [
      { kind: 'cloud', count: [3, 4], y: [0.06, 0.26], size: [70, 120] },
      { kind: 'star', count: [4, 6], y: [0.04, 0.3], size: [16, 26] },
      { kind: 'bird', count: [3, 4], y: [0.1, 0.38], size: [30, 46] },
      { kind: 'house', count: [4, 5], y: [0.52, 0.6], size: [52, 78] },
      { kind: 'boat', count: [3, 4], y: [0.7, 0.86], size: [64, 104] },
      { kind: 'lantern', count: [4, 6], y: [0.74, 0.93], size: [26, 40] },
      { kind: 'fish', count: [2, 3], y: [0.78, 0.92], size: [36, 54] },
    ],
    addKinds: ['lantern', 'star', 'bird'],
    paintings: ['First Lanterns', 'The Indigo Tide', 'Harbor of Returning Boats'],
  },
  {
    id: 'market', name: 'Vermilion Market', accent: '#f2a65a',
    tagline: 'A street that glows at closing time',
    colors: ['#e4572e', '#f2a65a', '#ffd166', '#2a9d8f', '#e63946', '#f4e1c1', '#9b5de5'],
    kinds: [
      { kind: 'bunting', count: [2, 3], y: [0.08, 0.2], size: [120, 170] },
      { kind: 'balloon', count: [3, 4], y: [0.14, 0.4], size: [34, 52] },
      { kind: 'lantern', count: [4, 6], y: [0.2, 0.44], size: [28, 44] },
      { kind: 'house', count: [3, 4], y: [0.4, 0.5], size: [60, 88] },
      { kind: 'stall', count: [3, 4], y: [0.66, 0.8], size: [84, 120] },
      { kind: 'umbrella', count: [2, 3], y: [0.6, 0.78], size: [54, 80] },
      { kind: 'cat', count: [2, 3], y: [0.82, 0.93], size: [36, 52] },
    ],
    addKinds: ['lantern', 'balloon', 'cat'],
    paintings: ['Morning Stalls', 'Lantern Row', 'The Vermilion Hour'],
  },
  {
    id: 'observatory', name: 'Night Observatory', accent: '#8ecae6',
    tagline: 'Brass, glass and cold starlight',
    colors: ['#ffd166', '#8ecae6', '#f2e3c6', '#e88ca0', '#90e0c0', '#cdb4f0', '#ffb347'],
    kinds: [
      { kind: 'star', count: [6, 9], y: [0.05, 0.42], size: [16, 30] },
      { kind: 'planet', count: [2, 3], y: [0.1, 0.34], size: [40, 64] },
      { kind: 'moon', count: [1, 1], y: [0.1, 0.2], size: [54, 66] },
      { kind: 'comet', count: [1, 2], y: [0.08, 0.3], size: [56, 84] },
      { kind: 'pine', count: [4, 6], y: [0.66, 0.86], size: [56, 96] },
      { kind: 'telescope', count: [2, 3], y: [0.74, 0.88], size: [56, 84] },
      { kind: 'lantern', count: [3, 4], y: [0.8, 0.94], size: [26, 40] },
      { kind: 'bird', count: [2, 3], y: [0.3, 0.5], size: [30, 44] },
    ],
    addKinds: ['star', 'lantern', 'bird'],
    paintings: ['First Stars', 'The Brass Telescope', 'Comet over the Dome'],
  },
  {
    id: 'garden', name: 'Paper Garden', accent: '#f2a7bb',
    tagline: 'Petals, koi and small hours',
    colors: ['#f2a7bb', '#e4572e', '#ffd166', '#7fb069', '#9b5de5', '#f4e1c1', '#ef476f'],
    kinds: [
      { kind: 'cloud', count: [3, 4], y: [0.06, 0.24], size: [70, 118] },
      { kind: 'bird', count: [2, 3], y: [0.12, 0.34], size: [30, 46] },
      { kind: 'tree', count: [3, 4], y: [0.42, 0.6], size: [76, 118] },
      { kind: 'butterfly', count: [3, 4], y: [0.34, 0.62], size: [30, 46] },
      { kind: 'flower', count: [6, 9], y: [0.66, 0.92], size: [30, 50] },
      { kind: 'mushroom', count: [2, 3], y: [0.78, 0.93], size: [34, 54] },
      { kind: 'stoneLantern', count: [2, 2], y: [0.7, 0.84], size: [40, 56] },
      { kind: 'fish', count: [2, 3], y: [0.84, 0.95], size: [38, 56] },
    ],
    addKinds: ['flower', 'butterfly', 'bird'],
    paintings: ['Paper Petals', 'Koi Weather', 'The Garden of Small Hours'],
  },
];

// Flattened campaign: 12 paintings, par seconds at Curator difficulty.
export const PAINTINGS = [];
GALLERIES.forEach((g, gi) => {
  g.paintings.forEach((title, pi) => {
    PAINTINGS.push({
      id: `${g.id}-${pi + 1}`, gallery: gi, tier: pi, title,
      par: [80, 100, 125][pi] + gi * 5,
      seed: hashSeed('melting-gallery', g.id, pi),
    });
  });
});

// ---------- backgrounds (identical on both panels for a given seed) ----------
function vgrad(ctx, stops, h = PH) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function hill(ctx, rng, baseY, amp, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, PH);
  ctx.lineTo(0, baseY);
  const steps = 7;
  for (let i = 1; i <= steps; i += 1) {
    const x = (PW / steps) * i;
    const y = baseY + Math.sin(i * 1.7 + rng() * 2) * amp + range(rng, -amp, amp) * 0.5;
    ctx.quadraticCurveTo(x - PW / steps / 2, y - amp * 0.7, x, y);
  }
  ctx.lineTo(PW, PH);
  ctx.closePath();
  ctx.fill();
}
function glowDisc(ctx, x, y, r, color, core) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, alpha(color, 0.85));
  g.addColorStop(0.35, alpha(color, 0.35));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(x, y, r * 0.32, 0, Math.PI * 2); ctx.fill();
}

const BACKGROUNDS = {
  harbor(ctx, rng) {
    ctx.fillStyle = vgrad(ctx, [[0, '#1b2450'], [0.42, '#5b3a6e'], [0.62, '#c65d7b'], [0.68, '#e88ca0']]);
    ctx.fillRect(0, 0, PW, PH * 0.7);
    glowDisc(ctx, PW * 0.72, PH * 0.6, 130, '#ffb37a', '#ffe3b3');
    hill(ctx, rng, PH * 0.56, 26, '#2c2a55');
    hill(ctx, rng, PH * 0.63, 18, '#1e2145');
    // sea
    ctx.fillStyle = vgrad(ctx, [[0, '#274b73'], [1, '#10263f']], PH);
    ctx.fillRect(0, PH * 0.68, PW, PH * 0.32);
    // sun path + sparkle streaks
    for (let i = 0; i < 90; i += 1) {
      const y = PH * 0.69 + rng() * PH * 0.29;
      const spread = 26 + (y / PH - 0.68) * 320;
      const x = PW * 0.72 + range(rng, -spread, spread);
      ctx.fillStyle = alpha(rng() < 0.6 ? '#ffb37a' : '#cfe6ff', range(rng, 0.12, 0.5));
      ctx.fillRect(x, y, range(rng, 8, 42), 2);
    }
    // shore strip
    ctx.fillStyle = '#171a38';
    ctx.fillRect(0, PH * 0.655, PW, PH * 0.03);
  },
  market(ctx, rng) {
    ctx.fillStyle = vgrad(ctx, [[0, '#f9e2b8'], [0.5, '#f6c177'], [0.72, '#ee9a5c']]);
    ctx.fillRect(0, 0, PW, PH * 0.74);
    glowDisc(ctx, PW * 0.2, PH * 0.16, 120, '#ffe9b0', '#fff6d8');
    // building silhouettes with lit windows
    let x = -10;
    while (x < PW) {
      const w = range(rng, 62, 110);
      const top = PH * range(rng, 0.3, 0.46);
      ctx.fillStyle = pick(rng, ['#a34a34', '#8f3b2c', '#b5533c', '#7c3a3a']);
      ctx.fillRect(x, top, w, PH * 0.74 - top);
      ctx.fillStyle = shade('#5d2a20', 0);
      ctx.beginPath();
      ctx.moveTo(x - 4, top); ctx.lineTo(x + w / 2, top - range(rng, 16, 30)); ctx.lineTo(x + w + 4, top);
      ctx.closePath(); ctx.fill();
      for (let wy = top + 16; wy < PH * 0.7; wy += 30) {
        for (let wx = x + 10; wx < x + w - 14; wx += 26) {
          if (rng() < 0.62) {
            ctx.fillStyle = alpha('#ffd98a', range(rng, 0.55, 0.95));
            ctx.fillRect(wx, wy, 13, 17);
          }
        }
      }
      x += w + range(rng, 2, 10);
    }
    // street
    ctx.fillStyle = vgrad(ctx, [[0, '#8a5a44'], [1, '#5d3a2c']], PH);
    ctx.fillRect(0, PH * 0.74, PW, PH * 0.26);
    ctx.strokeStyle = alpha('#3d261c', 0.5);
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const y = PH * (0.78 + i * 0.045);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(PW, y); ctx.stroke();
    }
    // string lights
    for (let row = 0; row < 2; row += 1) {
      const y0 = PH * (0.16 + row * 0.13);
      ctx.strokeStyle = alpha('#5d2a20', 0.65);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, y0);
      ctx.quadraticCurveTo(PW / 2, y0 + 52, PW + 6, y0 - 8);
      ctx.stroke();
      for (let i = 1; i < 14; i += 1) {
        const t = i / 14;
        const bx = (1 - t) * (1 - t) * -6 + 2 * (1 - t) * t * (PW / 2) + t * t * (PW + 6);
        const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + 52) + t * t * (y0 - 8);
        ctx.fillStyle = alpha('#ffdf9e', 0.95);
        ctx.beginPath(); ctx.arc(bx, by + 5, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  },
  observatory(ctx, rng) {
    ctx.fillStyle = vgrad(ctx, [[0, '#050a24'], [0.55, '#0d1c42'], [0.8, '#17305e']]);
    ctx.fillRect(0, 0, PW, PH);
    // milky way
    ctx.save();
    ctx.translate(PW * 0.62, PH * 0.3);
    ctx.rotate(-0.6);
    for (let i = 0; i < 46; i += 1) {
      const x = range(rng, -320, 320);
      const y = range(rng, -34, 34) * (1 - Math.abs(x) / 420);
      const r = range(rng, 14, 52);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, alpha('#bcd6ff', 0.1));
      g.addColorStop(1, alpha('#bcd6ff', 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    // background stars
    for (let i = 0; i < 170; i += 1) {
      ctx.fillStyle = alpha('#eaf2ff', range(rng, 0.25, 0.95));
      const r = rng() < 0.08 ? 2 : 1.1;
      ctx.beginPath(); ctx.arc(rng() * PW, rng() * PH * 0.72, r, 0, Math.PI * 2); ctx.fill();
    }
    hill(ctx, rng, PH * 0.72, 22, '#0a1736');
    hill(ctx, rng, PH * 0.82, 16, '#060f28');
    // observatory dome silhouette
    const dx = PW * 0.76, dy = PH * 0.8;
    ctx.fillStyle = '#0d1e44';
    ctx.fillRect(dx - 52, dy - 58, 104, 78);
    ctx.beginPath(); ctx.arc(dx, dy - 58, 54, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#132a5c';
    ctx.fillRect(dx + 8, dy - 112, 15, 56); // dome slit
    ctx.fillStyle = alpha('#ffd98a', 0.95);
    ctx.fillRect(dx - 34, dy - 34, 13, 17);
    ctx.fillRect(dx + 24, dy - 34, 13, 17);
    // ground mist
    const g = ctx.createLinearGradient(0, PH * 0.84, 0, PH);
    g.addColorStop(0, alpha('#8ecae6', 0));
    g.addColorStop(1, alpha('#8ecae6', 0.14));
    ctx.fillStyle = g;
    ctx.fillRect(0, PH * 0.84, PW, PH * 0.16);
  },
  garden(ctx, rng) {
    ctx.fillStyle = vgrad(ctx, [[0, '#bfe3d9'], [0.45, '#e9f0d2'], [0.7, '#f7ecc8']]);
    ctx.fillRect(0, 0, PW, PH);
    glowDisc(ctx, PW * 0.84, PH * 0.14, 110, '#fff3b0', '#fffbe0');
    hill(ctx, rng, PH * 0.44, 30, '#9dc08b');
    hill(ctx, rng, PH * 0.58, 24, '#7fb069');
    hill(ctx, rng, PH * 0.74, 18, '#5d9153');
    // pond
    const pg = ctx.createRadialGradient(PW * 0.5, PH * 0.92, 10, PW * 0.5, PH * 0.92, PW * 0.52);
    pg.addColorStop(0, '#b8e6dc');
    pg.addColorStop(1, '#6fb7a5');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(PW * 0.5, PH * 0.94, PW * 0.52, PH * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = alpha('#ffffff', 0.5);
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const x = range(rng, PW * 0.14, PW * 0.86);
      const y = range(rng, PH * 0.86, PH * 0.97);
      ctx.beginPath();
      ctx.ellipse(x, y, range(rng, 14, 40), range(rng, 3, 6), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // stepping stones
    ctx.fillStyle = '#cfd4c5';
    for (let i = 0; i < 5; i += 1) {
      const x = PW * (0.2 + i * 0.15) + range(rng, -8, 8);
      const y = PH * (0.8 + (i % 2) * 0.035);
      ctx.beginPath();
      ctx.ellipse(x, y, range(rng, 20, 30), 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },
};

// ---------- element painters (drawn centred on origin, width ~ el.s) ----------
function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function circle(ctx, x, y, r, color) { ellipse(ctx, x, y, r, r, color); }
function tri(ctx, x1, y1, x2, y2, x3, y3, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
  ctx.closePath(); ctx.fill();
}
function rrect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

const PAINTERS = {
  boat(ctx, el) {
    const s = el.s;
    // reflection
    ellipse(ctx, 0, s * 0.34, s * 0.42, s * 0.07, alpha('#0a1c30', 0.35));
    // hull
    ctx.fillStyle = shade(el.color, -0.25);
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    ctx.lineTo(s * 0.5, 0);
    ctx.quadraticCurveTo(s * 0.4, s * 0.3, s * 0.16, s * 0.34);
    ctx.lineTo(-s * 0.2, s * 0.34);
    ctx.quadraticCurveTo(-s * 0.44, s * 0.28, -s * 0.5, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = el.color;
    ctx.fillRect(-s * 0.5, -s * 0.05, s, s * 0.07);
    // mast + sails
    ctx.strokeStyle = '#4a3220'; ctx.lineWidth = Math.max(2, s * 0.035);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.78); ctx.stroke();
    tri(ctx, s * 0.04, -s * 0.74, s * 0.04, -s * 0.08, s * 0.42, -s * 0.08, el.color2);
    tri(ctx, -s * 0.04, -s * 0.66, -s * 0.04, -s * 0.08, -s * 0.34, -s * 0.08, shade(el.color2, -0.14));
    tri(ctx, 0, -s * 0.78, 0, -s * 0.64, s * 0.2, -s * 0.71, el.color); // flag
    circle(ctx, s * 0.22, s * 0.14, s * 0.055, '#ffe9b0'); // porthole light
  },
  lantern(ctx, el) {
    const s = el.s;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.95);
    g.addColorStop(0, alpha('#ffcf87', 0.5));
    g.addColorStop(1, alpha('#ffcf87', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ellipse(ctx, 0, 0, s * 0.34, s * 0.44, el.color);
    ctx.strokeStyle = shade(el.color, -0.3);
    ctx.lineWidth = Math.max(1.2, s * 0.03);
    for (const f of [-0.2, -0.1, 0, 0.1, 0.2]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.abs(f) * s + 1, s * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    rrect(ctx, -s * 0.16, -s * 0.52, s * 0.32, s * 0.12, 2, '#3d2b1f');
    rrect(ctx, -s * 0.16, s * 0.4, s * 0.32, s * 0.12, 2, '#3d2b1f');
    ctx.strokeStyle = el.color2; ctx.lineWidth = Math.max(1.6, s * 0.045);
    ctx.beginPath(); ctx.moveTo(0, s * 0.52); ctx.lineTo(0, s * 0.72); ctx.stroke();
    circle(ctx, 0, s * 0.76, s * 0.06, el.color2);
    ellipse(ctx, -s * 0.12, -s * 0.16, s * 0.1, s * 0.2, alpha('#ffffff', 0.35));
  },
  bird(ctx, el) {
    const s = el.s;
    ctx.strokeStyle = shade(el.color, -0.1);
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.4, s * 0.09);
    // far wing
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.34, -s * 0.52, -s * 0.2);
    ctx.stroke();
    // near wing
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(s * 0.28, -s * 0.4, s * 0.54, -s * 0.26);
    ctx.stroke();
    ellipse(ctx, 0, s * 0.04, s * 0.2, s * 0.13, el.color);
    circle(ctx, s * 0.2, -s * 0.04, s * 0.11, el.color);
    tri(ctx, s * 0.3, -s * 0.05, s * 0.44, -s * 0.01, s * 0.3, s * 0.03, '#f2a65a');
    tri(ctx, -s * 0.16, s * 0.02, -s * 0.4, -s * 0.08, -s * 0.36, s * 0.12, shade(el.color, -0.2));
    circle(ctx, s * 0.23, -s * 0.07, Math.max(1.4, s * 0.03), '#1c1c28');
  },
  cloud(ctx, el) {
    const s = el.s;
    const c = el.color;
    ellipse(ctx, -s * 0.26, s * 0.08, s * 0.3, s * 0.17, c);
    ellipse(ctx, s * 0.05, -s * 0.06, s * 0.36, s * 0.24, c);
    ellipse(ctx, s * 0.34, s * 0.09, s * 0.27, s * 0.15, c);
    ellipse(ctx, 0, s * 0.14, s * 0.44, s * 0.13, c);
    ellipse(ctx, -s * 0.05, s * 0.17, s * 0.4, s * 0.09, shade(c.startsWith('#') ? c : '#ffffff', -0.08));
  },
  star(ctx, el) {
    const s = el.s;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.9);
    g.addColorStop(0, alpha(el.color, 0.55));
    g.addColorStop(1, alpha(el.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.fillStyle = el.color;
    ctx.beginPath();
    const R = s * 0.5, r = s * 0.16;
    for (let i = 0; i < 8; i += 1) {
      const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? R : r;
      const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    circle(ctx, 0, 0, s * 0.11, '#fffbe8');
  },
  house(ctx, el) {
    const s = el.s;
    rrect(ctx, -s * 0.38, -s * 0.08, s * 0.76, s * 0.52, 2, el.color);
    tri(ctx, -s * 0.48, -s * 0.08, 0, -s * 0.52, s * 0.48, -s * 0.08, shade(el.color2, -0.1));
    rrect(ctx, s * 0.18, -s * 0.46, s * 0.13, s * 0.24, 1, shade(el.color, -0.3)); // chimney
    rrect(ctx, -s * 0.09, s * 0.12, s * 0.18, s * 0.32, s * 0.08, shade(el.color, -0.42)); // door
    circle(ctx, s * 0.045, s * 0.28, Math.max(1.4, s * 0.028), '#ffd98a');
    for (const wx of [-0.27, 0.2]) {
      rrect(ctx, s * wx, s * 0.02, s * 0.16, s * 0.18, 1.5, '#ffd98a');
      ctx.strokeStyle = shade(el.color, -0.4);
      ctx.lineWidth = Math.max(1.2, s * 0.025);
      ctx.strokeRect(s * wx, s * 0.02, s * 0.16, s * 0.18);
      ctx.beginPath();
      ctx.moveTo(s * (wx + 0.08), s * 0.02); ctx.lineTo(s * (wx + 0.08), s * 0.2);
      ctx.stroke();
    }
  },
  fish(ctx, el) {
    const s = el.s;
    ellipse(ctx, 0, s * 0.3, s * 0.4, s * 0.08, alpha('#ffffff', 0.25)); // ripple
    tri(ctx, -s * 0.3, 0, -s * 0.56, -s * 0.26, -s * 0.52, s * 0.24, shade(el.color, -0.18));
    ellipse(ctx, 0, 0, s * 0.42, s * 0.24, el.color);
    ellipse(ctx, s * 0.08, s * 0.09, s * 0.3, s * 0.13, shade(el.color, 0.28));
    // patches
    ellipse(ctx, -s * 0.12, -s * 0.08, s * 0.13, s * 0.1, el.color2);
    ellipse(ctx, s * 0.16, -s * 0.12, s * 0.09, s * 0.07, el.color2);
    tri(ctx, -s * 0.02, -s * 0.2, s * 0.14, -s * 0.36, s * 0.2, -s * 0.16, shade(el.color, -0.12)); // dorsal fin
    circle(ctx, s * 0.28, -s * 0.05, s * 0.055, '#ffffff');
    circle(ctx, s * 0.3, -s * 0.05, s * 0.03, '#1c1c28');
    ctx.strokeStyle = shade(el.color, -0.3);
    ctx.lineWidth = Math.max(1.4, s * 0.03);
    ctx.beginPath(); ctx.arc(s * 0.16, 0, s * 0.16, -1.1, 1.1); ctx.stroke(); // gill
  },
  stall(ctx, el) {
    const s = el.s;
    // posts
    ctx.fillStyle = '#5d3a2c';
    ctx.fillRect(-s * 0.44, -s * 0.3, s * 0.05, s * 0.72);
    ctx.fillRect(s * 0.39, -s * 0.3, s * 0.05, s * 0.72);
    // counter
    rrect(ctx, -s * 0.46, s * 0.08, s * 0.92, s * 0.34, 3, shade(el.color2, -0.15));
    ctx.fillStyle = shade(el.color2, 0.12);
    ctx.fillRect(-s * 0.46, s * 0.08, s * 0.92, s * 0.07);
    // goods: jars and fruit
    const rng = makeRng(el.seed);
    for (let i = 0; i < 5; i += 1) {
      const gx = -s * 0.36 + i * s * 0.18;
      circle(ctx, gx, s * 0.02, s * 0.075, pick(rng, ['#e4572e', '#ffd166', '#2a9d8f', '#ef476f']));
      circle(ctx, gx + s * 0.05, -s * 0.05, s * 0.06, pick(rng, ['#f2a65a', '#e63946', '#90e0c0']));
    }
    // striped awning
    const aw = s * 1.04, ah = s * 0.34, ax = -aw / 2, ay = -s * 0.62;
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? el.color : '#f7ead2';
      const x0 = ax + (aw / 6) * i;
      ctx.beginPath();
      ctx.moveTo(x0, ay + ah * 0.35);
      ctx.lineTo(x0 + aw / 6, ay + ah * 0.35);
      ctx.lineTo(x0 + aw / 6 + s * 0.03, ay + ah);
      ctx.lineTo(x0 + s * 0.03, ay + ah);
      ctx.closePath(); ctx.fill();
      // scallop
      ctx.beginPath();
      ctx.arc(x0 + aw / 12 + s * 0.03, ay + ah, aw / 12, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = shade(el.color, -0.2);
    ctx.fillRect(ax, ay + ah * 0.28, aw, s * 0.045);
  },
  umbrella(ctx, el) {
    const s = el.s;
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = Math.max(2, s * 0.04);
    ctx.beginPath(); ctx.moveTo(0, -s * 0.1); ctx.lineTo(0, s * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.arc(s * 0.07, s * 0.52, s * 0.07, 0, Math.PI); ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a0 = Math.PI + (i / 6) * Math.PI;
      const a1 = Math.PI + ((i + 1) / 6) * Math.PI;
      ctx.fillStyle = i % 2 === 0 ? el.color : shade(el.color, 0.45);
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.12);
      ctx.arc(0, -s * 0.12, s * 0.52, a0, a1);
      ctx.closePath(); ctx.fill();
    }
    circle(ctx, 0, -s * 0.66, s * 0.045, el.color2);
    ellipse(ctx, 0, s * 0.62, s * 0.34, s * 0.05, alpha('#2c1a12', 0.3));
  },
  balloon(ctx, el) {
    const s = el.s;
    ctx.strokeStyle = alpha('#3d2b1f', 0.7);
    ctx.lineWidth = Math.max(1.3, s * 0.028);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.42);
    ctx.quadraticCurveTo(s * 0.16, s * 0.68, -s * 0.05, s * 0.95);
    ctx.stroke();
    ellipse(ctx, 0, -s * 0.08, s * 0.36, s * 0.46, el.color);
    ellipse(ctx, -s * 0.13, -s * 0.26, s * 0.11, s * 0.2, alpha('#ffffff', 0.4));
    tri(ctx, -s * 0.07, s * 0.36, s * 0.07, s * 0.36, 0, s * 0.48, shade(el.color, -0.25));
    // stripe
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, -s * 0.08, s * 0.36, s * 0.46, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = alpha(el.color2, 0.75);
    ctx.fillRect(-s * 0.36, -s * 0.16, s * 0.72, s * 0.13);
    ctx.restore();
  },
  cat(ctx, el) {
    const s = el.s;
    ellipse(ctx, 0, s * 0.46, s * 0.36, s * 0.07, alpha('#2c1a12', 0.3));
    // tail
    ctx.strokeStyle = shade(el.color, -0.12);
    ctx.lineCap = 'round';
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    ctx.moveTo(-s * 0.26, s * 0.36);
    ctx.quadraticCurveTo(-s * 0.58, s * 0.3, -s * 0.5, -s * 0.08);
    ctx.stroke();
    circle(ctx, -s * 0.5, -s * 0.1, s * 0.075, shade(el.color, -0.12));
    // body + head
    ellipse(ctx, 0, s * 0.16, s * 0.3, s * 0.34, el.color);
    ellipse(ctx, s * 0.02, s * 0.26, s * 0.17, s * 0.22, shade(el.color, 0.35));
    circle(ctx, s * 0.04, -s * 0.3, s * 0.24, el.color);
    tri(ctx, -s * 0.16, -s * 0.44, -s * 0.12, -s * 0.68, s * 0.02, -s * 0.5, el.color);
    tri(ctx, s * 0.1, -s * 0.52, s * 0.24, -s * 0.68, s * 0.26, -s * 0.42, el.color);
    tri(ctx, -s * 0.12, -s * 0.48, -s * 0.1, -s * 0.6, -s * 0.02, -s * 0.5, '#f2a7bb');
    tri(ctx, s * 0.14, -s * 0.52, s * 0.21, -s * 0.6, s * 0.22, -s * 0.46, '#f2a7bb');
    // closed happy eyes + nose
    ctx.strokeStyle = '#2c2430';
    ctx.lineWidth = Math.max(1.6, s * 0.04);
    for (const ex of [-0.06, 0.14]) {
      ctx.beginPath();
      ctx.arc(s * ex, -s * 0.32, s * 0.055, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    tri(ctx, s * 0.015, -s * 0.24, s * 0.065, -s * 0.24, s * 0.04, -s * 0.19, '#e4572e');
    // collar bell
    ctx.strokeStyle = el.color2; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(s * 0.04, -s * 0.12, s * 0.17, 0.3, Math.PI - 0.3); ctx.stroke();
    circle(ctx, s * 0.04, s * 0.03, s * 0.06, '#ffd166');
    // front paws
    ellipse(ctx, -s * 0.13, s * 0.46, s * 0.1, s * 0.055, shade(el.color, -0.08));
    ellipse(ctx, s * 0.17, s * 0.46, s * 0.1, s * 0.055, shade(el.color, -0.08));
  },
  bunting(ctx, el) {
    const s = el.s;
    const rng = makeRng(el.seed);
    const cols = ['#e4572e', '#ffd166', '#2a9d8f', '#ef476f', '#f4e1c1', '#9b5de5'];
    ctx.strokeStyle = alpha('#4a2c1c', 0.8);
    ctx.lineWidth = Math.max(1.6, s * 0.014);
    ctx.beginPath();
    ctx.moveTo(-s / 2, -s * 0.16);
    ctx.quadraticCurveTo(0, s * 0.16, s / 2, -s * 0.16);
    ctx.stroke();
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      const x = (1 - t) * (1 - t) * (-s / 2) + t * t * (s / 2);
      const y = (1 - t) * (1 - t) * (-s * 0.16) + 2 * (1 - t) * t * (s * 0.16) + t * t * (-s * 0.16);
      const w = s / n * 0.82, h = s * 0.17;
      tri(ctx, x - w / 2, y, x + w / 2, y, x, y + h, cols[(i + (el.seed % 3)) % cols.length]);
    }
    void rng;
  },
  planet(ctx, el) {
    const s = el.s;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.75);
    g.addColorStop(0, alpha(el.color, 0.4));
    g.addColorStop(1, alpha(el.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    // back ring
    ctx.strokeStyle = alpha(el.color2, 0.85);
    ctx.lineWidth = s * 0.09;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52, s * 0.17, -0.32, Math.PI, Math.PI * 2); ctx.stroke();
    circle(ctx, 0, 0, s * 0.34, el.color);
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = alpha(shade(el.color, -0.25), 0.8);
    ctx.fillRect(-s * 0.34, s * 0.05, s * 0.68, s * 0.1);
    ctx.fillStyle = alpha('#ffffff', 0.35);
    ctx.fillRect(-s * 0.34, -s * 0.2, s * 0.68, s * 0.07);
    ellipse(ctx, s * 0.13, s * 0.16, s * 0.1, s * 0.06, alpha(el.color2, 0.9));
    ctx.restore();
    // front ring
    ctx.strokeStyle = el.color2;
    ctx.lineWidth = s * 0.09;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52, s * 0.17, -0.32, 0, Math.PI); ctx.stroke();
  },
  moon(ctx, el) {
    const s = el.s;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.95);
    g.addColorStop(0, alpha('#ffeeb8', 0.5));
    g.addColorStop(1, alpha('#ffeeb8', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.fillStyle = el.color;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.42, Math.PI * 0.32, Math.PI * 1.68);
    ctx.quadraticCurveTo(s * 0.34, 0, Math.cos(Math.PI * 0.32) * s * 0.42, Math.sin(Math.PI * 0.32) * s * 0.42);
    ctx.closePath(); ctx.fill();
    circle(ctx, -s * 0.18, -s * 0.14, s * 0.06, alpha('#d9c48a', 0.8));
    circle(ctx, -s * 0.1, s * 0.18, s * 0.045, alpha('#d9c48a', 0.8));
  },
  comet(ctx, el) {
    const s = el.s;
    const grad = ctx.createLinearGradient(s * 0.3, 0, -s * 0.62, -s * 0.3);
    grad.addColorStop(0, alpha(el.color, 0.95));
    grad.addColorStop(1, alpha(el.color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(s * 0.32, -s * 0.1);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.34, -s * 0.66, -s * 0.42);
    ctx.quadraticCurveTo(-s * 0.24, -s * 0.02, s * 0.3, s * 0.14);
    ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(s * 0.3, 0, 0, s * 0.3, 0, s * 0.34);
    g.addColorStop(0, alpha('#ffffff', 0.95));
    g.addColorStop(0.4, alpha(el.color, 0.8));
    g.addColorStop(1, alpha(el.color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s * 0.1, -s * 0.4, s * 0.8, s * 0.8);
    circle(ctx, s * 0.3, 0, s * 0.11, '#ffffff');
  },
  pine(ctx, el) {
    const s = el.s;
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-s * 0.045, s * 0.28, s * 0.09, s * 0.24);
    const tiers = [[0.52, 0.34], [0.42, 0.08], [0.3, -0.18], [0.18, -0.42]];
    tiers.forEach(([w, y], i) => {
      tri(ctx, -s * w, s * (y + 0.22), 0, s * (y - 0.3), s * w, s * (y + 0.22),
        shade(el.color, -0.06 * i + 0.1));
    });
    // snow / light tips
    ctx.fillStyle = alpha('#eaf6ff', 0.75);
    tiers.forEach(([w, y]) => {
      tri(ctx, -s * w * 0.32, s * (y - 0.12), 0, s * (y - 0.3), s * w * 0.32, s * (y - 0.12), alpha('#eaf6ff', 0.75));
    });
  },
  telescope(ctx, el) {
    const s = el.s;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.4, s * 0.05);
    for (const dx of [-0.3, 0.02, 0.32]) {
      ctx.beginPath(); ctx.moveTo(0, s * 0.05); ctx.lineTo(s * dx, s * 0.52); ctx.stroke();
    }
    ctx.save();
    ctx.translate(0, -s * 0.08);
    ctx.rotate(-0.62);
    rrect(ctx, -s * 0.42, -s * 0.11, s * 0.84, s * 0.22, s * 0.09, el.color);
    rrect(ctx, s * 0.3, -s * 0.14, s * 0.16, s * 0.28, s * 0.06, shade(el.color, -0.25));
    rrect(ctx, -s * 0.5, -s * 0.07, s * 0.12, s * 0.14, s * 0.05, shade(el.color, -0.35));
    ctx.fillStyle = alpha('#ffffff', 0.4);
    ctx.fillRect(-s * 0.36, -s * 0.08, s * 0.6, s * 0.05);
    ctx.restore();
    circle(ctx, 0, s * 0.02, s * 0.07, el.color2);
  },
  flower(ctx, el) {
    const s = el.s;
    ctx.strokeStyle = '#4e7a3e';
    ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.quadraticCurveTo(s * 0.08, s * 0.2, 0, -s * 0.05);
    ctx.stroke();
    ellipse(ctx, -s * 0.14, s * 0.28, s * 0.16, s * 0.07, '#5d9153');
    ellipse(ctx, s * 0.15, s * 0.38, s * 0.14, s * 0.06, '#4e7a3e');
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ellipse(ctx, Math.cos(a) * s * 0.2, -s * 0.18 + Math.sin(a) * s * 0.2, s * 0.17, s * 0.12, el.color);
    }
    circle(ctx, 0, -s * 0.18, s * 0.13, el.color2);
    circle(ctx, -s * 0.04, -s * 0.22, s * 0.035, shade(el.color2, -0.3));
    circle(ctx, s * 0.05, -s * 0.13, s * 0.03, shade(el.color2, -0.3));
  },
  butterfly(ctx, el) {
    const s = el.s;
    ellipse(ctx, -s * 0.26, -s * 0.16, s * 0.28, s * 0.2, el.color);
    ellipse(ctx, s * 0.26, -s * 0.16, s * 0.28, s * 0.2, el.color);
    ellipse(ctx, -s * 0.22, s * 0.16, s * 0.22, s * 0.16, shade(el.color, -0.15));
    ellipse(ctx, s * 0.22, s * 0.16, s * 0.22, s * 0.16, shade(el.color, -0.15));
    circle(ctx, -s * 0.28, -s * 0.18, s * 0.07, el.color2);
    circle(ctx, s * 0.28, -s * 0.18, s * 0.07, el.color2);
    circle(ctx, -s * 0.2, s * 0.16, s * 0.05, alpha('#ffffff', 0.85));
    circle(ctx, s * 0.2, s * 0.16, s * 0.05, alpha('#ffffff', 0.85));
    ellipse(ctx, 0, 0, s * 0.07, s * 0.3, '#3a2c40');
    circle(ctx, 0, -s * 0.32, s * 0.09, '#3a2c40');
    ctx.strokeStyle = '#3a2c40';
    ctx.lineWidth = Math.max(1.4, s * 0.035);
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.38);
      ctx.quadraticCurveTo(s * 0.16 * d, -s * 0.56, s * 0.26 * d, -s * 0.52);
      ctx.stroke();
      circle(ctx, s * 0.27 * d, -s * 0.52, s * 0.04, el.color2);
    }
  },
  tree(ctx, el) {
    const s = el.s;
    ctx.fillStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, s * 0.5);
    ctx.quadraticCurveTo(-s * 0.03, s * 0.1, -s * 0.16, -s * 0.08);
    ctx.lineTo(-s * 0.05, -s * 0.12);
    ctx.quadraticCurveTo(0, s * 0.05, s * 0.05, -s * 0.12);
    ctx.lineTo(s * 0.16, -s * 0.08);
    ctx.quadraticCurveTo(s * 0.03, s * 0.1, s * 0.06, s * 0.5);
    ctx.closePath(); ctx.fill();
    const blobs = [[0, -0.34, 0.34], [-0.3, -0.14, 0.26], [0.3, -0.14, 0.26], [-0.16, -0.44, 0.24], [0.18, -0.46, 0.22], [0, -0.08, 0.28]];
    blobs.forEach(([x, y, r], i) => {
      circle(ctx, s * x, s * y, s * r, shade(el.color, i % 2 ? -0.08 : 0.06));
    });
    // blossom / fruit dots
    const rng = makeRng(el.seed);
    for (let i = 0; i < 9; i += 1) {
      const a = rng() * Math.PI * 2, d = rng() * s * 0.34;
      circle(ctx, Math.cos(a) * d, -s * 0.26 + Math.sin(a) * d * 0.8, s * 0.045, el.color2);
    }
  },
  mushroom(ctx, el) {
    const s = el.s;
    ellipse(ctx, 0, s * 0.44, s * 0.34, s * 0.07, alpha('#2c4a2c', 0.35));
    rrect(ctx, -s * 0.14, -s * 0.02, s * 0.28, s * 0.46, s * 0.1, '#f4ead2');
    ctx.fillStyle = el.color;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.46, Math.PI, 0);
    ctx.quadraticCurveTo(s * 0.3, s * 0.14, 0, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.3, s * 0.14, -s * 0.46, 0);
    ctx.closePath(); ctx.fill();
    const rng = makeRng(el.seed);
    for (let i = 0; i < 6; i += 1) {
      const x = range(rng, -0.32, 0.32) * s;
      const y = -Math.sqrt(Math.max(0, 0.46 * 0.46 - (x / s) * (x / s))) * s * range(rng, 0.35, 0.85);
      ellipse(ctx, x, y, s * range(rng, 0.05, 0.1), s * 0.045, alpha('#fff6e0', 0.92));
    }
    // little sibling
    ellipse(ctx, s * 0.4, s * 0.4, s * 0.16, s * 0.1, shade(el.color, -0.1));
    rrect(ctx, s * 0.35, s * 0.38, s * 0.1, s * 0.12, 2, '#f4ead2');
  },
  stoneLantern(ctx, el) {
    const s = el.s;
    ellipse(ctx, 0, s * 0.5, s * 0.34, s * 0.07, alpha('#2c4a2c', 0.35));
    const stone = el.color, dark = shade(el.color, -0.25);
    rrect(ctx, -s * 0.2, s * 0.36, s * 0.4, s * 0.13, 2, dark); // base
    rrect(ctx, -s * 0.09, s * 0.02, s * 0.18, s * 0.36, 2, stone); // pillar
    rrect(ctx, -s * 0.24, -s * 0.06, s * 0.48, s * 0.1, 2, dark); // platform
    rrect(ctx, -s * 0.17, -s * 0.34, s * 0.34, s * 0.28, 2, stone); // firebox
    const g = ctx.createRadialGradient(0, -s * 0.2, 0, 0, -s * 0.2, s * 0.3);
    g.addColorStop(0, alpha('#ffcf87', 0.85));
    g.addColorStop(1, alpha('#ffcf87', 0));
    ctx.fillStyle = g;
    ctx.fillRect(-s * 0.3, -s * 0.5, s * 0.6, s * 0.6);
    rrect(ctx, -s * 0.09, -s * 0.28, s * 0.18, s * 0.16, 2, '#ffd98a');
    tri(ctx, -s * 0.34, -s * 0.34, 0, -s * 0.58, s * 0.34, -s * 0.34, dark); // roof
    circle(ctx, 0, -s * 0.62, s * 0.07, stone); // jewel
    // moss
    ellipse(ctx, -s * 0.2, s * 0.4, s * 0.12, s * 0.05, alpha('#5d9153', 0.8));
    ellipse(ctx, s * 0.14, -s * 0.38, s * 0.1, s * 0.04, alpha('#5d9153', 0.7));
  },
};

const SKY_KINDS = new Set(['cloud', 'star', 'moon', 'planet', 'comet', 'bird', 'bunting', 'balloon']);
const FLIP_KINDS = new Set(['boat', 'bird', 'fish', 'cat', 'telescope', 'comet', 'butterfly', 'moon']);

export function drawElement(ctx, el) {
  ctx.save();
  ctx.translate(el.x, el.y);
  if (el.flip) ctx.scale(-1, 1);
  PAINTERS[el.kind](ctx, el);
  ctx.restore();
}

// ---------- scene building ----------
let nextElId = 1;

function placeElements(gallery, tier, rng, density = 1) {
  const elements = [];
  for (const spec of gallery.kinds) {
    const base = spec.count[0] + (spec.count[1] - spec.count[0]) * (tier / 2);
    const count = Math.max(1, Math.round(base * density) + (rng() < 0.4 ? 1 : 0));
    for (let i = 0; i < count; i += 1) {
      const s = range(rng, spec.size[0], spec.size[1]) * (1 + tier * 0.04);
      let best = null;
      for (let attempt = 0; attempt < 70; attempt += 1) {
        const x = range(rng, s * 0.55, PW - s * 0.55);
        const y = range(rng, spec.y[0] * PH, spec.y[1] * PH);
        let minD = Infinity;
        for (const e of elements) {
          const d = Math.hypot(e.x - x, e.y - y) - (e.s + s) * 0.34;
          if (d < minD) minD = d;
        }
        if (!best || minD > best.minD) best = { x, y, minD };
        if (minD > 6) break;
      }
      const color = pick(rng, gallery.colors);
      let color2 = pick(rng, gallery.colors);
      if (color2 === color) color2 = gallery.colors[(gallery.colors.indexOf(color) + 2) % gallery.colors.length];
      elements.push({
        id: nextElId++, kind: spec.kind, x: best.x, y: best.y, s,
        color, color2, flip: rng() < 0.5, seed: Math.floor(rng() * 1e9),
        layer: SKY_KINDS.has(spec.kind) ? 0 : 1,
      });
    }
  }
  elements.sort((a, b) => (a.layer - b.layer) || (a.y - b.y));
  return elements;
}

export function buildScene(gallery, tier, seed, density = 1) {
  const rng = makeRng(seed);
  return {
    gallery, tier, seed,
    bgSeed: hashSeed(seed, 'bg'),
    elements: placeElements(gallery, tier, rng, density),
  };
}

// ---------- differences ----------
const DIFF_TYPES = ['recolor', 'remove', 'move', 'resize', 'flip', 'add'];

function makeOneDiff(scene, rng, usedElIds, centers, type) {
  const gallery = scene.gallery;
  if (type === 'add') {
    const kind = pick(rng, gallery.addKinds);
    const spec = gallery.kinds.find((k) => k.kind === kind);
    const s = range(rng, spec.size[0], spec.size[1]) * 1.05;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const x = range(rng, s * 0.6, PW - s * 0.6);
      const y = range(rng, spec.y[0] * PH, spec.y[1] * PH);
      if (centers.some((c) => Math.hypot(c.x - x, c.y - y) < 96)) continue;
      const color = pick(rng, gallery.colors);
      const el = {
        id: nextElId++, kind, x, y, s, color,
        color2: pick(rng, gallery.colors), flip: rng() < 0.5,
        seed: Math.floor(rng() * 1e9), layer: SKY_KINDS.has(kind) ? 0 : 1,
      };
      return { type, elId: null, addedEl: el, cx: x, cy: y, cx2: null, cy2: null, r: Math.max(30, s * 0.55), mut: {} };
    }
    return null;
  }
  const candidates = shuffle(rng, scene.elements.filter((e) =>
    e.s >= 34 && !usedElIds.has(e.id) &&
    !centers.some((c) => Math.hypot(c.x - e.x, c.y - e.y) < 92) &&
    (type !== 'flip' || FLIP_KINDS.has(e.kind))));
  const el = candidates[0];
  if (!el) return null;
  const diff = {
    type, elId: el.id, addedEl: null, cx: el.x, cy: el.y, cx2: null, cy2: null,
    r: Math.max(30, el.s * 0.55), mut: {},
  };
  if (type === 'recolor') {
    const options = gallery.colors.filter((c) => c !== el.color);
    diff.mut.color = pick(rng, options);
  } else if (type === 'move') {
    const ang = rng() * Math.PI * 2;
    const dist = range(rng, 48, 80);
    let dx = Math.cos(ang) * dist;
    let dy = Math.sin(ang) * dist * 0.7;
    if (el.x + dx < el.s * 0.55 || el.x + dx > PW - el.s * 0.55) dx = -dx;
    if (el.y + dy < 30 || el.y + dy > PH - 30) dy = -dy;
    diff.mut.dx = dx; diff.mut.dy = dy;
    diff.cx2 = el.x + dx; diff.cy2 = el.y + dy;
  } else if (type === 'resize') {
    diff.mut.scale = rng() < 0.5 ? 0.62 : 1.48;
  }
  return diff;
}

/**
 * Create `count` differences for a scene. `existing` diffs (already in play)
 * are respected: their elements and centres are avoided, so spawned
 * differences never collide with earlier ones.
 */
export function makeDifferences(scene, count, rng, existing = []) {
  const usedElIds = new Set(existing.map((d) => d.elId).filter((v) => v != null));
  const centers = existing.map((d) => ({ x: d.cx, y: d.cy }));
  const types = shuffle(rng, DIFF_TYPES);
  const diffs = [];
  let guard = 0;
  while (diffs.length < count && guard < 60) {
    guard += 1;
    const type = types[(diffs.length + guard) % types.length];
    const diff = makeOneDiff(scene, rng, usedElIds, centers, type);
    if (!diff) continue;
    diff.id = `d${existing.length + diffs.length}-${Math.floor(rng() * 1e6)}`;
    diff.found = false;
    diff.spawned = existing.length > 0;
    diffs.push(diff);
    if (diff.elId != null) usedElIds.add(diff.elId);
    centers.push({ x: diff.cx, y: diff.cy });
  }
  return diffs;
}

// ---------- panel rendering ----------
let grainCanvas = null;
function grain() {
  if (grainCanvas) return grainCanvas;
  grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256; grainCanvas.height = 256;
  const ctx = grainCanvas.getContext('2d');
  const img = ctx.createImageData(256, 256);
  const rng = makeRng(1234567);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rng() * 255);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
    img.data[i + 3] = 14;
  }
  ctx.putImageData(img, 0, 0);
  return grainCanvas;
}

/** Draw one painting panel (PW×PH) into ctx at origin. side: 'left' | 'right'. */
export function renderPanel(ctx, scene, diffs, side) {
  const gallery = scene.gallery;
  BACKGROUNDS[gallery.id](ctx, makeRng(scene.bgSeed));
  const byEl = new Map();
  const added = [];
  if (side === 'right') {
    for (const d of diffs) {
      if (d.type === 'add') added.push(d.addedEl);
      else byEl.set(d.elId, d);
    }
  }
  const drawList = [];
  for (const el of scene.elements) {
    const d = byEl.get(el.id);
    if (!d) { drawList.push(el); continue; }
    if (d.type === 'remove') continue;
    const m = { ...el };
    if (d.type === 'recolor') m.color = d.mut.color;
    if (d.type === 'move') { m.x += d.mut.dx; m.y += d.mut.dy; }
    if (d.type === 'resize') m.s *= d.mut.scale;
    if (d.type === 'flip') m.flip = !el.flip;
    drawList.push(m);
  }
  for (const el of added) drawList.push(el);
  drawList.sort((a, b) => (a.layer - b.layer) || (a.y - b.y));
  for (const el of drawList) drawElement(ctx, el);
  // canvas grain + vignette, identical on both panels
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat');
  ctx.fillRect(0, 0, PW, PH);
  ctx.restore();
  const v = ctx.createRadialGradient(PW / 2, PH / 2, PH * 0.42, PW / 2, PH / 2, PH * 0.86);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(10,6,18,0.26)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, PW, PH);
}
