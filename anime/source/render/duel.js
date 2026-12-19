// Moteur de chorégraphie de duel : poses-clés, traînées de lame, arrêts sur image, étincelles
'use strict';
const L = require('./lib');
const Ch = require('./chars');
const { lerp, clamp, rgba, TAU, rng } = L;
const { POSES, lerpPose, figure, stretchPose } = Ch;

const HS = 2 / 24; // arrêt sur image à chaque choc (2 images)

function ease(e, u) {
  u = clamp(u);
  if (e === 'snap') return 1 - Math.pow(1 - u, 4);          // frappe : part très vite, se pose net
  if (e === 'lin') return u;
  if (e === 'in') return u * u * u;
  if (e === 'out') return 1 - Math.pow(1 - u, 2);
  if (e === 'hold') return u < 1 ? 0 : 1;
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}
const gp = p => (typeof p === 'string' ? POSES[p] : p);

// keys : [{t, pose, x, y, rot?, e?}] (e = courbe pour arriver sur cette clé)
function sample(keys, t) {
  const k0 = keys[0];
  if (t <= k0.t) return { P: gp(k0.pose), x: k0.x, y: k0.y, rot: k0.rot || 0 };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t < b.t) {
      const u = ease(b.e || 'io', (t - a.t) / Math.max(1e-6, b.t - a.t));
      const pa = gp(a.pose), pb = gp(b.pose), P = lerpPose(pa, pb, u);
      if (b.short && P.sword && typeof P.sword === 'object' && typeof pa.sword === 'object' && typeof pb.sword === 'object' && pa.sword && pb.sword) {
        let d = pb.sword.a - pa.sword.a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
        P.sword = { ...P.sword, a: pa.sword.a + d * u };
      }
      return { P, x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), rot: lerp(a.rot || 0, b.rot || 0, u), seg: i + 1 };
    }
  }
  const k = keys[keys.length - 1];
  return { P: gp(k.pose), x: k.x, y: k.y, rot: k.rot || 0, seg: keys.length };
}
// segment de frappe (clé d'arrivée en 'snap' ou marquée tr) contenant t
function strikeSeg(keys, t) {
  for (let i = 1; i < keys.length; i++) if (t >= keys[i - 1].t && t < keys[i].t) return (keys[i].e === 'snap' || keys[i].tr) && !keys[i].notr ? i : -1;
  return -1;
}

// temps réel -> temps d'action (gèle l'action HS secondes après chaque choc)
function makeWarp(realContacts, hs = HS) {
  return t => { let a = t; for (const r of realContacts) if (t > r) a -= Math.min(t - r, hs); return a; };
}
// chocs réels -> temps d'action
function actionTimes(realContacts, hs = HS) { return realContacts.map((r, i) => r - i * hs); }

// points de la lame dans l'écran
function bladePts(st, s, face, legs = 1.1) {
  const Q = stretchPose(st.P, legs), sw = Q.sword;
  if (!sw || typeof sw !== 'object') return null;
  const h = Q.hF, ca = Math.cos(sw.a), sa = Math.sin(sw.a);
  const r = st.rot || 0, cr = Math.cos(r), sr = Math.sin(r);
  const toW = (px, py) => { const X = px * s * face, Y = py * s; return [st.x + X * cr - Y * sr, st.y + X * sr + Y * cr]; };
  const at = f => toW(h[0] + ca * sw.len * f, h[1] + sa * sw.len * f);
  return { hand: toW(h[0], h[1]), tip: at(1), mid: at(0.32), at };
}

// décale x de l'attaquant pour que sa lame touche celle du défenseur au choc
function alignX(attSt, sA, fA, defSt, sD, fD) {
  const A = bladePts({ ...attSt, x: 0 }, sA, fA), D = bladePts(defSt, sD, fD);
  if (!A || !D) return attSt.x;
  const dh = D.hand, dt = D.tip, dy = dt[1] - dh[1];
  for (const f of [0.72, 0.62, 0.82, 0.52, 0.9, 0.45]) {
    const p = A.at(f);
    if (Math.abs(dy) > 8) {
      const u = (p[1] - dh[1]) / dy;
      if (u >= 0.25 && u <= 0.92) return lerp(dh[0], dt[0], u) - p[0];
    }
  }
  const p = A.at(0.7);
  return lerp(dh[0], dt[0], 0.55) - p[0];
}

// point de contact (intersection des deux lames, sinon milieu des points les plus proches)
function contactPoint(a, b) {
  if (!a || !b) return null;
  const [x1, y1] = a.hand, [x2, y2] = a.tip, [x3, y3] = b.hand, [x4, y4] = b.tip;
  const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(den) > 1e-6) {
    const u = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den, v = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
    if (u > 0.1 && u <= 1.05 && v > 0.1 && v <= 1.05) return [x1 + u * (x2 - x1), y1 + u * (y2 - y1)];
  }
  let best = null, bd = 1e9;
  for (let i = 2; i <= 10; i++) for (let j = 2; j <= 10; j++) {
    const p = a.at(i / 10), q = b.at(j / 10), d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < bd) { bd = d; best = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }
  }
  return best;
}

