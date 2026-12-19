# -*- coding: utf-8 -*-
"""Musique originale + bruitages synthétisés + mixage avec les voix -> build/audio.wav"""
import json, os
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, butter, sosfilt

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
TL = json.load(open(os.path.join(HERE, 'build', 'timeline.json')))
DUR = TL['duration'] + 1.0
N = int(DUR * SR)
rng = np.random.default_rng(7)

MUS = np.zeros((N, 2), np.float32)   # musique
SFX = np.zeros((N, 2), np.float32)   # bruitages
VOX = np.zeros((N, 2), np.float32)   # voix

def m2f(m): return 440.0 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(d * SR)) / SR

def put(buf, t0, sig, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= len(buf) or len(sig) == 0: return
    if sig.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        sig = np.stack([sig * l * 1.414, sig * r * 1.414], 1)
    if i < 0: sig = sig[-i:]; i = 0
    n = min(len(sig), len(buf) - i)
    buf[i:i + n] += (sig[:n] * gain).astype(np.float32)

def env_adsr(n, a, d, s, r, total):
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), np.where(t < a + d, 1 - (1 - s) * (t - a) / max(d, 1e-4), s))
    rel = np.clip((total - t) / max(r, 1e-4), 0, 1)
    return e * rel

def lp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, f1, f2, order=2):
    return sosfilt(butter(order, [f1, f2], 'band', fs=SR, output='sos'), x, axis=0)

# ─────────────── instruments ───────────────
def pluck(freq, dur=2.0, bright=1.0, decay=1.5, shamisen=False):
    t = tt(dur); s = np.zeros_like(t)
    for k in range(1, 16):
        f = freq * k * (1 + 0.0004 * k * k)
        if f > 16000: break
        amp = (1 / k ** (1.1 if shamisen else 1.5)) * (bright if k > 3 else 1)
        dk = decay * (1 + k * (0.9 if shamisen else 0.6))
        s += amp * np.sin(2 * np.pi * f * t + rng.random() * 6.28) * np.exp(-t * dk)
    if shamisen:
        s = np.tanh(s * 1.8) * 0.7  # sawari (bourdonnement)
        s += 0.3 * rng.standard_normal(len(t)) * np.exp(-t * 60)
    else:
        s += 0.15 * rng.standard_normal(len(t)) * np.exp(-t * 90)
    s *= np.minimum(1, t * 400)
    return s * 0.35

def flute_phrase(notes, vib=5.0, breath=0.18):
    """notes: [(t_rel, midi, dur)] -> phrase continue avec portamento (shakuhachi)"""
    end = max(a + d for a, m, d in notes) + 0.4
    t = tt(end)
    f = np.zeros_like(t); amp = np.zeros_like(t)
    for a, m, d in notes:
        i0, i1 = int(a * SR), int((a + d) * SR)
        f[i0:] = m2f(m)
        seg = np.arange(i1 - i0) / SR
        amp[i0:i1] = np.maximum(amp[i0:i1], np.minimum(1, seg / 0.12) * np.clip((d - seg) / 0.25, 0, 1))
    # portamento
    f = lp(f, 12.0, 1)
    f = np.where(f < 20, m2f(notes[0][1]), f)
    vibd = 0.012 * np.minimum(1, (t % 2.0) / 0.8)
    f = f * (1 + vibd * np.sin(2 * np.pi * vib * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)
    nz = bp(rng.standard_normal(len(t)), 800, 3500) * breath * 3
    amp = lp(amp, 30.0, 1)
    return (s + nz) * amp * 0.25

def pad(midis, dur, att=1.5, rel=2.0, bright=0.5, detune=0.006, voices=3):
    t = tt(dur + rel)
    s = np.zeros_like(t)
    for m in midis:
        f0 = m2f(m)
        for v in range(voices):
            f = f0 * (1 + detune * (v - (voices - 1) / 2))
            for k in range(1, 14):
                if f * k > 9000: break
                s += (1 / k) * np.exp(-k * (1 - bright) * 0.5) * np.sin(2 * np.pi * f * k * t + rng.random() * 6.28)
    e = env_adsr(len(t), att, 0.1, 1.0, rel, dur + rel)
    return s * e * 0.05 / max(1, len(midis) ** 0.5)

def choir(midis, dur, att=1.2, rel=2.0):
    t = tt(dur + rel)
    s = np.zeros_like(t)
    formants = [(750, 90), (1150, 110), (2800, 160)]
    for m in midis:
        for v in range(4):
            f = m2f(m) * (1 + 0.004 * (v - 1.5)) * (1 + 0.006 * np.sin(2 * np.pi * (5 + v * 0.3) * t + v))
            ph = 2 * np.pi * np.cumsum(f) / SR
            f0 = m2f(m)
            for k in range(1, 30):
                fk = f0 * k
                if fk > 5000: break
                g = sum(np.exp(-((fk - F) / B) ** 2 / 2) * (1 if i == 0 else 0.6) for i, (F, B) in enumerate(formants)) + 0.05
                s += g / k ** 0.5 * np.sin(k * ph)
    e = env_adsr(len(t), att, 0.2, 1.0, rel, dur + rel)
    return s * e * 0.03 / max(1, len(midis) ** 0.5)

def taiko(f0=60, dec=0.6, big=False):
    d = 2.0 if big else 1.0
    t = tt(d)
    f = f0 * (1 + 0.8 * np.exp(-t * 40))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / dec)
    s += 0.5 * lp(rng.standard_normal(len(t)), 300) * np.exp(-t * 25)
    s += 0.25 * bp(rng.standard_normal(len(t)), 1000, 4000) * np.exp(-t * 120)
    return np.tanh(s * 1.5) * 0.8

def shime():
    t = tt(0.25)
    s = np.sin(2 * np.pi * 420 * t * (1 + 0.3 * np.exp(-t * 60))) * np.exp(-t * 30)
    s += 0.6 * bp(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-t * 70)
    return s * 0.35

