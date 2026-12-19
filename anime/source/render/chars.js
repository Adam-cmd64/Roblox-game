// Personnages : bustes (gros plans), yeux, silhouettes en pied, sabres.
'use strict';
const { createCanvas } = require('@napi-rs/canvas');
const L = require('./lib');
const { TAU, rgba, lerp, clamp, mix, rng } = L;

const CHARS = {
  ren: {
    skin: '#f3d6c1', skinSh: '#d6a48e', blush: '#ff8f8f',
    hair: '#161b30', hairSh: '#0a0d18', hairHi: '#4a64b0', tip: '#2f7bff',
    eye: '#46b4ff', eyeDark: '#0b2a6b', eyeGlow: '#9fe2ff', sclera: '#fbfbff', lash: '#0d1020', brow: '#121527',
    kimono: '#14141c', collar: '#e9e9f0', haori: '#1c2848', haoriSh: '#111a33', pattern: '#2f7bff', cord: '#c8a24a',
    style: 'spiky', browBase: 0.35,
  },
  suzu: {
    skin: '#f7dfcf', skinSh: '#dcae99', blush: '#ff7fa0',
    hair: '#2c1a40', hairSh: '#180d26', hairHi: '#8c6cc0', tip: '#2c1a40',
    eye: '#ff5fa8', eyeDark: '#5e0c36', eyeGlow: '#ffc0dc', sclera: '#fffafd', lash: '#1a0d1e', brow: '#24142e',
    kimono: '#3a2052', collar: '#ffffff', haori: '#f1edf3', haoriSh: '#cfc6d8', pattern: '#ff8fbd', cord: '#d0204a',
    style: 'long', browBase: 0.1, female: true,
  },
  demon: {
    skin: '#ece2ea', skinSh: '#b6a0bd', blush: '#c86a8a',
    hair: '#eeeaf6', hairSh: '#a596c6', hairHi: '#ffffff', tip: '#d8cdf0',
    eye: '#ff2a3a', eyeDark: '#5a0010', eyeGlow: '#ff8a8a', sclera: '#1c0710', lash: '#14060c', brow: '#c8bedc',
    kimono: '#121016', collar: '#d6cee0', haori: '#17121c', haoriSh: '#0c0910', pattern: '#c4122e', cord: '#c4122e',
    style: 'demon', browBase: 0.2, slit: true,
  },
  master: { style: 'master' },
  kid: { style: 'spiky' },
};

