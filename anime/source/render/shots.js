// Tous les plans du film. Chaque plan : (ctx, T) avec T.lt (temps local), T.dur, T.t (global), helpers.
'use strict';
const L = require('./lib');
const Ch = require('./chars');
const { W, H, TAU, rgba, lerp, clamp, mix, prog, smooth, easeOut, easeIn, easeInOut, rng } = L;
const { bust, figure, POSES, lerpPose, drawEye, bustRaw, blade } = Ch;

const tw = t => Math.floor(t * 12) / 12; // animation « en 2 » (12 i/s) comme en anime

function blink(t, seed = 0) {
  const p = (t + seed * 1.37) % 3.7;
  return p < 0.1 ? 0.05 : 1;
}
const BLUE = '#7fc8ff', RED = '#ff3050', PINK = '#ffa8cc';
// teintes d'éclairage des personnages par ambiance
const TN = { night: 'rgba(25,45,115,0.30)', red: 'rgba(120,12,34,0.26)', blue: 'rgba(20,60,170,0.20)', dawn: 'rgba(255,150,90,0.12)', sepia: 'rgba(150,110,60,0.32)', pink: 'rgba(150,30,90,0.14)', back: 'rgba(10,18,48,0.55)' };
// expressions types pour les plans larges
const EX = {
  hurt: { eyeOpen: 0.06, mouth: 0.6, mouthShape: 'grit', angry: 0.9 },
  fight: { angry: 1, mouth: 0.45, mouthShape: 'shout', eyeOpen: 0.95 },
  calm: { angry: 0.25 },
  out: { eyeOpen: 0.04, angry: 0, sad: 0.3 },
};
// caméra : zoom autour d'un point
function cam(ctx, cx, cy, z, fn) { ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy); fn(); ctx.restore(); }
// pose avec anticipation : armé → frappe, avec trainées (smear)
function strikePose(from, to, u) { return lerpPose(POSES[from] || from, POSES[to] || to, u); }
function smearFigure(ctx, who, opt, from, to, u, t) {
  if (u > 0.05 && u < 0.95) for (let k = 3; k >= 1; k--) {
    const uu = clamp(u - k * 0.12);
    figure(ctx, who, { ...opt, pose: strikePose(from, to, uu), alpha: 0.18, rimA: 0 }, t);
  }
  figure(ctx, who, { ...opt, pose: strikePose(from, to, u) }, t);
}

// ───────── décors partagés ─────────
function nightSky(ctx, t, red = 0) {
  L.sky(ctx, [[0, mix('#05070f', '#12030a', red)], [0.55, mix('#101a38', '#3a0814', red)], [1, mix('#26345c', '#7a1020', red)]]);
  L.stars(ctx, 3, 160, t, 1 - red * 0.6);
}
function redSky(ctx, t) {
  L.sky(ctx, [[0, '#0d0206'], [0.5, '#3a0610'], [1, '#8a1622']]);
  L.stars(ctx, 5, 80, t, 0.4);
}
function forestBg(ctx, t, opt = {}) {
  const { speed = 0, dark = 0, moonX = 900, moonY = 150 } = opt;
  L.sky(ctx, [[0, '#04060d'], [0.6, '#0c1830'], [1, '#13284a']]);
  L.stars(ctx, 8, 90, t, 0.7, 300);
  L.moon(ctx, moonX, moonY, 70, { color: '#f2f4ff', color2: '#b9c6e6', glow: '#a8c4ff', glowA: 0.8 });
  // rayons de lune
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = moonX - 300 + i * 140;
    const g = ctx.createLinearGradient(x, 0, x - 200, H);
    g.addColorStop(0, 'rgba(160,190,255,0.07)'); g.addColorStop(1, 'rgba(160,190,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 50, 0); ctx.lineTo(x - 150, H); ctx.lineTo(x - 260, H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  L.bamboo(ctx, 11, 22, t, { color: '#0e1d2e', light: 'rgba(120,160,220,0.12)', width: 16, speed: speed * 0.3, sway: 2 });
  L.mist(ctx, t, { y: H * 0.65, color: '#8aa6d8', alpha: 0.1 });
  L.bamboo(ctx, 12, 14, t, { color: '#08111c', light: 'rgba(140,180,240,0.18)', width: 26, speed: speed * 0.6, sway: 3 });
  L.mist(ctx, t * 1.3, { seed: 9, y: H * 0.85, color: '#9fb6e0', alpha: 0.12 });
  if (dark) { ctx.fillStyle = `rgba(0,0,0,${dark})`; ctx.fillRect(0, 0, W, H); }
}
function fireflies(ctx, t, n = 25) {
  const r = rng(44);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = r() * W + Math.sin(t * 0.5 + i) * 40, y = H * 0.3 + r() * H * 0.6 + Math.cos(t * 0.7 + i * 2) * 30;
    const a = 0.5 + 0.5 * Math.sin(t * 2 + i * 3);
    L.glowCircle(ctx, x, y, 10, '#c8ffb0', 0.5 * a);
  }
  ctx.restore();
}
function bokeh(ctx, t, color, n = 18, seed = 2) {
  const r = rng(seed);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = r() * W + Math.sin(t * 0.3 + i) * 20, y = r() * H, s = 20 + r() * 50;
    ctx.fillStyle = rgba(color, 0.05 + r() * 0.06);
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function rooftopScene(ctx, t, opt = {}) {
  const { moonR = 230, moonX = 820, moonY = 250, pan = 0 } = opt;
  redSky(ctx, t);
  L.moon(ctx, moonX, moonY, moonR, { color: '#ff6a4a', color2: '#a3101e', glow: '#ff3a30', crater: '#300008' });
  L.cloudBand(ctx, 5, 380, 60, t, 12, '#1a0208', 0.6);
  L.mountains(ctx, 2, 520, 120, '#1c040b', 1, pan * 0.2);
  L.rooftops(ctx, 7, 600, '#0f0206', 0.9, pan * 0.5, 'rgba(255,150,60,0.25)');
  L.embers(ctx, t, { n: 40, color: '#ff5a2a', speed: 40 });
}
function inkBg(ctx, c1, c2) { L.sky(ctx, [[0, c1], [1, c2]]); }

// texte de technique (kanji vertical façon anime)
function techText(ctx, small, big, p, opt = {}) {
  const { x = 1110, y = 120, color = '#ffffff', glow = BLUE, size = 92 } = opt;
  if (p <= 0) return;
  const a = clamp(p * 4);
  ctx.save();
  const sc = 1 + (1 - easeOut(clamp(p * 3))) * 0.6;
  ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
  L.verticalText(ctx, small, x + size * 0.95, y + 10, size * 0.42, { font: `${Math.round(size * 0.42)}px YujiSyuku`, fill: '#fff', stroke: '#000', sw: 5, alpha: a, glow, glowBlur: 12 });
  L.verticalText(ctx, big, x, y + 30, size, { font: `${size}px YujiBoku`, fill: color, stroke: '#000', sw: 9, alpha: a, glow, glowBlur: 30 });
  ctx.restore();
}

// carte de présentation de personnage
function nameCard(ctx, T, who, opt) {
  const { kanji, romaji, title, c1, c2, accent, tq } = opt;
  const p = easeOut(prog(T.lt, 0, 0.35));
  inkBg(ctx, c1, c2);
  // bande diagonale
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.moveTo(W * 0.52 + (1 - p) * 600, 0); ctx.lineTo(W * 0.72 + (1 - p) * 600, 0); ctx.lineTo(W * 0.42 + (1 - p) * 600, H); ctx.lineTo(W * 0.22 + (1 - p) * 600, H); ctx.closePath(); ctx.fill();
  ctx.restore();
  // lignes graphiques
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) { const x = (i * 140 + T.lt * 60) % (W + 400) - 200; ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + 300, 0); ctx.stroke(); }
  ctx.restore();
  if (who === 'ren') L.fire(ctx, 400, H, 700, 500, T.lt, { n: 50, seed: 3, size: 1.4 });
  if (who === 'suzu') L.petals(ctx, T.lt, { n: 60, size: 2.2, wind: 120, fall: 60, seed: 12 });
  if (who === 'demon') { L.threads(ctx, 300, -50, T.lt, { n: 18, len: 900, dir: Math.PI / 2, spread: 1.5, seed: 5 }); L.embers(ctx, T.lt, { n: 30, color: '#ff3a30' }); }
  const E = who === 'demon' ? { mouthShape: 'smirk', eyeOpen: 0.85 * blink(T.lt, 2) } : who === 'ren' ? { angry: 0.4, eyeOpen: blink(T.lt + 1) } : { angry: 0.15, eyeOpen: blink(T.lt) };
  bust(ctx, who, E, tw(T.lt), { x: 400 - (1 - p) * 300, y: 300, s: 1.75 + T.lt * 0.02, rim: '#ffffff', rimDir: [5, -3], rot: -0.06 });
  // texte
  const tx = 930 + (1 - p) * 300;
  L.verticalText(ctx, kanji, tx + 130, 110, 96, { font: '96px NotoSerifJPBlack', fill: '#ffffff', stroke: '#000', sw: 10, alpha: p, glow: accent, glowBlur: 24 });
  L.strokeText(ctx, romaji, tx - 40, 520, { font: '54px Cinzel', fill: '#fff', stroke: '#000', sw: 8, alpha: p, align: 'center' });
  L.strokeText(ctx, title, tx - 40, 565, { font: 'italic 26px NotoSansI', fill: accent, stroke: '#000', sw: 6, alpha: p, align: 'center' });
}

// ═════════════════════════ PLANS ═════════════════════════
const S = {};

S.black = (ctx) => L.fillAll(ctx, '#000');

// ── Prologue
S.open_moon = (ctx, T) => {
  const t = T.lt, z = 1 + t * 0.012;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  nightSky(ctx, T.t, 0.85);
  L.moon(ctx, 640, 330 - t * 8, 190, { color: '#ff6a4a', color2: '#9a0e1c', glow: '#ff2a2a', crater: '#200006' });
  L.cloudBand(ctx, 3, 300, 80, t, 18, '#140208', 0.75, 1.2);
  L.cloudBand(ctx, 4, 470, 80, t, -10, '#0c0105', 0.85, 1.4);
  L.mountains(ctx, 9, 640, 140, '#070104', 1);
  ctx.restore();
  L.embers(ctx, T.t, { n: 50, color: '#ff4a20', speed: 50, wind: 30 });
};

S.open_village = (ctx, T) => {
  const t = T.lt, pan = t * 30;
  L.sky(ctx, [[0, '#120306'], [0.5, '#4a0a0e'], [1, '#c0401a']]);
  // fumée
  L.mist(ctx, t, { y: 250, h: 260, color: '#2a0a0a', alpha: 0.45, n: 14, speed: 25 });
  L.moon(ctx, 980 - pan * 0.1, 150, 80, { color: '#ff7a5a', color2: '#b01020', glow: '#ff4030', glowA: 0.6 });
  L.rooftops(ctx, 21, 470, '#1a0508', 0.7, -pan * 0.4);
  L.fire(ctx, 300 - pan * 0.4, 480, 260, 300, t, { n: 70, seed: 2, colors: ['#fff0c0', '#ffb050', '#ff5a18', '#a01010'], size: 1.3 });
  L.fire(ctx, 860 - pan * 0.4, 470, 220, 260, t + 3, { n: 60, seed: 5, colors: ['#fff0c0', '#ffb050', '#ff5a18', '#a01010'], size: 1.2 });
  L.rooftops(ctx, 23, 640, '#080103', 1.1, -pan);
  L.fire(ctx, 560 - pan, 660, 300, 380, t + 1, { n: 80, seed: 8, colors: ['#fff0c0', '#ffc060', '#ff6a18', '#c02010'], size: 1.8 });
  // démon sur un toit, yeux rouges
  const dx = 1040 - pan * 0.4;
  figure(ctx, 'demon', { x: dx, y: 382, s: 0.55, pose: { ...POSES.stand, sword: null }, rim: '#ff5030', face: -1, tint: 'rgba(110,10,20,0.45)', lw: 1.4 }, tw(t));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.glowCircle(ctx, dx - 4, 382 - 176 * 0.55, 8, '#ff0000', 0.9);
  ctx.restore();
  L.embers(ctx, T.t, { n: 90, color: '#ffa040', speed: 90, wind: 40, size: 3 });
};

S.open_hill = (ctx, T) => {
  const t = T.lt, z = 1 + t * 0.015;
  ctx.save(); ctx.translate(640, 500); ctx.scale(z, z); ctx.translate(-640, -500);
  L.sky(ctx, [[0, '#03050c'], [0.6, '#0d1a36'], [1, '#2a3f6e']]);
  L.stars(ctx, 13, 220, T.t, 1);
  L.moon(ctx, 640, 330, 240, { color: '#ffffff', color2: '#c8d4f0', glow: '#a8c8ff', glowA: 1.2 });
  L.cloudBand(ctx, 8, 420, 40, t, 15, '#0a1226', 0.5);
  L.mountains(ctx, 4, 600, 90, '#060b18', 1);
  // falaise
  ctx.fillStyle = '#020308';
  ctx.beginPath(); ctx.moveTo(380, H + 50); ctx.lineTo(440, 560); ctx.quadraticCurveTo(640, 535, 820, 552); ctx.lineTo(900, H + 50); ctx.closePath(); ctx.fill();
  // herbes
  ctx.strokeStyle = '#020308'; ctx.lineWidth = 2;
  for (let i = 0; i < 80; i++) { const x = 440 + i * 5, sw = Math.sin(T.t * 3 + i * .5) * 6; ctx.beginPath(); ctx.moveTo(x, 556); ctx.quadraticCurveTo(x + sw * .5, 546, x + sw, 532 - (i % 4) * 4); ctx.stroke(); }
  figure(ctx, 'ren', { x: 640, y: 548, s: 1.15, pose: 'stand', rim: '#bcd8ff', rimDir: [0, -2], rimBlur: 16, tint: TN.back, E: EX.calm, yaw: 0.2 }, tw(T.t));
  ctx.restore();
  L.petals(ctx, T.t, { n: 25, alpha: 0.9, size: 1.2 });
  // éclat sur la garde du sabre
  const g = prog(t, 1.5, 2.2);
  if (g > 0 && g < 1) {
    const a = Math.sin(g * Math.PI), x = 640 + (0 + 30) * 1.15 * z * 0.0 + 640 * 0 + 6, y = 548 - 96 * 1.15;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x - 22, y + 14); ctx.rotate(g);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath(); ctx.moveTo(0, -60 * a); ctx.lineTo(4, 0); ctx.lineTo(0, 60 * a); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-60 * a, 0); ctx.lineTo(0, 4); ctx.lineTo(60 * a, 0); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
    L.glowCircle(ctx, 0, 0, 40, '#bfe6ff', a);
    ctx.restore();
  }
};

