// Personnages : bustes (gros plans), yeux, silhouettes en pied, sabres.
'use strict';
const { createCanvas } = require('@napi-rs/canvas');
const L = require('./lib');
const { TAU, rgba, lerp, clamp, mix, rng } = L;

const CHARS = {
  ren: {
    skin: '#f3d6c1', skinSh: '#d9a58f', blush: '#ff8f8f', line: '#1a1124',
    hair: '#1b2138', hairSh: '#0c1020', hairHi: '#5a78c8', tip: '#2f7bff',
    eye: '#46b4ff', eyeDark: '#0b2a6b', eyeGlow: '#9fe2ff', sclera: '#fbfbff', lash: '#0d1020', brow: '#121527',
    kimono: '#17171f', collar: '#eef0f6', haori: '#24407e', haoriSh: '#172a56', pattern: '#4fa0ff', cord: '#c8a24a',
    hakama: '#2a2f42', hakamaSh: '#1a1e2c', obi: '#c8a24a', tabi: '#f2f2f6', sole: '#4a3426',
    hilt: '#1d2a52', tsuba: '#c8a24a', saya: '#141824',
    scarf: '#1a1f33', scarfSh: '#0d1020', scarfTip: '#2f7bff',
    style: 'ren', browBase: 0.45, browW: 1.5, eyeH: 0.74, eyeTilt: 0.1, iris: 0.86, jaw: 0.2, long: 1.08, scar: true, male: true,
  },
  suzu: {
    skin: '#f7dfcf', skinSh: '#deae9b', blush: '#ff7fa0', line: '#2a1230',
    hair: '#33204a', hairSh: '#1b0f2a', hairHi: '#9a7ad0', tip: '#33204a',
    eye: '#ff5fa8', eyeDark: '#5e0c36', eyeGlow: '#ffc0dc', sclera: '#fffafd', lash: '#1a0d1e', brow: '#24142e',
    kimono: '#3e2258', collar: '#ffffff', haori: '#f3eff6', haoriSh: '#cbbfd8', pattern: '#ff8fbd', cord: '#d0204a',
    hakama: '#6a1f44', hakamaSh: '#45122c', obi: '#d0204a', tabi: '#ffffff', sole: '#5a2a30',
    hilt: '#5a1838', tsuba: '#e8c060', saya: '#3a1028', ribbon: '#d0204a',
    style: 'long', browBase: 0.25, browW: 1.1, eyeH: 0.84, eyeTilt: 0.12, iris: 0.92, jaw: 0.14, long: 1.04, female: true,
  },
  demon: {
    skin: '#ece2ea', skinSh: '#b9a2c0', blush: '#c86a8a', line: '#2a0f22',
    hair: '#eeeaf6', hairSh: '#a898c8', hairHi: '#ffffff', tip: '#d8cdf0',
    eye: '#ff2a3a', eyeDark: '#5a0010', eyeGlow: '#ff8a8a', sclera: '#1c0710', lash: '#14060c', brow: '#c8bedc',
    kimono: '#16121c', collar: '#d6cee0', haori: '#1d1624', haoriSh: '#100b16', pattern: '#d4163a', cord: '#c4122e',
    hakama: '#231c2c', hakamaSh: '#15101c', obi: '#c4122e', tabi: '#d8d0e0', sole: '#1a1018',
    hilt: '#2a0a12', tsuba: '#c4122e', saya: '#1a0a10',
    style: 'demon', browBase: 0.3, browW: 1.2, eyeH: 0.7, eyeTilt: 0.2, iris: 0.95, jaw: 0.26, long: 1.12, slit: true, male: true, liner: '#b0102a',
  },
  master: {
    skin: '#e6c4a6', skinSh: '#b88e70', blush: '#d08070', line: '#24160e',
    hair: '#e4e0dc', hairSh: '#a8a29c', hairHi: '#ffffff', tip: '#e4e0dc',
    eye: '#6a4a30', eyeDark: '#2a1a10', eyeGlow: '#a08060', sclera: '#f6f0e8', lash: '#2a1c14', brow: '#e8e4e0',
    kimono: '#5a4634', collar: '#ece4d4', haori: '#3a3028', haoriSh: '#28201a', pattern: '#8a7050', cord: '#8a6a3a',
    hakama: '#4a4038', hakamaSh: '#342c26', obi: '#2a2018', tabi: '#ece6dc', sole: '#4a3426',
    hilt: '#2a2018', tsuba: '#8a7050', saya: '#2a2018', kasa: '#c9a86c', kasaSh: '#9a7c48',
    style: 'master', browBase: -0.1, beard: true, eyeH: 0.7, jaw: 0.1, long: 1.06, male: true,
  },
  kid: {
    skin: '#f3d6c1', skinSh: '#d9a58f', blush: '#ff8f8f', line: '#20140e',
    hair: '#3a2418', hairSh: '#22140c', hairHi: '#7a5a40', tip: '#3a2418',
    eye: '#8a5a30', eyeDark: '#3a2010', eyeGlow: '#d0a070', sclera: '#fffdf8', lash: '#1a100a', brow: '#2a1a10',
    kimono: '#4a6a9a', collar: '#f0f0f0', haori: '#4a6a9a', haoriSh: '#34507a', pattern: '#6a8aba', cord: '#c8a24a',
    hakama: '#3a3f58', hakamaSh: '#262a3c', obi: '#c8a24a', tabi: '#f2f2f6', sole: '#4a3426',
    hilt: '#2a2018', tsuba: '#8a7050', saya: '#2a2018',
    style: 'spiky', browBase: 0, child: true,
  },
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
  const bw = C.browW ?? 1;
  ctx.beginPath();
  ctx.moveTo(-20, yi - 2.5 * bw);
  ctx.quadraticCurveTo(4, yo - 6 * bw, 30, yo + 1);
  ctx.quadraticCurveTo(4, yo - 1 + bw, -19, yi + 3.2 * bw);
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

// Mèches « flow » : ligne centrale ondulante (onde qui voyage le long de la mèche)
// mèche = [rx, ry, tx, ty, w, bend, amp?, phase?]
function lockCenter(l, N = 14) {
  const [rx, ry, tx, ty, w, bend] = l;
  const amp = l[6] || 0, ph = l[7] || 0;
  const dx = tx - rx, dy = ty - ry, L2 = Math.hypot(dx, dy) || 1, nx = -dy / L2, ny = dx / L2;
  const pts = [], ws = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const off = bend * 0.5 * Math.sin(Math.PI * u) + amp * u * Math.sin(u * 5.2 - ph);
    pts.push([rx + dx * u + nx * off, ry + dy * u + ny * off]);
    ws.push(w * (l.length > 6 ? Math.pow(1 - u, 0.8) : (1 - u)));
  }
  return { pts, ws };
}
function smoothLine(ctx, P, start = true) {
  if (start) ctx.moveTo(P[0][0], P[0][1]); else ctx.lineTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
  ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
}
function flowLock(ctx, l) {
  const { pts, ws } = lockCenter(l);
  const N = pts.length - 1, Lp = [], Rp = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const ddx = b[0] - a[0], ddy = b[1] - a[1], ln = Math.hypot(ddx, ddy) || 1;
    const px = -ddy / ln, py = ddx / ln, hw = ws[i] / 2;
    Lp.push([pts[i][0] - px * hw, pts[i][1] - py * hw]); Rp.push([pts[i][0] + px * hw, pts[i][1] + py * hw]);
  }
  smoothLine(ctx, Lp, true);
  smoothLine(ctx, Rp.reverse(), false);
  ctx.closePath();
}
function anyLock(ctx, l) { if (l.length > 6) flowLock(ctx, l); else lock(ctx, ...l); }
// trait le long d'une mèche (reflet / fil), off ∈ [-1,1] en demi-largeurs
function strand(ctx, l, off, u0 = 0.08, u1 = 0.8) {
  const { pts, ws } = lockCenter(l, 14);
  const N = pts.length - 1, out = [];
  for (let i = Math.round(u0 * N); i <= Math.round(u1 * N); i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const ddx = b[0] - a[0], ddy = b[1] - a[1], ln = Math.hypot(ddx, ddy) || 1;
    out.push([pts[i][0] - ddy / ln * ws[i] / 2 * off, pts[i][1] + ddx / ln * ws[i] / 2 * off]);
  }
  if (out.length > 1) { ctx.beginPath(); smoothLine(ctx, out); ctx.stroke(); }
}
// reflet en fuseau sur une mèche
function lockShine(ctx, l, u0 = 0.12, u1 = 0.42, off = -0.2, wf = 0.32) {
  const { pts, ws } = lockCenter(l, 14);
  const N = pts.length - 1, A = [], B = [];
  const i0 = Math.round(u0 * N), i1 = Math.round(u1 * N);
  for (let i = i0; i <= i1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const ddx = b[0] - a[0], ddy = b[1] - a[1], ln = Math.hypot(ddx, ddy) || 1;
    const px = -ddy / ln, py = ddx / ln, k = Math.sin(Math.PI * (i - i0) / Math.max(1, i1 - i0));
    const c = [pts[i][0] + px * ws[i] / 2 * off, pts[i][1] + py * ws[i] / 2 * off], hw = ws[i] / 2 * wf * k;
    A.push([c[0] - px * hw, c[1] - py * hw]); B.push([c[0] + px * hw, c[1] + py * hw]);
  }
  ctx.beginPath(); smoothLine(ctx, A); smoothLine(ctx, B.reverse(), false); ctx.closePath(); ctx.fill();
}