def bass(m, dur):
    t = tt(dur + 0.1)
    f = m2f(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return s * env_adsr(len(t), 0.005, 0.15, 0.6, 0.08, dur + 0.1) * 0.35

def brass(midis, dur):
    t = tt(dur + 0.3)
    s = np.zeros_like(t)
    for m in midis:
        f = m2f(m)
        for k in range(1, 18):
            if f * k > 10000: break
            s += (1 / k) * np.exp(-k * (0.15 + 1.2 * t)) * np.sin(2 * np.pi * f * k * t * (1 + 0.003 * np.sin(30 * t)))
    return np.tanh(s * env_adsr(len(t), 0.02, 0.2, 0.7, 0.25, dur + 0.3) * 1.5) * 0.18

def bell(freq, dur=4.0, gain=1.0):
    t = tt(dur)
    s = np.zeros_like(t)
    for r, a, d in [(1, 1, 1.2), (2.76, .5, 2.5), (5.4, .3, 4), (8.93, .2, 6), (0.5, .4, 0.8)]:
        s += a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t * d)
    return s * np.minimum(1, t * 2000) * 0.18 * gain

def noise_sweep(dur, f0, f1, q=0.25, n=48):
    """bande de bruit glissante (somme de sinus à phase aléatoire)"""
    t = tt(dur)
    s = np.zeros_like(t)
    fc = f0 * (f1 / f0) ** (t / dur)
    for i in range(n):
        off = 1 + q * (rng.random() * 2 - 1)
        ph = 2 * np.pi * np.cumsum(fc * off) / SR + rng.random() * 6.28
        s += np.sin(ph)
    return s / np.sqrt(n)

def reverb_ir(seconds, decay, seed=1, bright=7000):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = r.standard_normal((n, 2)) * np.exp(-t * decay)[:, None]
    ir = lp(ir, bright)
    ir[:int(0.01 * SR)] *= np.linspace(0, 1, int(0.01 * SR))[:, None]
    return (ir / np.sqrt((ir ** 2).sum(0, keepdims=True))).astype(np.float32)

# ─────────────── gammes ───────────────
IN = [0, 1, 5, 7, 8]       # miyako-bushi (sombre)
YO = [0, 2, 5, 7, 9]       # yo (lumineux)
def sc(scale, root, deg):
    o, d = divmod(deg, len(scale))
    return root + 12 * o + scale[d]

scenes = {s['name']: s for s in TL['scenes']}
def S(name): return scenes[name]['t'], scenes[name]['end']

# ─────────────── composition ───────────────
D2, D3, D4, D5 = 38, 50, 62, 74

def wind(t0, t1, gain=0.15):
    d = t1 - t0
    x = lp(rng.standard_normal(int(d * SR)), 500)
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * 0.11 * tt(d)) * np.sin(2 * np.pi * 0.07 * tt(d) + 1)
    x = x * lfo
    put(MUS, t0, np.stack([x, np.roll(x, 2000)], 1), gain)

def drone(t0, t1, midis, gain=1.0, bright=0.3):
    put(MUS, t0, pad(midis, t1 - t0, att=2.5, rel=2.5, bright=bright), gain)

def taiko_pattern(t0, t1, bpm, pattern, gain=1.0, f0=62):
    beat = 60 / bpm; bar = beat * 4
    t = t0
    while t < t1:
        for pos, kind, g in pattern:
            tp = t + pos * beat
            if tp >= t1: break
            if kind == 'D': put(MUS, tp, taiko(f0, 0.5), 0.9 * g * gain, -0.1)
            elif kind == 'B': put(MUS, tp, taiko(48, 1.0, True), 1.0 * g * gain)
            elif kind == 's': put(MUS, tp, shime(), 0.8 * g * gain, 0.3)
        t += bar

def ostinato(t0, t1, bpm, degs, scale, root, gain=1.0, shamisen=True, step=0.5, pan=0.2):
    beat = 60 / bpm; t = t0; i = 0
    while t < t1:
        d = degs[i % len(degs)]
        if d is not None:
            put(MUS, t, pluck(m2f(sc(scale, root, d)), 0.6, 1.2, 5.0, shamisen), gain, pan)
        t += beat * step; i += 1

def melody(t0, notes, scale, root, gain=1.0, pan=-0.15):
    """notes: [(beat_time_s, deg, dur_s)] sur shakuhachi"""
    ph = [(a, sc(scale, root, d), du) for a, d, du in notes]
    put(MUS, t0, flute_phrase(ph), gain, pan)

def koto_arp(t0, t1, chords, scale, root, every=0.32, gain=0.8):
    t = t0; i = 0
    while t < t1:
        ch = chords[int((t - t0) / (every * 8)) % len(chords)]
        d = ch[i % len(ch)]
        put(MUS, t, pluck(m2f(sc(scale, root, d)), 2.5, 0.8, 1.2), gain * (0.8 + 0.2 * rng.random()), (i % 3 - 1) * 0.3)
        t += every; i += 1

def crickets(t0, t1, gain=0.04):
    t = t0
    while t < t1:
        f = 4200 + rng.random() * 800
        n = int(0.12 * SR); x = np.arange(n) / SR
        s = np.sin(2 * np.pi * f * x) * (0.5 + 0.5 * np.sin(2 * np.pi * 38 * x)) * np.sin(np.pi * x / 0.12)
        put(MUS, t, s, gain * (0.5 + rng.random() * 0.5), rng.random() * 1.6 - 0.8)
        t += 0.18 + rng.random() * 0.5

def riser(t0, dur, gain=0.3, f0=300, f1=4000):
    s = noise_sweep(dur, f0, f1) * np.linspace(0, 1, int(dur * SR)) ** 2
    put(MUS, t0, s, gain)

def cymbal(t0, gain=0.3, dur=2.5):
    s = hp(rng.standard_normal(int(dur * SR)), 5000) * np.exp(-tt(dur) * 2.2)
    put(MUS, t0, np.stack([s, np.roll(s, 300)], 1), gain)