// ───────────────────────── Œil ─────────────────────────
// side : +1 œil droit (écran), -1 œil gauche. Coordonnées locales, x vers l'extérieur.
function drawEye(ctx, cx, cy, side, C, E, s = 1) {
  const open = E.eyeOpen ?? 1, angry = E.angry ?? 0, pup = E.pupil ?? 1, look = E.look ?? [0, 0];
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(side * s, s);
  const lx = look[0] * side, ly = look[1];
  const up = -17 * open, inner = -16 * open + angry * 9 - (E.sad ?? 0) * 5;
  const lidPath = () => {
    ctx.beginPath();
    ctx.moveTo(-23, 4);
    ctx.bezierCurveTo(-17, inner, 12, up - 3, 27, -3 + angry * 1);
    ctx.bezierCurveTo(24, 9, -6, 15 + (1 - open) * -6, -21, 9);
    ctx.closePath();
  };
  if (open > 0.08) {
    // blanc de l'œil
    lidPath(); ctx.fillStyle = C.sclera; ctx.fill();
    ctx.save(); lidPath(); ctx.clip();
    // iris
    const ir = 12.5 * (E.irisScale ?? 1), ix = 2 + lx * 6, iy = 2 + ly * 4;
    const g = ctx.createLinearGradient(0, iy - 16, 0, iy + 16);
    g.addColorStop(0, C.eyeDark); g.addColorStop(0.45, C.eye); g.addColorStop(1, C.eyeGlow);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(ix, iy, ir, ir * 1.25, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(C.eyeDark, 0.9); ctx.lineWidth = 1.6;
    ctx.stroke();
    // stries
    ctx.strokeStyle = rgba(C.eyeGlow, 0.35); ctx.lineWidth = 0.7;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU;
      ctx.beginPath(); ctx.moveTo(ix + Math.cos(a) * ir * .45, iy + Math.sin(a) * ir * .55);
      ctx.lineTo(ix + Math.cos(a) * ir * .9, iy + Math.sin(a) * ir * 1.12); ctx.stroke();
    }
    if (E.glowIris) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      L.glowCircle(ctx, ix, iy, ir * 1.6, C.eyeGlow, 0.6 * E.glowIris);
      ctx.restore();
    }
    // pupille
    ctx.fillStyle = '#05040a';
    if (C.slit) {
      ctx.beginPath(); ctx.ellipse(ix, iy, 2.2 * pup, ir * 1.05, 0, 0, TAU); ctx.fill();
      // croissant de lune dans l'iris
      ctx.strokeStyle = 'rgba(255,215,120,0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ix, iy, ir * 0.62, -Math.PI * 0.85, -Math.PI * 0.15); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(ix, iy + 1, 5.2 * pup, 7 * pup, 0, 0, TAU); ctx.fill();
    }
    // ombre de la paupière
    const sh = ctx.createLinearGradient(0, -18, 0, 2);
    sh.addColorStop(0, 'rgba(20,10,40,0.55)'); sh.addColorStop(1, 'rgba(20,10,40,0)');
    ctx.fillStyle = sh; ctx.fillRect(-30, -24, 60, 26);
    // reflets
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    const hx = side > 0 ? -5 : 7;
    ctx.beginPath(); ctx.ellipse(ix + hx, iy - 6, 3.8 * Math.min(1.2, pup + .2), 4.6 * Math.min(1.2, pup + .2), 0.4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(ix - hx * 0.8, iy + 7, 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // cils supérieurs (trait épais)
  ctx.strokeStyle = C.lash; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = open > 0.08 ? 4.2 : 3.2;
  ctx.beginPath();
  if (open > 0.08) {
    ctx.moveTo(-23, 4);
    ctx.bezierCurveTo(-17, inner, 12, up - 3, 27, -3 + angry);
  } else { // œil fermé
    ctx.moveTo(-22, 3); ctx.quadraticCurveTo(2, 10, 26, 0);
  }
  ctx.stroke();
  // pointe extérieure
  ctx.fillStyle = C.lash;
  ctx.beginPath();
  ctx.moveTo(18, -6 + (open > .08 ? up * 0.15 : 4)); ctx.lineTo(33, -9 + angry * 2); ctx.lineTo(26, 1); ctx.closePath(); ctx.fill();
  if (C.female) {
    ctx.beginPath(); ctx.moveTo(24, -3); ctx.lineTo(34, -2); ctx.lineTo(26, 2); ctx.closePath(); ctx.fill();
  }
  // cil inférieur
  if (open > 0.08) {
    ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(C.lash, 0.7);
    ctx.beginPath(); ctx.moveTo(4, 13); ctx.quadraticCurveTo(16, 11, 24, 5); ctx.stroke();
    // pli de paupière
    ctx.lineWidth = 1.1; ctx.strokeStyle = rgba(C.lash, 0.35);
    ctx.beginPath(); ctx.moveTo(-8, up - 7 + angry * 4); ctx.quadraticCurveTo(10, up - 10, 24, -10 + angry * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawBrow(ctx, cx, cy, side, C, E) {
  const a = (E.angry ?? 0) + C.browBase, sad = E.sad ?? 0, sup = E.surprise ?? 0;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(side, 1);
  const yi = -32 + a * 9 - sad * 7 - sup * 8, yo = -38 - a * 2 + sad * 4 - sup * 8;
  ctx.fillStyle = C.brow;
  ctx.beginPath();
  ctx.moveTo(-20, yi - 2.5);
  ctx.quadraticCurveTo(4, yo - 6, 28, yo + 1);
  ctx.quadraticCurveTo(4, yo - 1, -19, yi + 3.2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMouth(ctx, C, E, who) {
  const open = clamp(E.mouth ?? 0), shape = E.mouthShape || 'neutral';
  const y = 72;
  ctx.save();
  ctx.lineCap = 'round';
  if (open < 0.06) {
    ctx.strokeStyle = mix(C.skinSh, '#40202a', 0.55); ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (shape === 'smile') { ctx.moveTo(-11, y - 2); ctx.quadraticCurveTo(0, y + 4, 11, y - 2); }
    else if (shape === 'smirk') { ctx.moveTo(-10, y + 1); ctx.quadraticCurveTo(3, y + 2, 13, y - 5); }
    else if (shape === 'frown') { ctx.moveTo(-10, y + 2); ctx.quadraticCurveTo(0, y - 2, 10, y + 2); }
    else if (shape === 'grit') { ctx.moveTo(-14, y); ctx.lineTo(14, y); }
    else { ctx.moveTo(-8, y); ctx.quadraticCurveTo(0, y + 1.5, 8, y); }
    ctx.stroke();
    if (shape === 'grit') {
      ctx.fillStyle = '#fff'; ctx.fillRect(-13, y - 3, 26, 6);
      ctx.strokeStyle = '#4a2a30'; ctx.lineWidth = 1.4; ctx.strokeRect(-13, y - 3, 26, 6);
      ctx.beginPath(); ctx.moveTo(-13, y); ctx.lineTo(13, y); ctx.stroke();
    }
    if (who === 'demon' && shape === 'smirk') { // croc
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(6, y - 2); ctx.lineTo(10, y - 2); ctx.lineTo(8, y + 5); ctx.closePath(); ctx.fill();
    }
  } else {
    const wide = (shape === 'shout' || shape === 'grit') ? 1.35 : 1;
    const w = (8 + open * 6) * wide, h = 4 + open * 15 * (shape === 'shout' ? 1.3 : 1);
    const skew = shape === 'smirk' ? 4 : 0;
    ctx.fillStyle = '#3a0d16';
    ctx.beginPath();
    ctx.moveTo(-w, y - 1 + (shape === 'smile' ? -2 : 0));
    ctx.quadraticCurveTo(0 + skew, y - 3 - (shape === 'shout' ? 2 : 0), w, y - 1 - skew * .5);
    ctx.quadraticCurveTo(w * 0.6, y + h, 0, y + h);
    ctx.quadraticCurveTo(-w * 0.6, y + h, -w, y - 1);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#d4606e'; // langue
    ctx.beginPath(); ctx.ellipse(0, y + h + 2, w * 0.7, h * 0.45, 0, 0, TAU); ctx.fill();
    if (shape === 'shout' || shape === 'grit' || who === 'demon') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-w, y - 4, w * 2, 4 + h * 0.12);
      if (who === 'demon') {
        ctx.beginPath(); ctx.moveTo(-w * 0.75, y - 1); ctx.lineTo(-w * 0.55, y + 7); ctx.lineTo(-w * 0.38, y - 1); ctx.fill();
        ctx.beginPath(); ctx.moveTo(w * 0.75, y - 1); ctx.lineTo(w * 0.55, y + 7); ctx.lineTo(w * 0.38, y - 1); ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.restore();
}

// ───────────────────────── Cheveux ─────────────────────────
function lock(ctx, rx, ry, tx, ty, w, bend = 0) {
  // mèche : base (rx,ry), pointe (tx,ty), largeur w
  const dx = tx - rx, dy = ty - ry, L2 = Math.hypot(dx, dy) || 1;
  const nx = -dy / L2, ny = dx / L2;
  const mx = (rx + tx) / 2 + nx * bend, my = (ry + ty) / 2 + ny * bend;
  ctx.moveTo(rx - nx * w / 2, ry - ny * w / 2);
  ctx.quadraticCurveTo(mx - nx * w * .35, my - ny * w * .35, tx, ty);
  ctx.quadraticCurveTo(mx + nx * w * .35, my + ny * w * .35, rx + nx * w / 2, ry + ny * w / 2);
}

function hairLocks(C, who, t, wind) {
  // renvoie {back:[...], front:[...], side:[...]} ; chaque mèche [rx,ry,tx,ty,w,bend]
  const sw = (i, a = 1) => Math.sin(t * 2.2 + i * 1.7) * 4 * wind * a;
  if (C.style === 'spiky') {
    const back = [];
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (1.02 + i / 12 * 0.96);
      const R = 150 + (i % 2) * 28;
      back.push([Math.cos(a) * 60, -60 + Math.sin(a) * 60, Math.cos(a) * R + sw(i), -55 + Math.sin(a) * R * 0.95, 70, (i % 2 ? 12 : -12)]);
    }
    back.push([-60, -20, -112 + sw(20), 70, 60, 10], [60, -20, 112 + sw(21), 70, 60, -10]);
    back.push([-50, 0, -96 + sw(22), 110, 50, 8], [50, 0, 96 + sw(23), 110, 50, -8]);
    const front = [
      [-72, -100, -84 + sw(1), 34, 34, 8],
      [-58, -118, -60 + sw(2), -6, 40, 6],
      [-36, -126, -34 + sw(3), -20, 40, 4],
      [-14, -130, -6 + sw(4), 14, 34, -6],
      [10, -130, 20 + sw(5), -22, 40, -6],
      [34, -124, 46 + sw(6), -4, 40, -6],
      [58, -112, 70 + sw(7), -18, 38, -6],
      [72, -96, 86 + sw(8), 36, 34, -8],
    ];
    return { back, front };
  }
  if (C.style === 'long') {
    const back = [];
    for (let i = 0; i < 9; i++) {
      const x = -110 + i * 27.5;
      back.push([x * 0.7, -40, x * 1.25 + sw(i, 1.5), 330 + (i % 2) * 20, 80, (i - 4) * 3]);
    }
    const front = [
      [-70, -100, -86 + sw(1), 130, 30, 10],
      [-60, -110, -66 + sw(2), 60, 30, 6],
      [-46, -124, -42 + sw(3), -22, 46, 4],
      [-20, -132, -16 + sw(4), -14, 46, 0],
      [6, -132, 10 + sw(5), -16, 46, -2],
      [32, -126, 38 + sw(6), -20, 46, -4],
      [60, -110, 66 + sw(7), 60, 30, -6],
      [70, -100, 86 + sw(8), 130, 30, -10],
    ];
    return { back, front };
  }
  // démon : longs cheveux blancs en bataille
  const back = [];
  for (let i = 0; i < 15; i++) {
    const x = -150 + i * 21.5;
    back.push([x * 0.55, -50, x * 1.35 + sw(i, 2.5), 360 + (i % 3) * 30, 70, (i - 7) * 4 + sw(i + 3, 2)]);
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + i / 6 * 0.84);
    back.push([Math.cos(a) * 50, -60 + Math.sin(a) * 50, Math.cos(a) * 160 + sw(i, 2), -50 + Math.sin(a) * 140, 60, 14]);
  }
  const front = [
    [-74, -96, -96 + sw(1, 2), 150, 26, 14],
    [-66, -110, -84 + sw(2, 2), 60, 28, 10],
    [-46, -126, -58 + sw(3, 2), -26, 34, 6],
    [-22, -132, -12 + sw(4, 2), 14, 26, -4],
    [4, -134, 20 + sw(5, 2), -30, 34, -6],
    [30, -128, 56 + sw(6, 2), -24, 32, -8],
    [64, -110, 84 + sw(7, 2), 60, 28, -10],
    [74, -96, 98 + sw(8, 2), 150, 26, -14],
  ];
  return { back, front };
}

function drawLocks(ctx, locks, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const l of locks) lock(ctx, ...l);
  ctx.fill();
}

// ───────────────────────── Visage ─────────────────────────
function facePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-76, -80);
  ctx.bezierCurveTo(-80, -20, -78, 20, -66, 48);
  ctx.bezierCurveTo(-52, 80, -24, 100, 0, 108);
  ctx.bezierCurveTo(24, 100, 52, 80, 66, 48);
  ctx.bezierCurveTo(78, 20, 80, -20, 76, -80);
  ctx.quadraticCurveTo(0, -150, -76, -80);
  ctx.closePath();
}

function drawBody(ctx, C, who, t, wind) {
  // cou
  ctx.fillStyle = C.skin;
  ctx.beginPath();
  ctx.moveTo(-26, 60); ctx.lineTo(-30, 175); ctx.lineTo(30, 175); ctx.lineTo(26, 60); ctx.closePath(); ctx.fill();
  ctx.fillStyle = rgba(C.skinSh, 0.9);
  ctx.beginPath(); ctx.moveTo(-28, 80); ctx.quadraticCurveTo(0, 140, 28, 80); ctx.lineTo(30, 175); ctx.lineTo(-30, 175); ctx.closePath(); ctx.fill();
  // kimono
  ctx.fillStyle = C.kimono;
  ctx.beginPath();
  ctx.moveTo(-40, 150); ctx.quadraticCurveTo(-150, 165, -235, 230); ctx.lineTo(-300, 700); ctx.lineTo(300, 700);
  ctx.lineTo(235, 230); ctx.quadraticCurveTo(150, 165, 40, 150); ctx.closePath(); ctx.fill();
  // col blanc croisé
  ctx.fillStyle = C.collar;
  ctx.beginPath(); ctx.moveTo(-42, 148); ctx.lineTo(-22, 148); ctx.lineTo(24, 300); ctx.lineTo(4, 300); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(42, 148); ctx.lineTo(22, 148); ctx.lineTo(-8, 250); ctx.lineTo(-24, 240); ctx.closePath(); ctx.fill();
  // haori
  const flap = Math.sin(t * 2.5) * 6 * wind;
  ctx.fillStyle = C.haori;
  ctx.beginPath();
  ctx.moveTo(-70, 160); ctx.quadraticCurveTo(-170, 170, -250 - flap, 240); ctx.lineTo(-330 - flap, 700); ctx.lineTo(-120, 700);
  ctx.lineTo(-62, 240); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(70, 160); ctx.quadraticCurveTo(170, 170, 250 + flap, 240); ctx.lineTo(330 + flap, 700); ctx.lineTo(120, 700);
  ctx.lineTo(62, 240); ctx.closePath(); ctx.fill();
  // revers du haori
  ctx.strokeStyle = C.haoriSh; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(-64, 164); ctx.lineTo(-100, 700); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(64, 164); ctx.lineTo(100, 700); ctx.stroke();
  // ombre des épaules
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.moveTo(-250, 250); ctx.quadraticCurveTo(-150, 230, -120, 700); ctx.lineTo(-330, 700); ctx.closePath(); ctx.fill();
  // motifs
  if (who === 'ren') { // flammes bleues sur l'ourlet
    ctx.fillStyle = rgba(C.pattern, 0.9);
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.scale(sx, 1);
      for (let i = 0; i < 4; i++) {
        const x0 = 120 + i * 50, y0 = 470 + (i % 2) * 20;
        ctx.beginPath(); ctx.moveTo(x0 - 26, 700);
        ctx.quadraticCurveTo(x0 - 30, y0 + 40, x0 + 4, y0); ctx.quadraticCurveTo(x0 - 6, y0 + 50, x0 + 26, 700); ctx.fill();
      }
      ctx.restore();
    }
  } else if (who === 'suzu') { // pétales roses
    const r = rng(77);
    for (let i = 0; i < 14; i++) {
      const sx = r() < .5 ? -1 : 1;
      L.petal(ctx, sx * (120 + r() * 170), 270 + r() * 330, 2.4, r() * TAU, 0.9, '#ffc2dc', '#f27aab');
    }
  } else if (who === 'demon') { // lys araignée rouges
    const r = rng(78);
    ctx.strokeStyle = rgba(C.pattern, 0.9); ctx.lineWidth = 2.5;
    for (let i = 0; i < 5; i++) {
      const sx = i % 2 ? -1 : 1, x = sx * (130 + r() * 120), y = 330 + r() * 260;
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.42;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 20, x + Math.cos(a) * 46, y + Math.sin(a) * 42 - 10);
        ctx.stroke();
      }
    }
  }
  // cordon du haori
  ctx.strokeStyle = C.cord; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-60, 330); ctx.quadraticCurveTo(0, 350, 60, 330); ctx.stroke();
  ctx.fillStyle = C.cord; ctx.beginPath(); ctx.arc(0, 346, 7, 0, TAU); ctx.fill();
}