function hairLocks(C, who, t, wind) {
  // renvoie {back:[...], front:[...]} ; mèche [rx,ry,tx,ty,w,bend,(amp,phase)]
  const sw = (i, a = 1) => Math.sin(t * 2.2 + i * 1.7) * 4 * wind * a;
  const ph = (i, sp = 2.4) => t * sp + i * 0.83;
  const fw = 0.35 + 0.65 * wind;
  if (C.style === 'ren') {
    const back = [];
    // crinière : pointes balayées vers l'arrière, qui s'allongent vers les côtés
    const spikes = [[1.1, 170, 1], [1.22, 196, 1], [1.36, 176, 1], [1.5, 150, 0], [1.64, 176, -1], [1.78, 196, -1], [1.9, 170, -1]];
    spikes.forEach(([a0, R, d], i) => {
      const a = Math.PI * a0;
      back.push([Math.cos(a) * 52, -66 + Math.sin(a) * 52, Math.cos(a) * R * 1.12 + sw(i), -40 + Math.sin(a) * R * 0.86, 70, -d * 26, 9 * fw, ph(i)]);
    });
    // longues mèches de côté jusqu'aux épaules
    for (const [x, y, tx, ty, w] of [[-62, -70, -176, 150, 62], [-58, -30, -146, 250, 58], [-40, 0, -96, 300, 50], [62, -70, 176, 150, 62], [58, -30, 146, 250, 58], [40, 0, 96, 300, 50]])
      back.push([x, y, tx + sw(x, 2), ty, w, x < 0 ? -22 : 22, 16 * fw, ph(x * 0.07)]);
    back.push([0, 10, -40 + sw(30, 3), 420, 62, -30, 30 * fw, ph(7, 2.6)]); // queue de cheval basse
    const front = [
      [-76, -98, -104 + sw(1), 96, 34, 14, 8 * fw, ph(1)],
      [-62, -118, -84 + sw(2), 14, 40, 10],
      [-40, -130, -44 + sw(3), -6, 42, 6],
      [-16, -134, -4 + sw(4), 26, 26, -8, 4 * fw, ph(4)],
      [8, -134, 26 + sw(5), -14, 40, -8],
      [32, -128, 56 + sw(6), 0, 42, -10],
      [56, -114, 84 + sw(7), -6, 38, -10],
      [76, -98, 106 + sw(8), 96, 34, -14, 8 * fw, ph(8)],
    ];
    return { back, front };
  }
  if (C.style === 'spiky') { // enfant
    const back = [];
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (1.02 + i / 12 * 0.96);
      const R = 150 + (i % 2) * 28;
      back.push([Math.cos(a) * 60, -60 + Math.sin(a) * 60, Math.cos(a) * R + sw(i), -55 + Math.sin(a) * R * 0.95, 70, (i % 2 ? 12 : -12)]);
    }
    back.push([-60, -20, -112 + sw(20), 70, 60, 10], [60, -20, 112 + sw(21), 70, 60, -10]);
    const front = [[-72, -100, -84 + sw(1), 34, 34, 8], [-58, -118, -60 + sw(2), -6, 40, 6], [-36, -126, -34 + sw(3), -20, 40, 4], [-14, -130, -6 + sw(4), 14, 34, -6],
      [10, -130, 20 + sw(5), -22, 40, -6], [34, -124, 46 + sw(6), -4, 40, -6], [58, -112, 70 + sw(7), -18, 38, -6], [72, -96, 86 + sw(8), 36, 34, -8]];
    return { back, front };
  }
  if (C.style === 'long') {
    const back = [];
    // haute queue de cheval (attache haute, balaie sur le côté)
    back.push([14, -168, 168 + sw(40, 3), 250, 96, -70, 34 * fw, ph(3, 2.6)]);
    back.push([22, -164, 120 + sw(41, 3), 330, 64, -40, 30 * fw, ph(5, 2.6)]);
    for (let i = 0; i < 9; i++) { // longs cheveux sous la queue
      const x = -100 + i * 25;
      back.push([x * 0.5, -96, x * 1.25 + sw(i, 1.5), 290 + (i % 2) * 26, 70, (i - 4) * 4, 12 * fw, ph(i)]);
    }
    const front = [
      [-72, -100, -94 + sw(1), 190, 30, 14, 12 * fw, ph(1)],
      [-60, -112, -70 + sw(2), 80, 30, 8, 6 * fw, ph(2)],
      [-46, -126, -40 + sw(3), -18, 46, 4],
      [-20, -134, -12 + sw(4), -8, 46, 0],
      [6, -134, 12 + sw(5), -12, 46, -2],
      [32, -128, 40 + sw(6), -18, 46, -4],
      [60, -112, 70 + sw(7), 80, 30, -8, 6 * fw, ph(7)],
      [72, -100, 94 + sw(8), 190, 30, -14, 12 * fw, ph(8)],
    ];
    return { back, front };
  }
  if (C.style === 'master') {
    const back = [[-62, -60, -84 + sw(1), 30, 44, 8], [62, -60, 84 + sw(2), 30, 44, -8], [-50, -110, -88, -30, 50, 10], [50, -110, 88, -30, 50, -10], [-20, -130, -40, -60, 60, 4], [20, -130, 40, -60, 60, -4]];
    const front = [[-60, -110, -78, -40, 30, 6], [60, -110, 78, -40, 30, -6]];
    return { back, front };
  }
  // démon : très longs cheveux blancs qui flottent
  const back = [];
  for (let i = 0; i < 17; i++) {
    const x = -160 + i * 20;
    back.push([x * 0.5, -96, x * 1.45 + sw(i, 2.5), 400 + (i % 3) * 34, 66, (i - 8) * 3, 30 * fw, ph(i, 1.6)]);
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.08 + i / 6 * 0.84);
    back.push([Math.cos(a) * 50, -60 + Math.sin(a) * 50, Math.cos(a) * 168 + sw(i, 2), -50 + Math.sin(a) * 146, 60, 14, 8 * fw, ph(i)]);
  }
  const front = [
    [-74, -96, -100 + sw(1, 2), 210, 26, 14, 18 * fw, ph(1, 1.6)],
    [-66, -110, -86 + sw(2, 2), 90, 28, 10, 10 * fw, ph(2, 1.6)],
    [-44, -128, -56 + sw(3, 2), -20, 34, 6],
    [-20, -134, -26 + sw(4, 2), 20, 28, 2, 4 * fw, ph(4)],
    [4, -134, 20 + sw(5, 2), -26, 34, -6],
    [30, -128, 58 + sw(6, 2), -22, 32, -8],
    [64, -110, 86 + sw(7, 2), 90, 28, -10, 10 * fw, ph(7, 1.6)],
    [74, -96, 100 + sw(8, 2), 210, 26, -14, 18 * fw, ph(8, 1.6)],
  ];
  return { back, front };
}

function drawLocks(ctx, locks, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (const l of locks) anyLock(ctx, l);
  ctx.fill();
}

// ───────────────────────── Tête pseudo-3D ─────────────────────────
// Le crâne est une pile de sections elliptiques (demi-largeur a, demi-profondeur c,
// centre z0) le long de y. Rotation (yaw) : X = x·cosθ + z·sinθ.
const HY = [-158, -154, -148, -140, -120, -100, -80, -60, -40, -20, 0, 20, 40, 60, 80, 95, 104, 110];
const HA = [0, 26, 37, 46, 66, 74, 77, 78, 78, 78, 77, 75, 70, 60, 44, 28, 14, 0];
const HC = [10, 30, 40, 50, 70, 80, 86, 88, 88, 86, 84, 78, 66, 50, 34, 20, 10, 2];
const HZ = [-20, -20, -20, -20, -20, -18, -16, -15, -14, -13, -12, -8, 0, 10, 22, 32, 40, 46];

function interp(T, y) {
  const n = HY.length;
  if (y <= HY[0]) return T[0];
  if (y >= HY[n - 1]) return T[n - 1];
  let i = 0; while (HY[i + 1] < y) i++;
  const u = (y - HY[i]) / (HY[i + 1] - HY[i]);
  const p0 = T[Math.max(0, i - 1)], p1 = T[i], p2 = T[i + 1], p3 = T[Math.min(n - 1, i + 2)];
  return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}
function prof(y, H) {
  const lg = (H && H.long) || 1, jw = (H && H.jaw) || 0;
  const yy = y > 0 ? y / lg : y;
  let a = Math.max(0.5, interp(HA, yy));
  if (jw) a = Math.max(0.5, a * (1 - jw * clamp((yy - 25) / 80, 0, 1)));
  return [a, Math.max(1, interp(HC, yy)), interp(HZ, yy)];
}

function mkHead(yaw, C = {}) { return { yaw, cy: Math.cos(yaw), sy: Math.sin(yaw), long: C.long || 1, jaw: C.jaw || 0 }; }

// Silhouette d'une section (g = grossissement pour les cheveux), side=+1 droite, -1 gauche
function silX(H, y, side, g = 0, ymax = 130) {
  const k = 1 + g, yy = Math.min(ymax, -20 + (y + 20) / k);
  const [a, c, z0] = prof(yy, H);
  const phi = Math.atan2(c * H.sy, a * H.cy);
  const x = a * Math.cos(phi), z = z0 + c * Math.sin(phi);
  const X = side > 0 ? x * H.cy + z * H.sy : -x * H.cy + (2 * z0 - z) * H.sy;
  return X * k;
}
// Bord du « plan du visage » (point le plus large de la section, z = z0)
function edgeX(H, y, side) { const [a, , z0] = prof(y, H); return z0 * H.sy + side * a * H.cy; }

// Point de la surface avant (dz : relief, g : grossissement, ymax : borne du profil)
function surf(H, x, y, dz = 0, g = 0, ymax = 130) {
  const k = 1 + g, xx = x / k, yy = Math.min(ymax, -20 + (y + 20) / k);
  const [a, c, z0] = prof(yy, H);
  const u = clamp(xx / a, -1, 1);
  const z = (z0 + c * Math.sqrt(1 - u * u)) * k + dz;
  return [x * H.cy + z * H.sy, y];
}
function surfSx(H, x, y, g = 0, ymax = 130) {
  return (surf(H, x + 2, y, 0, g, ymax)[0] - surf(H, x - 2, y, 0, g, ymax)[0]) / 4;
}
// Point à l'arrière du crâne (cheveux de dos) : déformation relative à la silhouette
function backPt(H, x, y, g = 0.15, dz = -34) {
  const yy = clamp(y, -175, 30);
  const r = silX(H, yy, 1, g, 40), l = silX(H, yy, -1, g, 40);
  const k = 1 + g, a = Math.max(20, prof(Math.min(40, -20 + (yy + 20) / k), H)[0] * k);
  const cx = (r + l) / 2, hw = (r - l) / 2;
  return [cx + x * hw / a + dz * H.sy, y];
}

function norm3(v) { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }

// Terminateur d'ombre : pour chaque ligne, X où commence l'ombre
function shadeCurve(H, Lv, y0, y1, step, g = 0, ymax = 110) {
  const out = [];
  const right = Lv[0] <= 0; // lumière depuis la gauche → ombre à droite
  for (let y = y0; y <= y1 + 1e-6; y += step) {
    const k = 1 + g, yy = Math.min(ymax, -20 + (y + 20) / k);
    const [a, c, z0] = prof(yy, H);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 64; i++) {
      const ph = i / 64 * TAU;
      let nx = Math.cos(ph) / a, nz = Math.sin(ph) / c; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
      const rx = nx * H.cy + nz * H.sy, rz = -nx * H.sy + nz * H.cy;
      if (rz < -0.02) continue;
      const d = rx * Lv[0] + rz * Lv[2];
      if (d < 0.32) {
        const X = (a * Math.cos(ph) * H.cy + (z0 + c * Math.sin(ph)) * H.sy) * k;
        lo = Math.min(lo, X); hi = Math.max(hi, X);
      }
    }
    out.push([right ? (lo === Infinity ? 400 : lo) : (hi === -Infinity ? -400 : hi), y]);
  }
  return { pts: out, right };
}
function shadeRegion(ctx, sc, y0, y1) {
  const e = sc.right ? 400 : -400;
  ctx.beginPath(); ctx.moveTo(e, y0 - 40);
  for (const [x, y] of sc.pts) ctx.lineTo(x, y);
  ctx.lineTo(e, y1 + 40); ctx.closePath();
}