// ── Générique d'ouverture
function opBg(ctx, t, c1, c2, c3) {
  L.sky(ctx, [[0, c1], [1, c2]]);
  L.speedLines(ctx, t, { cx: 640, cy: 360, n: 70, color: c3, alpha: 0.25, inner: 200 });
}
S.op_ren = (ctx, T) => {
  const t = T.lt;
  opBg(ctx, T.t, '#02081c', '#0a2a6a', '#7fc8ff');
  L.fire(ctx, 640, H + 40, 1300, 700, T.t, { n: 90, seed: 7, size: 2.2 });
  L.flameTongues(ctx, 640, H + 20, 1400, 500, T.t, { n: 12 });
  L.verticalText(ctx, '蒼', 1080, 220, 260, { font: '260px YujiBoku', fill: 'rgba(127,200,255,0.25)', sw: 0 });
  bust(ctx, 'ren', { angry: 0.6, eyeOpen: 1, glowIris: 0.5 }, tw(T.t), { x: 560 + t * 20, y: 320, s: 1.9 + t * 0.05, rim: '#bfe6ff', rimDir: [-6, -2], yaw: lerp(0.55, 0.2, easeOut(clamp(t / 0.8))) });
  L.strokeText(ctx, '天城 蓮', 300, 600, { font: '64px NotoSerifJPBlack', fill: '#fff', sw: 8, glow: BLUE, alpha: clamp(t * 2) });
};
S.op_suzu = (ctx, T) => {
  const t = T.lt;
  opBg(ctx, T.t, '#1a0614', '#6a1a48', '#ffc0dc');
  L.petals(ctx, T.t, { n: 120, size: 2.4, wind: 300, fall: 80, seed: 3 });
  L.verticalText(ctx, '桜', 200, 220, 260, { font: '260px YujiBoku', fill: 'rgba(255,160,200,0.25)', sw: 0 });
  bust(ctx, 'suzu', { angry: 0.35, eyeOpen: 1 }, tw(T.t), { x: 720 - t * 20, y: 320, s: 1.9 + t * 0.05, rim: '#ffd0e4', rimDir: [6, -2], flip: true, yaw: lerp(0.55, 0.2, easeOut(clamp(t / 0.8))) });
  L.strokeText(ctx, '霧島 鈴', 980, 600, { font: '64px NotoSerifJPBlack', fill: '#fff', sw: 8, glow: PINK, alpha: clamp(t * 2) });
};
S.op_demon = (ctx, T) => {
  const t = T.lt;
  redSky(ctx, T.t);
  L.moon(ctx, 640, 360, 300 + t * 20, { color: '#ff5a3a', color2: '#900818', glow: '#ff2020' });
  L.threads(ctx, 640, -40, T.t, { n: 26, len: 1000, dir: Math.PI / 2, spread: 2.2, seed: 9, p: easeOut(clamp(t)) });
  ctx.save(); ctx.translate(640, 380); ctx.scale(3.4 + t * 0.15, 3.4 + t * 0.15);
  bustRaw(ctx, 'demon', { eyeOpen: clamp((t - 0.3) * 3) * 0.95, pupil: 1 - clamp(t - 0.5) * 0.4, mouthShape: 'smirk' }, tw(T.t), { lw: 1.2 });
  ctx.restore();
  ctx.fillStyle = 'rgba(80,0,10,0.25)'; ctx.fillRect(0, 0, W, H);
  L.strokeText(ctx, '鬼', 1060, 560, { font: '200px YujiBoku', fill: '#ff2a3a', sw: 10, glow: '#ff0000', alpha: clamp(t * 2) });
};
S.op_clash = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#05030a'], [1, '#2a0a20']]);
  L.moon(ctx, 640, 330, 220, { color: '#ffe8e0', color2: '#e05050', glow: '#ff6060' });
  const p = easeOut(prog(t, 0, 0.6));
  // trajectoires
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.slashLine(ctx, -100, 600, lerp(-100, 600, p), lerp(600, 340, p), 0.5, { color: BLUE, width: 30 });
  L.slashLine(ctx, 1380, 600, lerp(1380, 680, p), lerp(600, 340, p), 0.5, { color: RED, width: 30 });
  ctx.restore();
  figure(ctx, 'ren', { x: lerp(-100, 560, p), y: lerp(760, 470, p), s: 1.4, pose: 'leap', rim: BLUE, rot: 0.2, tint: 'rgba(40,10,50,0.22)', E: EX.fight, swordGlow: BLUE, swordA: 1.2 }, tw(T.t));
  figure(ctx, 'demon', { x: lerp(1380, 730, p), y: lerp(760, 470, p), s: 1.4, pose: { ...POSES.leap, sword: null }, rim: RED, face: -1, rot: -0.2, tint: 'rgba(40,10,50,0.22)', E: { mouthShape: 'shout', mouth: 0.7, angry: 0.9 } }, tw(T.t));
  L.sparks(ctx, 645, 280, t - 0.6, { n: 60, speed: 900, life: 0.7 });
  L.sparks(ctx, 645, 280, t - 1.5, { n: 40, speed: 700, life: 0.6, seed: 3 });
  if (t > 0.6) L.speedLines(ctx, T.t, { cx: 645, cy: 280, n: 60, alpha: 0.3 * (1 - prog(t, 0.6, 2)) });
};

// ── Titre
S.title = (ctx, T) => {
  const t = T.lt;
  L.fillAll(ctx, '#050205');
  // éclaboussure d'encre / lune
  L.moon(ctx, 640, 300, 210 * easeOut(prog(t, 0, 0.5)), { color: '#d81b30', color2: '#6a0010', glow: '#ff1a2a', glowA: 0.7 });
  L.petals(ctx, T.t, { n: 50, size: 1.6, wind: 50, alpha: 0.9, color: '#ff6a80', dark: '#a0102a' });
  // trait de sabre qui révèle
  L.slashLine(ctx, 80, 400, 1200, 220, prog(t, 0, 0.35), { color: '#ffffff', width: 18, glow: 40, fade: 1 - prog(t, 0.3, 0.8) });
  const rv = easeOut(prog(t, 0.08, 0.9));
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W * rv, H); ctx.clip();
  L.strokeText(ctx, '紅月の剣士', 640, 330, { font: '150px YujiBoku', fill: '#ffffff', stroke: '#000', sw: 14, glow: '#ff2a3a', glowBlur: 40 });
  ctx.restore();
  L.strokeText(ctx, 'KŌGETSU NO KENSHI', 640, 400, { font: '26px Cinzel', fill: '#ff9aa6', stroke: '#000', sw: 0, alpha: prog(t, 0.6, 1.2) });
  L.strokeText(ctx, 'LES LAMES DE LA LUNE ROUGE', 640, 450, { font: '40px Cinzel', fill: '#ffffff', stroke: '#000', sw: 6, alpha: prog(t, 1.0, 1.8), glow: '#ff2a3a', glowBlur: 16 });
  const e = T.markLocal('ep');
  if (e != null && t > e) {
    const a = prog(t, e, e + 0.6);
    L.strokeText(ctx, '第一話「蒼き焔」', 640, 545, { font: '44px NotoSerifJPBlack', fill: '#bfe6ff', stroke: '#000', sw: 6, alpha: a, glow: BLUE });
    L.strokeText(ctx, 'Épisode 1 — La Flamme bleue', 640, 590, { font: 'italic 26px NotoSansI', fill: '#ffffff', stroke: '#000', sw: 5, alpha: a });
  }
};

// ── Forêt
function walkPose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  const P = JSON.parse(JSON.stringify(POSES.stand));
  P.kF = [8 + s * 14, -50]; P.fF = [14 + s * 28, -Math.max(0, c) * 8];
  P.kB = [-8 - s * 14, -50]; P.fB = [-14 - s * 28, -Math.max(0, -c) * 8];
  P.eF = [16 - s * 6, -120]; P.hF = [14 - s * 10, -100 + Math.abs(s) * 2];
  P.eB = [-12 + s * 6, -122]; P.hB = [-4 + s * 12, -102 + Math.abs(s) * 2];
  const bob = Math.abs(c) * 3;
  for (const k of ['head', 'neck', 'sh', 'hip', 'eF', 'hF', 'eB', 'hB']) P[k][1] -= bob;
  return P;
}
S.forest_track = (ctx, T) => {
  const t = T.lt;
  forestBg(ctx, T.t, { speed: 60 });
  fireflies(ctx, T.t);
  figure(ctx, 'ren', { x: 560, y: 650, s: 1.9, pose: walkPose(tw(t) * 5), rim: '#d8e8ff', rimDir: [3, -2], rimBlur: 16, tint: TN.night, E: { angry: 0.2, look: [0.3, 0] }, shade: ['#05081a', 0.5] }, tw(T.t));
  // bambous au premier plan
  L.bamboo(ctx, 13, 4, T.t, { color: '#020408', width: 60, speed: 120, sway: 1 });
};
S.ren_card = (ctx, T) => nameCard(ctx, T, 'ren', { kanji: '天城蓮', romaji: 'AMAGI REN', title: 'Épéiste — Style de la Flamme bleue', c1: '#020818', c2: '#0b2a66', accent: '#2f7bff' });
S.suzu_card = (ctx, T) => nameCard(ctx, T, 'suzu', { kanji: '霧島鈴', romaji: 'KIRISHIMA SUZU', title: 'Épéiste — Style de la Fleur de cerisier', c1: '#1a0414', c2: '#5a1240', accent: '#ff6fa8' });
S.demon_card = (ctx, T) => nameCard(ctx, T, 'demon', { kanji: '鬼・朧月', romaji: 'OBOROZUKI', title: 'Démon de la Lune voilée', c1: '#0a0002', c2: '#4a0010', accent: '#d0102a' });