function drawHorns(ctx, C) {
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s, 1);
    const g = ctx.createLinearGradient(30, -120, 60, -200);
    g.addColorStop(0, '#2a0a12'); g.addColorStop(1, '#c4122e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(26, -112); ctx.quadraticCurveTo(40, -170, 74, -200); ctx.quadraticCurveTo(52, -160, 48, -108); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawKanzashi(ctx) { // ornement de cheveux sakura
  ctx.save(); ctx.translate(-70, -96);
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -30); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - Math.PI / 2;
    ctx.fillStyle = i % 2 ? '#ff9cc4' : '#ffb8d6';
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * 9, Math.sin(a) * 9, 8, 5, a, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d0204a';
  ctx.fillRect(12, 4, 5, 34); ctx.fillRect(20, 4, 5, 26);
  ctx.restore();
}

// Dessine le buste brut (origine = entre les yeux)
function bustRaw(ctx, who, E, t) {
  const C = CHARS[who];
  const wind = E.wind ?? 1;
  const locks = hairLocks(C, who, t, wind);
  // queue de cheval (Suzu)
  if (who === 'suzu') {
    const sw = Math.sin(t * 2) * 10 * wind;
    ctx.fillStyle = C.hairSh;
    ctx.beginPath(); lock(ctx, 40, -150, 150 + sw, 40, 70, -40); ctx.fill();
    ctx.fillStyle = C.hair;
    ctx.beginPath(); lock(ctx, 40, -150, 130 + sw, 0, 50, -30); ctx.fill();
  }
  drawLocks(ctx, locks.back, C.hairSh);
  ctx.save(); ctx.scale(0.92, 0.95); drawLocks(ctx, locks.back, C.hair); ctx.restore();
  drawBody(ctx, C, who, t, wind);
  // visage
  facePath(ctx); ctx.fillStyle = C.skin; ctx.fill();
  // ombre latérale cel
  ctx.save(); facePath(ctx); ctx.clip();
  ctx.fillStyle = rgba(C.skinSh, 0.55);
  ctx.beginPath(); ctx.moveTo(40, -120); ctx.bezierCurveTo(70, -20, 76, 40, 30, 120); ctx.lineTo(120, 120); ctx.lineTo(120, -120); ctx.closePath(); ctx.fill();
  // ombre des cheveux sur le front
  ctx.fillStyle = rgba(C.skinSh, 0.8);
  ctx.save(); ctx.translate(4, 16); drawLocks(ctx, locks.front, rgba(C.skinSh, 0.75)); ctx.restore();
  ctx.fillRect(-90, -160, 180, 60);
  // rougeur
  if (E.blush) {
    ctx.fillStyle = rgba(C.blush, 0.45 * E.blush);
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 46, 34, 18, 8, 0, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = rgba('#e05a6a', 0.6 * E.blush); ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(s * (38 + k * 7), 30); ctx.lineTo(s * (34 + k * 7), 38); ctx.stroke(); }
  }
  ctx.restore();
  // marques du démon
  if (who === 'demon') {
    ctx.fillStyle = rgba('#b0102a', 0.9);
    for (const s of [-1, 1]) {
      ctx.save(); ctx.scale(s, 1);
      ctx.beginPath(); ctx.moveTo(30, 16); ctx.lineTo(37, 16); ctx.lineTo(30, 58); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(44, 14); ctx.lineTo(50, 14); ctx.lineTo(47, 44); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // croissant sur le front
    ctx.strokeStyle = rgba('#c4122e', 0.9); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -66, 9, Math.PI * 0.2, Math.PI * 1.3); ctx.stroke();
  }
  // yeux, sourcils
  const tx = (E.turn ?? 0) * 10;
  drawEye(ctx, -42 + tx, 4, -1, C, E);
  drawEye(ctx, 42 + tx, 4, 1, C, E);
  drawBrow(ctx, -40 + tx, 4, -1, C, E);
  drawBrow(ctx, 40 + tx, 4, 1, C, E);
  // nez
  ctx.strokeStyle = rgba(C.skinSh, 1); ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6 + tx, 34); ctx.lineTo(2 + tx, 46); ctx.lineTo(7 + tx, 47); ctx.stroke();
  ctx.save(); ctx.translate(tx * 0.8, 0); drawMouth(ctx, C, E, who); ctx.restore();
  if (E.sweat) {
    ctx.fillStyle = 'rgba(200,230,255,0.85)';
    ctx.beginPath(); ctx.moveTo(70, -40); ctx.quadraticCurveTo(80, -14, 70, -10); ctx.quadraticCurveTo(60, -14, 70, -40); ctx.fill();
  }
  if (E.blood) { // petite blessure
    ctx.strokeStyle = '#b0102a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-60, -10); ctx.lineTo(-48, 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, 92); ctx.lineTo(-16, 104); ctx.stroke();
  }
  // mèches avant
  drawLocks(ctx, locks.front, C.hair);
  // reflets des cheveux
  ctx.save();
  ctx.beginPath(); for (const l of locks.front) lock(ctx, ...l); ctx.clip();
  // fines lignes de reflet le long des mèches
  ctx.strokeStyle = rgba(C.hairHi, 0.35); ctx.lineWidth = 2;
  for (const l of locks.front) { ctx.beginPath(); ctx.moveTo(l[0] + 3, l[1] + 30); ctx.quadraticCurveTo((l[0] + l[2]) / 2 + 4, (l[1] + l[3]) / 2, l[2] * 0.7 + l[0] * 0.3 + 2, l[3] * 0.7 + l[1] * 0.3); ctx.stroke(); }
  if (C.tip !== C.hair) { // pointes bleues (Ren)
    const g = ctx.createLinearGradient(0, -60, 0, 40);
    g.addColorStop(0, rgba(C.tip, 0)); g.addColorStop(1, rgba(C.tip, 0.8));
    ctx.fillStyle = g; ctx.fillRect(-120, -60, 240, 120);
  }
  ctx.restore();
  // calotte
  ctx.fillStyle = C.hair;
  ctx.beginPath(); ctx.ellipse(0, -96, 80, 46, 0, Math.PI, TAU); ctx.fill();
  // anneau de lumière (reflet en zigzag typique)
  ctx.fillStyle = rgba(C.hairHi, 0.6);
  ctx.beginPath();
  ctx.moveTo(-62, -116); ctx.quadraticCurveTo(-10, -138, 50, -120);
  for (let i = 0; i <= 8; i++) { const xx = 50 - i * 14; ctx.lineTo(xx - 7, -112 + (i % 2) * 2 + 8); ctx.lineTo(xx - 14, -116); }
  ctx.closePath(); ctx.fill();
  if (who === 'demon') drawHorns(ctx, C);
  if (who === 'suzu') drawKanzashi(ctx);
}