def swell(t0, dur, gain=0.3):
    s = hp(rng.standard_normal(int(dur * SR)), 3000) * np.linspace(0, 1, int(dur * SR)) ** 3
    put(MUS, t0, np.stack([s, np.roll(s, 300)], 1), gain)

# ── Prologue
a, b = S('prologue')
wind(a, b + 0.5, 0.12)
drone(a, b, [D2, D3 + 7 - 12 + 12], 1.0)
for k, tp in enumerate(np.arange(a + 3.0, b - 1, 4.2)):
    put(MUS, tp, taiko(50, 1.0, True), 0.55 + 0.05 * k)
melody(a + 5.0, [(0, 4, 1.6), (1.8, 3, 0.8), (2.6, 2, 2.2), (5.2, 1, 0.6), (5.8, 0, 2.6)], IN, D4, 0.8)
melody(a + 14.0, [(0, 2, 1.2), (1.3, 3, 0.6), (1.9, 4, 1.6), (3.8, 5, 2.0), (6.0, 4, 0.8), (6.8, 3, 2.4)], IN, D4, 0.9)
swell(b - 2.5, 2.5, 0.25)

# ── Générique + titre
a, b = S('title')
op_end = TL['shots'][[s['name'] for s in TL['shots']].index('title')]['t']
bpm = 140; beat = 60 / bpm
taiko_pattern(a, op_end, bpm, [(0, 'B', 1), (1, 'D', .7), (1.5, 'D', .6), (2, 'D', .9), (3, 'D', .7), (3.5, 'D', .8)], 0.9)
taiko_pattern(a, op_end, bpm, [(i * 0.5, 's', 0.5 + 0.3 * (i % 2 == 0)) for i in range(8)], 0.7)
ostinato(a, op_end, bpm, [0, 0, 1, 0, 3, 4, 3, 1], IN, D3 + 12 - 12, 0.9, True, 0.5)
t = a
while t < op_end:
    put(MUS, t, bass(D2, beat * 0.9), 0.9); put(MUS, t + beat * 1.5, bass(D2, beat * 0.4), 0.7)
    put(MUS, t + beat * 2, bass(D2 + 1, beat * 0.9), 0.8); put(MUS, t + beat * 3, bass(D2 - 2, beat * 0.9), 0.8)
    t += beat * 4
drone(a, op_end, [D3, D3 + 7, D4 + 1], 0.9, 0.6)
melody(a + beat * 0, [(0, 5, beat * 1.5), (beat * 1.5, 6, beat * .5), (beat * 2, 7, beat * 2), (beat * 4, 6, beat), (beat * 5, 5, beat), (beat * 6, 4, beat * 2),
                      (beat * 8, 5, beat * 1.5), (beat * 9.5, 7, beat * .5), (beat * 10, 9, beat * 3), (beat * 13, 8, beat), (beat * 14, 7, beat * 2),
                      (beat * 16, 6, beat * 1.5), (beat * 17.5, 7, beat * .5), (beat * 18, 8, beat * 2), (beat * 20, 9, beat * 2), (beat * 22, 10, beat * 4),
                      (beat * 26, 9, beat), (beat * 27, 8, beat), (beat * 28, 7, beat * 4)], IN, D4, 0.75)
for k in range(4):
    put(MUS, a + k * 3.4, brass([D3, D3 + 7, D4], 0.6), 0.9)
cymbal(op_end, 0.35, 3)
put(MUS, op_end, taiko(42, 1.6, True), 1.2)
put(MUS, op_end, choir([D3, D3 + 7, D4, D4 + 5], b - op_end - 1.5, 0.4, 2.5), 1.0)
koto_arp(op_end + 3.0, b - 0.5, [[0, 2, 4, 7, 9, 7, 4, 2]], IN, D4, 0.22, 0.6)
put(MUS, op_end + 3.5, bell(m2f(D5), 5, 1.0), 0.7)

# ── Forêt
a, b = S('forest')
wind(a, b, 0.06)
crickets(a, b - 8, 0.035)
drone(a, b - 6, [D3, D3 + 7, D4 + 2], 0.7, 0.25)
koto_arp(a + 0.5, b - 12, [[0, 2, 4, 5, 4, 2], [-1, 1, 3, 4, 3, 1], [0, 2, 4, 7, 4, 2], [-2, 0, 2, 3, 2, 0]], IN, D4, 0.42, 0.55)
melody(a + 7.5, [(0, 2, 1.4), (1.6, 3, 0.6), (2.2, 4, 2.0), (4.6, 3, 0.8), (5.4, 2, 2.2)], IN, D4, 0.6)
melody(a + 26.0, [(0, 4, 1.2), (1.4, 5, 0.6), (2.0, 6, 1.8), (4.2, 5, 0.6), (4.8, 4, 1.0), (5.8, 3, 2.4)], IN, D4, 0.55)
# souvenir rouge : dissonance
mem = next(s for s in TL['shots'] if s['name'] == 'ren_memory')
drone(mem['t'], mem['end'] + 2, [D3, D3 + 1, D3 + 6], 0.9, 0.5)
mt = next(s for s in TL['shots'] if s['name'] == 'moon_turn')
swell(mt['t'], 1.8, 0.35)
put(MUS, mt['t'] + 1.6, pad([D2, D2 + 1, D3 + 6], 2.5, 0.05, 2.0, 0.8), 1.4)
put(MUS, mt['t'] + 1.6, taiko(45, 1.4, True), 1.0)

# ── Démon
a, b = S('demon')
drone(a, b, [D2, D2 + 1, D3 + 1], 1.0, 0.45)
t, k = a + 1.0, 0
while t < b - 1:
    put(MUS, t, taiko(55, 0.35), 0.55); put(MUS, t + 0.28, taiko(55, 0.3), 0.4)
    t += 1.6
t = a + 2.0
while t < b - 4:
    put(MUS, t, bell(m2f(sc(IN, D5, int(rng.integers(0, 6)))), 3, 0.5), 0.35, rng.random() - 0.5)
    t += 2.4 + rng.random() * 1.5