// Encrage : contour (trait derrière le remplissage)
function ink(ctx, build, fill, lw, line) {
  build();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (lw > 0) { ctx.strokeStyle = line; ctx.lineWidth = lw * 2; ctx.stroke(); }
  ctx.fillStyle = fill; ctx.fill();
}
function polyPath(ctx, pts, close = true) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

function facePts(H) {
  const R = [], Lp = [], yb = 110 * H.long;
  for (let y = -104; y <= yb; y += 6) {
    const yy = Math.min(y, yb);
    const r = H.yaw >= 0 ? silX(H, yy, 1) : edgeX(H, yy, 1);
    const l = H.yaw >= 0 ? edgeX(H, yy, -1) : silX(H, yy, -1);
    R.push([r, yy]); Lp.push([l, yy]);
  }
  R.push([silX(H, yb, 1), yb]);
  return R.concat(Lp.reverse());
}

function drawHorn(ctx, C, s, lw) {
  ctx.save(); ctx.scale(s, 1);
  const g = ctx.createLinearGradient(30, -120, 60, -200);
  g.addColorStop(0, '#2a0a12'); g.addColorStop(1, '#d4163a');
  ink(ctx, () => { ctx.beginPath(); ctx.moveTo(26, -112); ctx.quadraticCurveTo(40, -170, 74, -200); ctx.quadraticCurveTo(52, -160, 48, -108); ctx.closePath(); }, g, lw * 0.8, C.line);
  ctx.strokeStyle = 'rgba(255,140,150,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(34, -124); ctx.quadraticCurveTo(44, -160, 66, -190); ctx.stroke();
  ctx.restore();
}

function drawKanzashi(ctx) { // ornement de cheveux sakura
  ctx.save(); ctx.translate(-70, -96);
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -30); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU - Math.PI / 2;
    ctx.fillStyle = i % 2 ? '#ff9cc4' : '#ffb8d6';
    ctx.strokeStyle = '#a03060'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * 9, Math.sin(a) * 9, 8, 5, a, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffd86a'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d0204a';
  ctx.fillRect(12, 4, 5, 34); ctx.fillRect(20, 4, 5, 26);
  ctx.restore();
}

/**
 * Tête (et buste si o.body) — origine entre les yeux.
 * o: yaw, lw (épaisseur du trait), light [x,y,z], body (bool), pass ('all'|'back'|'front')
 */
function headRaw(ctx, who, E, t, o = {}) {
  const C = CHARS[who];
  const yaw = clamp((o.yaw ?? 0) + (E.yaw ?? 0), -1.0, 1.0);
  const H = mkHead(yaw, C);
  const lw = o.lw ?? 1.8, LN = C.line, LG = H.long;
  const Lv = norm3(o.light ?? [-0.5, -0.4, 0.78]);
  const wind = E.wind ?? 1;
  const pass = o.pass ?? 'all';
  const locks = hairLocks(C, who, t, wind);
  const st = E.stream || [0, 0];
  const strm = (rx, ry, tx, ty) => { const len = Math.hypot(tx - rx, ty - ry) / 260; return [tx + st[0] * len, ty + st[1] * len]; };

  // ── cheveux arrière
  if (pass !== 'front') {
    const back = [];
    for (const l of locks.back) {
      const [rx, ry, tx0, ty0, w, b] = l; const [tx, ty] = strm(rx, ry, tx0, ty0);
      const R = backPt(H, rx, ry), T = backPt(H, tx, ty);
      back.push([R[0], R[1], T[0], T[1], w, b, ...l.slice(6)]);
    }
    const bfill = mix(C.hair, C.hairSh, 0.45);
    ctx.lineJoin = 'round';
    ctx.beginPath(); for (const l of back) anyLock(ctx, l);
    ctx.strokeStyle = LN; ctx.lineWidth = lw * 2; ctx.stroke();
    ctx.fillStyle = bfill; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = rgba(C.hairSh, 0.85); ctx.lineWidth = lw * 0.6;
    for (const l of back) { strand(ctx, l, 0.35, 0.1, 0.85); strand(ctx, l, -0.45, 0.2, 0.7); }
    ctx.fillStyle = rgba(C.hairHi, 0.22);
    for (const l of back) lockShine(ctx, l, 0.18, 0.5, -0.1, 0.25);
    ctx.restore();
  }
  if (pass === 'back') return;

  if (o.body) drawBodyV2(ctx, C, who, t, wind, H, lw, Lv);

  // ── visage
  const FP = facePts(H);
  ink(ctx, () => polyPath(ctx, FP), C.skin, lw, LN);
  const nd = yaw >= 0 ? -1 : 1; // côté proche (écran)
  // cheveux latéraux (derrière l'oreille) côté proche
  if (Math.abs(yaw) > 0.04) {
    const side = [];
    for (let y = -96; y <= 36; y += 6) side.push([silX(H, y, nd, 0.07), y]);
    for (let y = 36; y >= -96; y -= 6) side.push([edgeX(H, y, nd) - nd * 2, y]);
    ink(ctx, () => polyPath(ctx, side), mix(C.hair, C.hairSh, 0.3), lw, LN);
    // oreille
    const ew = 6 + 12 * Math.min(1, Math.abs(H.sy) * 1.8);
    const ex = edgeX(H, 14, nd) + nd * (ew * 0.35);
    ink(ctx, () => { ctx.beginPath(); ctx.ellipse(ex, 14, ew, 22, nd * 0.12, 0, TAU); }, C.skin, lw * 0.9, LN);
    ctx.strokeStyle = rgba(C.skinSh, 1); ctx.lineWidth = lw * 0.9;
    ctx.beginPath(); ctx.ellipse(ex + nd * ew * 0.15, 15, ew * 0.5, 13, nd * 0.12, -Math.PI * 0.6, Math.PI * 0.7); ctx.stroke();
  }

  // projection des mèches avant
  const front = [];
  for (const l of locks.front) {
    const [rx, ry, tx0, ty0, w, b] = l; const [tx, ty] = strm(rx, ry, tx0, ty0);
    const R = surf(H, rx, ry, 4, 0.15, 60), T = surf(H, tx, ty, 6, 0.15, 60);
    const sx = clamp(Math.abs(surfSx(H, rx, ry, 0.15, 60)), 0.35, 1.05);
    front.push([R[0], R[1], T[0], T[1], w * sx, b * sx, ...l.slice(6)]);
  }

  // ── ombrages du visage (cel)
  ctx.save(); polyPath(ctx, FP); ctx.clip();
  const sc = shadeCurve(H, Lv, -110, 110, 6);
  shadeRegion(ctx, sc, -110, 110);
  ctx.fillStyle = rgba(C.skinSh, 0.62); ctx.fill();
  // ombre portée des mèches sur le front
  ctx.save(); ctx.translate(3 + yaw * 8, 15);
  ctx.fillStyle = rgba(C.skinSh, 0.78);
  ctx.beginPath(); for (const l of front) anyLock(ctx, l); ctx.fill();
  ctx.fillRect(-160, -200, 320, 90);
  ctx.restore();
  // rougeur
  if (E.blush) {
    for (const s of [-1, 1]) {
      const [bx, by] = surf(H, s * 46, 34 * LG, 0), bs = clamp(Math.abs(surfSx(H, s * 46, 34)), 0.3, 1);
      ctx.fillStyle = rgba(C.blush, 0.45 * E.blush);
      ctx.beginPath(); ctx.ellipse(bx, by, 18 * bs, 8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#e05a6a', 0.6 * E.blush); ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(bx + (k * 7 - 8) * bs, by - 4); ctx.lineTo(bx + (k * 7 - 12) * bs, by + 4); ctx.stroke(); }
    }
  }
  ctx.restore();

  const atFace = (x, y, g, fn, dz = 0) => {
    const [X, Y] = surf(H, x, y, dz, g), s = clamp(Math.abs(surfSx(H, x, y, g)), 0.25, 1.05);
    ctx.save(); ctx.translate(X, Y); ctx.scale(s, 1); ctx.translate(-x, -y); fn(); ctx.restore();
  };
  ctx.save(); polyPath(ctx, FP); ctx.clip();
  // marques du démon
  if (who === 'demon') {
    ctx.fillStyle = rgba('#b0102a', 0.92);
    for (const s of [-1, 1]) atFace(s * 40, 36, 0, () => {
      ctx.save(); ctx.scale(s, 1);
      ctx.beginPath(); ctx.moveTo(30, 16); ctx.lineTo(37, 16); ctx.lineTo(30, 58); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(44, 14); ctx.lineTo(50, 14); ctx.lineTo(47, 44); ctx.closePath(); ctx.fill();
      ctx.restore();
    });
    atFace(0, -66, 0, () => { ctx.strokeStyle = rgba('#c4122e', 0.9); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -66, 9, Math.PI * 0.2, Math.PI * 1.3); ctx.stroke(); });
  }
  // yeux + sourcils
  const E2 = { ...E, look: [(E.look?.[0] ?? 0) + yaw * 0.35, E.look?.[1] ?? 0] };
  const eh = C.eyeH ?? 1, E3 = { ...E2, irisScale: (E2.irisScale ?? 1) * (C.iris ?? 1) };
  for (const side of [-1, 1]) {
    const ex = side * 42, [X, Y] = surf(H, ex, 4, -6);
    const s = clamp(surfSx(H, ex, 4), 0.22, 1);
    ctx.save(); ctx.translate(X, Y); ctx.scale(s, 1);
    ctx.save(); ctx.rotate(-side * (C.eyeTilt ?? 0)); ctx.scale(1, eh);
    drawEye(ctx, 0, 0, side, C, E3);
    if (C.liner && (E3.eyeOpen ?? 1) > 0.08) { // trait rouge (démon)
      ctx.scale(side, 1); ctx.fillStyle = C.liner;
      ctx.beginPath(); ctx.moveTo(22, -6); ctx.lineTo(48, -16); ctx.lineTo(30, 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.liner; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-14, 13); ctx.quadraticCurveTo(10, 16, 30, 3); ctx.stroke();
    }
    ctx.restore();
    drawBrow(ctx, -2 * side, (1 - eh) * 30, side, C, E2);
    ctx.restore();
  }
  if (C.scar) { // cicatrice qui coupe le sourcil gauche
    const segs = [[[-56, -40], [-47, -14]], [[-41, 16], [-35, 42]]];
    for (const [a, b] of segs) {
      const pa = surf(H, a[0], a[1]), pb = surf(H, b[0], b[1]);
      ctx.strokeStyle = C.skin; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(...pa); ctx.lineTo(...pb); ctx.stroke();
      ctx.strokeStyle = rgba('#a05060', 0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...pa); ctx.lineTo(...pb); ctx.stroke();
    }
  }
  // nez
  {
    const sg = Math.abs(yaw) < 0.05 ? 1 : Math.sign(yaw);
    const b = surf(H, 0, 28, 6), tp = surf(H, 0, 45 * LG, 14 + (LG - 1) * 30), bs = surf(H, -sg * 6, 48 * LG, 3);
    ctx.strokeStyle = mix(C.skinSh, LN, 0.35); ctx.lineWidth = lw * 0.85; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(b[0] + sg * 3, b[1] + 4); ctx.lineTo(tp[0] + sg * 1, tp[1]); ctx.lineTo(bs[0], bs[1]); ctx.stroke();
    ctx.fillStyle = rgba(C.skinSh, 0.7);
    ctx.beginPath(); ctx.moveTo(b[0] + sg * 2, b[1] + 6); ctx.lineTo(tp[0] + sg * 1, tp[1]); ctx.lineTo(tp[0] + sg * 7, tp[1] - 2); ctx.closePath(); ctx.fill();
  }
  // bouche
  {
    const m = surf(H, 0, 72 * LG, 2), ms = clamp(0.25 + H.cy * 0.75, 0.55, 1) * (C.male ? 0.92 : 1);
    ctx.save(); ctx.translate(m[0], 72 * (LG - 1)); ctx.scale(ms, 1); drawMouth(ctx, C, E, who); ctx.restore();
  }
  if (C.beard) {
    ink(ctx, () => { const a = surf(H, -44, 70), b = surf(H, 44, 70), c = surf(H, 0, 150, 10); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(a[0] - 6, 130, c[0], c[1] + 30); ctx.quadraticCurveTo(b[0] + 6, 130, b[0], b[1]); ctx.quadraticCurveTo(c[0], 96, a[0], a[1]); ctx.closePath(); }, C.hair, lw, LN);
  }
  if (E.blood) {
    ctx.strokeStyle = '#b0102a'; ctx.lineWidth = 3;
    const p1 = surf(H, -60, -10), p2 = surf(H, -48, 18), p3 = surf(H, -14, 92), p4 = surf(H, -16, 104);
    ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...p3); ctx.lineTo(...p4); ctx.stroke();
  }
  ctx.restore();
  if (E.sweat) {
    const [sx, sy] = surf(H, 66, -34);
    ink(ctx, () => { ctx.beginPath(); ctx.moveTo(sx, sy - 22); ctx.quadraticCurveTo(sx + 10, sy + 4, sx, sy + 8); ctx.quadraticCurveTo(sx - 10, sy + 4, sx, sy - 22); }, 'rgba(210,236,255,0.92)', lw * 0.6, '#5a7aa0');
  }

  // ── cheveux avant : calotte + mèches
  const g = 0.15, ytop = -20 + (-158 + 20) * (1 + g);
  const capL = [], capR = [];
  for (let y = -60; y > ytop; y -= 5) { capL.push([silX(H, y, -1, g), y]); capR.push([silX(H, y, 1, g), y]); }
  const top = surf(H, 0, ytop + 1, 0, g);
  const buildHair = () => {
    ctx.beginPath();
    // calotte dans le sens horaire (même sens que les mèches → union propre)
    ctx.moveTo(capL[0][0], capL[0][1]);
    for (const p of capL) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(top[0], ytop);
    for (let i = capR.length - 1; i >= 0; i--) ctx.lineTo(capR[i][0], capR[i][1]);
    const hl = surf(H, 0, -112, 0, g);
    ctx.quadraticCurveTo(hl[0], -152, capL[0][0], capL[0][1]);
    ctx.closePath();
    for (const l of front) anyLock(ctx, l);
  };
  buildHair();
  ctx.lineJoin = 'round'; ctx.strokeStyle = LN; ctx.lineWidth = lw * 2; ctx.stroke();
  ctx.fillStyle = C.hair; ctx.fill();
  ctx.save(); buildHair(); ctx.clip();
  // ombre cel des cheveux
  const sch = shadeCurve(H, Lv, -200, 170, 8, g, 60);
  shadeRegion(ctx, sch, -200, 170); ctx.fillStyle = rgba(C.hairSh, 0.85); ctx.fill();
  // mèches : ombre sous la calotte
  const ug = ctx.createLinearGradient(0, -40, 0, 60);
  ug.addColorStop(0, rgba(C.hairSh, 0)); ug.addColorStop(1, rgba(C.hairSh, 0.35));
  ctx.fillStyle = ug; ctx.fillRect(-300, -40, 600, 220);
  // fils de mèches
  ctx.strokeStyle = rgba(C.hairSh, 0.9); ctx.lineWidth = lw * 0.55;
  for (const l of front) { strand(ctx, l, 0.3, 0.15, 0.85); strand(ctx, l, -0.5, 0.3, 0.7); }
  ctx.fillStyle = rgba(C.hairHi, 0.5);
  for (const l of front) lockShine(ctx, l, 0.22, 0.55, -0.15, 0.3);
  if (C.tip !== C.hair) {
    const gr = ctx.createLinearGradient(0, -50, 0, 40);
    gr.addColorStop(0, rgba(C.tip, 0)); gr.addColorStop(1, rgba(C.tip, 0.85));
    ctx.fillStyle = gr; ctx.fillRect(-300, -50, 600, 200);
  }
  // reflet en dents de scie (anneau de lumière)
  {
    const up = [], dn = [];
    for (let i = 0; i <= 14; i++) {
      const x = -64 + i * 128 / 14, e = Math.abs(x) * 0.1;
      up.push(surf(H, x, -138 + e + (i % 2) * 8, 0, g, 60));
      dn.push(surf(H, x, (i % 2 ? -96 : -124) + e, 0, g, 60));
    }
    ctx.fillStyle = rgba(C.hairHi, 0.42);
    ctx.beginPath(); ctx.moveTo(up[0][0], up[0][1]);
    for (const p of up) ctx.lineTo(p[0], p[1]);
    for (let i = dn.length - 1; i >= 0; i--) ctx.lineTo(dn[i][0], dn[i][1]);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (who === 'demon') for (const s of [-1, 1]) atFace(s * 37, -112, 0.15, () => drawHorn(ctx, C, s, lw));
  if (who === 'suzu') atFace(-70, -96, 0.15, () => drawKanzashi(ctx));
}