// Canvases hors-écran réutilisés
const OFF = { a: createCanvas(1200, 1200), b: createCanvas(1200, 1200) };
const OX = 600, OY = 470;

/**
 * Buste composité avec liseré lumineux et éclairage d'ambiance.
 * opt : x, y (position de l'origine entre les yeux), s (échelle), flip, rot,
 *       rim (couleur), rimDir [dx,dy], ambient: [[stop,color,alpha]...] dégradé vertical, light (couleur additive côté)
 */
function bust(ctx, who, E, t, opt) {
  const { x, y, s = 1.6, flip = false, rot = 0, rim = '#9fd0ff', rimDir = [6, -2], rimA = 1, grade = null, alpha = 1 } = opt;
  const a = OFF.a.getContext('2d'), b = OFF.b.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, 1200, 1200);
  a.translate(OX, OY); a.scale(s * (flip ? -1 : 1), s); a.rotate(rot);
  bustRaw(a, who, E, t);
  a.setTransform(1, 0, 0, 1, 0, 0);
  if (grade) { // étalonnage dans la silhouette
    a.globalCompositeOperation = 'source-atop';
    for (const g of grade) {
      if (g.type === 'v') { a.fillStyle = L.vgrad(a, g.y0, g.y1, g.stops); a.fillRect(0, 0, 1200, 1200); }
      else if (g.type === 'h') {
        const gr = a.createLinearGradient(g.x0, 0, g.x1, 0); g.stops.forEach(([o, c]) => gr.addColorStop(o, c));
        a.fillStyle = gr; a.fillRect(0, 0, 1200, 1200);
      } else if (g.type === 'fill') { a.fillStyle = g.color; a.fillRect(0, 0, 1200, 1200); }
    }
    a.globalCompositeOperation = 'source-over';
  }
  // silhouette teintée pour le liseré
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, 1200, 1200);
  b.globalCompositeOperation = 'source-over';
  b.drawImage(OFF.a, 0, 0);
  b.globalCompositeOperation = 'source-in';
  b.fillStyle = rim; b.fillRect(0, 0, 1200, 1200);
  b.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.globalAlpha = alpha;
  if (rimA > 0) {
    ctx.save();
    ctx.globalAlpha = alpha * rimA;
    ctx.shadowColor = rim; ctx.shadowBlur = 18;
    ctx.drawImage(OFF.b, x - OX + rimDir[0], y - OY + rimDir[1]);
    ctx.restore();
  }
  ctx.drawImage(OFF.a, x - OX, y - OY);
  ctx.restore();
}