# trémolo de cordes
tr = pad([D3 + 1, D3 + 7, D4 + 1], b - a - 2, 2.0, 2.0, 0.55)
tr *= (0.6 + 0.4 * np.sin(2 * np.pi * 7.5 * np.arange(len(tr)) / SR))
put(MUS, a + 1, tr, 0.9)
dc = next(s for s in TL['shots'] if s['name'] == 'demon_card')
put(MUS, dc['t'], brass([D2 + 12, D3 + 13, D3 + 19], 1.2), 1.0)
put(MUS, dc['t'], taiko(44, 1.4, True), 1.0)

# ── Combat
a, b = S('fight')
calm = next(s for s in TL['shots'] if s['name'] == 'ren_down')['t']
bpm = 152; beat = 60 / bpm
taiko_pattern(a, calm, bpm, [(0, 'B', 1), (0.75, 'D', .5), (1, 'D', .8), (2, 'B', .8), (2.5, 'D', .6), (3, 'D', .9), (3.5, 'D', .7), (3.75, 'D', .5)], 1.0)
taiko_pattern(a, calm, bpm, [(i * 0.5, 's', 0.5 + 0.35 * (i % 2 == 0)) for i in range(8)], 0.8)
ostinato(a, calm, bpm, [0, 0, 1, 0, 3, 0, 4, 3, 0, 0, 1, 0, 5, 4, 3, 1], IN, D3, 1.0, True, 0.5)
t = a
while t < calm:
    for j, m in enumerate([D2, D2, D2 + 1, D2 - 2]):
        put(MUS, t + j * beat, bass(m, beat * 0.8), 0.9)
    t += beat * 4
drone(a, calm, [D3, D3 + 7, D4 + 1, D4 + 7], 1.0, 0.6)
t = a
while t < calm - 1:
    put(MUS, t, brass([D3, D3 + 7, D4], beat * 1.5), 0.8); put(MUS, t + beat * 6, brass([D3 + 1, D3 + 8, D4 + 1], beat * 1.5), 0.8)
    t += beat * 8
melody(a + beat * 8, [(beat * i * 2, d, beat * 1.8) for i, d in enumerate([5, 6, 7, 6, 5, 4, 5, 3, 4, 5, 7, 8, 9, 8, 7, 5])], IN, D4, 0.7)
cymbal(a, 0.3)
drone(calm, b + 1, [D2, D2 + 1], 1.0, 0.4)
t = calm
while t < b:
    put(MUS, t, taiko(52, 0.3), 0.6); put(MUS, t + 0.25, taiko(52, 0.25), 0.45); t += 1.3

# ── Souvenir
a, b = S('flashback')
eye = next(s for s in TL['shots'] if s['name'] == 'ren_eye')['t']
rise = next(s for s in TL['shots'] if s['name'] == 'ren_rise')['t']
drone(a, eye, [D3, D3 + 5, D3 + 9, D4 + 2], 0.9, 0.3)
koto_arp(a + 0.5, eye - 1, [[0, 2, 4, 7], [-1, 2, 4, 6], [0, 3, 5, 7], [1, 3, 4, 6]], YO, D4 - 2, 0.55, 0.5)
melody(a + 1.5, [(0, 4, 1.5), (1.6, 5, 0.8), (2.5, 6, 2.4), (5.2, 5, 1.0), (6.3, 4, 1.0), (7.4, 3, 2.6), (10.4, 4, 1.0), (11.5, 2, 3.0)], YO, D4 - 2, 0.6)
riser(eye - 0.5, rise - eye + 0.5, 0.35, 200, 5000)
drone(eye, rise, [D2, D3, D3 + 7], 1.0, 0.5)
put(MUS, rise, taiko(42, 1.6, True), 1.3)
cymbal(rise, 0.4, 3)
put(MUS, rise, choir([D3, D3 + 7, D4 + 4, D4 + 7], b - rise, 0.3, 2.0), 1.2)
bpm = 160; beat = 60 / bpm
taiko_pattern(rise + 0.5, b, bpm, [(0, 'B', 1), (1, 'D', .7), (2, 'B', .8), (3, 'D', .9), (3.5, 'D', .7)], 0.9)

# ── Contre-attaque (héroïque, gamme Yo)
a, b = S('counter')
bpm = 164; beat = 60 / bpm
taiko_pattern(a, b, bpm, [(0, 'B', 1), (0.5, 'D', .5), (1, 'D', .8), (1.5, 'D', .6), (2, 'B', .9), (2.5, 'D', .6), (3, 'D', .9), (3.5, 'D', .8)], 1.0)
taiko_pattern(a, b, bpm, [(i * 0.5, 's', 0.6) for i in range(8)], 0.8)
ostinato(a, b, bpm, [0, 2, 4, 2, 5, 4, 2, 4], YO, D3, 1.0, True, 0.5)
t = a
while t < b:
    for j, m in enumerate([D2, D2, D2 - 2, D2 + 3]): put(MUS, t + j * beat, bass(m, beat * 0.8), 0.9)
    t += beat * 4
put(MUS, a, choir([D3, D3 + 7, D4 + 4], b - a, 0.5, 1.5), 1.0)
melody(a + 0.2, [(beat * i * 2, d, beat * 1.9) for i, d in enumerate([5, 6, 7, 9, 8, 7, 6, 7, 9, 10, 9, 7, 6, 5])], YO, D4, 0.8)
cymbal(a, 0.35)

# ── Forme ultime
a, b = S('final')
sh = {s['name']: s for s in TL['shots'] if a <= s['t'] < b}
dash, mspl, aft, crum, shea = sh['dash']['t'], sh['moon_split']['t'], sh['aftermath']['t'], sh['demon_crumble']['t'], sh['sheath']['t']
riser(a, dash - a, 0.4, 150, 6000)
drone(a, dash, [D2, D3, D3 + 7, D4 + 1], 1.2, 0.6)
t = a; k = 0
while t < dash - 0.2:
    gap = max(0.09, 0.45 * (1 - (t - a) / (dash - a)) ** 1.5)
    put(MUS, t, taiko(58 + k % 3 * 4, 0.3), 0.5 + 0.5 * (t - a) / (dash - a)); t += gap; k += 1