// Buste habillé, encré (tourne avec la tête à 35 %)
function drawBodyV2(ctx, C, who, t, wind, H, lw, Lv) {
  const LN = C.line;
  const by = H.yaw * 0.35, cb = Math.cos(by), sb = Math.sin(by);
  const nx = -10 * H.sy;
  // cou
  ink(ctx, () => { ctx.beginPath(); ctx.moveTo(nx - 26, 40); ctx.lineTo(nx - 30, 180); ctx.lineTo(nx + 30, 180); ctx.lineTo(nx + 26, 40); ctx.closePath(); }, C.skin, lw, LN);
  ctx.fillStyle = rgba(C.skinSh, 0.95);
  ctx.beginPath(); ctx.moveTo(nx - 28, 70); ctx.quadraticCurveTo(nx + H.sy * 40, 150, nx + 28, 70); ctx.lineTo(nx + 30, 180); ctx.lineTo(nx - 30, 180); ctx.closePath(); ctx.fill();
  const shR = Lv[0] <= 0 ? 1 : -1;
  ctx.fillRect(shR > 0 ? nx + 8 : nx - 30, 70, 22, 110);

  ctx.save(); ctx.translate(sb * 70, 0); ctx.scale(cb, 1);
  const shade = (build, x0) => { // ombre latérale cel dans la pièce
    ctx.save(); build(); ctx.clip();
    ctx.fillStyle = 'rgba(10,5,25,0.28)';
    ctx.beginPath();
    if (shR > 0) { ctx.moveTo(x0, 150); ctx.bezierCurveTo(x0 + 50, 260, x0 + 10, 480, x0 + 40, 720); ctx.lineTo(400, 720); ctx.lineTo(400, 150); }
    else { ctx.moveTo(-x0, 150); ctx.bezierCurveTo(-x0 - 50, 260, -x0 - 10, 480, -x0 - 40, 720); ctx.lineTo(-400, 720); ctx.lineTo(-400, 150); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  // kimono
  const kim = () => { ctx.beginPath(); ctx.moveTo(-40, 150); ctx.quadraticCurveTo(-150, 165, -235, 230); ctx.lineTo(-300, 720); ctx.lineTo(300, 720); ctx.lineTo(235, 230); ctx.quadraticCurveTo(150, 165, 40, 150); ctx.closePath(); };
  ink(ctx, kim, C.kimono, lw, LN); shade(kim, 40);
  // col croisé
  const c1 = () => { ctx.beginPath(); ctx.moveTo(-44, 146); ctx.lineTo(-22, 146); ctx.lineTo(26, 300); ctx.lineTo(4, 304); ctx.closePath(); };
  const c2 = () => { ctx.beginPath(); ctx.moveTo(44, 146); ctx.lineTo(22, 146); ctx.lineTo(-8, 250); ctx.lineTo(-26, 240); ctx.closePath(); };
  ink(ctx, c2, C.collar, lw * 0.8, LN); ink(ctx, c1, C.collar, lw * 0.8, LN);
  ctx.fillStyle = 'rgba(40,30,70,0.25)'; c1(); ctx.save(); ctx.clip(); ctx.fillRect(10, 140, 40, 200); ctx.restore();
  // haori
  const flap = Math.sin(t * 2.5) * 6 * wind;
  const hl = () => { ctx.beginPath(); ctx.moveTo(-70, 158); ctx.quadraticCurveTo(-170, 168, -252 - flap, 240); ctx.lineTo(-334 - flap, 720); ctx.lineTo(-118, 720); ctx.lineTo(-60, 240); ctx.closePath(); };
  const hr = () => { ctx.beginPath(); ctx.moveTo(70, 158); ctx.quadraticCurveTo(170, 168, 252 + flap, 240); ctx.lineTo(334 + flap, 720); ctx.lineTo(118, 720); ctx.lineTo(60, 240); ctx.closePath(); };
  for (const [b, sx] of [[hl, -1], [hr, 1]]) {
    ink(ctx, b, C.haori, lw, LN);
    ctx.save(); b(); ctx.clip();
    if (who === 'ren') { // flammes bleues sur l'ourlet
      ctx.fillStyle = rgba(C.pattern, 0.95); ctx.strokeStyle = rgba(mix(C.pattern, '#ffffff', 0.5), 0.9); ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const x0 = sx * (110 + i * 52), y0 = 470 + (i % 2) * 34;
        ctx.beginPath(); ctx.moveTo(x0 - 28, 720);
        ctx.quadraticCurveTo(x0 - 32, y0 + 50, x0 + 6 * sx, y0); ctx.quadraticCurveTo(x0 - 4, y0 + 60, x0 + 30, 720); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    } else if (who === 'suzu') {
      const r = rng(77 + (sx > 0 ? 1 : 0));
      for (let i = 0; i < 9; i++) L.petal(ctx, sx * (110 + r() * 190), 270 + r() * 360, 2.4, r() * TAU, 0.95, '#ffc2dc', '#f27aab');
      ctx.fillStyle = rgba(C.pattern, 0.5); ctx.fillRect(-400, 660, 800, 60);
    } else if (who === 'demon') {
      const r = rng(78 + (sx > 0 ? 1 : 0));
      ctx.strokeStyle = rgba(C.pattern, 0.95); ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const x = sx * (130 + r() * 120), y = 330 + r() * 260;
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI / 2 + (k - 3) * 0.42;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 20, x + Math.cos(a) * 46, y + Math.sin(a) * 42 - 10);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    shade(b, 120);
    // plis
    ctx.strokeStyle = rgba(LN, 0.5); ctx.lineWidth = lw * 0.7;
    ctx.beginPath(); ctx.moveTo(sx * 150, 250); ctx.quadraticCurveTo(sx * 190, 420, sx * 170, 700); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 215, 300); ctx.quadraticCurveTo(sx * 240, 460, sx * 250, 700); ctx.stroke();
  }
  // revers
  for (const sx of [-1, 1]) {
    ink(ctx, () => { ctx.beginPath(); ctx.moveTo(sx * 58, 160); ctx.lineTo(sx * 74, 162); ctx.lineTo(sx * 110, 720); ctx.lineTo(sx * 90, 720); ctx.closePath(); }, C.haoriSh, lw * 0.7, LN);
  }
  // cordon
  ctx.strokeStyle = LN; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-64, 330); ctx.quadraticCurveTo(0, 352, 64, 330); ctx.stroke();
  ctx.strokeStyle = C.cord; ctx.lineWidth = 3.4; ctx.stroke();
  ink(ctx, () => { ctx.beginPath(); ctx.arc(0, 346, 7, 0, TAU); }, C.cord, lw * 0.6, LN);
  if (C.scarf) drawScarf(ctx, C, t, wind, lw, 1);
  ctx.restore();
}