function forestBust(ctx, T, who, E, opt = {}) {
  forestBg(ctx, T.t, { dark: 0.25, moonX: opt.moonX ?? 1000 });
  bokeh(ctx, T.t, '#a8c4ff', 14);
  const g = [{ type: 'h', x0: 0, x1: 1200, stops: [[0, 'rgba(20,30,80,0.35)'], [1, 'rgba(160,190,255,0.0)']] }];
  bust(ctx, who, E, tw(T.t), { x: opt.x ?? 640, y: opt.y ?? 320, s: opt.s ?? 1.7, rim: opt.rim ?? '#c8dcff', rimDir: opt.rimDir ?? [5, -3], flip: opt.flip, grade: g, rot: opt.rot ?? 0, yaw: opt.yaw });
}
S.ren_forest = (ctx, T) => {
  const u = smooth(prog(T.lt, 1.05, 1.55)), turned = u > 0.5;
  forestBust(ctx, T, 'ren', { mouth: T.mouth('ren'), eyeOpen: blink(T.t), look: turned ? [-0.5, -0.3] : [0.3, 0], angry: 0.2 + u * 0.2 }, { x: 560, s: 1.7 + T.lt * 0.012, yaw: lerp(0.35, -0.6, u) });
};
S.ren_forest2 = (ctx, T) => {
  forestBust(ctx, T, 'ren', { mouth: T.mouth('ren'), eyeOpen: 0.75 * blink(T.t + 1), angry: 0.8, look: [0.2, 0.1] }, { x: 520, s: 2.0 + T.lt * 0.015, yaw: 0.3 });
};
S.ren_smile = (ctx, T) => {
  forestBust(ctx, T, 'ren', { mouth: T.mouth('ren'), mouthShape: 'smile', eyeOpen: 0.8 * blink(T.t), angry: -0.2, tilt: -0.04 }, { x: 540, s: 1.8, yaw: 0.3 });
};
S.suzu_branch = (ctx, T) => {
  const t = T.lt, j = T.markLocal('jump') ?? 1.3;
  L.sky(ctx, [[0, '#04060d'], [0.7, '#0e1c3a'], [1, '#1a2c52']]);
  L.stars(ctx, 8, 120, T.t, 0.8);
  L.moon(ctx, 520, 260, 200, { color: '#ffffff', color2: '#c8d4f0', glow: '#c0d8ff' });
  // grand bambou penché
  ctx.save(); ctx.translate(560, H + 40); ctx.rotate(-0.12 + Math.sin(T.t) * 0.01);
  ctx.fillStyle = '#05080f'; ctx.fillRect(-14, -700, 28, 760);
  ctx.restore();
  L.bamboo(ctx, 15, 10, T.t, { color: '#05080f', width: 20, sway: 4 });
  const p = clamp((t - j) / 0.9);
  const x = lerp(470, 1100, p), y = lerp(150, 900, easeIn(p)) - Math.sin(p * Math.PI) * 120;
  const pose = p > 0 ? 'leap' : 'standDraw';
  figure(ctx, 'suzu', { x, y, s: 1.0 + p * 1.2, pose, rim: '#ffe0ee', rimDir: [0, -2], rot: p * 0.6, tint: TN.night, E: { angry: 0.4, mouth: p > 0 ? 0.4 : 0, mouthShape: 'shout' } }, tw(T.t));
  L.petals(ctx, T.t, { n: 40, size: 1.5, seed: 31, wind: 60 + p * 300 });
};
S.suzu_talk = (ctx, T) => {
  forestBust(ctx, T, 'suzu', { mouth: T.mouth('suzu'), eyeOpen: 0.9 * blink(T.t), angry: 0.3, look: [-0.3, 0] }, { x: 740, s: 1.75 + T.lt * 0.012, flip: true, rim: '#ffd0e4', yaw: 0.3 });
  L.petals(ctx, T.t, { n: 12, size: 1.2, alpha: 0.8 });
};
S.suzu_talk2 = (ctx, T) => {
  const u = smooth(prog(T.lt, 2.0, 2.45)), after = u > 0.5;
  forestBust(ctx, T, 'suzu', { mouth: T.mouth('suzu'), eyeOpen: (after ? 1 : 0.8) * blink(T.t), sad: after ? 0 : 0.6, angry: after ? 0.5 : 0, blush: after ? 0.5 : 0, look: [after ? -0.3 : 0.3, after ? 0 : 0.45], tilt: lerp(0.05, -0.02, u) }, { x: 740, s: lerp(1.75, 2.0, u), flip: true, rim: '#ffd0e4', yaw: lerp(-0.15, 0.4, u) });
};
S.two_shot = (ctx, T) => {
  const z = 1 + T.lt * 0.02;
  cam(ctx, 640, 420, z, () => {
    forestBg(ctx, T.t, { moonX: 640, moonY: 170 });
    fireflies(ctx, T.t, 18);
    figure(ctx, 'ren', { x: 470, y: 690, s: 2.6, pose: 'stand', rim: '#c8dcff', rimDir: [3, -2], tint: TN.night, E: { mouth: T.mouth('ren'), angry: 0.2, eyeOpen: blink(T.t) }, shade: ['#05081a', 0.45] }, tw(T.t));
    figure(ctx, 'suzu', { x: 820, y: 690, s: 2.45, pose: 'stand', rim: '#ffd8ea', rimDir: [-3, -2], face: -1, tint: TN.night, E: { mouth: T.mouth('suzu'), angry: 0.1, eyeOpen: blink(T.t, 1) }, shade: ['#05081a', 0.45] }, tw(T.t));
  });
  L.petals(ctx, T.t, { n: 14, size: 1.1, alpha: 0.7 });
};
S.ren_memory = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#1a0000'], [1, '#600808']]);
  L.moon(ctx, 820, 220, 160, { color: '#ff3a2a', color2: '#800010', glow: '#ff0000' });
  L.rooftops(ctx, 33, 620, '#0a0000', 1.4, 0);
  L.fire(ctx, 640, 640, 900, 500, T.t, { n: 90, seed: 4, colors: ['#ffe0b0', '#ff9040', '#ff3010', '#600000'], size: 2 });
  // le démon qui rit (silhouette secouée)
  const shake = Math.sin(T.t * 30) * 2;
  figure(ctx, 'demon', { x: 820 + shake, y: 560, s: 1.6, pose: { ...POSES.stretch, sword: null }, rim: '#ff6040', face: -1, tint: 'rgba(140,10,20,0.4)', E: { mouthShape: 'smile', mouth: 0.6 + 0.2 * Math.sin(T.t * 20), eyeOpen: 0.6 } }, tw(T.t));
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.glowCircle(ctx, 820 - 4 + shake, 560 - 176 * 1.6, 12, '#ff0000', 1);
  ctx.restore();
  // petit garçon de dos (Ren enfant)
  figure(ctx, 'kid', { x: 330, y: 700, s: 1.2, pose: { ...POSES.stand, sword: null }, rim: '#ff8060', face: 1, tint: 'rgba(140,20,10,0.35)', yaw: 0.85 }, tw(T.t));
  // grain et teinte rouge
  ctx.fillStyle = 'rgba(120,0,0,0.25)'; ctx.fillRect(0, 0, W, H);
  T.grain(0.25);
};
S.ren_fist = (ctx, T) => { // gros plan sur le regard, ombre sur le bas du visage
  const t = T.lt;
  L.sky(ctx, [[0, '#060812'], [1, '#121c34']]);
  ctx.save(); ctx.translate(640, 330 + t * 3); ctx.scale(3.3 + t * 0.03, 3.3 + t * 0.03);
  bustRaw(ctx, 'ren', { eyeOpen: 0.72 * blink(T.t + 0.5), angry: 1, pupil: 0.85, look: [0.1, 0] }, tw(T.t), { lw: 1.2 });
  ctx.restore();
  // reflet rouge (souvenir) dans les yeux
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.glowCircle(ctx, 500, 345, 90, '#ff2a2a', 0.18); L.glowCircle(ctx, 780, 345, 90, '#ff2a2a', 0.18);
  ctx.restore();
  ctx.fillStyle = L.vgrad(ctx, 380, 600, [[0, 'rgba(4,6,16,0)'], [0.5, 'rgba(4,6,16,0.75)'], [1, 'rgba(4,6,16,0.95)']]);
  ctx.fillRect(0, 380, W, 340);
  L.fire(ctx, 640, 700, 1000, 200, T.t, { n: 30, seed: 6, size: 1 });
};
S.moon_turn = (ctx, T) => {
  const t = T.lt, r = smooth(prog(t, 1.0, 2.2));
  nightSky(ctx, T.t, r);
  L.moon(ctx, 640, 300, 170, { color: mix('#ffffff', '#ff5a3a', r), color2: mix('#c8d4f0', '#8a0818', r), glow: mix('#a8c8ff', '#ff2020', r) });
  L.cloudBand(ctx, 6, 300, 120, t * 6, 80, mix('#0a1226', '#1a0208', r), 0.8, 1.3);
  // corbeaux
  ctx.fillStyle = '#000';
  const rr = rng(66);
  for (let i = 0; i < 12; i++) {
    const x = -100 + ((rr() * 400 + t * (250 + rr() * 150)) % 1500), y = 150 + rr() * 300 + Math.sin(t * 3 + i) * 10, s = 8 + rr() * 10, f = Math.sin(T.t * 14 + i) * s * 0.7;
    ctx.beginPath(); ctx.moveTo(x - s * 1.5, y - f); ctx.quadraticCurveTo(x - s * .5, y - s * 0.3, x, y); ctx.quadraticCurveTo(x + s * .5, y - s * 0.3, x + s * 1.5, y - f); ctx.lineTo(x, y + 3); ctx.closePath(); ctx.fill();
  }
  L.bamboo(ctx, 19, 6, T.t, { color: '#010204', width: 40, sway: 14 });
};

// ── Le démon
S.rooftop_wide = (ctx, T) => {
  const t = T.lt;
  cam(ctx, 700, 380, 1 + t * 0.02, () => {
  rooftopScene(ctx, T.t, { pan: t * 6 });
  // faîte du toit au premier plan
  ctx.fillStyle = '#050003';
  ctx.beginPath(); ctx.moveTo(-50, 560); ctx.quadraticCurveTo(300, 540, 640, 538); ctx.quadraticCurveTo(980, 540, 1330, 560); ctx.lineTo(1330, H); ctx.lineTo(-50, H); ctx.closePath(); ctx.fill();
  figure(ctx, 'demon', { x: 700, y: 540, s: 1.6, pose: { ...POSES.sit, sword: null }, rim: '#ff5a40', face: -1, wind: 1.8, tint: TN.red, E: { mouthShape: 'smirk', eyeOpen: 0.7 } }, tw(T.t));
  });
  L.petals(ctx, T.t, { n: 30, color: '#ff4a5a', dark: '#900010', size: 1.3, alpha: 0.8 });
};
S.demon_eyes = (ctx, T) => {
  const t = T.lt;
  L.fillAll(ctx, '#120206');
  ctx.save(); ctx.translate(640, 380 + t * 4); ctx.scale(5.2, 5.2);
  bustRaw(ctx, 'demon', { eyeOpen: easeOut(prog(t, 0.25, 0.6)) * 1.05, pupil: lerp(1.4, 0.7, prog(t, 0.4, 1.2)), mouthShape: 'smirk' }, tw(T.t), { lw: 0.9 });
  ctx.restore();
  ctx.fillStyle = 'rgba(100,0,20,0.2)'; ctx.fillRect(0, 0, W, H);
  L.threads(ctx, -50, 380, T.t, { n: 6, len: 600, dir: 0, spread: 0.6, seed: 2, width: 1.5 });
};
function demonBust(ctx, T, E, opt = {}) {
  rooftopScene(ctx, T.t, { moonX: opt.moonX ?? 420, moonY: 260, moonR: 260 });
  L.threads(ctx, 1300, -40, T.t, { n: 10, len: 700, dir: Math.PI * 0.75, spread: 0.8, seed: 4, width: 1.5 });
  const g = [{ type: 'h', x0: 0, x1: 1200, stops: [[0, 'rgba(255,40,40,0.18)'], [1, 'rgba(40,0,20,0.25)']] }];
  bust(ctx, 'demon', E, tw(T.t), { x: opt.x ?? 760, y: opt.y ?? 320, s: opt.s ?? 1.75, rim: '#ff4050', rimDir: opt.rimDir ?? [-6, -3], flip: opt.flip, grade: g, rot: opt.rot ?? 0, yaw: opt.yaw });
}
S.demon_talk = (ctx, T) => demonBust(ctx, T, { mouth: T.mouth('demon'), mouthShape: 'smirk', eyeOpen: 0.85 * blink(T.t), angry: 0.1, tilt: 0.05 }, { x: 780, s: 1.75 + T.lt * 0.02, yaw: lerp(-0.1, -0.4, smooth(prog(T.lt, 0.2, 1.2))) });
S.demon_talk2 = (ctx, T) => demonBust(ctx, T, { mouth: T.mouth('demon'), mouthShape: 'smirk', eyeOpen: 0.7 * blink(T.t), look: [0.4, 0] }, { x: 520, s: 2.0, flip: true, moonX: 980, rimDir: [6, -3] });
S.ren_angry = (ctx, T) => {
  rooftopScene(ctx, T.t, { moonX: 1000, moonR: 200 });
  L.speedLines(ctx, T.t, { cx: 600, cy: 330, n: 60, color: '#ffffff', alpha: 0.18, inner: 260 });
  const g = [{ type: 'h', x0: 0, x1: 1200, stops: [[0, 'rgba(30,10,30,0.25)'], [1, 'rgba(255,60,60,0.2)']] }];
  bust(ctx, 'ren', { mouth: T.mouth('ren'), mouthShape: 'shout', eyeOpen: 0.9, angry: 1, pupil: 0.8 }, tw(T.t), { x: 540, y: 330, s: 1.9 + T.lt * 0.03, rim: '#ff7060', rimDir: [6, -2], grade: g, yaw: 0.38 });
};
S.sword_draw = (ctx, T) => {
  const t = T.lt, p = easeInOut(prog(t, 0.25, 0.75));
  L.sky(ctx, [[0, '#0a0206'], [1, '#2a0610']]);
  ctx.save(); ctx.translate(640, 380); ctx.rotate(-0.32);
  // fourreau
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(-640, -24, 700, 48);
  ctx.fillStyle = 'rgba(255,90,90,0.3)'; ctx.fillRect(-640, -24, 700, 6);
  ctx.fillStyle = '#c8a24a'; ctx.fillRect(40, -26, 20, 52);
  // lame qui sort
  const bx = 60 + p * 520;
  ctx.save(); ctx.beginPath(); ctx.rect(60, -60, 2000, 120); ctx.clip();
  const g = ctx.createLinearGradient(0, -14, 0, 14);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfe8ff'); g.addColorStop(1, '#4a5a74');
  ctx.fillStyle = g; ctx.shadowColor = BLUE; ctx.shadowBlur = 20;
  ctx.beginPath(); ctx.moveTo(bx - 700, -14); ctx.lineTo(bx, -16); ctx.lineTo(bx + 40, -24); ctx.lineTo(bx - 10, 14); ctx.lineTo(bx - 700, 14); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  // hamon (ligne de trempe)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); for (let x = bx - 700; x < bx; x += 16) ctx.lineTo(x, -2 + Math.sin(x * 0.2) * 3); ctx.stroke();
  // reflet qui glisse
  const sx = lerp(60, bx, (t * 1.7) % 1);
  L.glowCircle(ctx, sx, -8, 50, '#ffffff', 0.8);
  ctx.restore();
  // tsuba + poignée
  ctx.translate(bx - 720, 0);
  ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 60, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#16161e'; ctx.fillRect(-400, -24, 390, 48);
  ctx.fillStyle = '#2f7bff';
  for (let i = 0; i < 8; i++) { const x = -390 + i * 48; ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x + 24, 0); ctx.lineTo(x, 24); ctx.lineTo(x + 8, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  if (t > 0.75) { // éclat final
    const a = 1 - prog(t, 0.75, 1.4);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, 900, 240, 200, '#bfe6ff', a * 0.7); ctx.restore();
  }
  L.speedLines(ctx, T.t, { mode: 'h', angle: -0.32, n: 40, alpha: 0.2 });
};