put(MUS, sh['demon_roar']['t'], choir([D2 + 12, D3 + 1, D3 + 7], 2.0, 0.1, 1.0), 1.2)
put(MUS, sh['ren_stance2']['t'], choir([D3, D3 + 7, D4 + 4, D4 + 7, D5], dash - sh['ren_stance2']['t'] + 0.3, 0.05, 0.3), 1.6)
# silence pendant les images d'impact, puis accord immense à la lune tranchée
put(MUS, mspl, taiko(38, 2.0, True), 1.4)
cymbal(mspl, 0.5, 4)
put(MUS, mspl, choir([D3, D3 + 7, D4 + 4, D4 + 7, D5 + 4], aft - mspl + 1.0, 0.05, 2.5), 1.5)
put(MUS, mspl, pad([D2, D3, D3 + 7, D4 + 4], aft - mspl, 0.05, 3, 0.7), 1.2)
wind(aft, shea + 2, 0.08)
melody(crum + 0.4, [(0, 4, 1.6), (1.8, 3, 0.8), (2.7, 2, 1.8), (4.7, 1, 0.8), (5.6, 0, 3.0)], IN, D4, 0.55)
drone(crum, b, [D3, D3 + 7, D4 + 3], 0.6, 0.3)
put(MUS, shea + 1.0, bell(m2f(D5 + 7), 5, 1), 0.5)

# ── Aube
a, b = S('dawn')
drone(a, b, [D3, D3 + 4, D3 + 7, D4 + 2], 0.8, 0.35)
koto_arp(a + 0.5, b - 2, [[0, 2, 4, 5, 7, 5], [-1, 2, 4, 5, 6, 5], [1, 3, 5, 6, 8, 6], [0, 2, 4, 7, 9, 7]], YO, D4, 0.38, 0.55)
melody(a + 2.0, [(0, 5, 1.4), (1.5, 6, 0.6), (2.2, 7, 2.0), (4.4, 9, 1.0), (5.5, 7, 0.8), (6.4, 6, 2.6), (9.4, 5, 1.0), (10.5, 6, 1.0), (11.6, 7, 3.4)], YO, D4, 0.55)
for k in range(6):
    tp = a + 1 + k * 3.3
    n = int(0.08 * SR); x = np.arange(n) / SR
    f = 3000 + 1500 * np.sin(np.pi * x / 0.08)
    put(MUS, tp, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * x / 0.08) * 0.05, 1, rng.random() - 0.5)
    put(MUS, tp + 0.12, np.sin(2 * np.pi * np.cumsum(f * 1.1) / SR) * np.sin(np.pi * x / 0.08) * 0.04, 1, rng.random() - 0.5)

# ── Teaser
a, b = S('tease')
endc = next(s for s in TL['shots'] if s['name'] == 'endcard')['t']
drone(a, endc, [D2, D2 + 1, D2 + 6, D3 + 1], 1.1, 0.4)
put(MUS, a + 0.5, taiko(40, 1.6, True), 0.8)
t = a + 2
while t < endc - 1:
    put(MUS, t, taiko(48, 0.5), 0.5); t += 2.2
put(MUS, next(s for s in TL['shots'] if s['name'] == 'tease_eyes')['t'] + 0.3, brass([D2 + 12, D2 + 13], 1.5), 0.8)
# petite reprise du thème sur la carte de fin
bpm = 140; beat = 60 / bpm
taiko_pattern(endc, b - 0.3, bpm, [(0, 'B', 1), (1, 'D', .7), (2, 'D', .9), (3, 'D', .7), (3.5, 'D', .8)], 0.8)
ostinato(endc, b - 0.3, bpm, [0, 0, 1, 0, 3, 4, 3, 1], IN, D3, 0.8, True, 0.5)
melody(endc + beat, [(0, 5, beat * 1.5), (beat * 1.5, 6, beat * .5), (beat * 2, 7, beat * 2), (beat * 4, 9, beat * 2), (beat * 6, 10, beat * 4)], IN, D4, 0.7)
put(MUS, b - 0.3, taiko(42, 1.6, True), 1.1)
put(MUS, b - 0.3, brass([D3, D3 + 7, D4], 1.5), 0.9)

# ── Générique de fin
a, b = S('credits')
drone(a, b, [D3, D3 + 7, D4 + 2, D4 + 5], 0.7, 0.3)
koto_arp(a + 0.3, b - 3, [[0, 2, 4, 7], [1, 3, 5, 6], [0, 2, 5, 7], [-1, 2, 4, 6]], YO, D4, 0.45, 0.5)
melody(a + 1.5, [(0, 4, 1.4), (1.5, 5, 0.6), (2.2, 6, 2.0), (4.4, 7, 1.2), (5.7, 6, 0.8), (6.6, 4, 3.0)], YO, D4, 0.5)

# ─────────────── bruitages ───────────────
def noise_path(fc, q=0.3, n=40):
    """bruit en bande étroite qui suit une trajectoire de fréquence (tableau fc)"""
    s = np.zeros(len(fc))
    for i in range(n):
        off = 1 + q * (rng.random() * 2 - 1)
        s += np.sin(2 * np.pi * np.cumsum(fc * off) / SR + rng.random() * 6.28)
    return s / np.sqrt(n)

def bar_ring(f0, d, decay=2.0, stereo=True, beat=0.004):
    """résonance d'une lame d'acier (modes inharmoniques d'une barre libre) + battements"""
    t = tt(d)
    modes = [(1.0, 1.0, 1.0), (2.756, 0.7, 1.8), (5.404, 0.45, 3.2), (8.933, 0.3, 5.0), (13.34, 0.18, 7.0)]
    out = np.zeros((len(t), 2))
    for ch in (0, 1):
        for r, a, dk in modes:
            f = f0 * r * (1 + (rng.random() - 0.5) * 0.004)
            if f > 18000: continue
            for det in (0, beat * (1 + ch * 0.6)):  # paires désaccordées -> battements
                out[:, ch] += a * 0.6 * np.sin(2 * np.pi * f * (1 + det) * t + rng.random() * 6.28) * np.exp(-t * decay * dk)
    return out if stereo else out.mean(1)