// bande d'étoffe à largeur presque constante, bout effiloché
function clothTail(ctx, l, w, cut = 1) {
  const { pts } = lockCenter(l, 16);
  const N = pts.length - 1, A = [], B = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const ddx = b[0] - a[0], ddy = b[1] - a[1], ln = Math.hypot(ddx, ddy) || 1;
    const px = -ddy / ln, py = ddx / ln, hw = w / 2 * (1 - 0.3 * i / N);
    A.push([pts[i][0] - px * hw, pts[i][1] - py * hw]); B.push([pts[i][0] + px * hw, pts[i][1] + py * hw]);
  }
  smoothLine(ctx, A, true);
  const e = pts[N], ea = A[N], eb = B[N], d = [e[0] - pts[N - 1][0], e[1] - pts[N - 1][1]], dl = Math.hypot(...d) || 1;
  ctx.lineTo(ea[0] + d[0] / dl * 16 * cut, ea[1] + d[1] / dl * 16 * cut);
  ctx.lineTo(e[0] - d[0] / dl * 6, e[1] - d[1] / dl * 6);
  ctx.lineTo(eb[0] + d[0] / dl * 22 * cut, eb[1] + d[1] / dl * 22 * cut);
  smoothLine(ctx, B.reverse(), false);
  ctx.closePath();
  return pts;
}
// écharpe de Ren : tour de cou épais + pan qui flotte
function drawScarf(ctx, C, t, wind, lw, sc = 1) {
  const LN = C.line, fw = 0.35 + 0.65 * wind;
  const tail = [-60, 150, -250 + Math.sin(t * 2.3) * 14 * wind, 330 - 40 * wind, 70, 40, 34 * fw, t * 3.1];
  ink(ctx, () => { ctx.beginPath(); clothTail(ctx, tail, 66); }, C.scarf, lw, LN);
  ctx.save(); ctx.beginPath(); clothTail(ctx, tail, 66); ctx.clip();
  ctx.strokeStyle = C.scarfSh; ctx.lineWidth = lw * 1.4; strand(ctx, tail, 0.2, 0.05, 0.9);
  const { pts } = lockCenter(tail, 16), e = pts[16];
  ctx.fillStyle = C.scarfTip; ctx.beginPath(); ctx.arc(e[0], e[1], 52, 0, TAU); ctx.fill();
  ctx.restore();
  const wrap = () => {
    ctx.beginPath(); ctx.moveTo(-74, 104); ctx.quadraticCurveTo(0, 88, 74, 104);
    ctx.quadraticCurveTo(96, 140, 84, 186); ctx.quadraticCurveTo(0, 206, -84, 186);
    ctx.quadraticCurveTo(-96, 140, -74, 104); ctx.closePath();
  };
  ink(ctx, wrap, C.scarf, lw, LN);
  ctx.save(); wrap(); ctx.clip();
  ctx.strokeStyle = C.scarfSh; ctx.lineWidth = lw * 1.6;
  for (const [y, b] of [[122, 10], [146, 14], [168, 8]]) { ctx.beginPath(); ctx.moveTo(-90, y + 6); ctx.quadraticCurveTo(0, y + b, 90, y - 4); ctx.stroke(); }
  ctx.fillStyle = 'rgba(10,5,25,0.3)'; ctx.fillRect(30, 90, 80, 120);
  ctx.restore();
}

// Compat : buste brut (origine entre les yeux)
function bustRaw(ctx, who, E, t, o = {}) {
  headRaw(ctx, who, E, t, { body: true, lw: 1.8, ...o });
}

// Canvases hors-écran réutilisés
const OFF = { a: createCanvas(1200, 1200), b: createCanvas(1200, 1200) };
const OX = 600, OY = 470;
const SEED = { ren: 0.3, suzu: 1.7, demon: 2.9, master: 4.1, kid: 5.3 };

/**
 * Buste composité avec liseré lumineux et éclairage d'ambiance.
 * opt : x, y, s, flip, rot, yaw (rotation de la tête), light, rim, rimDir, rimA, grade, alpha, still (pas d'idle)
 */