// ───────────────────────── Silhouettes en pied ─────────────────────────
const POSES = {
  stand: { head: [3, -176], neck: [0, -160], sh: [0, -150], hip: [0, -96], eF: [16, -120], hF: [14, -100], eB: [-12, -122], hB: [-4, -102], kF: [8, -50], fF: [14, 0], kB: [-8, -50], fB: [-14, 0], sword: 'sheath' },
  standDraw: { head: [6, -176], neck: [2, -160], sh: [0, -150], hip: [0, -96], eF: [26, -124], hF: [40, -112], eB: [-12, -122], hB: [-4, -102], kF: [10, -50], fF: [18, 0], kB: [-8, -50], fB: [-16, 0], sword: { a: 0.35, len: 118 } },
  run: { head: [34, -160], neck: [26, -146], sh: [22, -140], hip: [0, -90], eF: [6, -112], hF: [-26, -104], eB: [44, -124], hB: [58, -112], kF: [36, -54], fF: [26, 0], kB: [-24, -50], fB: [-62, -22], sword: { a: Math.PI * 0.94, len: 118 } },
  leap: { head: [20, -172], neck: [14, -154], sh: [10, -146], hip: [-6, -100], eF: [24, -176], hF: [26, -204], eB: [-4, -176], hB: [14, -200], kF: [28, -84], fF: [8, -46], kB: [-22, -70], fB: [-46, -60], sword: { a: -Math.PI * 0.82, len: 118 } },
  kneel: { head: [14, -132], neck: [10, -117], sh: [8, -107], hip: [-2, -52], eF: [30, -86], hF: [36, -64], eB: [10, -80], hB: [20, -56], kF: [28, -46], fF: [30, 0], kB: [-14, -4], fB: [-50, 0], sword: { a: Math.PI * 0.5, len: 90 } },
  slash: { head: [22, -160], neck: [16, -146], sh: [12, -136], hip: [0, -80], eF: [50, -132], hF: [82, -124], eB: [40, -124], hB: [70, -122], kF: [48, -42], fF: [64, 0], kB: [-36, -44], fB: [-60, 0], sword: { a: -0.12, len: 124 } },
  iai: { head: [28, -142], neck: [20, -130], sh: [14, -122], hip: [-4, -70], eF: [28, -96], hF: [12, -76], eB: [-10, -98], hB: [-2, -76], kF: [42, -44], fF: [48, 0], kB: [-30, -30], fB: [-48, 0], sword: 'iai' },
  sit: { head: [4, -124], neck: [2, -108], sh: [0, -100], hip: [-4, -44], eF: [30, -76], hF: [44, -58], eB: [-24, -70], hB: [-36, -44], kF: [40, -58], fF: [46, 0], kB: [30, -44], fB: [24, 6], sword: null },
  hit: { head: [-30, -150], neck: [-22, -138], sh: [-18, -130], hip: [6, -84], eF: [10, -150], hF: [30, -168], eB: [-40, -112], hB: [-62, -100], kF: [34, -60], fF: [52, -30], kB: [12, -40], fB: [-6, -10], sword: { a: -1.2, len: 110 } },
  lie: { head: [-90, -16], neck: [-74, -16], sh: [-66, -16], hip: [-10, -14], eF: [-46, -30], hF: [-30, -10], eB: [-50, -4], hB: [-36, 0], kF: [30, -24], fF: [64, -6], kB: [26, -8], fB: [66, -2], sword: null },
  stretch: { head: [6, -176], neck: [2, -160], sh: [0, -150], hip: [0, -96], eF: [30, -150], hF: [58, -170], eB: [-12, -122], hB: [-4, -102], kF: [10, -50], fF: [18, 0], kB: [-8, -50], fB: [-16, 0], sword: null },
};