// ── Combat 1
S.suzu_ready = (ctx, T) => {
  redSky(ctx, T.t);
  L.moon(ctx, 300, 250, 200, { color: '#ff6a4a', color2: '#a3101e', glow: '#ff3a30' });
  L.petals(ctx, T.t, { n: 40, size: 1.8, wind: 200, seed: 5 });
  bust(ctx, 'suzu', { mouth: T.mouth('suzu'), mouthShape: 'shout', angry: 0.9, eyeOpen: 0.95 }, tw(T.t), { x: 740, y: 320, s: 1.9 + T.lt * 0.03, rim: '#ffd0e4', rimDir: [-5, -3], flip: true, yaw: 0.36 });
  // lame en travers
  ctx.save(); blade(ctx, 380, 700, -0.9, 900, { color: '#ffe0ee', glow: PINK, width: 14 }); ctx.restore();
};
S.suzu_attack = (ctx, T) => {
  const t = T.lt, pm = T.markLocal('petals') ?? 1.9;
  L.sky(ctx, [[0, '#2a0618'], [1, '#8a2a5a']]);
  L.speedLines(ctx, T.t, { cx: 640, cy: 360, n: 100, color: '#ffe0ee', alpha: 0.35 });
  // tourbillon de pétales
  const r = rng(5);
  for (let i = 0; i < 160; i++) {
    const a = r() * TAU + T.t * (2 + r() * 2), d = 80 + r() * 520 * (0.6 + 0.4 * Math.sin(T.t + i));
    L.petal(ctx, 640 + Math.cos(a) * d, 360 + Math.sin(a) * d * 0.6, 1.5 + r() * 2, a * 2, Math.sin(a * 3), '#ffc2dc', '#f05a9a');
  }
  const p = prog(t, 0, 1.2);
  const so = { s: 2.0, rim: '#ffe0ee', rimDir: [2, -3], swordGlow: PINK, swordA: 1.5, tint: TN.pink, E: EX.fight };
  const sl = T.sfxLocal('slash');
  if (t < pm) figure(ctx, 'suzu', { ...so, x: lerp(300, 560, easeOut(p)), y: lerp(760, 600, easeOut(p)), pose: strikePose('leap', 'windup', smooth(prog(t, pm - 0.5, pm))), rot: 0.15 * (1 - smooth(prog(t, pm - 0.5, pm))) }, T.t);
  else {
    // quatre coups enchaînés, chacun calé sur un son de lame
    const seq = [['high', 'cut'], ['lowready', 'rise'], ['windup', 'sweep'], ['high', 'follow']];
    const K = [{ t: pm, pose: 'windup', x: 560, y: 600 }];
    let x = 560;
    sl.forEach((st, k) => { const [w, h] = seq[k % 4]; K.push({ t: st - 0.12, pose: w, x, y: 600, e: 'io' }); x += 34; K.push({ t: st + 0.03, pose: h, x, y: 600, e: 'snap' }); });
    if (sl.length) K.push({ t: sl[sl.length - 1] + 0.5, pose: 'follow', x: x + 10, y: 600, e: 'out' });
    const st = D.sample(K, t);
    figure(ctx, 'suzu', { ...so, x: st.x, y: st.y, pose: st.P }, T.t);
    D.trail(ctx, K, t, 2.0, 1, { color: '#ff7ab8', w: 9 });
  }
  // coupes roses
  for (const [k, st] of sl.entries()) {
    const q = prog(t, st, st + 0.35), ang = k * 1.3;
    L.slashArc(ctx, 700 + k * 40, 360, 300 + k * 40, ang, ang + 2.8, q, { color: '#ff7ab8', width: 40, glow: 40, fade: 1 - prog(t, st + 0.3, st + 0.7) });
  }
  techText(ctx, '桜花流　壱ノ型', '花吹雪', prog(t, pm - 1.6, pm + 0.6), { glow: '#ff5fa8', color: '#ffe0ee' });
};
S.demon_threads = (ctx, T) => {
  const t = T.lt, wm = T.markLocal('web') ?? 2.5;
  rooftopScene(ctx, T.t, { moonX: 640, moonY: 260, moonR: 280 });
  const P = { ...POSES.stretch, sword: null };
  figure(ctx, 'demon', { x: 640, y: 690, s: 2.4, pose: P, rim: '#ff4050', face: -1, wind: 2, tint: TN.red, E: { mouthShape: 'smirk', mouth: T.mouth('demon'), eyeOpen: 0.75, angry: 0.3 }, yaw: 0.5 }, tw(T.t));
  const hx = 640 - 58 * 2.4, hy = 690 - 170 * 2.4;
  const w = prog(t, wm - 0.3, wm + 0.4);
  L.threads(ctx, hx, hy, T.t, { n: 10 + Math.floor(w * 30), len: 1100, dir: Math.PI, spread: 1.5 + w * 2, seed: 7, p: 0.3 + 0.7 * easeOut(w), width: 2 + w });
  if (w > 0) { // toile en cage
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#ff2a4a', 0.6 * w); ctx.lineWidth = 1.5;
    for (let k = 1; k < 6; k++) { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; const rr = k * 90 * easeOut(w) * (1 + 0.06 * Math.sin(a * 5)); ctx.lineTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr); } ctx.stroke(); }
    ctx.restore();
  }
  // pétales tranchés
  L.petals(ctx, T.t, { n: 50, size: 1.6, wind: -250, fall: 30, seed: 8, alpha: 1 - w * 0.5 });
};
S.suzu_hit = (ctx, T) => {
  const t = T.lt;
  redSky(ctx, T.t);
  L.mountains(ctx, 2, 560, 100, '#1c040b', 1);
  ctx.fillStyle = '#0a0105'; ctx.fillRect(0, 600, W, 200);
  const p = easeOut(prog(t, 0.1, 0.55));
  // traînée
  for (let k = 4; k >= 0; k--) {
    const pp = clamp(p - k * 0.05);
    ctx.save(); ctx.globalAlpha = k ? 0.15 : 1;
    figure(ctx, 'suzu', { x: lerp(900, 180, pp), y: lerp(420, 610, pp), s: 1.6, pose: t > 0.55 ? 'lie' : 'hit', rim: '#ffd0e4', face: -1, rot: t > 0.55 ? 0 : -0.5, tint: TN.red, E: t > 0.55 ? EX.out : EX.hurt, rimA: k ? 0 : 1 }, tw(T.t));
    ctx.restore();
  }
  // fils qui frappent
  L.slashLine(ctx, 1300, 200, 700, 520, prog(t, 0, 0.3), { color: RED, width: 10 });
  L.slashLine(ctx, 1300, 380, 650, 420, prog(t, 0.05, 0.35), { color: RED, width: 8 });
  // poussière
  const d = prog(t, 0.55, 1.6);
  if (d > 0) { const r = rng(3); for (let i = 0; i < 40; i++) { const a = -Math.PI * r(), v = r() * 260 * easeOut(d); ctx.fillStyle = `rgba(80,50,60,${0.32 * (1 - d)})`; ctx.beginPath(); ctx.arc(180 + Math.cos(a) * v, 620 + Math.sin(a) * v * 0.4, 20 + r() * 40 * d, 0, TAU); ctx.fill(); } }
};
S.ren_shout = (ctx, T) => {
  L.sky(ctx, [[0, '#04040a'], [1, '#2a0a20']]);
  L.speedLines(ctx, T.t, { cx: 640, cy: 330, n: 120, color: '#ffffff', alpha: 0.5, inner: 240 });
  bust(ctx, 'ren', { mouth: T.mouth('ren'), mouthShape: 'shout', eyeOpen: 1.15, pupil: 0.55, surprise: 0.6, angry: 0.3 }, tw(T.t), { x: 640, y: 330, s: 2.1, rim: '#ffffff', rimDir: [0, -4] });
};
S.clash = (ctx, T) => {
  const t = T.lt, cl = T.sfxLocal('clash');
  let k = 0; cl.forEach((c, i) => { if (t >= c - 0.2) k = i; });
  const local = t - cl[k];
  redSky(ctx, T.t);
  L.moon(ctx, k % 2 ? 300 : 980, 240, 180, { color: '#ff6a4a', color2: '#a3101e', glow: '#ff3a30' });
  L.speedLines(ctx, T.t, { mode: 'h', angle: k % 2 ? 0.3 : -0.3, n: 70, alpha: 0.35 });
  const cx = 640 + (k % 2 ? -60 : 60), cy = 380;
  const app = easeOut(clamp((local + 0.2) / 0.2));
  const zz = 1 + 0.07 * Math.exp(-Math.max(0, local) * 5) * (local > -0.02 ? 1 : 0);
  ctx.save(); ctx.translate(cx + 40, cy); ctx.scale(zz, zz); ctx.translate(-cx - 40, -cy);
  const tgt = ['follow', 'slash', 'guard'][k % 3];
  smearFigure(ctx, 'ren', { x: cx - 120 - (1 - app) * 300, y: 640, s: 1.8, rim: BLUE, swordGlow: BLUE, swordA: 1, tint: TN.red, E: EX.fight }, 'windup', tgt, app, tw(T.t));
  const dP = lerpPose({ ...POSES.stretch, sword: null }, { ...POSES.hit, sword: null }, k % 2 ? 0.25 * app : 0);
  figure(ctx, 'demon', { x: cx + 170 + (1 - app) * 300, y: 640, s: 1.8, pose: dP, rim: RED, face: -1, tint: TN.red, E: { mouthShape: k % 2 ? 'grit' : 'smirk', mouth: 0.3, angry: 0.6 } }, tw(T.t));
  ctx.restore();
  L.threads(ctx, cx + 170 - 58 * 1.8, 640 - 170 * 1.8, T.t, { n: 8, len: 300, dir: Math.PI, spread: 0.5, seed: k + 3 });
  for (const c of cl) L.sparks(ctx, cx + 40, cy - 20, t - c, { n: 50, speed: 800, life: 0.45, seed: Math.round(c * 10) });
};
S.ren_tech1 = (ctx, T) => {
  const t = T.lt, sm = T.markLocal('swallows') ?? 1.7;
  L.sky(ctx, [[0, '#02061a'], [1, '#0a2a6a']]);
  L.speedLines(ctx, T.t, { mode: 'h', n: 80, alpha: 0.3, color: '#bfe6ff' });
  L.fire(ctx, 640, H + 50, 1400, 300, T.t, { n: 60, seed: 4, size: 1.5 });
  const ro = { x: 420 + easeOut(prog(t, sm, sm + 0.3)) * 60, y: 620, s: 2.1, rim: '#bfe6ff', swordGlow: BLUE, swordA: 1.5, tint: TN.blue, E: t < sm ? { angry: 1, eyeOpen: 0.8, glowIris: 0.6 } : EX.fight };
  if (t < sm) figure(ctx, 'ren', { ...ro, pose: 'iai' }, tw(T.t));
  else smearFigure(ctx, 'ren', ro, 'iai', 'follow', easeOut(prog(t, sm, sm + 0.25)), tw(T.t));
  // hirondelles de flammes bleues
  const sl = T.sfxLocal('slash');
  sl.forEach((st, k) => {
    const q = prog(t, st, st + 0.8);
    if (q <= 0 || q >= 1) return;
    const x = lerp(600, 1400, easeIn(q)), y = 330 + (k - 1) * 110 + Math.sin(q * 6) * 20;
    ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) { // ailes
      ctx.fillStyle = 'rgba(80,170,255,0.8)'; ctx.shadowColor = BLUE; ctx.shadowBlur = 30;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-60, s * 70 * Math.abs(Math.sin(T.t * 20)), -120, s * 50); ctx.quadraticCurveTo(-50, s * 18, 0, 0); ctx.fill();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(0, 0, 40, 12, 0, 0, TAU); ctx.fill();
    ctx.restore();
    L.fire(ctx, x - 80, y + 20, 80, 160, T.t + k, { n: 16, seed: k + 10, size: 0.8 });
  });
  techText(ctx, '蒼炎流　弐ノ型', '蒼燕', prog(t, sm - 1.5, sm + 0.6), { glow: BLUE, color: '#dff4ff' });
};
S.demon_laugh = (ctx, T) => demonBust(ctx, T, { mouth: Math.max(T.mouth('demon'), 0.25), mouthShape: 'smile', eyeOpen: 0.55, angry: -0.1 }, { x: 640, s: 1.9 + T.lt * 0.06, rot: Math.sin(T.t * 8) * 0.02 });
S.ren_hit = (ctx, T) => {
  const t = T.lt;
  redSky(ctx, T.t);
  ctx.fillStyle = '#0a0105'; ctx.fillRect(0, 610, W, 200);
  L.threads(ctx, -100, 300, T.t, { n: 16, len: 1200, dir: 0, spread: 0.4, seed: 12, p: easeOut(prog(t, 0, 0.35)), width: 3 });
  const p = easeOut(prog(t, 0.35, 0.8));
  for (let k = 3; k >= 0; k--) {
    const pp = clamp(p - k * 0.06);
    ctx.save(); ctx.globalAlpha = k ? 0.18 : 1;
    figure(ctx, 'ren', { x: lerp(500, 1120, pp), y: lerp(600, 640, pp), s: 1.7, pose: 'hit', rim: BLUE, rot: 0.3, tint: TN.red, E: EX.hurt, rimA: k ? 0 : 1 }, tw(T.t));
    ctx.restore();
  }
  const d = prog(t, 0.8, 1.8);
  if (d > 0) { const r = rng(4); for (let i = 0; i < 30; i++) { const a = -Math.PI * r(), v = r() * 240 * easeOut(d); ctx.fillStyle = `rgba(60,40,50,${0.5 * (1 - d)})`; ctx.beginPath(); ctx.arc(1120 + Math.cos(a) * v, 630 + Math.sin(a) * v * 0.4, 20 + r() * 40 * d, 0, TAU); ctx.fill(); } }
};
S.ren_down = (ctx, T) => {
  const t = T.lt, b = Math.sin(T.t * 5) * 3;
  rooftopScene(ctx, T.t, { moonX: 640, moonY: 300, moonR: 250 });
  ctx.fillStyle = '#050003'; ctx.fillRect(0, 600, W, 200);
  const P = JSON.parse(JSON.stringify(POSES.kneel));
  for (const k of ['head', 'neck', 'sh']) P[k][1] += b;
  figure(ctx, 'ren', { x: 640, y: 640, s: 2.4, pose: P, rim: '#ff8070', swordA: 0.3, tint: TN.red, E: { eyeOpen: 0.55, angry: 0.7, mouth: 0.25 + 0.1 * Math.sin(T.t * 5), mouthShape: 'grit', blood: 1 }, yaw: 0.45 }, tw(T.t));
  // gouttes
  const r = rng(9);
  for (let i = 0; i < 4; i++) { const ph = (T.t * 0.8 + r()) % 1; ctx.fillStyle = '#a00818'; ctx.beginPath(); ctx.arc(700 + r() * 30, 470 + ph * 170, 3, 0, TAU); ctx.fill(); }
};
S.demon_taunt = (ctx, T) => {
  const sec = T.lineLocal('demon', 1);
  const close = sec != null && T.lt > sec - 0.2;
  demonBust(ctx, T, { mouth: T.mouth('demon'), mouthShape: 'smirk', eyeOpen: close ? 0.6 : 0.8 * blink(T.t), angry: close ? 0.4 : 0 }, close ? { x: 640, y: 340, s: 2.5 + (T.lt - sec) * 0.04, rot: 0.04 } : { x: 760, y: 360, s: 1.9 + T.lt * 0.02, rot: -0.08 });
};