function bust(ctx, who, E, t, opt) {
  const { x, y, s = 1.6, flip = false, rot = 0, rim = '#9fd0ff', rimDir = [6, -2], rimA = 1, grade = null, alpha = 1 } = opt;
  const a = OFF.a.getContext('2d'), b = OFF.b.getContext('2d');
  const sd = SEED[who] ?? 0, idle = opt.still ? 0 : 1;
  const autoYaw = (x < 600 ? 0.34 : x > 680 ? -0.34 : 0) * (flip ? -1 : 1);
  const m = E.mouth ?? 0;
  const yaw = (opt.yaw ?? autoYaw) + idle * (0.035 * Math.sin(t * 0.8 + sd) + 0.02 * Math.sin(t * 1.9 + sd * 2));
  const tilt = (E.tilt ?? 0) + idle * (0.018 * Math.sin(t * 0.6 + sd) + m * 0.02);
  const bob = idle * (2.2 * Math.sin(t * 1.7 + sd) + m * 3);
  a.setTransform(1, 0, 0, 1, 0, 0); a.clearRect(0, 0, 1200, 1200);
  a.translate(OX, OY); a.scale(s * (flip ? -1 : 1), s); a.rotate(rot);
  // corps fixe, tête qui bouge
  a.save(); a.translate(0, bob * 0.3);
  headRaw(a, who, { ...E }, t, { yaw, light: opt.light, lw: 1.8, pass: 'back' });
  drawBodyV2(a, CHARS[who], who, t, E.wind ?? 1, mkHead(yaw), 1.8, norm3(opt.light ?? [-0.5, -0.4, 0.78]));
  a.restore();
  a.save(); a.translate(0, bob); a.translate(0, 110); a.rotate(tilt); a.translate(0, -110);
  headRaw(a, who, E, t, { yaw, light: opt.light, lw: 1.8, pass: 'front' });
  a.restore();
  a.setTransform(1, 0, 0, 1, 0, 0);
  if (grade) {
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

// ───────────────────────── Personnages en pied ─────────────────────────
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
  guard: { head: [10, -172], neck: [6, -157], sh: [4, -147], hip: [-2, -92], eF: [30, -124], hF: [42, -134], eB: [14, -122], hB: [34, -130], kF: [26, -50], fF: [40, 0], kB: [-22, -48], fB: [-34, 0], sword: { a: -0.75, len: 118 } },
  windup: { head: [-2, -168], neck: [-4, -153], sh: [-6, -143], hip: [-4, -90], eF: [-20, -162], hF: [-30, -182], eB: [-28, -150], hB: [-26, -178], kF: [24, -50], fF: [38, 0], kB: [-24, -48], fB: [-40, 0], sword: { a: -2.6, len: 118 } },
  follow: { head: [40, -138], neck: [32, -126], sh: [26, -118], hip: [2, -70], eF: [56, -86], hF: [80, -60], eB: [46, -90], hB: [70, -64], kF: [56, -40], fF: [78, 0], kB: [-30, -34], fB: [-66, 0], sword: { a: 0.9, len: 124 } },
  // ── duel
  high: { head: [6, -174], neck: [3, -158], sh: [0, -148], hip: [-2, -94], eF: [16, -172], hF: [8, -198], eB: [-8, -170], hB: [4, -196], kF: [24, -50], fF: [36, 0], kB: [-22, -48], fB: [-36, 0], sword: { a: -2.25, len: 118 } },
  cut: { head: [30, -150], neck: [24, -136], sh: [20, -128], hip: [-2, -80], eF: [46, -138], hF: [72, -146], eB: [38, -134], hB: [62, -142], kF: [38, -44], fF: [58, 0], kB: [-34, -40], fB: [-70, 0], sword: { a: -0.55, len: 124 } },
  thrust: { head: [34, -150], neck: [27, -136], sh: [24, -128], hip: [0, -80], eF: [52, -124], hF: [80, -122], eB: [44, -120], hB: [72, -120], kF: [38, -44], fF: [56, 0], kB: [-34, -40], fB: [-72, 0], sword: { a: 0.02, len: 124 } },
  parry: { head: [0, -170], neck: [-2, -155], sh: [-4, -145], hip: [-6, -92], eF: [16, -150], hF: [30, -166], eB: [6, -150], hB: [24, -164], kF: [20, -50], fF: [32, 0], kB: [-26, -48], fB: [-42, 0], sword: { a: -1.35, len: 118 } },
  parryLow: { head: [-4, -166], neck: [-6, -151], sh: [-8, -141], hip: [-8, -88], eF: [14, -126], hF: [34, -116], eB: [2, -124], hB: [26, -114], kF: [18, -48], fF: [30, 0], kB: [-28, -46], fB: [-44, 0], sword: { a: 1.35, len: 118 } },
  lowready: { head: [12, -166], neck: [8, -151], sh: [4, -141], hip: [-4, -86], eF: [-8, -116], hF: [-16, -92], eB: [-16, -118], hB: [-12, -94], kF: [24, -46], fF: [40, 0], kB: [-28, -44], fB: [-46, 0], sword: { a: 2.7, len: 118 } },
  rise: { head: [14, -176], neck: [10, -160], sh: [6, -150], hip: [0, -96], eF: [30, -170], hF: [50, -188], eB: [24, -168], hB: [42, -184], kF: [16, -50], fF: [24, 0], kB: [-18, -48], fB: [-30, 0], sword: { a: -1.05, len: 124 } },
  dodge: { head: [-30, -158], neck: [-24, -144], sh: [-20, -136], hip: [-6, -88], eF: [-2, -122], hF: [14, -112], eB: [-40, -118], hB: [-56, -104], kF: [12, -48], fF: [26, 0], kB: [-28, -44], fB: [-46, 0], sword: { a: -0.5, len: 118 } },
  lock: { head: [26, -152], neck: [20, -138], sh: [16, -130], hip: [-4, -82], eF: [36, -122], hF: [54, -134], eB: [30, -118], hB: [50, -130], kF: [30, -44], fF: [50, 0], kB: [-34, -38], fB: [-64, 0], sword: { a: -0.9, len: 118 } },
  sweep: { head: [26, -132], neck: [20, -118], sh: [16, -110], hip: [-6, -62], eF: [42, -100], hF: [70, -96], eB: [34, -98], hB: [62, -94], kF: [36, -34], fF: [62, 0], kB: [-40, -18], fB: [-76, 0], sword: { a: 0.12, len: 124 } },
};

function lerpPose(a, b, u) {
  const o = {};
  for (const k of Object.keys(a)) {
    if (Array.isArray(a[k])) o[k] = [lerp(a[k][0], b[k][0], u), lerp(a[k][1], b[k][1], u)];
    else if (k === 'sword' && a[k] && b[k] && typeof a[k] === 'object' && typeof b[k] === 'object') o[k] = { a: lerp(a[k].a, b[k].a, u), len: lerp(a[k].len, b[k].len, u) };
    else o[k] = u < 0.5 ? a[k] : b[k];
  }
  return o;
}

// Lame de fils écarlates (démon) : sans garde, fils qui s'enroulent
function threadBlade(ctx, x, y, a, len, t, lw = 2, glowA = 0.6) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.shadowColor = '#ff1a3a'; ctx.shadowBlur = 18 * glowA;
  const g = ctx.createLinearGradient(0, -5, 0, 5);
  g.addColorStop(0, '#ffd0d8'); g.addColorStop(0.45, '#ff3050'); g.addColorStop(1, '#5a0010');
  ctx.fillStyle = '#12040a';
  ctx.beginPath(); ctx.moveTo(-14 - lw, -4 - lw); ctx.lineTo(4, -5.5 - lw); ctx.quadraticCurveTo(len * 0.6, -6 - lw, len + 4, -1); ctx.quadraticCurveTo(len * 0.6, 4 + lw, 4, 5 + lw); ctx.lineTo(-14 - lw, 4 + lw); ctx.closePath(); ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(4, -4); ctx.quadraticCurveTo(len * 0.6, -4.5, len, -1); ctx.quadraticCurveTo(len * 0.6, 3, 4, 3.5); ctx.lineTo(-12, 3); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,90,120,0.9)'; ctx.lineWidth = 0.9;
  for (let k = 0; k < 3; k++) { // fils enroulés
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const u = i / 24, xx = -12 + u * (len + 8); ctx.lineTo(xx, Math.sin(u * 22 + k * 2.1 + t * 9) * (3.5 - u * 2)); }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,60,90,0.7)'; ctx.lineWidth = 0.7;
  for (let k = 0; k < 4; k++) { // fils libres qui flottent à la poignée
    ctx.beginPath(); ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-30 - k * 6, 8 + Math.sin(t * 5 + k) * 10, -44 - k * 8, 14 + k * 6 + Math.sin(t * 4 + k * 2) * 8); ctx.stroke();
  }
  ctx.restore();
}

// Lame (poignée + garde + lame brillante)
function blade(ctx, x, y, a, len, opt = {}) {
  const { color = '#bfe6ff', glow = '#7fe3ff', glowA = 0.6, width = 5, hilt = '#1b1b24', tsuba = '#c8a24a', line = null, lw = 0 } = opt;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  if (line && lw) { ctx.fillStyle = line; ctx.fillRect(-32 - lw, -3.5 - lw, 30 + 2 * lw, 7 + 2 * lw); }
  ctx.fillStyle = hilt; ctx.fillRect(-32, -3.5, 30, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-30 + i * 7, -3.5); ctx.lineTo(-26 + i * 7, 3.5); ctx.moveTo(-26 + i * 7, -3.5); ctx.lineTo(-30 + i * 7, 3.5); ctx.stroke(); }
  if (line && lw) { ctx.fillStyle = line; ctx.beginPath(); ctx.ellipse(0, 0, 3 + lw, 10 + lw, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = tsuba; ctx.beginPath(); ctx.ellipse(0, 0, 3, 10, 0, 0, TAU); ctx.fill();
  ctx.shadowColor = glow; ctx.shadowBlur = 16 * glowA;
  const g = ctx.createLinearGradient(0, -width, 0, width);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, color); g.addColorStop(1, '#5a6a80');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(3, -width / 2); ctx.quadraticCurveTo(len * .6, -width / 2 - 3, len, -width / 2 - 4);
  ctx.lineTo(len - 10, width / 2); ctx.lineTo(3, width / 2); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  if (line && lw) { ctx.strokeStyle = rgba(line, 0.6); ctx.lineWidth = lw * 0.6; ctx.stroke(); }
  ctx.restore();
}

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
  mul: (a, k) => [a[0] * k, a[1] * k], lerp: (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)],
  norm: a => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; },
};

function limb(ctx, pts, w, fill, lw, line) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]);
  ctx.strokeStyle = line; ctx.lineWidth = w + 2 * lw; ctx.stroke();
  ctx.strokeStyle = fill; ctx.lineWidth = w; ctx.stroke();
}
// polygone qui suit une chaîne de points avec demi-largeurs
function ribbon(pts, ws) {
  const L1 = [], R1 = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const d = V.norm(V.sub(b, a)), n = [-d[1], d[0]];
    L1.push(V.add(pts[i], V.mul(n, ws[i]))); R1.push(V.sub(pts[i], V.mul(n, ws[i])));
  }
  return L1.concat(R1.reverse());
}

function defaultExpr(who, P, t) {
  const bl = (tt) => { const p = (tt % 3.7) / 3.7; return p > 0.96 ? 0.1 : 1; };
  const E = { eyeOpen: bl(t + (SEED[who] ?? 0)), angry: who === 'demon' ? 0.1 : 0.5 };
  if (who === 'demon') E.mouthShape = 'smirk';
  if (who === 'master') { E.eyeOpen = 0.45; E.angry = -0.2; }
  if (who === 'kid') { E.angry = -0.3; E.sad = 0.6; E.eyeOpen = 1.05; E.pupil = 0.8; E.mouth = 0.3; }
  return E;
}

