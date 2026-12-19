// Primitives de dessin : décors, effets, particules.
'use strict';
const W = 1280, H = 720;
const TAU = Math.PI * 2;

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
const easeIn = t => Math.pow(clamp(t), 3);
const easeInOut = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const prog = (t, a, b) => clamp((t - a) / (b - a));
function noise1(x, seed = 0) { // bruit de valeur lissé
  const i = Math.floor(x), f = x - i;
  const h = n => { const s = Math.sin((n + seed * 131.7) * 127.1) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgba(c, a = 1) { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; }
function mix(c1, c2, t) {
  const a = hex(c1), b = hex(c2);
  const r = a.map((v, i) => Math.round(lerp(v, b[i], clamp(t))));
  return '#' + r.map(v => v.toString(16).padStart(2, '0')).join('');
}

function vgrad(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}
function sky(ctx, stops) { ctx.fillStyle = vgrad(ctx, 0, H, stops); ctx.fillRect(-50, -50, W + 100, H + 100); }

function stars(ctx, seed, n, t = 0, alpha = 1, yMax = H * 0.7) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * yMax, s = r() * 1.6 + 0.3, ph = r() * TAU;
    const a = alpha * (0.45 + 0.55 * Math.sin(t * (1 + r() * 2) + ph) ** 2);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.9})`;
    ctx.fillRect(x, y, s, s);
  }
}

function glowCircle(ctx, x, y, r, color, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function moon(ctx, x, y, r, opt = {}) {
  const c1 = opt.color || '#f4f1e6', c2 = opt.color2 || '#d8d2c0', glow = opt.glow || c1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  glowCircle(ctx, x, y, r * 3.2, glow, 0.22 * (opt.glowA ?? 1));
  glowCircle(ctx, x, y, r * 1.6, glow, 0.35 * (opt.glowA ?? 1));
  ctx.restore();
  const g = ctx.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  // cratères doux
  const rr = rng(7);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip();
  for (let i = 0; i < 9; i++) {
    const a = rr() * TAU, d = rr() * r * .75, s = r * (0.08 + rr() * 0.18);
    ctx.fillStyle = rgba(opt.crater || '#000000', 0.045);
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function cloudBand(ctx, seed, y, h, t, speed, color, alpha, scale = 1) {
  const r = rng(seed);
  ctx.fillStyle = rgba(color, alpha);
  for (let i = 0; i < 14; i++) {
    const w = (160 + r() * 260) * scale, base = r() * (W + 600);
    const x = ((base + t * speed) % (W + 600)) - 300;
    const yy = y + (r() - .5) * h;
    ctx.beginPath();
    ctx.ellipse(x, yy, w, h * (0.18 + r() * .2), 0, 0, TAU);
    ctx.fill();
  }
}

function mountains(ctx, seed, baseY, amp, color, rough = 1, x0 = 0) {
  const r = rng(seed);
  const pts = [];
  let y = 0;
  const peaks = [];
  for (let i = 0; i < 6; i++) peaks.push([r() * (W + 400) - 200, amp * (0.5 + r() * 0.5), 150 + r() * 250]);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-60, H + 60);
  for (let x = -60; x <= W + 60; x += 8) {
    y = 0;
    for (const [px, pa, pw] of peaks) y = Math.max(y, pa * Math.max(0, 1 - Math.abs(x + x0 - px) / pw));
    y += noise1((x + x0) * 0.02 * rough, seed) * amp * 0.08 + noise1((x + x0) * 0.08, seed + 3) * amp * 0.03;
    ctx.lineTo(x, baseY - y);
  }
  ctx.lineTo(W + 60, H + 60); ctx.closePath(); ctx.fill();
}

// Silhouette de village japonais (toits en tuiles)
function rooftops(ctx, seed, baseY, color, scale = 1, x0 = 0, windows = null) {
  const r = rng(seed);
  let x = -120 + x0 % 1;
  ctx.fillStyle = color;
  const houses = [];
  while (x < W + 120) {
    const w = (110 + r() * 120) * scale, h = (50 + r() * 60) * scale, roofH = (30 + r() * 30) * scale;
    houses.push({ x, w, h, roofH, two: r() < 0.3 });
    x += w * (0.85 + r() * 0.3);
  }
  for (const hs of houses) {
    const top = baseY - hs.h;
    ctx.fillRect(hs.x + hs.w * .08, top, hs.w * .84, hs.h + 400);
    // toit incurvé
    ctx.beginPath();
    ctx.moveTo(hs.x - hs.w * .12, top + 6);
    ctx.quadraticCurveTo(hs.x + hs.w * .1, top - 2, hs.x + hs.w * .25, top - hs.roofH);
    ctx.lineTo(hs.x + hs.w * .75, top - hs.roofH);
    ctx.quadraticCurveTo(hs.x + hs.w * .9, top - 2, hs.x + hs.w * 1.12, top + 6);
    ctx.closePath(); ctx.fill();
    if (hs.two) {
      const t2 = top - hs.roofH - hs.h * .5;
      ctx.fillRect(hs.x + hs.w * .3, t2, hs.w * .4, hs.h * .6);
      ctx.beginPath();
      ctx.moveTo(hs.x + hs.w * .15, t2 + 4);
      ctx.quadraticCurveTo(hs.x + hs.w * .3, t2 - 2, hs.x + hs.w * .38, t2 - hs.roofH * .7);
      ctx.lineTo(hs.x + hs.w * .62, t2 - hs.roofH * .7);
      ctx.quadraticCurveTo(hs.x + hs.w * .7, t2 - 2, hs.x + hs.w * .85, t2 + 4);
      ctx.closePath(); ctx.fill();
    }
    if (windows) {
      ctx.save();
      ctx.fillStyle = windows;
      const n = Math.floor(hs.w / (40 * scale));
      for (let i = 0; i < n; i++) if (r() < .45) ctx.fillRect(hs.x + hs.w * .15 + i * 40 * scale, top + hs.h * .35, 14 * scale, 18 * scale);
      ctx.restore();
      ctx.fillStyle = color;
    }
  }
}

// Bambous
function bamboo(ctx, seed, n, t, opt) {
  const r = rng(seed);
  const { color, light, width = 22, speed = 0, sway = 3, yTop = -50, yBot = H + 50, xSpan = W + 400 } = opt;
  for (let i = 0; i < n; i++) {
    const base = r() * xSpan;
    const x = ((base - t * speed) % xSpan + xSpan) % xSpan - 200;
    const w = width * (0.7 + r() * 0.6);
    const ph = r() * TAU;
    const dx = Math.sin(t * 0.7 + ph) * sway;
    ctx.save();
    ctx.translate(x, 0);
    ctx.transform(1, 0, dx / 600, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, yTop, w, yBot - yTop);
    if (light) { ctx.fillStyle = light; ctx.fillRect(-w / 2, yTop, w * 0.22, yBot - yTop); }
    // nœuds
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    const seg = 90 + r() * 60;
    for (let y = yTop + r() * seg; y < yBot; y += seg) { ctx.fillRect(-w / 2 - 1, y, w + 2, 3); }
    // feuilles
    ctx.fillStyle = color;
    for (let k = 0; k < 3; k++) {
      const ly = yTop + 80 + r() * (H * 0.6);
      const dir = r() < .5 ? -1 : 1;
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        const lx = dir * (8 + j * 4), lyy = ly + j * 10;
        const L = 40 + r() * 30, wob = Math.sin(t * 2 + ph + j) * 3;
        ctx.moveTo(lx * .3, lyy);
        ctx.quadraticCurveTo(lx + dir * L * .5, lyy - 8 + wob, lx + dir * L, lyy + 10 + wob);
        ctx.quadraticCurveTo(lx + dir * L * .5, lyy + 6 + wob, lx * .3, lyy);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

// Particules de feu (additif)
function fire(ctx, x, y, w, h, t, opt = {}) {
  const { seed = 1, n = 60, colors = ['#e8fbff', '#7fe3ff', '#2f6dff', '#0a1a6a'], speed = 1, size = 1 } = opt;
  const r = rng(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const life = 0.6 + r() * 0.8, off = r() * life, px = (r() - .5) * w, drift = (r() - .5) * 30, base = (14 + r() * 22) * size;
    const p = ((t * speed + off) % life) / life;
    const yy = y - p * h * (0.6 + r() * 0.6);
    const xx = x + px * (1 - p * 0.7) + Math.sin(t * 4 + i) * 6 * p + drift * p;
    const s = base * (0.35 + 0.75 * Math.sin(Math.PI * Math.min(1, p * 0.9 + 0.1))) + 2;
    const ci = Math.min(colors.length - 2, Math.floor(p * (colors.length - 1)));
    const a = 0.42 * Math.pow(1 - p, 1.2) * Math.min(1, p * 8 + 0.2);
    const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, s);
    g.addColorStop(0, rgba(colors[ci], a));
    g.addColorStop(0.45, rgba(colors[ci + 1], a * 0.5));
    g.addColorStop(1, rgba(colors[ci + 1], 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(xx, yy, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// Langues de flamme stylisées (anime)
function flameTongues(ctx, x, y, w, h, t, opt = {}) {
  const { seed = 3, n = 7, c1 = '#2f6dff', c2 = '#bff3ff', alpha = 1 } = opt;
  const r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const fx = x + (r() - .5) * w, ph = r() * TAU, hh = h * (0.5 + r() * 0.6), ww = w / n * (1.2 + r());
    const sway = Math.sin(t * 6 + ph) * ww * 0.4, flick = 0.8 + 0.2 * Math.sin(t * 9 + ph * 2);
    const g = ctx.createLinearGradient(0, y, 0, y - hh);
    g.addColorStop(0, rgba(c2, 0.9 * alpha)); g.addColorStop(0.4, rgba(c1, 0.6 * alpha)); g.addColorStop(1, rgba(c1, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(fx - ww / 2, y);
    ctx.bezierCurveTo(fx - ww / 2, y - hh * .4, fx + sway - ww * .2, y - hh * .6 * flick, fx + sway * 1.5, y - hh * flick);
    ctx.bezierCurveTo(fx + sway + ww * .2, y - hh * .6 * flick, fx + ww / 2, y - hh * .4, fx + ww / 2, y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function embers(ctx, t, opt = {}) {
  const { seed = 9, n = 60, color = '#ff8a3a', x0 = 0, x1 = W, y0 = H, speed = 60, size = 2.5, wind = 20 } = opt;
  const r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const bx = x0 + r() * (x1 - x0), ph = r() * 100, sp = speed * (0.5 + r());
    const yy = y0 - ((t * sp + ph * 37) % (H + 100));
    const xx = bx + Math.sin(t * 1.3 + ph) * 25 + wind * ((t * sp + ph * 37) % (H + 100)) / 100;
    const a = 0.5 + 0.5 * Math.sin(t * 7 + ph * 3);
    glowCircle(ctx, xx, yy, size * 4, color, 0.35 * a);
    ctx.fillStyle = rgba('#fff4d0', 0.8 * a);
    ctx.fillRect(xx - size / 2, yy - size / 2, size, size);
  }
  ctx.restore();
}

// Pétales de cerisier
function petal(ctx, x, y, s, rot, flip, color = '#ffb7d0', dark = '#f07aa6') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s * Math.abs(flip) + 0.15);
  const g = ctx.createLinearGradient(-6, 0, 6, 0);
  g.addColorStop(0, color); g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.bezierCurveTo(6, -6, 7, 3, 0, 8);
  ctx.bezierCurveTo(-7, 3, -6, -6, 0, -7);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.0)';
  ctx.restore();
}
function petals(ctx, t, opt = {}) {
  const { seed = 4, n = 40, wind = 80, fall = 40, size = 1.4, color, dark, alpha = 1, area = [0, 0, W, H] } = opt;
  const r = rng(seed);
  ctx.save(); ctx.globalAlpha = alpha;
  const [ax, ay, aw, ah] = area;
  for (let i = 0; i < n; i++) {
    const bx = r() * (aw + 300), by = r() * (ah + 200), sp = 0.6 + r() * 0.8, ph = r() * TAU, s = size * (0.6 + r() * 0.8);
    const x = ax + ((bx + t * wind * sp) % (aw + 300)) - 150 + Math.sin(t * 1.7 + ph) * 20;
    const y = ay + ((by + t * fall * sp) % (ah + 200)) - 100;
    petal(ctx, x, y, s, t * 2 * sp + ph, Math.sin(t * 3 * sp + ph), color, dark);
  }
  ctx.restore();
}

function mist(ctx, t, opt = {}) {
  const { seed = 5, n = 10, y = H * 0.7, h = 120, color = '#9fb3d8', alpha = 0.08, speed = 10 } = opt;
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const w = 300 + r() * 400;
    const x = ((r() * (W + 800) + t * speed * (0.5 + r())) % (W + 800)) - 400;
    const yy = y + (r() - .5) * h;
    const g = ctx.createRadialGradient(x, yy, 0, x, yy, w);
    g.addColorStop(0, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(x, yy); ctx.scale(1, 0.25); ctx.translate(-x, -yy);
    ctx.beginPath(); ctx.arc(x, yy, w, 0, TAU); ctx.fill(); ctx.restore();
  }
}

// Lignes de vitesse (concentration ou horizontales)
function speedLines(ctx, t, opt = {}) {
  const { cx = W / 2, cy = H / 2, n = 90, color = '#ffffff', alpha = 0.6, inner = 220, seed = 11, mode = 'radial', angle = 0 } = opt;
  const r = rng(seed + Math.floor(t * 24));
  ctx.save();
  ctx.fillStyle = rgba(color, alpha);
  if (mode === 'radial') {
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, w = 0.004 + r() * 0.012, r0 = inner + r() * 200;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a - w) * 1500, cy + Math.sin(a - w) * 1500);
      ctx.lineTo(cx + Math.cos(a + w) * 1500, cy + Math.sin(a + w) * 1500);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.translate(W / 2, H / 2); ctx.rotate(angle); ctx.translate(-W / 2, -H / 2);
    for (let i = 0; i < n; i++) {
      const y = r() * H * 1.4 - H * .2, len = 200 + r() * 700, x = r() * (W + len) - len, th = 1 + r() * 3;
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + len, y - th / 2); ctx.lineTo(x + len, y + th / 2); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

// Arc de coupe (sabre)
function slashArc(ctx, cx, cy, R, a0, a1, p, opt = {}) {
  const { width = 40, color = '#7fe3ff', core = '#ffffff', glow = 30, fade = 1, tail = 0.55 } = opt;
  if (p <= 0) return;
  const head = clamp(p * 1.4), tl = clamp(p * 1.4 - tail);
  const aH = lerp(a0, a1, easeOut(head)), aT = lerp(a0, a1, easeOut(tl));
  if (Math.abs(aH - aT) < 1e-3) return;
  const N = 40, outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, a = lerp(aT, aH, u);
    const wdt = width * Math.sin(Math.PI * Math.pow(u, 0.7)) * fade;
    outer.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]);
    inner.push([cx + Math.cos(a) * (R - wdt), cy + Math.sin(a) * (R - wdt)]);
  }
  const path = () => {
    ctx.beginPath(); ctx.moveTo(...outer[0]);
    outer.forEach(q => ctx.lineTo(...q));
    for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(...inner[i]);
    ctx.closePath();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = color; ctx.shadowBlur = glow;
  ctx.fillStyle = rgba(color, 0.85 * fade); path(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = rgba(core, 0.95 * fade);
  // cœur fin
  ctx.beginPath(); ctx.moveTo(...outer[0]);
  outer.forEach(q => ctx.lineTo(...q));
  for (let i = inner.length - 1; i >= 0; i--) { const o = outer[i], n = inner[i]; ctx.lineTo(lerp(o[0], n[0], .35), lerp(o[1], n[1], .35)); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Coupe droite (trait lumineux)
function slashLine(ctx, x0, y0, x1, y1, p, opt = {}) {
  const { width = 14, color = '#7fe3ff', core = '#ffffff', glow = 30, fade = 1 } = opt;
  if (p <= 0) return;
  const h = easeOut(clamp(p * 1.5)), tl = easeOut(clamp(p * 1.5 - 0.5));
  const ax = lerp(x0, x1, tl), ay = lerp(y0, y1, tl), bx = lerp(x0, x1, h), by = lerp(y0, y1, h);
  const nx = -(by - ay), ny = bx - ax, L = Math.hypot(nx, ny) || 1;
  const ox = nx / L * width / 2 * fade, oy = ny / L * width / 2 * fade;
  const mx = (ax + bx) / 2, my = (ay + by) / 2;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = color; ctx.shadowBlur = glow;
  ctx.fillStyle = rgba(color, 0.9 * fade);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx + ox, my + oy); ctx.lineTo(bx, by); ctx.lineTo(mx - ox, my - oy); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = rgba(core, fade);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx + ox * .3, my + oy * .3); ctx.lineTo(bx, by); ctx.lineTo(mx - ox * .3, my - oy * .3); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function sparks(ctx, x, y, t, opt = {}) {
  const { seed = 21, n = 40, color = '#ffd27a', speed = 600, life = 0.5 } = opt;
  if (t < 0 || t > life) return;
  const r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, v = speed * (0.3 + r() * 0.9), tt = t * (0.8 + r() * 0.4);
    const px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + 400 * tt * tt;
    const a2 = 1 - tt / life;
    ctx.globalAlpha = clamp(a2);
    ctx.lineWidth = 2 + r() * 2;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(a) * v * 0.03, py - Math.sin(a) * v * 0.03); ctx.stroke();
  }
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  glowCircle(ctx, x, y, 140 * (1 - t / life), '#ffffff', 0.8 * (1 - t / life));
  ctx.restore();
}

// Fils écarlates du démon
function threads(ctx, ox, oy, t, opt = {}) {
  const { seed = 31, n = 14, len = 900, p = 1, color = '#ff2a4a', spread = Math.PI * 1.2, dir = 0, wave = 30, width = 2 } = opt;
  const r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = dir + (r() - .5) * spread, L = len * (0.6 + r() * 0.5) * p, ph = r() * TAU, cv = (r() - .5) * 2;
    const ex = ox + Math.cos(a) * L, ey = oy + Math.sin(a) * L;
    const mx = (ox + ex) / 2 - Math.sin(a) * cv * wave * 3 + Math.sin(t * 3 + ph) * wave;
    const my = (oy + ey) / 2 + Math.cos(a) * cv * wave * 3 + Math.cos(t * 3 + ph) * wave;
    ctx.shadowColor = color; ctx.shadowBlur = 12;
    ctx.strokeStyle = rgba(color, 0.9); ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,220,220,0.8)'; ctx.lineWidth = width * 0.4;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
  }
  ctx.restore();
}

// Texte avec contour
function strokeText(ctx, text, x, y, opt = {}) {
  const { font = '40px NotoSansB', fill = '#fff', stroke = '#000', sw = 6, align = 'center', base = 'alphabetic', glow = null, glowBlur = 20, alpha = 1 } = opt;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = glowBlur; }
  if (sw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.strokeText(text, x, y); }
  ctx.shadowBlur = 0;
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
  ctx.restore();
}
function verticalText(ctx, text, x, y, size, opt = {}) {
  const chars = [...text];
  chars.forEach((ch, i) => {
    const rot = /[ー―…〜・]/.test(ch);
    if (rot) {
      ctx.save(); ctx.translate(x, y + i * size * 1.02 - size * 0.35); ctx.rotate(Math.PI / 2);
      strokeText(ctx, ch, 0, size * 0.35, { ...opt, base: 'alphabetic' }); ctx.restore();
    } else strokeText(ctx, ch, x, y + i * size * 1.02, { ...opt, base: 'middle' });
  });
}

function vignette(ctx, strength = 0.55, color = '#000000') {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(1, rgba(color, strength));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function fillAll(ctx, color) { ctx.fillStyle = color; ctx.fillRect(-100, -100, W + 200, H + 200); }

module.exports = {
  W, H, TAU, rng, clamp, lerp, smooth, easeOut, easeIn, easeInOut, prog, noise1, hex, rgba, mix, vgrad, sky, stars,
  glowCircle, moon, cloudBand, mountains, rooftops, bamboo, fire, flameTongues, embers, petal, petals, mist,
  speedLines, slashArc, slashLine, sparks, threads, strokeText, verticalText, vignette, fillAll,
};