def swing_sound(d=0.24, f_lo=500, f_hi=3200, peak=0.68, heavy=False):
    """souffle d'une lame qui fend l'air : bande qui monte puis redescend, pic au moment le plus rapide"""
    t = tt(d); u = t / d
    fc = f_lo + (f_hi - f_lo) * np.exp(-((u - peak) / 0.22) ** 2)
    env = np.where(u < peak, (u / peak) ** 2.2, np.exp(-(u - peak) / (1 - peak) * 4))
    s = noise_path(fc, 0.35, 40) * env
    s += 0.25 * np.sin(2 * np.pi * np.cumsum(fc * 0.9) / SR) * env ** 2  # sifflement
    if heavy:
        s += lp(rng.standard_normal(len(t)), 260) * env * 2.2
    return s

def sfx_sound(name):
    if name == 'swing':
        return swing_sound(0.24 + rng.random() * 0.05, 450 + rng.random() * 150, 2800 + rng.random() * 800)
    if name == 'swing_big':
        return swing_sound(0.55, 180, 1600, 0.6, heavy=True)
    if name in ('slash', 'whoosh'):
        if name == 'whoosh':
            d = 0.5
            return noise_sweep(d, 1500, 400, 0.5) * np.sin(np.pi * tt(d) / d) ** 2 * 0.6
        s = swing_sound(0.3, 700, 4200, 0.45)
        sh = bar_ring(2400 + rng.random() * 600, 0.5, 6.0).mean(1) * 0.35
        hi = hp(rng.standard_normal(int(0.3 * SR)), 6000) * np.exp(-tt(0.3) * 18) * 0.5
        out = np.zeros(int(0.6 * SR)); out[:len(s)] += s; out[int(0.12 * SR):int(0.12 * SR) + len(sh)] += sh[:len(out) - int(0.12 * SR)]
        out[int(0.1 * SR):int(0.1 * SR) + len(hi)] += hi
        return out
    if name == 'slash_big':
        d = 1.2
        s = noise_sweep(d, 8000, 300, 0.6) * np.exp(-tt(d) * 3) * np.minimum(1, tt(d) * 50)
        s += 0.5 * np.sin(2 * np.pi * 2600 * tt(d) * (1 - 0.2 * tt(d))) * np.exp(-tt(d) * 4)
        return s * 0.8
    if name in ('shing', 'draw'):
        d = 2.2
        t = tt(d); s = np.zeros_like(t)
        i0 = int(0.3 * SR)  # la lame quitte le fourreau
        s[i0:] += bar_ring(1750 + rng.random() * 200, d - 0.3, 1.3).mean(1)[:len(s) - i0] * 1.4
        sw = noise_sweep(0.5, 1500, 8000, 0.3) * np.linspace(0.3, 1, int(0.5 * SR)) ** 2 * np.clip((0.5 - tt(0.5)) * 30, 0, 1) * (0.9 if name == 'draw' else 0.4)
        s[:len(sw)] += sw
        return s * 0.25
    if name == 'sheath':
        d = 1.2; t = tt(d)
        s = noise_sweep(0.9, 4000, 1500, 0.3) * np.linspace(0.2, 1, int(0.9 * SR)) * 0.3
        out = np.zeros_like(t); out[:len(s)] += s
        clk = np.zeros_like(t); i = int(0.9 * SR)
        k = np.sin(2 * np.pi * 2200 * tt(0.15)) * np.exp(-tt(0.15) * 40) + bp(rng.standard_normal(int(0.15 * SR)), 2000, 8000) * np.exp(-tt(0.15) * 60)
        out[i:i + len(k)] += k * 0.8
        return out * 0.6
    if name in ('clash', 'clash_big'):
        big = name == 'clash_big'
        d = 3.0 if big else 1.8; t = tt(d)
        # 1) claquement : clic large bande + crépitement aigu
        click = np.zeros(len(t)); click[:int(0.002 * SR)] = rng.standard_normal(int(0.002 * SR)) * 3
        crack = bp(rng.standard_normal(len(t)), 2500, 11000) * np.exp(-t * (28 if big else 45))
        # 2) chant de l'acier (deux lames -> deux fondamentales)
        f1 = 1050 + rng.random() * 350; f2 = f1 * (1.12 + rng.random() * 0.1)
        ring = bar_ring(f1, d, 1.1 if big else 1.6) + 0.7 * bar_ring(f2, d, 1.4 if big else 2.0)
        # 3) glissement des lames (frottement bref)
        sc_ = bp(rng.standard_normal(len(t)), 1800, 6500) * np.exp(-t * 14) * (0.6 + 0.4 * np.sin(2 * np.pi * 37 * t)) * np.clip(t * 60, 0, 1)
        # 4) choc dans les bras / le sol
        f = (95 if big else 130) * (1 + 1.2 * np.exp(-t * 30))
        thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (6 if big else 14))
        mono = 1.4 * click + 0.9 * crack + 0.5 * sc_ + (1.4 if big else 0.6) * thump
        if big:
            mono += lp(rng.standard_normal(len(t)), 500) * np.exp(-t * 3.5) * 0.9  # souffle de l'onde de choc
        out = ring * (0.55 if big else 0.5) + mono[:, None] * np.array([[0.95, 1.05]])
        return np.tanh(out * 1.3)
    if name == 'grind':
        d = 3.6; t = tt(d)
        stick = np.abs(np.sin(2 * np.pi * (18 + 9 * np.sin(2 * np.pi * 0.7 * t)) * t)) ** 3
        s = lp(bp(rng.standard_normal(len(t)), 1500, 7000), 5000) * (0.3 + 0.7 * stick)
        s += 0.4 * bar_ring(1400, d, 0.6).mean(1) * (0.5 + 0.5 * stick)
        s += 0.15 * np.sin(2 * np.pi * (3100 + 120 * np.sin(2 * np.pi * 3 * t)) * t)  # crissement
        s += lp(rng.standard_normal(len(t)), 180) * 0.5  # pression
        env = np.clip(t * 8, 0, 1) * np.clip((d - t) * 2, 0, 1) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.5 * t))
        return s * env
    if name == 'shatter':
        d = 2.0; t = tt(d); s = np.zeros(len(t))
        for k in range(40):  # éclats
            i = int(rng.random() ** 2 * 0.8 * SR); n_ = int(0.06 * SR)
            f = 3000 + rng.random() * 7000
            s[i:i + n_] += np.sin(2 * np.pi * f * tt(0.06)) * np.exp(-tt(0.06) * 90) * (0.4 + rng.random())
        for k in range(5):  # fils qui cassent
            i = int(rng.random() * 0.25 * SR); dd = 0.5
            f = 300 + rng.random() * 500
            tw_ = np.sin(2 * np.pi * np.cumsum(f * (1 - 0.35 * tt(dd) / dd)) / SR) * np.exp(-tt(dd) * 7)
            s[i:i + len(tw_)] += tw_ * 0.6
        s += hp(rng.standard_normal(len(t)), 4000) * np.exp(-t * 12) * 0.8
        return s
    if name == 'forge':
        d = 1.6; t = tt(d); u = t / d
        s = np.zeros(len(t))
        for k in range(6):  # cordes tendues qui montent
            f = (180 + k * 37) * (1 + 3 * u ** 2)
            ph = 2 * np.pi * np.cumsum(f) / SR
            s += (np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)) * 0.2
        s *= np.clip(u * 3, 0, 1) * np.clip((0.75 - u) * 20, 0, 1)
        ring = bar_ring(1900, d, 1.2).mean(1)
        i = int(0.72 * d * SR); s[i:] += ring[:len(s) - i] * 0.9
        s += noise_sweep(d, 800, 6000, 0.3) * np.clip(u / 0.72, 0, 1) ** 2 * (u < 0.74) * 0.5
        return s
    if name in ('impact', 'impact_big', 'boom', 'crash', 'land'):
        big = name == 'impact_big'
        d = 3.0 if big else 1.4; t = tt(d)
        f = (40 if big else 55) * (1 + 2.5 * np.exp(-t * 18))
        s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (1.2 if big else 3.5))
        s += lp(rng.standard_normal(len(t)), 900 if name != 'crash' else 3000) * np.exp(-t * (4 if big else 9)) * (1.2 if name == 'crash' else 0.8)
        if name in ('impact', 'impact_big'):  # craquement sec au contact
            s += bp(rng.standard_normal(len(t)), 400, 4000) * np.exp(-t * 35) * 1.2
        g = {'impact': 0.9, 'impact_big': 1.0, 'boom': 0.8, 'crash': 0.6, 'land': 0.35}[name]
        return np.tanh(s * 1.5) * g
    if name == 'threads':
        d = 1.2; t = tt(d)
        s = swing_sound(0.18, 900, 5000, 0.85) * 0.5
        s = np.concatenate([s, np.zeros(len(t) - len(s))])
        i = int(0.17 * SR)
        crack = hp(rng.standard_normal(int(0.03 * SR)), 2500) * np.exp(-tt(0.03) * 150) * 2.5  # claquement de fouet
        s[i:i + len(crack)] += crack
        for k in range(3):  # fils qui vibrent
            f = 160 + k * 95 + rng.random() * 30; dd = 0.9
            ph = 2 * np.pi * np.cumsum(f * (1 + 0.08 * np.exp(-tt(dd) * 12))) / SR
            tw_ = (np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.3 * np.sin(3.03 * ph)) * np.exp(-tt(dd) * 5)
            j = i + int(k * 0.035 * SR); s[j:j + len(tw_)] += tw_[:len(s) - j] * 0.4
        return s
    if name in ('fire', 'aura', 'ignite'):
        d = {'fire': 1.4, 'aura': 3.5, 'ignite': 2.2}[name]; t = tt(d)
        s = lp(rng.standard_normal(len(t)), 1200) * np.sin(np.pi * t / d) ** 0.5
        cr = (rng.random(len(t)) < 0.002) * rng.standard_normal(len(t)) * 3
        s += hp(cr, 2000)
        s += noise_sweep(d, 200, 1500 if name != 'fire' else 800, 0.4) * np.sin(np.pi * t / d) * 0.5
        return s * {'fire': 0.4, 'aura': 0.6, 'ignite': 0.45}[name]
    if name == 'charge':
        d = 3.0
        s = noise_sweep(d, 100, 2500, 0.3) * np.linspace(0.1, 1, int(d * SR)) ** 2
        s += np.sin(2 * np.pi * np.cumsum(60 + 200 * tt(d) / d) / SR) * np.linspace(0, 1, int(d * SR)) * 0.4
        return s * 0.4
    if name == 'dash':
        d = 0.9
        return noise_sweep(d, 600, 5000, 0.5) * np.sin(np.pi * tt(d) / d) ** 2 * 0.8
    if name in ('bell',):
        return bell(m2f(D5), 5, 1.2)
    if name == 'eye':
        d = 2.0; t = tt(d)
        s = np.sin(2 * np.pi * 80 * t) * np.exp(-t * 1.5) * 0.6 + np.sin(2 * np.pi * m2f(D5 + 13) * t) * np.exp(-t * 2) * 0.2
        s += noise_sweep(d, 3000, 9000, 0.2) * np.exp(-t * 3) * 0.2
        return s
    if name == 'sting':
        return pad([D2, D2 + 1, D3 + 6, D4 + 1], 0.2, 0.01, 2.0, 0.8) * 2.5
    if name == 'heartbeat':
        out = np.zeros(int(4.0 * SR))
        for k in range(3):
            for dt, g in [(0, 1), (0.28, 0.7)]:
                tb = taiko(42, 0.15)[:int(0.5 * SR)] * g
                i = int((k * 1.1 + dt) * SR); out[i:i + len(tb)] += tb
        return lp(out, 200) * 1.2
    if name == 'grip':
        d = 0.6; t = tt(d)
        s = bp(rng.standard_normal(len(t)), 300, 2000) * (0.5 + 0.5 * np.sin(2 * np.pi * 25 * t)) * np.sin(np.pi * t / d)
        return s * 0.25
    if name == 'gust':
        d = 3.0; t = tt(d)
        return (noise_sweep(d, 300, 900, 0.8) * np.sin(np.pi * t / d) ** 1.5) * 0.5
    if name == 'petal':
        out = np.zeros(int(1.5 * SR))
        for k in range(8):
            b_ = bell(m2f(sc(YO, D5 + 12, int(rng.integers(0, 5)))), 1.0, 0.5)
            i = int(k * 0.08 * SR); out[i:i + len(b_)] += b_[:len(out) - i]
        return out * 0.6
    if name == 'crumble':
        d = 5.0; t = tt(d)
        s = hp(rng.standard_normal(len(t)), 3000) * (0.3 + 0.7 * np.sin(np.pi * t / d)) * 0.15
        s += (rng.random(len(t)) < 0.003) * rng.standard_normal(len(t)) * 0.5
        return s
    return np.zeros(10)