function drawFigureColor(ctx, who, P, t, o) {
  const C = CHARS[who], LN = C.line, lw = o.lw;
  const wind = o.wind ?? 1;
  const fl = Math.sin(t * 7) * 8 * wind, fl2 = Math.sin(t * 7 + 1.3) * 10 * wind;
  const sh = P.sh, hip = P.hip, hd = P.head;
  const up = V.norm(V.sub(sh, hip)), n = [-up[1], up[0]];   // n : vers l'avant
  const dk = (c, k = 0.3) => mix(c, '#05040c', k);
  const k = 0.117;
  const tilt = Math.atan2(hd[0] - P.neck[0], P.neck[1] - hd[1]);
  const lean = hd[0] - hip[0];
  const E = { ...defaultExpr(who, P, t), ...(o.E || {}) };
  if (!E.stream) E.stream = [-(Math.max(0, lean - 6) * 2.4 + 20 * wind), -Math.max(0, lean - 6) * 0.6];
  const yaw = o.yaw ?? 0.72;
  const headAt = (pass) => {
    ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(tilt); ctx.scale(k, k); ctx.translate(0, 22);
    headRaw(ctx, who, E, t, { yaw, lw: lw / k, pass, light: o.light ?? [-0.3, -0.5, 0.8] });
    ctx.restore();
  };
  const hasSword = P.sword && typeof P.sword === 'object' && o.showSword !== false;
  const sheathed = P.sword === 'sheath' || P.sword === 'iai';
  const wearsSword = who !== 'master' && who !== 'kid' && (who !== 'demon' || sheathed);

  // 0. pan d'écharpe (derrière tout)
  const scarfTail = C.scarf ? [P.neck[0] - 2, P.neck[1] + 6, P.neck[0] - 44 - 20 * wind + Math.min(0, E.stream[0]) * 0.2, P.neck[1] + 40 - 12 * wind, 11, 10, 12 * (0.35 + 0.65 * wind), t * 3.4] : null;
  if (scarfTail) {
    ink(ctx, () => { ctx.beginPath(); clothTail(ctx, scarfTail, 11, 0.18); }, C.scarf, lw, LN);
    ctx.save(); ctx.beginPath(); clothTail(ctx, scarfTail, 11, 0.18); ctx.clip();
    const { pts } = lockCenter(scarfTail, 16); ctx.fillStyle = C.scarfTip; ctx.beginPath(); ctx.arc(pts[16][0], pts[16][1], 9, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 1. cheveux de dos
  headAt('back');
  // 2. pan arrière du haori
  const hem = V.add(hip, V.mul(up, -30));
  const backPanel = [V.add(sh, V.mul(n, 6)), V.add(sh, V.mul(n, -16)), [hip[0] - 26 - fl, (sh[1] + hip[1]) / 2 + 8], [hip[0] - 46 - fl2 * 1.4, hem[1] + 4 + fl * 0.3], [hip[0] - 30 - fl * 1.2, hem[1] + 12 + fl2 * 0.2], [hip[0] - 10 - fl * 0.6, hem[1] + 6], [hip[0] + 12, hem[1] - 2]];
  ink(ctx, () => polyPath(ctx, backPanel), dk(C.haori, 0.22), lw, LN);
  if (who === 'ren' || who === 'demon' || who === 'suzu') {
    ctx.save(); polyPath(ctx, backPanel); ctx.clip();
    if (who === 'ren') {
      ctx.fillStyle = rgba(C.pattern, 0.9);
      for (let i = 0; i < 4; i++) { const x0 = hip[0] - 44 + i * 16 - fl * 0.8; ctx.beginPath(); ctx.moveTo(x0 - 8, hem[1] + 16); ctx.quadraticCurveTo(x0 - 6, hem[1] - 4, x0 + 2, hem[1] - 16 - (i % 2) * 6); ctx.quadraticCurveTo(x0, hem[1] - 2, x0 + 8, hem[1] + 16); ctx.fill(); }
    } else if (who === 'suzu') {
      ctx.fillStyle = rgba(C.pattern, 0.8); ctx.fillRect(hip[0] - 80, hem[1] - 4, 120, 30);
    } else {
      ctx.strokeStyle = rgba(C.pattern, 0.9); ctx.lineWidth = 1.4;
      const x = hip[0] - 26 - fl * 0.6, y = hem[1] - 8;
      for (let q = 0; q < 5; q++) { const a = -Math.PI / 2 + (q - 2) * 0.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 9); ctx.stroke(); }
    }
    ctx.restore();
  }
  // 3. bras arrière
  const arm = (e, h, back) => {
    const f = back ? 0.3 : 0;
    const sho = V.add(sh, V.mul(n, back ? -4 : 3));
    // manche du haori
    limb(ctx, [sho, e], 13, dk(C.haori, 0.12 + f), lw, LN);
    const A = V.lerp(sho, e, 0.45);
    const flap = [A, e, [e[0] - 4 - fl * 0.4, e[1] + 22], [A[0] - 6 - fl * 0.3, A[1] + 20]];
    ink(ctx, () => polyPath(ctx, flap), dk(C.haori, 0.2 + f), lw, LN);
    // avant-bras (manche du kimono)
    limb(ctx, [e, V.lerp(e, h, 0.85)], 8.5, dk(C.kimono, f * 0.5), lw, LN);
    // main
    ink(ctx, () => { ctx.beginPath(); ctx.arc(h[0], h[1], 5, 0, TAU); }, dk(C.skin, f * 0.6), lw * 0.8, LN);
  };
  arm(P.eB, P.hB, true);
  // 4. jambes (hakama)
  const leg = (kn, ft, back) => {
    const f = back ? 0.28 : 0;
    const a0 = V.add(hip, V.mul(n, back ? -3 : 3));
    const ank = V.lerp(kn, ft, 0.88);
    const pts = [a0, kn, ank];
    ink(ctx, () => polyPath(ctx, ribbon(pts, [12, 12.5, 16])), dk(C.hakama, f), lw, LN);
    // pli
    ctx.strokeStyle = rgba(dk(C.hakamaSh, 0.2), 0.9); ctx.lineWidth = lw * 0.7;
    ctx.beginPath(); ctx.moveTo(...V.lerp(a0, kn, 0.3)); ctx.lineTo(...V.lerp(kn, ank, 0.9)); ctx.stroke();
    // pied (tabi + sandale)
    const d = V.norm(V.sub(ft, kn)), fd = [d[1], -d[0]];
    const toe = V.add(ft, V.mul(fd, 13)), heel = V.add(ft, V.mul(fd, -4));
    limb(ctx, [heel, toe], 7, dk(C.tabi, f * 0.7), lw, LN);
    ctx.strokeStyle = dk(C.sole, f); ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(...V.add(heel, V.mul(d, 4))); ctx.lineTo(...V.add(toe, V.mul(d, 4))); ctx.stroke();
  };
  leg(P.kB, P.fB, true);
  leg(P.kF, P.fF, false);
  // 5. cou
  limb(ctx, [sh, V.lerp(sh, P.neck, 1.2)], 8.5, C.skin, lw, LN);
  // 6. torse
  const tor = [V.add(sh, V.mul(n, 15)), V.add(sh, V.mul(n, -16)), V.add(hip, V.mul(n, -13)), V.add(hip, V.mul(n, 13))];
  ink(ctx, () => polyPath(ctx, tor), C.kimono, lw, LN);
  // col en V
  ctx.save(); polyPath(ctx, tor); ctx.clip();
  const cTop = V.add(sh, V.mul(n, 6)), cBot = V.add(V.lerp(sh, hip, 0.5), V.mul(n, 13));
  limb(ctx, [V.add(cTop, V.mul(n, -6)), cBot], 4, C.collar, lw * 0.6, LN);
  // obi
  const o0 = V.lerp(sh, hip, 0.72), o1 = V.lerp(sh, hip, 0.98);
  ink(ctx, () => polyPath(ctx, [V.add(o0, V.mul(n, 20)), V.add(o0, V.mul(n, -20)), V.add(o1, V.mul(n, -20)), V.add(o1, V.mul(n, 20))]), C.obi, lw * 0.7, LN);
  ctx.restore();
  // haori sur le torse (dos/côté), ouvert devant
  const hp = [V.add(sh, V.mul(n, 4)), V.add(sh, V.mul(n, -17)), V.add(hip, V.mul(n, -15)), [hem[0] - 18 - fl * 0.5, hem[1] + 4], [hem[0] + 2, hem[1] + 2], V.add(V.lerp(sh, hip, 0.7), V.mul(n, 1))];
  ink(ctx, () => polyPath(ctx, hp), C.haori, lw, LN);
  ctx.save(); polyPath(ctx, hp); ctx.clip();
  ctx.fillStyle = 'rgba(8,4,20,0.25)'; polyPath(ctx, [V.add(sh, V.mul(n, -8)), V.add(sh, V.mul(n, -30)), V.add(hem, V.mul(n, -40)), V.add(hem, V.mul(n, -10))]); ctx.fill();
  if (who === 'ren') { ctx.fillStyle = rgba(C.pattern, 0.9); for (let i = 0; i < 2; i++) { const x0 = hem[0] - 12 + i * 10; ctx.beginPath(); ctx.moveTo(x0 - 6, hem[1] + 8); ctx.quadraticCurveTo(x0 - 4, hem[1] - 6, x0 + 1, hem[1] - 14); ctx.quadraticCurveTo(x0, hem[1] - 2, x0 + 6, hem[1] + 8); ctx.fill(); } }
  if (who === 'suzu') { L.petal(ctx, hem[0] - 8, hem[1] - 16, 0.5, 1, 1, '#ffc2dc', '#f27aab'); L.petal(ctx, sh[0] - 6, sh[1] + 20, 0.5, 2, 1, '#ffc2dc', '#f27aab'); }
  ctx.restore();
  // 7. fourreau
  if (wearsSword) {
    const ang = P.sword === 'iai' ? Math.PI * 1.06 : Math.PI * 0.86;
    const base = [hip[0] + 8, hip[1] - 6];
    const end = [base[0] + Math.cos(ang) * 78, base[1] + Math.sin(ang) * 78];
    limb(ctx, [base, end], 4.2, C.saya, lw * 0.7, LN);
    ctx.strokeStyle = rgba(C.tsuba, 0.8); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(...V.lerp(base, end, 0.93)); ctx.lineTo(...end); ctx.stroke();
    if (sheathed) {
      const hilt = [base[0] - Math.cos(ang) * 26, base[1] - Math.sin(ang) * 26];
      limb(ctx, [base, hilt], 4.6, C.hilt, lw * 0.7, LN);
      ink(ctx, () => { ctx.beginPath(); ctx.ellipse(base[0], base[1], 2.6, 8, ang, 0, TAU); }, C.tsuba, lw * 0.5, LN);
    }
  }
  // 8. bras avant + sabre
  if (hasSword && who === 'demon') threadBlade(ctx, P.hF[0], P.hF[1], P.sword.a, P.sword.len, t, lw, o.swordA ?? 0.6);
  else if (hasSword) {
    const sc = who === 'suzu' ? '#ffd6ea' : who === 'demon' ? '#ffd0d6' : '#cfeaff';
    blade(ctx, P.hF[0], P.hF[1], P.sword.a, P.sword.len, { glow: o.swordGlow, glowA: o.swordA, color: sc, hilt: C.hilt, tsuba: C.tsuba, line: LN, lw });
  }
  if (C.scarf) { // tour de cou
    const a = V.lerp(sh, P.neck, 0.15), b2 = V.lerp(sh, P.neck, 1.05);
    limb(ctx, [a, b2], 11.5, C.scarf, lw, LN);
    ctx.strokeStyle = C.scarfSh; ctx.lineWidth = lw * 0.8;
    ctx.beginPath(); ctx.moveTo(...V.add(V.lerp(a, b2, 0.5), V.mul(n, -10))); ctx.lineTo(...V.add(V.lerp(a, b2, 0.45), V.mul(n, 10))); ctx.stroke();
  }
  arm(P.eF, P.hF, false);
  // 9. tête
  headAt('front');
  if (who === 'master') { // chapeau de paille conique
    ctx.save(); ctx.translate(hd[0], hd[1]); ctx.rotate(tilt);
    ink(ctx, () => { ctx.beginPath(); ctx.moveTo(-40, -4); ctx.lineTo(2, -30); ctx.lineTo(44, -4); ctx.quadraticCurveTo(2, -10, -40, -4); ctx.closePath(); }, C.kasa, lw, LN);
    ctx.strokeStyle = rgba(C.kasaSh, 0.9); ctx.lineWidth = lw * 0.6;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(2, -30); ctx.lineTo(-40 + i * 14, -6); ctx.stroke(); }
    ctx.fillStyle = 'rgba(30,15,5,0.25)'; ctx.beginPath(); ctx.moveTo(2, -30); ctx.lineTo(44, -4); ctx.quadraticCurveTo(22, -7, 2, -8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ── silhouette (mode contre-jour / impact) : version v1
function figureShapes(ctx, P, who, color, t, wind, hairColor) {
  const C = CHARS[who];
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const fl = Math.sin(t * 7) * 8 * wind, fl2 = Math.sin(t * 7 + 1.3) * 10 * wind;
  ctx.fillStyle = hairColor || color;
  const [hx, hy] = P.head;
  ctx.beginPath();
  if (C.style === 'long') { lock(ctx, hx + 2, hy - 12, hx - 48 - fl, hy + 40, 26, 10); lock(ctx, hx, hy + 4, hx - 26 - fl2, hy + 56, 22, 6); }
  else if (C.style === 'demon') { lock(ctx, hx, hy - 8, hx - 60 - fl, hy + 80, 34, 14); lock(ctx, hx - 4, hy, hx - 40 - fl2, hy + 110, 28, 10); }
  else if (C.style === 'master') { lock(ctx, hx + 6, hy + 8, hx + 4, hy + 34, 14, -2); }
  else { for (let i = 0; i < 6; i++) { const a = Math.PI * (0.65 + i * 0.16); lock(ctx, hx, hy - 4, hx + Math.cos(a) * 30 - fl * .4, hy + Math.sin(a) * 26 - 4, 14, 3); } }
  ctx.fill();
  ctx.fillStyle = color;
  const [sx, sy] = P.sh, [px, py] = P.hip;
  ctx.beginPath();
  ctx.moveTo(sx + 12, sy + 2); ctx.lineTo(sx - 14, sy);
  ctx.quadraticCurveTo(px - 26 - fl, (sy + py) / 2 + 6, px - 46 - fl2 * 1.4, py + 30 + fl * .3);
  ctx.lineTo(px - 34 - fl * 1.2, py + 38 + fl2 * .2); ctx.lineTo(px - 18 - fl * .6, py + 30); ctx.lineTo(px + 14, py + 22);
  ctx.closePath(); ctx.fill();
  const leg = (k, f) => {
    ctx.beginPath(); ctx.moveTo(px - 12, py); ctx.lineTo(px + 12, py);
    ctx.lineTo(k[0] + 10, k[1]); ctx.lineTo(f[0] + 14, f[1]); ctx.lineTo(f[0] - 14, f[1]); ctx.lineTo(k[0] - 10, k[1]);
    ctx.closePath(); ctx.fill();
  };
  leg(P.kB, P.fB); leg(P.kF, P.fF);
  ctx.beginPath(); ctx.moveTo(sx - 16, sy); ctx.lineTo(sx + 16, sy); ctx.lineTo(px + 13, py); ctx.lineTo(px - 13, py); ctx.closePath(); ctx.fill();
  const arm = (e, h) => {
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(sx, sy + 4); ctx.lineTo(e[0], e[1]); ctx.lineTo(h[0], h[1]); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy + 2); ctx.lineTo(e[0] - 4, e[1] + 2); ctx.lineTo(e[0] - 10 - fl * .4, e[1] + 16); ctx.lineTo(e[0] + 4, e[1] + 6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(h[0], h[1], 5.5, 0, TAU); ctx.fill();
  };
  arm(P.eB, P.hB); arm(P.eF, P.hF);
  ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(P.neck[0], P.neck[1]); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(hx, hy, 15, 17, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = hairColor || color;
  ctx.beginPath();
  if (C.style === 'master') { ctx.moveTo(hx - 44, hy - 2); ctx.lineTo(hx + 2, hy - 30); ctx.lineTo(hx + 46, hy - 2); ctx.quadraticCurveTo(hx, hy - 8, hx - 44, hy - 2); }
  else if (C.style === 'spiky') for (let i = 0; i < 7; i++) { const a = Math.PI * (1.0 + i * 0.17); lock(ctx, hx, hy - 2, hx + Math.cos(a) * 28 - fl * .2, hy + Math.sin(a) * 26, 14, 4); }
  else { lock(ctx, hx - 4, hy - 16, hx + 14, hy + 8, 22, 4); lock(ctx, hx - 6, hy - 14, hx - 16, hy + 20, 20, 3); ctx.ellipse(hx - 2, hy - 6, 16, 14, 0, Math.PI, TAU); }
  ctx.fill();
  if (C.style === 'long') { ctx.beginPath(); lock(ctx, hx - 2, hy - 18, hx - 40 - fl * 1.2, hy + 10, 14, -8); ctx.fill(); }
  if (C.style === 'demon') {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(hx + 2, hy - 14); ctx.quadraticCurveTo(hx + 8, hy - 30, hx + 20, hy - 36); ctx.quadraticCurveTo(hx + 10, hy - 24, hx + 9, hy - 12); ctx.fill();
  }
  if ((P.sword === 'sheath' || P.sword === 'iai' || who !== 'demon') && who !== 'master' && who !== 'kid') {
    const ang = P.sword === 'iai' ? Math.PI * 1.06 : Math.PI * 0.86;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(px + 10, py - 6); ctx.lineTo(px + 10 + Math.cos(ang) * 100, py - 6 + Math.sin(ang) * 100); ctx.stroke();
    if (P.sword === 'sheath' || P.sword === 'iai') {
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px + 10, py - 6); ctx.lineTo(px + 10 - Math.cos(ang) * 30, py - 6 - Math.sin(ang) * 30); ctx.stroke();
    }
  }
}

function figureSil(ctx, who, opt, t) {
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

// Hors-écran pour les personnages en couleur (marge autour de l'image)
const FW = 1700, FH = 1100, FOX = 210, FOY = 190;
const FIG = { a: createCanvas(FW, FH), b: createCanvas(FW, FH) };

/**
 * Personnage en pied en couleur, encré, avec liseré.
 * opt: x, y (pieds), s, face (1 droite, -1 gauche), pose, rot, rim, rimDir, rimA, rimBlur,
 *      swordGlow, swordA, showSword, wind, E (expression), yaw (tête), tint (couleur rgba),
 *      shade ([couleur, alpha] dégradé vertical bas), sil (silhouette v1), fill, alpha
 */
// jambes plus longues (proportions élancées) : étire hanche→pieds, pieds gardés au sol
function stretchPose(P, L) {
  if (L === 1) return P;
  const Q = { ...P }, h = P.hip, dy = h[1] * (L - 1);
  for (const k of ['kF', 'kB', 'fF', 'fB']) if (P[k]) Q[k] = [h[0] + (P[k][0] - h[0]) * L, h[1] + (P[k][1] - h[1]) * L];
  for (const k in Q) { const v = Q[k]; if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number') Q[k] = [v[0], v[1] + dy]; }
  return Q;
}
function figure(ctx, who, opt, t) {
  if (opt.sil) return figureSil(ctx, who, opt, t);
  const { x, y, s = 1, face = 1, rot = 0, rim = '#9fd0ff', rimDir = [3, -1], rimA = 1, rimBlur = 10, tint = null, alpha = 1 } = opt;
  let P = typeof opt.pose === 'string' ? POSES[opt.pose] : opt.pose;
  if (opt.idle !== false) { // respiration / balancement
    const sd = SEED[who] ?? 0, b = Math.sin(t * 1.9 + sd) * 1.1, m = (opt.E && opt.E.mouth) || 0;
    P = { ...P };
    for (const k of ['head', 'neck', 'sh', 'eF', 'hF', 'eB', 'hB']) {
      const f = k === 'head' ? 1 : k === 'neck' ? 0.9 : k === 'sh' ? 0.8 : 0.5;
      P[k] = [P[k][0] + (k === 'head' ? Math.sin(t * 0.9 + sd) * 0.8 : 0), P[k][1] + b * f + (k === 'head' ? m * 1.2 : 0)];
    }
  }
  P = stretchPose(P, opt.legs ?? 1.1);
  const R = s * 330;
  const x0 = Math.max(-FOX, Math.floor(x - R)), x1 = Math.min(FW - FOX, Math.ceil(x + R));
  const y0 = Math.max(-FOY, Math.floor(y - R)), y1 = Math.min(FH - FOY, Math.ceil(y + s * 150));
  if (x1 <= x0 || y1 <= y0) return;
  const w = x1 - x0, h = y1 - y0, sx0 = x0 + FOX, sy0 = y0 + FOY;
  const a = FIG.a.getContext('2d'), b = FIG.b.getContext('2d');
  a.setTransform(1, 0, 0, 1, 0, 0); a.globalCompositeOperation = 'source-over'; a.clearRect(sx0, sy0, w, h);
  a.save(); a.beginPath(); a.rect(sx0, sy0, w, h); a.clip();
  a.translate(x + FOX, y + FOY); a.rotate(rot); a.scale(s * face, s);
  drawFigureColor(a, who, P, t, { lw: (opt.lw ?? 2.1) / s, wind: opt.wind, E: opt.E, yaw: opt.yaw, swordGlow: opt.swordGlow ?? '#7fe3ff', swordA: opt.swordA ?? 0.6, showSword: opt.showSword, light: opt.light });
  a.restore();
  if (tint || opt.shade) {
    a.save(); a.beginPath(); a.rect(sx0, sy0, w, h); a.clip();
    a.globalCompositeOperation = 'source-atop';
    if (tint) { a.fillStyle = tint; a.fillRect(sx0, sy0, w, h); }
    if (opt.shade) {
      const g = a.createLinearGradient(0, y + FOY - s * 180, 0, y + FOY);
      g.addColorStop(0, rgba(opt.shade[0], 0)); g.addColorStop(1, rgba(opt.shade[0], opt.shade[1]));
      a.fillStyle = g; a.fillRect(sx0, sy0, w, h);
    }
    a.restore();
  }
  ctx.save();
  if (rimA > 0) {
    b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'source-over'; b.clearRect(sx0, sy0, w, h);
    b.drawImage(FIG.a, sx0, sy0, w, h, sx0, sy0, w, h);
    b.globalCompositeOperation = 'source-in'; b.fillStyle = rim; b.fillRect(sx0, sy0, w, h);
    b.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.globalAlpha = alpha * rimA; ctx.shadowColor = rim; ctx.shadowBlur = rimBlur;
    ctx.drawImage(FIG.b, sx0, sy0, w, h, x0 + rimDir[0], y0 + rimDir[1], w, h);
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(FIG.a, sx0, sy0, w, h, x0, y0, w, h);
  ctx.restore();
}

module.exports = { stretchPose, threadBlade, CHARS, bust, bustRaw, headRaw, drawEye, figure, POSES, lerpPose, blade };