// ── Souvenir
S.flashback = (ctx, T) => {
  const t = T.lt, z = 1 + t * 0.008;
  ctx.save(); ctx.translate(640, 400); ctx.scale(z, z); ctx.translate(-640, -400);
  L.sky(ctx, [[0, '#cfc2a8'], [1, '#f2e8d2']]);
  L.mountains(ctx, 31, 420, 180, '#a89a80', 1);
  L.mountains(ctx, 32, 520, 120, '#8a7c64', 1);
  ctx.fillStyle = '#5a4e40';
  ctx.beginPath(); ctx.moveTo(-50, H + 50); ctx.lineTo(-50, 560); ctx.quadraticCurveTo(500, 520, 1330, 580); ctx.lineTo(1330, H + 50); ctx.closePath(); ctx.fill();
  figure(ctx, 'master', { x: 720, y: 560, s: 2.0, pose: { ...POSES.stand, sword: null }, rim: '#fff8e8', face: -1, tint: TN.sepia, E: { mouth: T.mouth('master'), eyeOpen: 0.45, angry: -0.2 }, yaw: 0.5 }, tw(T.t));
  figure(ctx, 'kid', { x: 520, y: 572, s: 1.2, pose: { ...POSES.kneel, sword: null }, rim: '#fff8e8', face: 1, tint: TN.sepia, E: { eyeOpen: 1, sad: 0.5, angry: 0.2, look: [0.3, -0.4] }, yaw: 0.5 }, tw(T.t));
  ctx.restore();
  // neige
  const r = rng(12);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 120; i++) { const x = (r() * W + Math.sin(T.t + i) * 30), y = (r() * H + T.t * (30 + r() * 30)) % H; ctx.beginPath(); ctx.arc(x, y, 1 + r() * 2.5, 0, TAU); ctx.fill(); }
  // sépia + vignette blanche
  ctx.fillStyle = 'rgba(120,90,50,0.18)'; ctx.fillRect(0, 0, W, H);
  L.vignette(ctx, 0.7, '#f8f0e0');
  T.grain(0.2);
};
S.suzu_hurt = (ctx, T) => {
  redSky(ctx, T.t);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(0, 0, W, H);
  bust(ctx, 'suzu', { mouth: T.mouth('suzu'), eyeOpen: 0.4, sad: 0.9, blood: 1, pupil: 0.9 }, tw(T.t), { x: 640, y: 360, s: 1.9, rim: '#ff8090', rimA: 0.6, rot: -0.12, flip: true, grade: [{ type: 'v', y0: 0, y1: 1200, stops: [[0, 'rgba(40,0,20,0.1)'], [1, 'rgba(40,0,20,0.5)']] }] });
};
S.ren_eye = (ctx, T) => {
  const t = T.lt, ig = smooth(prog(t, 0.5, 1.6));
  L.fillAll(ctx, '#05060c');
  ctx.save(); ctx.translate(640, 400); ctx.scale(8, 8); ctx.translate(-42, -4);
  bustRaw(ctx, 'ren', { eyeOpen: lerp(0.7, 1.1, ig), pupil: lerp(1, 0.55, ig), angry: 0.4, glowIris: ig }, tw(T.t), { lw: 0.6 });
  ctx.restore();
  if (ig > 0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    L.glowCircle(ctx, 660, 420, 260, '#2f7bff', 0.4 * ig);
    ctx.restore();
    L.flameTongues(ctx, 640, H - 40, 1300, 260 * ig, T.t, { n: 14, alpha: ig * 0.8 });
  }
};
S.ren_rise = (ctx, T) => {
  const t = T.lt, sec = T.lineLocal('ren', 1);
  const shout = sec != null && t > sec - 0.15;
  if (!shout) {
    rooftopScene(ctx, T.t, { moonX: 640, moonY: 260, moonR: 250 });
    ctx.fillStyle = '#050003'; ctx.fillRect(0, 600, W, 200);
    const u = smooth(prog(t, 0.2, 1.6));
    const P = lerpPose(POSES.kneel, POSES.standDraw, u);
    L.fire(ctx, 640, 640, 300 + u * 300, 300 + u * 400, T.t, { n: 80, seed: 6, size: 1.6 + u });
    L.flameTongues(ctx, 640, 640, 300 + u * 200, 200 + u * 300, T.t, { n: 9, alpha: u });
    figure(ctx, 'ren', { x: 640, y: 640, s: 2.4, pose: P, rim: '#bfe6ff', swordGlow: BLUE, swordA: 1 + u, rimBlur: 20, tint: 'rgba(30,40,140,0.22)', E: { angry: 0.6 + u * 0.4, eyeOpen: 0.7 + u * 0.3, glowIris: u, mouthShape: 'grit', mouth: 0.15, blood: 1 }, yaw: lerp(0.4, 0.8, u) }, tw(T.t));
    L.embers(ctx, T.t, { n: 50, color: '#4aa0ff', speed: 120, size: 3 });
  } else {
    L.sky(ctx, [[0, '#02061a'], [1, '#0a2a6a']]);
    L.fire(ctx, 640, H + 50, 1400, 700, T.t, { n: 90, seed: 7, size: 2.2 });
    L.speedLines(ctx, T.t, { cx: 640, cy: 330, n: 80, color: '#bfe6ff', alpha: 0.3 });
    bust(ctx, 'ren', { mouth: T.mouth('ren'), mouthShape: 'shout', eyeOpen: 1, angry: 0.9, glowIris: 1, pupil: 0.7, blood: 1 }, tw(T.t), { x: 640, y: 330, s: 2.0 + (t - sec) * 0.06, rim: '#bfe6ff', rimDir: [0, -5], yaw: 0 });
  }
};
S.demon_shock = (ctx, T) => {
  demonBust(ctx, T, { mouth: T.mouth('demon'), mouthShape: 'grit', eyeOpen: 1.2, pupil: 0.5, sweat: 1, surprise: 0.8 }, { x: 760, s: 1.9 });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(60,140,255,0.35)'); g.addColorStop(0.6, 'rgba(60,140,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
};

// ── Contre-attaque
S.ren_cut_threads = (ctx, T) => {
  const t = T.lt;
  redSky(ctx, T.t);
  L.speedLines(ctx, T.t, { mode: 'h', n: 90, alpha: 0.35, color: '#bfe6ff' });
  // toile
  const sl = T.sfxLocal('slash');
  L.threads(ctx, 1400, 360, T.t, { n: 30, len: 1600, dir: Math.PI, spread: 0.9, seed: 21, width: 2.5 });
  const p = prog(t, 0.2, 1.8);
  figure(ctx, 'ren', { x: lerp(-100, 1200, easeInOut(p)), y: 620, s: 1.8, pose: 'run', rim: '#bfe6ff', swordGlow: BLUE, swordA: 1.5, tint: TN.red, E: EX.fight }, tw(T.t));
  L.fire(ctx, lerp(-100, 1200, easeInOut(p)) - 120, 600, 300, 200, T.t, { n: 40, seed: 3 });
  sl.forEach((st, k) => {
    const q = prog(t, st, st + 0.4);
    const x = 300 + k * 330;
    L.slashLine(ctx, x - 150, 150, x + 150, 600, q, { color: BLUE, width: 20, fade: 1 - prog(t, st + 0.3, st + 0.7) });
    if (q > 0.2) L.fire(ctx, x, 380, 120, 200, T.t, { n: 20, seed: k + 30, size: 0.9 });
  });
};
S.demon_shock2 = (ctx, T) => demonBust(ctx, T, { mouth: T.mouth('demon'), mouthShape: 'shout', eyeOpen: 1.15, pupil: 0.55, angry: 0.8 }, { x: 520, s: 2.1, flip: true, moonX: 980, rimDir: [6, -3] });
S.suzu_rise = (ctx, T) => {
  redSky(ctx, T.t);
  L.moon(ctx, 980, 260, 200, { color: '#ff6a4a', color2: '#a3101e', glow: '#ff3a30' });
  L.petals(ctx, T.t, { n: 60, size: 2, wind: 160, seed: 13 });
  bust(ctx, 'suzu', { mouth: T.mouth('suzu'), mouthShape: 'shout', angry: 0.8, eyeOpen: 1, blood: 1 }, tw(T.t), { x: 560, y: 330, s: 1.9 + T.lt * 0.04, rim: '#ffd0e4', rimDir: [5, -3], yaw: lerp(0.0, 0.4, smooth(prog(T.lt, 0, 0.6))) });
};
S.suzu_attack2 = (ctx, T) => {
  const t = T.lt, pm = T.markLocal('petals2') ?? 1.8;
  L.sky(ctx, [[0, '#1a0410'], [1, '#6a1a48']]);
  const burst = prog(t, pm, pm + 1);
  const r = rng(7);
  for (let i = 0; i < 200; i++) {
    const a = r() * TAU, d = 60 + (r() * 300 + burst * 900) * (0.4 + r() * 0.6);
    L.petal(ctx, 640 + Math.cos(a) * d, 360 + Math.sin(a) * d * 0.7, 1.5 + r() * 2.5, a + T.t * 3, Math.sin(a * 3 + T.t * 5), '#ffc2dc', '#f05a9a');
  }
  L.speedLines(ctx, T.t, { cx: 640, cy: 360, n: 80, color: '#ffe0ee', alpha: 0.3 });
  const p = prog(t, 0, pm + 0.5);
  const so = { x: lerp(200, 760, easeOut(p)), y: 640, s: 2.1, rim: '#ffe0ee', swordGlow: PINK, swordA: 1.2, tint: TN.pink, E: EX.fight };
  if (t < pm - 0.25) figure(ctx, 'suzu', { ...so, pose: 'run' }, tw(T.t));
  else if (t < pm) figure(ctx, 'suzu', { ...so, pose: strikePose('run', 'windup', smooth(prog(t, pm - 0.25, pm))) }, tw(T.t));
  else smearFigure(ctx, 'suzu', so, 'windup', 'slash', easeOut(prog(t, pm, pm + 0.25)), tw(T.t));
  T.sfxLocal('slash').forEach((st, k) => {
    const q = prog(t, st, st + 0.3);
    const a = [0.6, -0.6, 0.1][k % 3];
    L.slashLine(ctx, 640 - Math.cos(a) * 700, 360 - Math.sin(a) * 700, 640 + Math.cos(a) * 700, 360 + Math.sin(a) * 700, q, { color: '#ff6fb0', width: 24, fade: 1 - prog(t, st + 0.25, st + 0.6) });
  });
  techText(ctx, '桜花流　参ノ型', '散華', prog(t, pm - 1.6, pm + 0.6), { glow: '#ff5fa8', color: '#ffe0ee', x: 1100 });
};
S.demon_hit = (ctx, T) => {
  const t = T.lt;
  rooftopScene(ctx, T.t, { moonX: 640, moonR: 260 });
  const p = easeOut(prog(t, 0.1, 0.5));
  figure(ctx, 'demon', { x: lerp(640, 820, p), y: 660, s: 2.2, pose: { ...POSES.hit, sword: null }, rim: '#ffb0c8', face: -1, rot: -0.2 * p, tint: TN.red, E: { eyeOpen: 1.15, pupil: 0.5, mouthShape: 'shout', mouth: 0.8, angry: 0.9 } }, tw(T.t));
  // fils brisés
  const r = rng(17);
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,60,80,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 30; i++) { const a = r() * TAU, d = 60 + p * 500 * r(); const x = 700 + Math.cos(a) * d, y = 380 + Math.sin(a) * d; ctx.globalAlpha = 1 - p * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + 1) * 30, y + Math.sin(a + 1) * 30); ctx.stroke(); }
  ctx.restore();
  L.slashLine(ctx, 400, 150, 1000, 560, prog(t, 0, 0.3), { color: '#ff6fb0', width: 22, fade: 1 - prog(t, 0.3, 0.8) });
  L.slashLine(ctx, 1000, 150, 420, 560, prog(t, 0.08, 0.38), { color: '#ff6fb0', width: 22, fade: 1 - prog(t, 0.38, 0.9) });
  L.petals(ctx, T.t, { n: 50, size: 1.6, wind: 200, seed: 19 });
};