function lerpPose(a, b, u) {
  const o = {};
  for (const k of Object.keys(a)) {
    if (Array.isArray(a[k])) o[k] = [lerp(a[k][0], b[k][0], u), lerp(a[k][1], b[k][1], u)];
    else o[k] = u < 0.5 ? a[k] : b[k];
  }
  return o;
}

function figureShapes(ctx, P, who, color, t, wind, hairColor) {
  const C = CHARS[who];
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const fl = Math.sin(t * 7) * 8 * wind, fl2 = Math.sin(t * 7 + 1.3) * 10 * wind;
  // cheveux arrière
  ctx.fillStyle = hairColor || color;
  const [hx, hy] = P.head;
  ctx.beginPath();
  if (C.style === 'long') { lock(ctx, hx + 2, hy - 12, hx - 48 - fl, hy + 40, 26, 10); lock(ctx, hx, hy + 4, hx - 26 - fl2, hy + 56, 22, 6); }
  else if (C.style === 'demon') { lock(ctx, hx, hy - 8, hx - 60 - fl, hy + 80, 34, 14); lock(ctx, hx - 4, hy, hx - 40 - fl2, hy + 110, 28, 10); }
  else if (C.style === 'master') { lock(ctx, hx + 6, hy + 8, hx + 4, hy + 34, 14, -2); }
  else { for (let i = 0; i < 6; i++) { const a = Math.PI * (0.65 + i * 0.16); lock(ctx, hx, hy - 4, hx + Math.cos(a) * 30 - fl * .4, hy + Math.sin(a) * 26 - 4, 14, 3); } }
  ctx.fill();
  ctx.fillStyle = color;
  // haori (flotte au vent, vers l'arrière)
  const [sx, sy] = P.sh, [px, py] = P.hip;
  ctx.beginPath();
  ctx.moveTo(sx + 12, sy + 2);
  ctx.lineTo(sx - 14, sy);
  ctx.quadraticCurveTo(px - 26 - fl, (sy + py) / 2 + 6, px - 46 - fl2 * 1.4, py + 30 + fl * .3);
  ctx.lineTo(px - 34 - fl * 1.2, py + 38 + fl2 * .2);
  ctx.lineTo(px - 18 - fl * .6, py + 30);
  ctx.lineTo(px + 14, py + 22);
  ctx.closePath(); ctx.fill();
  // jambes (hakama larges)
  const leg = (k, f) => {
    ctx.beginPath();
    ctx.moveTo(px - 12, py); ctx.lineTo(px + 12, py);
    ctx.lineTo(k[0] + 10, k[1]); ctx.lineTo(f[0] + 14, f[1]); ctx.lineTo(f[0] - 14, f[1]); ctx.lineTo(k[0] - 10, k[1]);
    ctx.closePath(); ctx.fill();
  };
  leg(P.kB, P.fB); leg(P.kF, P.fF);
  // torse
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy); ctx.lineTo(sx + 16, sy); ctx.lineTo(px + 13, py); ctx.lineTo(px - 13, py); ctx.closePath(); ctx.fill();
  // bras + manches
  const arm = (e, h) => {
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(sx, sy + 4); ctx.lineTo(e[0], e[1]); ctx.lineTo(h[0], h[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + 2); ctx.lineTo(e[0] - 4, e[1] + 2);
    ctx.lineTo(e[0] - 10 - fl * .4, e[1] + 16); ctx.lineTo(e[0] + 4, e[1] + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(h[0], h[1], 5.5, 0, TAU); ctx.fill();
  };
  arm(P.eB, P.hB); arm(P.eF, P.hF);
  // cou, tête
  ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(P.neck[0], P.neck[1]); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(hx, hy, 15, 17, 0, 0, TAU); ctx.fill();
  // cheveux avant
  ctx.fillStyle = hairColor || color;
  ctx.beginPath();
  if (C.style === 'master') { // chapeau de paille conique
    ctx.moveTo(hx - 44, hy - 2); ctx.lineTo(hx + 2, hy - 30); ctx.lineTo(hx + 46, hy - 2); ctx.quadraticCurveTo(hx, hy - 8, hx - 44, hy - 2);
  }
  else if (C.style === 'spiky') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.0 + i * 0.17); lock(ctx, hx, hy - 2, hx + Math.cos(a) * 28 - fl * .2, hy + Math.sin(a) * 26, 14, 4); }
  else { lock(ctx, hx - 4, hy - 16, hx + 14, hy + 8, 22, 4); lock(ctx, hx - 6, hy - 14, hx - 16, hy + 20, 20, 3); ctx.ellipse(hx - 2, hy - 6, 16, 14, 0, Math.PI, TAU); }
  ctx.fill();
  if (C.style === 'long') { // queue de cheval
    ctx.beginPath(); lock(ctx, hx - 2, hy - 18, hx - 40 - fl * 1.2, hy + 10, 14, -8); ctx.fill();
  }
  if (C.style === 'demon') { // cornes
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(hx + 2, hy - 14); ctx.quadraticCurveTo(hx + 8, hy - 30, hx + 20, hy - 36); ctx.quadraticCurveTo(hx + 10, hy - 24, hx + 9, hy - 12); ctx.fill();
  }
  // fourreau
  if ((P.sword === 'sheath' || P.sword === 'iai' || who !== 'demon') && who !== 'master') {
    const ang = P.sword === 'iai' ? Math.PI * 1.06 : Math.PI * 0.86;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(px + 10, py - 6); ctx.lineTo(px + 10 + Math.cos(ang) * 100, py - 6 + Math.sin(ang) * 100); ctx.stroke();
    if (P.sword === 'sheath' || P.sword === 'iai') { // poignée vers l'avant
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px + 10, py - 6); ctx.lineTo(px + 10 - Math.cos(ang) * 30, py - 6 - Math.sin(ang) * 30); ctx.stroke();
    }
  }
}