cache = {}
PEAK = dict(swing=0.42, swing_big=0.6, clash_big=0.95, grind=0.28, shatter=0.6, forge=0.5, slash=0.5, whoosh=0.35, slash_big=0.8, shing=0.35, draw=0.45, sheath=0.5, clash=0.8, impact=0.85, impact_big=1.0,
            boom=0.8, crash=0.5, land=0.3, threads=0.4, fire=0.35, aura=0.5, ignite=0.4, charge=0.45, dash=0.6, bell=0.4,
            card=0.4, eye=0.5, sting=0.5, heartbeat=0.7, grip=0.15, gust=0.35, petal=0.3, crumble=0.25)
for e in TL['sfx']:
    nm = e['name']
    if nm == 'card':
        s = bell(m2f(D5 + 12), 1.5, 0.8) + 0
        w = sfx_sound('whoosh'); s[:len(w)] += w
    else:
        s = sfx_sound(nm)
    s = np.asarray(s, dtype=np.float64)
    s = s / max(1e-6, np.max(np.abs(s))) * PEAK.get(nm, 0.4)
    put(SFX, e['t'], s, e['gain'], float(rng.random() * 0.4 - 0.2))

# ─────────────── voix ───────────────
pres = np.zeros(N, np.float32)
for l in TL['lines']:
    v, sr = sf.read(os.path.join(HERE, l['wav']), dtype='float32')
    mono = v.mean(1) if v.ndim > 1 else v
    act = np.abs(mono) > 0.02
    r = np.sqrt(np.mean(mono[act] ** 2)) if act.any() else 0.1
    v = np.tanh(v / r * 0.17 * 1.3) / 1.3
    put(VOX, l['t'], v, 1.0)
    i0, i1 = int(l['t'] * SR), int(l['end'] * SR)
    pres[max(0, i0):i1] = 1