// ── Forme ultime
S.ren_stance = (ctx, T) => {
  const t = T.lt;
  rooftopScene(ctx, T.t, { moonX: 640, moonY: 240, moonR: 280 });
  ctx.fillStyle = '#050003'; ctx.fillRect(0, 610, W, 200);
  // rochers qui lévitent
  const r = rng(23);
  for (let i = 0; i < 14; i++) { const x = r() * W, y0 = 650, sp = 20 + r() * 40, s = 6 + r() * 16; const y = y0 - (t * sp) % 300 - r() * 40; ctx.fillStyle = '#120408'; ctx.save(); ctx.translate(x, y); ctx.rotate(t + i); ctx.fillRect(-s / 2, -s / 2, s, s * 0.7); ctx.restore(); }
  L.fire(ctx, 600, 660, 500, 500, T.t, { n: 100, seed: 8, size: 2 });
  L.flameTongues(ctx, 600, 660, 500, 420, T.t, { n: 10 });
  figure(ctx, 'ren', { x: 600, y: 660, s: 2.5 + t * 0.04, pose: 'iai', rim: '#dff4ff', rimBlur: 24, tint: 'rgba(20,40,140,0.25)', E: { angry: 1, eyeOpen: 0.85, glowIris: 1, pupil: 0.7 }, yaw: 0.55 }, tw(T.t));
  L.embers(ctx, T.t, { n: 60, color: '#4aa0ff', speed: 140, size: 3 });
  techText(ctx, '蒼炎流', '終ノ型', prog(t, 0.2, 1.4), { glow: BLUE, color: '#dff4ff', size: 110, x: 1080 });
};
S.demon_roar = (ctx, T) => {
  const t = T.lt;
  rooftopScene(ctx, T.t, { moonX: 640, moonY: 300, moonR: 320 });
  const P = { ...POSES.leap, sword: null };
  figure(ctx, 'demon', { x: 640, y: 700, s: 2.6, pose: P, rim: '#ff3050', face: -1, wind: 2.5, tint: TN.red, E: { mouthShape: 'shout', mouth: 0.6 + 0.4 * Math.abs(Math.sin(T.t * 9)), angry: 1, eyeOpen: 1.1, pupil: 0.5 }, yaw: 0.25 }, tw(T.t));
  L.threads(ctx, 640, 260, T.t, { n: 60, len: 1300, dir: 0, spread: TAU, seed: 31, p: easeOut(prog(t, 0, 0.8)), width: 2.5, wave: 50 });
  L.speedLines(ctx, T.t, { cx: 640, cy: 260, n: 60, color: '#ff8090', alpha: 0.25 });
};
S.ren_stance2 = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#010412'], [1, '#08245a']]);
  L.fire(ctx, 640, H + 60, 1400, 800, T.t, { n: 100, seed: 9, size: 2.5 });
  ctx.save(); ctx.translate(640, 330); ctx.scale(3.4, 3.4);
  bustRaw(ctx, 'ren', { mouth: T.mouth('ren'), mouthShape: 'shout', eyeOpen: 1, angry: 1, glowIris: 1, pupil: 0.6, blood: 1 }, tw(T.t), { lw: 1.2 });
  ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(40,120,255,0.18)'; ctx.fillRect(0, 0, W, H); ctx.restore();
  const p = prog(t, 0, 0.3);
  ctx.save(); ctx.translate(640, 560); ctx.scale(1.6 - p * 0.6, 1.6 - p * 0.6);
  L.strokeText(ctx, '天穿ち', 0, 40, { font: '170px YujiBoku', fill: '#ffffff', stroke: '#001040', sw: 16, glow: '#4aa0ff', glowBlur: 50, alpha: clamp(p * 3) });
  ctx.restore();
};
S.dash = (ctx, T) => {
  const t = T.lt, p = easeIn(prog(t, 0, 0.5));
  L.fillAll(ctx, '#02040c');
  L.speedLines(ctx, T.t, { mode: 'h', n: 160, alpha: 0.7, color: '#bfe6ff' });
  const x = lerp(-300, 1600, p);
  L.slashLine(ctx, -200, 380, x, 360, 1, { color: BLUE, width: 90, glow: 60 });
  L.fire(ctx, x - 200, 400, 400, 200, T.t, { n: 50, seed: 4, size: 1.5 });
  figure(ctx, 'ren', { x, y: 520, s: 1.8, pose: 'run', rim: '#ffffff', swordGlow: '#ffffff', swordA: 2, tint: 'rgba(20,60,170,0.35)', E: EX.fight }, tw(T.t));
};
S.impact_frames = (ctx, T) => {
  const t = T.lt, k = Math.floor(t / 0.16);
  const inv = k % 2 === 0;
  L.fillAll(ctx, inv ? '#ffffff' : '#000000');
  const ink = inv ? '#000000' : '#ffffff';
  L.speedLines(ctx, k, { cx: 640, cy: 360, n: 140, color: ink, alpha: 0.9, inner: 120 + (k % 3) * 40, seed: k });
  figure(ctx, 'ren', { x: 760, y: 620, s: 2.3, pose: 'slash', rim: ink, fill: inv ? '#000' : '#fff', rimBlur: 0, swordGlow: inv ? '#000' : '#fff', sil: true }, 0);
  figure(ctx, 'demon', { x: 420, y: 620, s: 2.3, pose: { ...POSES.hit, sword: null }, rim: ink, fill: inv ? '#000' : '#fff', face: 1, rimBlur: 0, sil: true }, 0);
  if (k >= 4) { ctx.fillStyle = `rgba(47,123,255,${0.5 * prog(t, 0.64, 1.4)})`; ctx.fillRect(0, 0, W, H); }
};
S.moon_split = (ctx, T) => {
  const t = T.lt, cut = prog(t, 0.1, 0.4), sep = easeOut(prog(t, 0.5, 2.2)), heal = smooth(prog(t, 1.2, 2.6));
  L.sky(ctx, [[0, mix('#0d0206', '#050a1a', heal)], [1, mix('#8a1622', '#1a2c52', heal)]]);
  L.stars(ctx, 4, 150, T.t, 0.5 + heal * 0.5);
  const mc = mix('#ff6a4a', '#ffffff', heal), mc2 = mix('#a3101e', '#c8d4f0', heal), mg = mix('#ff3a30', '#a8c8ff', heal);
  const a = -0.35, nx = -Math.sin(a), ny = Math.cos(a);
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(nx * s * sep * 26, ny * s * sep * 26);
    ctx.beginPath();
    ctx.translate(640, 340); ctx.rotate(a);
    if (s < 0) ctx.rect(-1000, -1000, 2000, 1000); else ctx.rect(-1000, 0, 2000, 1000);
    ctx.rotate(-a); ctx.translate(-640, -340);
    ctx.clip();
    L.moon(ctx, 640, 340, 250, { color: mc, color2: mc2, glow: mg });
    ctx.restore();
  }
  // lumière dans la fente
  if (cut > 0) {
    ctx.save(); ctx.translate(640, 340); ctx.rotate(a); ctx.globalCompositeOperation = 'lighter';
    const w = 4 + sep * 40;
    const g = ctx.createLinearGradient(0, -w, 0, w); g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-1000 + (1 - cut) * 2000, -w, 2000 * cut, w * 2);
    ctx.restore();
  }
  L.mountains(ctx, 2, 640, 120, '#05020a', 1);
  L.petals(ctx, T.t, { n: 40 * heal, size: 1.4, alpha: heal });
};
S.aftermath = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#050a1a'], [1, '#1a2c52']]);
  L.moon(ctx, 640, 230, 150, { color: '#ffffff', color2: '#c8d4f0', glow: '#a8c8ff' });
  L.mountains(ctx, 5, 560, 100, '#0a1020', 1);
  ctx.fillStyle = '#04060c'; ctx.fillRect(0, 600, W, 200);
  figure(ctx, 'demon', { x: 380, y: 640, s: 2.2, pose: { ...POSES.stand, sword: null }, rim: '#ffb0c0', face: 1, wind: 0.6, tint: TN.night, E: { eyeOpen: 1.1, pupil: 0.5, mouth: 0.3, surprise: 0.7, sad: 0.3 }, yaw: 0.35, shade: ['#05081a', 0.4] }, tw(T.t));
  figure(ctx, 'ren', { x: 900, y: 640, s: 2.2, pose: 'follow', rim: '#bfe6ff', face: 1, wind: 0.6, swordA: 0.4, tint: TN.night, E: { angry: 0.8, eyeOpen: 0.75 }, yaw: 0.55, shade: ['#05081a', 0.4] }, tw(T.t));
  const c = prog(t, 1.2, 1.6);
  if (c > 0) L.slashLine(ctx, 300, 340, 470, 460, c, { color: '#ffffff', width: 8, glow: 30, fade: 1 });
  L.petals(ctx, T.t, { n: 20, size: 1.1, alpha: 0.8, wind: 40 });
};
S.demon_crumble = (ctx, T) => {
  const t = T.lt, d = smooth(prog(t, 0.5, T.dur - 0.5));
  L.sky(ctx, [[0, '#060a18'], [1, '#2a2a4a']]);
  L.moon(ctx, 980, 200, 120, { color: '#ffffff', color2: '#c8d4f0', glow: '#a8c8ff' });
  const E = { mouth: T.mouth('demon'), mouthShape: 'neutral', eyeOpen: lerp(0.9, 0.15, smooth(prog(t, 3, T.dur - 1))), sad: 0.6, pupil: 0.8 };
  bust(ctx, 'demon', E, tw(T.t), { x: 560, y: 330, s: 1.8, rim: '#ffffff', rimA: 0.6 * (1 - d), alpha: 1 - d * 0.85 });
  // fissures lumineuses
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(200,230,255,${0.9 * (1 - d * 0.5)})`; ctx.lineWidth = 2.5; ctx.shadowColor = '#8fd0ff'; ctx.shadowBlur = 12;
  const r = rng(41);
  for (let i = 0; i < 8; i++) { let x = 560 + (r() - .5) * 200, y = 330 + (r() - .5) * 300; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 6 * clamp(t * 0.8); k++) { x += (r() - .5) * 60; y += (r() - .5) * 60; ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.restore();
  // cendres / pétales qui s'envolent
  const r2 = rng(42);
  for (let i = 0; i < 160 * d + 20; i++) {
    const x0 = 560 + (r2() - .5) * 500, y0 = 200 + r2() * 600, v = 80 + r2() * 200, ph = r2();
    const tt = clamp(t * 0.4 - ph * 0.5) * 3;
    const x = x0 + tt * v, y = y0 - tt * v * 0.5 + Math.sin(tt * 3 + i) * 10;
    if (i % 3 === 0) L.petal(ctx, x, y, 1.2, tt * 3 + i, Math.sin(tt * 4 + i), '#ffffff', '#b0c4e8');
    else { ctx.fillStyle = `rgba(200,200,220,${0.6 * (1 - clamp(tt / 3))})`; ctx.fillRect(x, y, 3, 3); }
  }
};
S.sheath = (ctx, T) => {
  const t = T.lt, p = easeInOut(prog(t, 0.0, 0.9));
  L.sky(ctx, [[0, '#050a1a'], [1, '#14203c']]);
  bokeh(ctx, T.t, '#a8c4ff', 16, 5);
  ctx.save(); ctx.translate(640, 380); ctx.rotate(0.12);
  ctx.fillStyle = '#0b0b10'; ctx.fillRect(-60, -24, 900, 48);
  ctx.fillStyle = 'rgba(140,170,240,0.3)'; ctx.fillRect(-60, -24, 900, 6);
  const bx = lerp(-60, -560, p);
  const g = ctx.createLinearGradient(0, -14, 0, 14);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfe8ff'); g.addColorStop(1, '#4a5a74');
  ctx.save(); ctx.beginPath(); ctx.rect(-1500, -60, 1440, 120); ctx.clip();
  ctx.fillStyle = g; ctx.fillRect(bx, -14, 600, 28);
  ctx.restore();
  ctx.translate(bx, 0);
  ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 60, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c8a24a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#16161e'; ctx.fillRect(-400, -24, 390, 48);
  ctx.fillStyle = '#2f7bff';
  for (let i = 0; i < 8; i++) { const x = -390 + i * 48; ctx.beginPath(); ctx.moveTo(x, -24); ctx.lineTo(x + 24, 0); ctx.lineTo(x, 24); ctx.lineTo(x + 8, 0); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  const c = prog(t, 0.9, 1.3);
  if (c > 0 && c < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, 640 + Math.cos(0.12) * (-560 + 0) + 0, 380 - 66, 120, '#bfe6ff', 1 - c); ctx.restore(); }
  L.petals(ctx, T.t, { n: 20, size: 1.2, alpha: 0.7 });
};

// ── Aube
function dawnSky(ctx, t) {
  L.sky(ctx, [[0, '#2a3a6a'], [0.45, '#e07a5a'], [0.7, '#ffc070'], [1, '#ffe0a0']]);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  L.glowCircle(ctx, 640, 520, 520, '#ffd080', 0.5);
  ctx.restore();
}
S.dawn_wide = (ctx, T) => {
  const t = T.lt;
  dawnSky(ctx, T.t);
  const sy = 560 - t * 14;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, 640, sy, 300, '#fff0c0', 0.6); ctx.restore();
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(640, sy, 70, 0, TAU); ctx.fill();
  L.cloudBand(ctx, 12, 300, 60, t, 8, '#a05a6a', 0.35);
  L.mountains(ctx, 6, 560, 140, '#6a3a4a', 1);
  L.mountains(ctx, 7, 620, 90, '#3a1e2e', 1);
  ctx.fillStyle = '#1a0e18';
  ctx.beginPath(); ctx.moveTo(-50, H + 50); ctx.lineTo(-50, 600); ctx.quadraticCurveTo(400, 560, 900, 600); ctx.lineTo(1330, 640); ctx.lineTo(1330, H + 50); ctx.closePath(); ctx.fill();
  figure(ctx, 'ren', { x: 420, y: 588, s: 1.3, pose: 'stand', rim: '#ffe0a0', fill: '#1a0e18', rimDir: [2, -1], sil: true }, tw(T.t));
  figure(ctx, 'suzu', { x: 500, y: 590, s: 1.1, pose: { ...POSES.kneel, sword: null }, rim: '#ffe0a0', fill: '#1a0e18', face: -1, sil: true }, tw(T.t));
  L.petals(ctx, T.t, { n: 30, size: 1.3, wind: 50, alpha: 0.9 });
  // oiseaux
  ctx.strokeStyle = '#2a1420'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) { const x = 800 + i * 40 + t * 30, y = 220 + i * 12 + Math.sin(T.t * 3 + i) * 4, f = Math.sin(T.t * 10 + i) * 5; ctx.beginPath(); ctx.moveTo(x - 8, y - f); ctx.quadraticCurveTo(x - 3, y - 2, x, y); ctx.quadraticCurveTo(x + 3, y - 2, x + 8, y - f); ctx.stroke(); }
};
function dawnBust(ctx, T, who, E, opt) {
  dawnSky(ctx, T.t);
  L.mountains(ctx, 6, 600, 140, '#6a3a4a', 1);
  bokeh(ctx, T.t, '#ffe0a0', 16, 9);
  const g = [{ type: 'h', x0: 0, x1: 1200, stops: [[0, 'rgba(255,200,120,0.25)'], [1, 'rgba(120,60,90,0.15)']] }];
  bust(ctx, who, E, tw(T.t), { x: opt.x, y: 330, s: (opt.s ?? 1.8) + T.lt * 0.012, rim: '#ffe6b0', rimDir: [-5, -3], flip: opt.flip, grade: g, yaw: opt.yaw, light: [0.5, -0.3, 0.8] });
  L.petals(ctx, T.t, { n: 14, size: 1.2, alpha: 0.8 });
}
S.suzu_dawn = (ctx, T) => dawnBust(ctx, T, 'suzu', { mouth: T.mouth('suzu'), mouthShape: 'smile', eyeOpen: 0.85 * blink(T.t), blush: 0.25, blood: 1 }, { x: 700, flip: true });
S.ren_dawn = (ctx, T) => dawnBust(ctx, T, 'ren', { mouth: T.mouth('ren'), mouthShape: 'smile', eyeOpen: 0.8 * blink(T.t + 2), angry: -0.3, blood: 1 }, { x: 580 });
S.suzu_blush = (ctx, T) => dawnBust(ctx, T, 'suzu', { mouth: T.mouth('suzu'), mouthShape: 'frown', eyeOpen: 1.05, blush: 1, sweat: 1, look: [0.7, 0.2], surprise: 0.5 }, { x: 740, s: 2.0, flip: true, yaw: lerp(0.4, -0.25, smooth(prog(T.lt, 0.3, 0.7))) });
S.ren_sunrise = (ctx, T) => {
  const t = T.lt;
  dawnSky(ctx, T.t);
  const sy = 470 - t * 6;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, 820, sy, 340, '#fff0c0', 0.7); ctx.restore();
  ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(820, sy, 80, 0, TAU); ctx.fill();
  L.mountains(ctx, 8, 590, 120, '#6a3a4a', 1);
  ctx.fillStyle = '#1a0e18'; ctx.fillRect(0, 610, W, 200);
  figure(ctx, 'ren', { x: 470, y: 640, s: 2.4, pose: 'stand', rim: '#ffe6b0', rimDir: [4, -2], rimBlur: 18, tint: 'rgba(110,50,70,0.30)', shade: ['#1a0e18', 0.5], E: { mouth: T.mouth('ren'), mouthShape: 'smile', angry: -0.2, eyeOpen: blink(T.t) * 0.85, blood: 1 }, yaw: 0.6, light: [0.6, -0.3, 0.7] }, tw(T.t));
  const sl = T.lineLocal('suzu', 0);
  const sa = sl != null ? clamp((t - sl + 0.8) / 0.6) : 0;
  if (sa > 0) figure(ctx, 'suzu', { x: lerp(-100, 300, easeOut(sa)), y: 640, s: 2.25, pose: sa < 1 ? walkPose(T.t * 7) : 'stand', rim: '#ffe6b0', rimDir: [4, -2], tint: 'rgba(110,50,70,0.30)', shade: ['#1a0e18', 0.5], E: { mouth: T.mouth('suzu'), mouthShape: 'smile', eyeOpen: blink(T.t, 2) }, yaw: 0.6, light: [0.6, -0.3, 0.7] }, tw(T.t));
  L.petals(ctx, T.t, { n: 30, size: 1.4, wind: 40 });
};

// ── Teaser
S.tease_castle = (ctx, T) => {
  const t = T.lt, z = 1 + t * 0.02;
  ctx.save(); ctx.translate(640, 400); ctx.scale(z, z); ctx.translate(-640, -400);
  L.sky(ctx, [[0, '#05000a'], [0.6, '#200a2a'], [1, '#4a0a20']]);
  L.stars(ctx, 51, 100, T.t, 0.6);
  // croissant rouge
  ctx.fillStyle = '#ff2a3a'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 40;
  ctx.beginPath(); ctx.arc(900, 170, 70, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#12020e'; ctx.beginPath(); ctx.arc(925, 155, 64, 0, TAU); ctx.fill();
  L.mountains(ctx, 52, 560, 260, '#0a0210', 0.8);
  // château (pagode)
  ctx.fillStyle = '#030005';
  const cx = 640, by = 380;
  for (let i = 0; i < 5; i++) {
    const w = 220 - i * 38, y = by - i * 52;
    ctx.fillRect(cx - w / 2 + 14, y - 40, w - 28, 42);
    ctx.beginPath(); ctx.moveTo(cx - w / 2 - 30, y - 30); ctx.quadraticCurveTo(cx - w / 2, y - 40, cx - w / 2 + 20, y - 58); ctx.lineTo(cx + w / 2 - 20, y - 58); ctx.quadraticCurveTo(cx + w / 2, y - 40, cx + w / 2 + 30, y - 30); ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(cx - 140, by, 280, 200);
  // fenêtres rouges
  const r = rng(53);
  for (let i = 0; i < 12; i++) { const a = 0.5 + 0.5 * Math.sin(T.t * 2 + i); ctx.fillStyle = `rgba(255,40,40,${0.6 * a})`; ctx.fillRect(cx - 100 + r() * 200, by - r() * 220, 8, 10); }
  ctx.restore();
  L.mist(ctx, T.t, { y: 560, h: 200, color: '#3a0a2a', alpha: 0.35, n: 12 });
};
S.tease_eyes = (ctx, T) => {
  const t = T.lt;
  L.fillAll(ctx, '#020003');
  const spots = [[300, 250, 0.6], [980, 200, 0.7], [180, 520, 0.5], [1100, 520, 0.55], [640, 300, 1.2], [520, 560, 0.45], [800, 580, 0.5]];
  spots.forEach(([x, y, s], i) => {
    const o = easeOut(prog(t, 0.3 + i * 0.35, 0.7 + i * 0.35));
    if (o <= 0) return;
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(x + side * 34 * s, y); ctx.scale(side * s * 1.6, s * 1.6);
      ctx.fillStyle = '#ff1a2a'; ctx.shadowColor = '#ff0000'; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.moveTo(-18, 2); ctx.quadraticCurveTo(0, -12 * o, 20, -4); ctx.quadraticCurveTo(2, 8 * o, -18, 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(1, -1, 1.6, 6 * o, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  });
};
S.endcard = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#05000a'], [1, '#2a0614']]);
  L.petals(ctx, T.t, { n: 40, size: 1.5, color: '#ff6a80', dark: '#a0102a', alpha: 0.8 });
  const a = prog(t, 0.2, 1);
  L.strokeText(ctx, '次回', 640, 200, { font: '60px NotoSerifJPBlack', fill: '#ff9aa6', sw: 6, alpha: a });
  L.strokeText(ctx, '第二話「鬼の城」', 640, 300, { font: '80px YujiBoku', fill: '#ffffff', sw: 10, glow: '#ff2a3a', glowBlur: 30, alpha: a });
  L.strokeText(ctx, 'Prochain épisode : « La Forteresse des démons »', 640, 360, { font: 'italic 30px NotoSansI', fill: '#ffffff', sw: 5, alpha: a });
  const b = prog(t, 2.2, 3);
  L.strokeText(ctx, 'つづく', 1080, 520, { font: '72px YujiBoku', fill: '#ffffff', sw: 8, glow: '#ff2a3a', alpha: b });
  L.strokeText(ctx, 'À suivre…', 1080, 570, { font: '30px Cinzel', fill: '#ff9aa6', sw: 4, alpha: b });
};
S.credits = (ctx, T) => {
  const t = T.lt;
  L.fillAll(ctx, '#000');
  L.petals(ctx, T.t, { n: 20, size: 1.2, color: '#ff6a80', dark: '#a0102a', alpha: 0.4 });
  const lines = [
    ['紅月の剣士', '52px YujiBoku', '#ffffff'],
    ['LES LAMES DE LA LUNE ROUGE — Épisode 1', '24px Cinzel', '#ff9aa6'],
    ['', '', ''],
    ['Histoire, animation, musique et montage', 'italic 22px NotoSansI', '#aaaaaa'],
    ['Claude — film entièrement généré par code', '26px NotoSansB', '#ffffff'],
    ['', '', ''],
    ['Voix japonaises (synthèse vocale)', 'italic 22px NotoSansI', '#aaaaaa'],
    ['Ren — VOICEVOX:玄野武宏', '24px NotoSansB', '#ffffff'],
    ['Suzu — VOICEVOX:中部つるぎ', '24px NotoSansB', '#ffffff'],
    ['Oborozuki — VOICEVOX:青山龍星', '24px NotoSansB', '#ffffff'],
    ['Narrateur — VOICEVOX:雀松朱司', '24px NotoSansB', '#ffffff'],
    ['Maître — VOICEVOX:ちび式じい', '24px NotoSansB', '#ffffff'],
    ['??? — VOICEVOX:離途', '24px NotoSansB', '#ffffff'],
    ['', '', ''],
    ['Sous-titres français', 'italic 22px NotoSansI', '#aaaaaa'],
    ['Merci d\'avoir regardé !', '30px Cinzel', '#ff9aa6'],
  ];
  const y0 = H + 20 - t * 95;
  lines.forEach(([s, f, c], i) => { if (s) L.strokeText(ctx, s, 640, y0 + i * 52, { font: f, fill: c, sw: 0 }); });
};

module.exports = S;

// ───────────────────────── DUEL (chorégraphie) ─────────────────────────
const D = require('./duel');
const GY = 640;
const contactsOf = T => [...T.sfxLocal('clash'), ...T.sfxLocal('clash_big')].sort((a, b) => a - b);
const DIR = { ren: 1, demon: -1 };
// construit les clés d'un échange de coups à partir des temps de choc (temps d'action)
function buildBeats(A, start, beats, s) {
  const K = { ren: [{ t: -5, pose: start.ren.pose, x: start.ren.x, y: GY }], demon: [{ t: -5, pose: start.demon.pose, x: start.demon.x, y: GY }] };
  const pos = { ren: start.ren.x, demon: start.demon.x };
  beats.forEach((b, i) => {
    const a = A[i]; if (a == null) return;
    const att = b.att, def = att === 'ren' ? 'demon' : 'ren';
    const fa = DIR[att], fd = DIR[def];
    // défenseur : se met en garde au dernier moment, puis est repoussé
    if (b.def) {
      const dx = pos[def] + (b.defStep || 0) * fd;
      K[def].push({ t: a - (b.defT ?? 0.13), pose: b.def, x: dx, y: GY, e: 'snap' });
      pos[def] = dx;
    }
    // attaquant : élan puis frappe
    const wx = pos[att] + (b.step ?? 30) * fa;
    K[att].push({ t: a - (b.windT ?? 0.28), pose: b.wind, x: wx, y: GY, e: 'io' });
    const hitSt = { P: POSES[b.hit], x: 0, y: GY, rot: 0 };
    let cx = wx + (b.lunge ?? 40) * fa;
    if (b.def) cx = D.alignX(hitSt, s, fa, { P: POSES[b.def], x: pos[def], y: GY, rot: 0 }, s, fd);
    K[att].push({ t: a, pose: b.hit, x: cx, y: GY, e: 'snap' });
    pos[att] = cx;
    // après le choc : recul / poussée
    const push = b.push ?? 22, rec = b.recoil ?? 10;
    K[att].push({ t: a + 0.17, pose: b.hit, x: cx - rec * fa, y: GY, e: 'out' }); pos[att] = cx - rec * fa;
    if (b.def) { K[def].push({ t: a + 0.17, pose: b.def, x: pos[def] - push * fd, y: GY, e: 'out' }); pos[def] -= push * fd; }
    if (b.after) for (const w of ['ren', 'demon']) if (b.after[w]) { const q = b.after[w]; K[w].push({ t: a + q.dt, pose: q.pose, x: pos[w] + (q.dx || 0) * DIR[w], y: GY, e: q.e || 'io' }); pos[w] += (q.dx || 0) * DIR[w]; }
  });
  return K;
}
const REN_F = (E) => ({ rim: BLUE, swordGlow: BLUE, swordA: 1.1, tint: TN.red, E: E || EX.fight, yaw: 0.6 });
const DEM_F = (E) => ({ rim: RED, swordA: 1.2, tint: TN.red, wind: 1.6, E: E || { angry: 0.8, mouthShape: 'grit', mouth: 0.3, eyeOpen: 0.9 }, yaw: 0.55 });

function duelBg(ctx, T, pan = 0, opt = {}) {
  rooftopScene(ctx, T.t, { moonX: 640 + pan * 0.15, moonY: opt.moonY ?? 250, moonR: opt.moonR ?? 230, pan });
  ctx.fillStyle = '#0a0105'; ctx.fillRect(-200, GY - 4, W + 400, 300);
  ctx.strokeStyle = 'rgba(255,90,60,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-200, GY - 4); ctx.lineTo(W + 200, GY - 4); ctx.stroke();
  // tuiles
  ctx.strokeStyle = 'rgba(255,80,60,0.12)'; ctx.lineWidth = 1.5;
  for (let i = -10; i < 30; i++) { const x = ((i * 70 + pan * 1.0) % 2100) - 200; ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x - 120, H + 60); ctx.stroke(); }
}
// poussière sous les pieds quand un combattant glisse
function dust(ctx, x, d, seed) {
  if (d < 0 || d > 0.6) return;
  const r = rng(seed), u = d / 0.6;
  for (let i = 0; i < 12; i++) { const a = -Math.PI * (0.1 + r() * 0.8), v = 60 + r() * 160; ctx.fillStyle = `rgba(90,60,70,${0.35 * (1 - u)})`; ctx.beginPath(); ctx.arc(x + Math.cos(a) * v * u, GY + Math.sin(a) * v * u * 0.5, 8 + 20 * u * r(), 0, TAU); ctx.fill(); }
}

S.demon_blade = (ctx, T) => {
  const t = T.lt, bm = T.markLocal('blade') ?? 2.0;
  rooftopScene(ctx, T.t, { moonX: 700, moonY: 280, moonR: 300 });
  const g = easeOut(prog(t, bm - 0.9, bm + 0.15));
  const P = lerpPose({ ...POSES.stretch, sword: { a: -0.4, len: 0 } }, { ...POSES.standDraw, sword: { a: 0.25, len: 124 } }, smooth(prog(t, bm - 1.2, bm - 0.6)));
  P.sword = { a: P.sword.a, len: 124 * g };
  const fx = 700, s = 2.5, face = -1;
  figure(ctx, 'demon', { x: fx, y: 700, s, pose: P, rim: '#ff4050', face, wind: 2, tint: TN.red, swordA: 1 + 1.5 * (1 - g), E: { mouthShape: 'smirk', mouth: T.mouth('demon'), eyeOpen: 0.75, angry: 0.4 }, yaw: 0.5 }, T.t);
  const Q = Ch.stretchPose(P, 1.1), hx = fx - Q.hF[0] * s, hy = 700 + Q.hF[1] * s;
  // fils qui convergent vers la main
  const r = rng(41), n = 46;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 1.6;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, R0 = 300 + r() * 700, st = bm - 1.4 + r() * 0.6, u = easeIn(prog(t, st, st + 0.7));
    if (u <= 0 || u >= 1) continue;
    const R = R0 * (1 - u), sx = hx + Math.cos(a) * R, sy = hy + Math.sin(a) * R * 0.7;
    ctx.strokeStyle = rgba('#ff3050', 0.85 * (1 - u * 0.3));
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + hx) / 2 + Math.sin(a * 3 + T.t * 4) * 60, (sy + hy) / 2 + Math.cos(a * 2) * 60, hx, hy); ctx.stroke();
  }
  ctx.restore();
  const fl = prog(t, bm, bm + 0.4);
  if (fl > 0 && fl < 1) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, hx - 60, hy + 10, 260 * (1 - fl), '#ff2040', 0.9 * (1 - fl)); ctx.restore(); }
  L.embers(ctx, T.t, { n: 30, color: '#ff3050', speed: 80 });
};

S.duel_charge = (ctx, T) => {
  const t = T.lt, C = contactsOf(T), A = D.actionTimes(C), a = A[0] ?? 0.85, s = 1.8;
  const dK = [{ t: 0, pose: 'run', x: 1380, y: GY }, { t: a - 0.3, pose: 'run', x: 900, y: GY, e: 'lin' }, { t: a - 0.14, pose: 'windup', x: 860, y: GY, e: 'io', short: true }, { t: a, pose: 'cut', x: 820, y: GY, e: 'snap' }, { t: a + 0.3, pose: 'cut', x: 860, y: GY, e: 'out' }];
  const hit = D.alignX({ P: POSES.slash, x: 0, y: GY, rot: 0 }, s, 1, { P: POSES.cut, x: 820, y: GY, rot: 0 }, s, -1);
  const rK = [{ t: 0, pose: 'run', x: -120, y: GY }, { t: a - 0.3, pose: 'run', x: hit - 140, y: GY, e: 'lin' }, { t: a - 0.14, pose: 'windup', x: hit - 60, y: GY, e: 'io', short: true }, { t: a, pose: 'slash', x: hit, y: GY, e: 'snap' }, { t: a + 0.3, pose: 'slash', x: hit - 40, y: GY, e: 'out' }];
  const ta = D.makeWarp(C)(t);
  const zz = 1 + 0.12 * Math.exp(-Math.max(0, t - (C[0] ?? 9)) * 4) * (t > (C[0] ?? 9) ? 1 : 0);
  cam(ctx, 640, 420, zz, () => {
    duelBg(ctx, T, -ta * 60);
    if (ta < a) L.speedLines(ctx, T.t, { mode: 'h', n: 70, alpha: 0.35 });
    D.drawDuel(ctx, T, { contacts: C, big: [1.8], fighters: { ren: { keys: rK, s, face: 1, opt: REN_F(), trailColor: BLUE }, demon: { keys: dK, s, face: -1, opt: DEM_F(), trailColor: RED } } });
    dust(ctx, hit - 40, t - (C[0] ?? 9), 5); dust(ctx, 850, t - (C[0] ?? 9), 6);
  });
};

S.duel_exchange = (ctx, T) => {
  const t = T.lt, C = contactsOf(T), A = D.actionTimes(C), s = 1.75;
  const beats = [
    { att: 'ren', wind: 'high', hit: 'cut', def: 'parry', windT: 0.3, step: 40 },
    { att: 'demon', wind: 'lowready', hit: 'sweep', def: 'parryLow', windT: 0.28, step: 30, push: 26 },
    { att: 'ren', wind: 'lowready', hit: 'rise', def: 'guard', windT: 0.26, step: 20 },
    { att: 'demon', wind: 'windup', hit: 'thrust', def: 'dodge', windT: 0.26, step: 40, push: 30 },
    { att: 'ren', wind: 'windup', hit: 'lock', def: 'lock', windT: 0.3, step: 30, push: 8, recoil: 0, defT: 0.2 },
  ];
  const K = buildBeats(A, { ren: { pose: 'guard', x: 420 }, demon: { pose: 'guard', x: 860 } }, beats, s);
  const ta = D.makeWarp(C)(t);
  const rs = D.sample(K.ren, ta), ds = D.sample(K.demon, ta), mid = (rs.x + ds.x) / 2;
  const pan = 640 - mid;
  let zz = 1;
  for (const c of C) if (t > c) zz += 0.06 * Math.exp(-(t - c) * 6);
  ctx.save(); ctx.translate(pan, 0);
  cam(ctx, mid, 500, zz * 1.18, () => {
    duelBg(ctx, T, -pan * 1.5);
    D.drawDuel(ctx, T, { contacts: C, big: [1, 1, 1, 1, 1.6], fighters: { ren: { keys: K.ren, s, face: 1, opt: REN_F(), trailColor: BLUE }, demon: { keys: K.demon, s, face: -1, opt: DEM_F(), trailColor: RED } } });
    C.forEach((c, i) => dust(ctx, (i % 2 ? rs.x : ds.x), t - c, 20 + i));
  });
  ctx.restore();
};

S.duel_lock = (ctx, T) => {
  const t = T.lt;
  L.sky(ctx, [[0, '#07020a'], [1, '#3a0616']]);
  L.speedLines(ctx, T.t, { cx: 640, cy: 330, n: 90, color: '#ff9080', alpha: 0.25, inner: 260 });
  const push = Math.sin(T.t * 3.1) * 10 + Math.sin(T.t * 17) * 2.5;
  bust(ctx, 'ren', { mouth: T.mouth('ren'), mouthShape: 'grit', angry: 1, eyeOpen: 0.9, glowIris: 0.3, blood: 1 }, tw(T.t), { x: 300 + push, y: 360, s: 1.9, rim: BLUE, rimDir: [5, -3], yaw: 0.42, rot: 0.04 });
  bust(ctx, 'demon', { mouth: T.mouth('demon'), mouthShape: T.mouth('demon') > 0.05 ? 'smirk' : 'grit', angry: 0.5, eyeOpen: 0.8 }, tw(T.t), { x: 980 + push, y: 360, s: 1.9, rim: RED, rimDir: [-5, -3], flip: true, yaw: 0.42, rot: -0.04 });
  // lames croisées
  const cx = 640 + push, cy = 330;
  blade(ctx, cx - 330, cy + 290, -0.72, 560, { color: '#dff4ff', glow: BLUE, glowA: 1.4, width: 14, line: '#0b0f1e', lw: 3 });
  Ch.threadBlade(ctx, cx + 330, cy + 290, -Math.PI + 0.72, 560, T.t, 3, 1.4);
  // étincelles de frottement
  const k = Math.floor(T.t * 12);
  for (let i = 0; i < 3; i++) L.sparks(ctx, cx + 4, cy + 4, ((T.t * 2.4 + i / 3) % 1) * 0.45, { n: 14, speed: 700, life: 0.45, seed: k * 3 + i });
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; L.glowCircle(ctx, cx, cy, 90 + 20 * Math.sin(T.t * 30), '#ffd27a', 0.8); ctx.restore();
};

S.duel_break = (ctx, T) => {
  const t = T.lt, s = 1.75;
  const sw = T.sfxLocal('swing_big')[0] ?? 0.25;
  const rK = [{ t: 0, pose: 'lock', x: 470, y: GY }, { t: sw - 0.05, pose: 'dodge', x: 440, y: GY, e: 'snap' }, { t: sw + 0.25, pose: 'leap', x: 320, y: GY - 120, rot: -0.3, e: 'out' }, { t: sw + 0.55, pose: 'leap', x: 230, y: GY - 80, rot: -0.15, e: 'in' }, { t: sw + 0.8, pose: 'kneel', x: 200, y: GY, e: 'in' }, { t: sw + 1.2, pose: 'guard', x: 210, y: GY, e: 'io' }];
  const dK = [{ t: 0, pose: 'lock', x: 800, y: GY }, { t: sw - 0.15, pose: 'lowready', x: 760, y: GY, e: 'io' }, { t: sw + 0.12, pose: 'sweep', x: 620, y: GY, e: 'snap' }, { t: sw + 0.5, pose: 'sweep', x: 600, y: GY, e: 'out' }, { t: sw + 1.1, pose: 'standDraw', x: 640, y: GY, e: 'io' }];
  duelBg(ctx, T, 0);
  D.drawDuel(ctx, T, { contacts: [], fighters: { demon: { keys: dK, s, face: -1, opt: DEM_F({ angry: 0.9, mouthShape: 'shout', mouth: 0.5, eyeOpen: 1 }), trailColor: RED, trailW: 10 }, ren: { keys: rK, s, face: 1, opt: REN_F(), trailColor: BLUE } } });
  // onde rouge qui tranche le toit
  // croissant rouge qui file au ras du toit
  const q = prog(t, sw + 0.12, sw + 0.7);
  if (q > 0 && q < 1) {
    const x = lerp(560, -260, easeOut(q)), y = GY - 70, al = 1 - q * 0.7;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y);
    for (const [k, c, a] of [[1.25, '#ff2040', 0.35 * al], [1, '#ff4060', 0.8 * al], [0.7, '#ffe0e6', 0.95 * al]]) {
      ctx.fillStyle = rgba(c, a); ctx.shadowColor = '#ff2040'; ctx.shadowBlur = 40;
      ctx.beginPath(); ctx.moveTo(30 * k, -140 * k); ctx.quadraticCurveTo(-90 * k, 0, 30 * k, 140 * k); ctx.quadraticCurveTo(-40 * k, 0, 30 * k, -140 * k); ctx.fill();
    }
    ctx.restore();
    L.speedLines(ctx, T.t, { mode: 'h', n: 30, alpha: 0.25 * al, color: '#ff8090' });
  }
  const cut = prog(t, sw + 0.2, sw + 0.5);
  if (cut > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = rgba('#ff6070', 0.9 * (1 - prog(t, sw + 0.6, sw + 1.3))); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(780, GY + 6); ctx.lineTo(lerp(780, 160, cut), GY + 30); ctx.stroke(); ctx.restore(); }
  dust(ctx, 200, t - (sw + 0.8), 33);
};

S.final_clash = (ctx, T) => {
  const t = T.lt, C = contactsOf(T), c = C[0] ?? 0.3, a = c, s = 2.0;
  L.fillAll(ctx, '#03030c');
  L.speedLines(ctx, T.t, { mode: 'h', n: 140, alpha: 0.6, color: '#bfe6ff' });
  const dK = [{ t: 0, pose: 'parry', x: 840, y: GY }, { t: a, pose: 'parry', x: 840, y: GY }, { t: a + 0.25, pose: 'hit', x: 900, y: GY, e: 'snap' }];
  const hit = D.alignX({ P: POSES.slash, x: 0, y: GY, rot: 0 }, s, 1, { P: POSES.parry, x: 840, y: GY, rot: 0 }, s, -1);
  const rK = [{ t: 0, pose: 'windup', x: hit - 400, y: GY }, { t: a - 0.06, pose: 'windup', x: hit - 60, y: GY, e: 'in' }, { t: a, pose: 'slash', x: hit, y: GY, e: 'snap' }, { t: a + 0.3, pose: 'follow', x: hit + 420, y: GY, e: 'out' }];
  const shards = t > c + D.HS;
  const dk = shards ? dK.map(k => ({ ...k, pose: { ...POSES[k.pose], sword: { a: POSES[k.pose].sword?.a ?? -1.3, len: 34 } } })) : dK;
  L.fire(ctx, D.sample(rK, D.makeWarp(C)(t)).x - 160, GY - 140, 360, 240, T.t, { n: 50, seed: 4, size: 1.6 });
  D.drawDuel(ctx, T, { contacts: C, big: [2.4], sparkColor: ['#9fd8ff'], fighters: { demon: { keys: dk, s, face: -1, opt: DEM_F({ eyeOpen: 1.15, pupil: 0.5, mouthShape: 'shout', mouth: 0.7, angry: 0.9 }), trail: false }, ren: { keys: rK, s, face: 1, opt: { ...REN_F(), swordA: 2 }, trailColor: BLUE, trailW: 12 } } });
  // éclats de la lame de fils
  if (shards) {
    const d = t - c - D.HS, r = rng(61), cp = [840 - 30 * s - 40, GY - 166 * s - 40];
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const ang = -Math.PI * (0.1 + r() * 0.9) + 0.3, v = 300 + r() * 700, x = cp[0] + Math.cos(ang) * v * d + 200 * d, y = cp[1] + Math.sin(ang) * v * d + 600 * d * d;
      ctx.fillStyle = rgba(i % 3 ? '#ff3050' : '#ffd0d8', clamp(1 - d / 0.9));
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * TAU + d * 12); ctx.beginPath(); ctx.moveTo(0, -12 - r() * 14); ctx.lineTo(4, 0); ctx.lineTo(0, 10); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
};