// Lame (au-dessus de la silhouette)
function blade(ctx, x, y, a, len, opt = {}) {
  const { color = '#bfe6ff', glow = '#7fe3ff', glowA = 0.6, width = 5 } = opt;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  // poignée
  ctx.fillStyle = '#1b1b24'; ctx.fillRect(-30, -3.5, 28, 7);
  ctx.fillStyle = '#c8a24a'; ctx.beginPath(); ctx.ellipse(0, 0, 3, 10, 0, 0, TAU); ctx.fill();
  // lame
  ctx.shadowColor = glow; ctx.shadowBlur = 16 * glowA;
  const g = ctx.createLinearGradient(0, -width, 0, width);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, color); g.addColorStop(1, '#5a6a80');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(3, -width / 2); ctx.quadraticCurveTo(len * .6, -width / 2 - 3, len, -width / 2 - 4);
  ctx.lineTo(len - 10, width / 2); ctx.lineTo(3, width / 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * Personnage en pied, silhouette avec liseré.
 * opt: x, y (pieds), s (échelle), face (1 droite, -1 gauche), pose (nom ou objet), rim, fill, rimDir, swordColor, glow
 */
function figure(ctx, who, opt, t) {
  const { x, y, s = 1, face = 1, rim = '#9fd0ff', fill = '#07070c', rimDir = [3, -1], rot = 0, wind = 1, swordGlow = '#7fe3ff', swordA = 0.6, showSword = true, hair = null, rimBlur = 10 } = opt;
  const P = typeof opt.pose === 'string' ? POSES[opt.pose] : opt.pose;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * face, s);
  ctx.save(); ctx.translate(rimDir[0] * face / s, rimDir[1] / s);
  ctx.shadowColor = rim; ctx.shadowBlur = rimBlur;
  figureShapes(ctx, P, who, rim, t, wind, null);
  ctx.restore();
  figureShapes(ctx, P, who, fill, t, wind, hair);
  if (showSword && P.sword && typeof P.sword === 'object') {
    blade(ctx, P.hF[0], P.hF[1], P.sword.a, P.sword.len, { glow: swordGlow, glowA: swordA, color: who === 'suzu' ? '#ffd6ea' : '#cfeaff' });
  }
  ctx.restore();
}

module.exports = { CHARS, bust, bustRaw, drawEye, figure, POSES, lerpPose, blade };
