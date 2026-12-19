// Rendu des images : node main.js <from> <to> <out.mp4>   |  node main.js --still <t> <out.png>
'use strict';
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const L = require('./lib');
const SHOTS = require('./shots');
const { W, H, rng, clamp, prog } = L;

const ROOT = path.join(__dirname, '..');
const F = p => path.join(ROOT, 'fonts', p);
GlobalFonts.registerFromPath(F('Yuji_Boku.ttf'), 'YujiBoku');
GlobalFonts.registerFromPath(F('Yuji_Syuku.ttf'), 'YujiSyuku');
GlobalFonts.registerFromPath(F('Noto_Serif_JP_wght_900.ttf'), 'NotoSerifJPBlack');
GlobalFonts.registerFromPath(F('Noto_Sans_wght_700.ttf'), 'NotoSansB');
GlobalFonts.registerFromPath(F('Noto_Sans_ital_wght_1_600.ttf'), 'NotoSansI');
GlobalFonts.registerFromPath(F('Cinzel_wght_700.ttf'), 'Cinzel');

const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'build', 'timeline.json'), 'utf8'));
const FPS = TL.fps;
const BAR = 50;

// grain pré-calculé
const GRAIN = [0, 1, 2, 3].map(k => {
  const c = createCanvas(W / 2, H / 2), g = c.getContext('2d');
  const img = g.createImageData(W / 2, H / 2), r = rng(100 + k);
  for (let i = 0; i < img.data.length; i += 4) { const v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  return c;
});

const SHAKE = { clash_big: [18, 0.5], shatter: [12, 0.4], swing_big: [4, 0.25], forge: [6, 0.4], impact: [16, 0.45], impact_big: [26, 1.2], clash: [9, 0.3], boom: [8, 0.5], crash: [10, 0.45], slash_big: [12, 0.5], land: [5, 0.25], threads: [4, 0.3], aura: [6, 1.0], dash: [10, 0.6] };
const FLASH = { clash_big: [0.55, 0.12], impact_big: [1, 0.35], slash_big: [0.8, 0.25], clash: [0.18, 0.07], impact: [0.5, 0.15], card: [0.6, 0.15], boom: [0.3, 0.15] };
const FADE_IN = { prologue: ['#000', 2.0], forest: ['#000', 0.8], flashback: ['#fff', 0.9], counter: ['#fff', 0.35], dawn: ['#fff', 1.4], tease: ['#000', 1.0], credits: ['#000', 0.6], title: ['#000', 0.25] };
const FADE_OUT = { prologue: ['#000', 0.35], final: ['#fff', 1.0], tease: ['#000', 0.0], dawn: ['#000', 0.6], credits: ['#000', 1.0] };
const ITALIC = new Set(['narr', 'master', 'mystery']);

function findShot(t) {
  let s = TL.shots[0];
  for (const x of TL.shots) if (x.t <= t) s = x; else break;
  return s;
}
function findScene(t) {
  let s = TL.scenes[0];
  for (const x of TL.scenes) if (x.t <= t) s = x; else break;
  return s;
}

function helpers(ctx, t, shot) {
  return {
    t, lt: t - shot.t, dur: shot.end - shot.t, shot: shot.name,
    markLocal(name) {
      const m = TL.marks.find(m => m.name === name && m.t >= shot.t - 1e-6 && m.t < shot.end + 1e-6);
      return m ? m.t - shot.t : null;
    },
    sfxLocal(name) { return TL.sfx.filter(s => s.name === name && s.t >= shot.t - 1e-6 && s.t < shot.end).map(s => s.t - shot.t); },
    lineLocal(who, idx) {
      const ls = TL.lines.filter(l => l.who === who && l.t >= shot.t - 0.3 && l.t < shot.end);
      return ls[idx] ? ls[idx].t - shot.t : null;
    },
    mouth(who) {
      const tq = Math.floor(t * 12) / 12;
      for (const l of TL.lines) if (l.who === who && tq >= l.t && tq < l.end) {
        const i = Math.floor((tq - l.t) * FPS);
        return l.env[Math.min(i, l.env.length - 1)] || 0;
      }
      return 0;
    },
    grain(a) { ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(GRAIN[Math.floor(t * 24) % 4], 0, 0, W, H); ctx.restore(); },
  };
}

function subtitle(ctx, t) {
  let cur = null;
  for (const l of TL.lines) if (t >= l.t - 0.05 && t < l.end + 0.4) cur = l;
  if (!cur) return;
  const a = clamp((t - cur.t + 0.05) / 0.08) * clamp((cur.end + 0.4 - t) / 0.1);
  const font = ITALIC.has(cur.who) ? 'italic 30px NotoSansI' : '30px NotoSansB';
  ctx.font = font;
  const lines = [];
  for (const raw of cur.fr.split('\n')) {
    if (ctx.measureText(raw).width < 1150) { lines.push(raw); continue; }
    const words = raw.split(' '); let acc = '';
    for (const w of words) { const nx = acc ? acc + ' ' + w : w; if (ctx.measureText(nx).width > 1100) { lines.push(acc); acc = w; } else acc = nx; }
    if (acc) lines.push(acc);
  }
  const lh = 38, base = H - 16;
  lines.forEach((s, i) => {
    const y = base - (lines.length - 1 - i) * lh;
    L.strokeText(ctx, s, W / 2, y, { font, fill: '#ffffff', stroke: '#000000', sw: 7, alpha: a, glow: 'rgba(0,0,0,0.9)', glowBlur: 8 });
  });
}

function renderFrame(ctx, t) {
  const shot = findShot(t), scene = findScene(t);
  // tremblement
  let sx = 0, sy = 0, fl = 0;
  for (const s of TL.sfx) {
    const d = t - s.t;
    if (d < 0 || d > 1.5) continue;
    const sh = SHAKE[s.name];
    if (sh && d < sh[1]) { const k = (1 - d / sh[1]) ** 2 * sh[0] * s.gain; sx += L.noise1(t * 40, 1) * k; sy += L.noise1(t * 40, 2) * k; }
    const f = FLASH[s.name];
    if (f && d < f[1]) fl = Math.max(fl, f[0] * (1 - d / f[1]) * s.gain);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(sx, sy);
  if (sx || sy) { ctx.translate(W / 2, H / 2); ctx.scale(1.03, 1.03); ctx.translate(-W / 2, -H / 2); }
  const fn = SHOTS[shot.name] || SHOTS.black;
  fn(ctx, helpers(ctx, t, shot));
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
  // post
  L.vignette(ctx, 0.45);
  ctx.save(); ctx.globalAlpha = 0.03; ctx.globalCompositeOperation = 'overlay'; ctx.drawImage(GRAIN[Math.floor(t * 24) % 4], 0, 0, W, H); ctx.restore();
  if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${clamp(fl)})`; ctx.fillRect(0, 0, W, H); }
  // fondus
  const fi = FADE_IN[scene.name];
  if (fi && t - scene.t < fi[1]) { ctx.globalAlpha = 1 - (t - scene.t) / fi[1]; ctx.fillStyle = fi[0]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  const fo = FADE_OUT[scene.name];
  if (fo && scene.end - t < fo[1]) { ctx.globalAlpha = 1 - (scene.end - t) / fo[1]; ctx.fillStyle = fo[0]; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  // bandes cinéma
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, BAR); ctx.fillRect(0, H - BAR, W, BAR);
  if (!process.env.NOSUB) subtitle(ctx, t);
}

async function main() {
  const args = process.argv.slice(2);
  const canvas = createCanvas(W, H), ctx = canvas.getContext('2d');
  if (args[0] === '--still') {
    for (let i = 1; i < args.length; i += 2) {
      renderFrame(ctx, parseFloat(args[i]));
      fs.writeFileSync(args[i + 1], canvas.toBuffer('image/png'));
    }
    return;
  }
  const from = parseInt(args[0]), to = parseInt(args[1]), out = args[2];
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', process.env.CRF || '20', '-pix_fmt', 'yuv420p', '-tune', 'animation', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = from; f < to; f++) {
    renderFrame(ctx, f / FPS);
    const buf = Buffer.from(ctx.getImageData(0, 0, W, H).data.buffer);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - from) % 240 === 0) process.stderr.write(`[${from}-${to}] ${f - from}/${to - from} ${((Date.now() - t0) / 1000).toFixed(0)}s\n`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
}
main();