// traînée de lame façon anime : croissant coloré + arête blanche
function trail(ctx, keys, ta, s, face, opt = {}) {
  const n = opt.n ?? 12, dt = opt.dt ?? 0.01, color = opt.color ?? '#7fc8ff';
  // seulement pendant une frappe (et un court instant après)
  let t0 = ta, fade = 1, j = strikeSeg(keys, ta);
  if (j < 0) {
    for (let i = 1; i < keys.length; i++) if ((keys[i].e === 'snap' || keys[i].tr) && !keys[i].notr && keys[i].t <= ta && ta - keys[i].t < 0.12) { j = i; t0 = keys[i].t - 1e-4; fade = 1 - (ta - keys[i].t) / 0.12; }
    if (j < 0) return;
  }
  const segStart = keys[j - 1].t;
  const pts = [];
  for (let i = 0; i <= n; i++) { const ti = t0 - i * dt; if (ti < segStart) break; const b = bladePts(sample(keys, ti), s, face); if (!b) break; pts.push(b); }
  if (pts.length < 3) return;
  let mv = 0;
  for (let i = 1; i < pts.length; i++) mv += Math.hypot(pts[i].tip[0] - pts[i - 1].tip[0], pts[i].tip[1] - pts[i - 1].tip[1]);
  const a0 = clamp((mv - 30) / 140) * (opt.alpha ?? 1) * fade;
  if (a0 <= 0) return;
  const N = pts.length - 1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = color; ctx.shadowBlur = 24;
  for (let i = 0; i < N; i++) {
    const A = pts[i], B = pts[i + 1], al = a0 * Math.pow(1 - i / N, 1.3);
    ctx.fillStyle = rgba(color, 0.5 * al);
    ctx.beginPath(); ctx.moveTo(...A.tip); ctx.lineTo(...B.tip); ctx.lineTo(...B.mid); ctx.lineTo(...A.mid); ctx.closePath(); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.lineCap = 'round'; ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < N; i++) {
    ctx.globalAlpha = a0 * (1 - i / N); ctx.lineWidth = (opt.w ?? 7) * (1 - i / N) + 1;
    ctx.beginPath(); ctx.moveTo(...pts[i].tip); ctx.lineTo(...pts[i + 1].tip); ctx.stroke();
  }
  ctx.restore();
}

// éclat de choc : étoile à 4 branches + onde + étincelles
function impactFx(ctx, x, y, d, opt = {}) {
  const life = opt.life ?? 0.5, color = opt.color ?? '#ffd27a', big = opt.big ?? 1;
  if (d < 0 || d > life) return;
  const u = d / life, r = rng(opt.seed ?? 3);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // onde de choc
  ctx.strokeStyle = rgba('#ffffff', 0.8 * (1 - u)); ctx.lineWidth = 10 * (1 - u) + 1;
  ctx.beginPath(); ctx.ellipse(x, y, 30 + 260 * big * Math.sqrt(u), (30 + 260 * big * Math.sqrt(u)) * 0.55, opt.tilt ?? 0, 0, TAU); ctx.stroke();
  // étoile
  if (u < 0.45) {
    const k = 1 - u / 0.45, Lr = 190 * Math.sqrt(big) * k + 40, wr = 12 * Math.sqrt(big) * k + 2, rot = opt.rot ?? 0.3;
    ctx.fillStyle = rgba('#ffffff', 0.95 * k); ctx.shadowColor = color; ctx.shadowBlur = 30;
    for (const a of [rot, rot + Math.PI / 2]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-Lr, 0); ctx.quadraticCurveTo(0, -wr, Lr, 0); ctx.quadraticCurveTo(0, wr, -Lr, 0); ctx.fill();
      ctx.restore();
    }
    L.glowCircle(ctx, x, y, 100 * Math.sqrt(big) * k + 20, color, 0.9 * k);
  }
  ctx.restore();
  // étincelles longues
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < (opt.n ?? 36); i++) {
    const a = (opt.dir ?? 0) + (r() - 0.5) * TAU * (opt.spread ?? 1), v = (500 + r() * 900) * big, tt = d * (0.7 + r() * 0.5);
    const px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + 700 * tt * tt;
    const al = clamp(1 - tt / life);
    ctx.strokeStyle = rgba(i % 3 ? color : '#ffffff', al); ctx.lineWidth = 1.5 + r() * 2.5;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - Math.cos(a) * v * 0.04, py - (Math.sin(a) * v + 1400 * tt) * 0.04); ctx.stroke();
  }
  ctx.restore();
}

// Un duel complet : renvoie une fonction de rendu (ctx, T, opts)
// spec : { fighters: {ren:{keys, s, face, opt}, demon:{...}}, contacts: [real times], fx: [...] }
function drawDuel(ctx, T, spec) {
  const warp = makeWarp(spec.contacts);
  const ta = warp(T.lt);
  const order = spec.order || Object.keys(spec.fighters);
  const states = {};
  for (const who of order) {
    const F = spec.fighters[who];
    const st = sample(F.keys, ta);
    states[who] = st;
    figure(ctx, who, { ...F.opt, x: st.x, y: st.y, rot: st.rot, s: F.s, face: F.face, pose: st.P }, T.t);
  }
  for (const who of order) {
    const F = spec.fighters[who];
    if (F.trail !== false) trail(ctx, F.keys, ta, F.s, F.face, { color: F.trailColor, w: F.trailW });
  }
  // chocs
  spec.contacts.forEach((c, i) => {
    const d = T.lt - c;
    if (d < -0.01 || d > 0.7) return;
    const at = actionTimes(spec.contacts)[i];
    const pts = order.map(w => bladePts(sample(spec.fighters[w].keys, at), spec.fighters[w].s, spec.fighters[w].face));
    const cp = contactPoint(pts[0], pts[1]);
    if (cp) impactFx(ctx, cp[0], cp[1], Math.max(0, d), { seed: 7 + i, color: (spec.sparkColor && spec.sparkColor[i]) || '#ffd27a', big: (spec.big && spec.big[i]) || 1, rot: 0.3 + i * 0.7 });
  });
  return { states, ta };
}

module.exports = { HS, ease, sample, makeWarp, actionTimes, bladePts, alignX, contactPoint, trail, impactFx, drawDuel };