# ─────────────── mixage ───────────────
ir_big = reverb_ir(2.8, 2.2, 11)
def rev(x, ir, wet):
    out = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
    return x * (1 - wet * 0.3) + out * wet

print('réverbération musique…', flush=True)
MUSr = rev(MUS, ir_big, 0.35)
SFXr = rev(SFX, reverb_ir(1.5, 3.5, 12), 0.25)
def norm(x, target):
    r = np.sqrt(np.mean(x ** 2) + 1e-12); return x * (target / r)
# ducking sous les voix
from scipy.ndimage import uniform_filter1d
duck = uniform_filter1d(pres, int(0.35 * SR))
duck = np.maximum(duck, np.roll(uniform_filter1d(pres, int(0.6 * SR)), int(0.2 * SR)))
gain_m = 1 - 0.8 * np.clip(duck, 0, 1)
MUSr = norm(MUSr, 0.075) if False else MUSr
MUSr *= gain_m[:, None]
SFXr *= (1 - 0.5 * np.clip(duck, 0, 1))[:, None]
MUSr = norm(MUSr, 0.06)
SFXr = SFXr * 0.75
VOXn = VOX * 1.0
mix = MUSr + SFXr + VOXn
# limiteur doux
pk = np.max(np.abs(mix))
print('pic avant limitation', pk)
mix = np.tanh(mix / 0.9) * 0.9
# fondu final
fo = int(1.5 * SR)
mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
sf.write(os.path.join(HERE, 'build', 'audio.wav'), mix.astype(np.float32), SR, subtype='PCM_16')
for nm, x in [('musique', MUSr), ('sfx', SFXr), ('voix', VOXn), ('mix', mix)]:
    print(nm, 'rms', float(np.sqrt(np.mean(x ** 2))), 'pic', float(np.max(np.abs(x))))

if os.environ.get('CHECK'):
    bg = MUSr + SFXr
    worst = []
    for l in TL['lines']:
        i0, i1 = int(l['t'] * SR), int(l['end'] * SR)
        v = np.sqrt(np.mean(VOXn[i0:i1] ** 2)); b_ = np.sqrt(np.mean(bg[i0:i1] ** 2))
        worst.append((20 * np.log10(v / (b_ + 1e-9)), l['jp'], round(l['t'], 1)))
    worst.sort()
    for w in worst[:12]: print(f"SNR {w[0]:5.1f} dB  t={w[2]}  {w[1]}")
    # niveau des passages sans voix
    for nm in ['prologue', 'title', 'fight', 'final', 'credits']:
        a_, b2 = S(nm); print(nm, 'bg rms', float(np.sqrt(np.mean(bg[int(a_*SR):int(b2*SR)] ** 2))))
