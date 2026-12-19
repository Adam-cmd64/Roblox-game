# -*- coding: utf-8 -*-
"""Génère les voix (VOICEVOX), applique les effets, et construit timeline.json."""
import json, os, hashlib, urllib.request, urllib.parse, io, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from screenplay import SCRIPT, VOICES

SR = 48000
FPS = 24
HERE = os.path.dirname(os.path.abspath(__file__))
VDIR = os.path.join(HERE, 'build', 'voices')
os.makedirs(VDIR, exist_ok=True)
API = 'http://localhost:50021'


def vv(text, sid, speed, pitch, inton, vol, pitch_layer=None):
    q = json.load(urllib.request.urlopen(urllib.request.Request(
        API + '/audio_query?' + urllib.parse.urlencode({'text': text, 'speaker': sid}), method='POST')))
    q.update(speedScale=speed, pitchScale=pitch, intonationScale=inton, volumeScale=vol,
             prePhonemeLength=0.05, postPhonemeLength=0.12, outputSamplingRate=24000)
    out = []
    for p in ([pitch] if pitch_layer is None else [pitch, pitch_layer]):
        q['pitchScale'] = p
        body = json.dumps(q).encode()
        r = urllib.request.urlopen(urllib.request.Request(
            API + '/synthesis?' + urllib.parse.urlencode({'speaker': sid}), data=body,
            headers={'Content-Type': 'application/json'}, method='POST'))
        a, sr = sf.read(io.BytesIO(r.read()), dtype='float32')
        out.append(resample_poly(a, SR, sr).astype(np.float32))
    return out


def reverb_ir(seconds, decay, seed=1, bright=6000):
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)).astype(np.float32) * np.exp(-t * decay)[:, None]
    sos = butter(2, bright, 'low', fs=SR, output='sos')
    ir = sosfilt(sos, ir, axis=0)
    ir[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
    return ir / np.sqrt((ir ** 2).sum(axis=0, keepdims=True))


def apply_fx(who, layers):
    """Retourne un signal stéréo (n,2) traité selon le personnage."""
    a = layers[0]
    if who in ('ren', 'demon', 'narr', 'master', 'mystery'):  # voix d'homme : plus de coffre
        sos = butter(2, 280, 'low', fs=SR, output='sos')
        a = a + 0.45 * sosfilt(sos, a).astype(np.float32)
    if who == 'demon':
        sub = layers[1]
        a = a + 0.45 * sub
        a = np.tanh(a * 1.6) / 1.4  # légère saturation
        wet = np.stack([fftconvolve(a, reverb_ir(1.6, 4.0, 3)[:, c])[:len(a) + SR] for c in (0, 1)], 1)
        dry = np.pad(np.stack([a, a], 1), ((0, SR), (0, 0)))
        return dry * 0.85 + wet * 0.30
    if who == 'mystery':
        sub = layers[1]
        a = a + 0.6 * sub
        wet = np.stack([fftconvolve(a, reverb_ir(2.5, 2.5, 4, 3500)[:, c])[:len(a) + int(1.5 * SR)] for c in (0, 1)], 1)
        dry = np.pad(np.stack([a, a], 1), ((0, int(1.5 * SR)), (0, 0)))
        return dry * 0.7 + wet * 0.45
    if who == 'master':
        wet = np.stack([fftconvolve(a, reverb_ir(2.2, 3.0, 5)[:, c])[:len(a) + SR] for c in (0, 1)], 1)
        dry = np.pad(np.stack([a, a], 1), ((0, SR), (0, 0)))
        return dry * 0.8 + wet * 0.32
    if who == 'narr':
        wet = np.stack([fftconvolve(a, reverb_ir(1.4, 5.0, 6)[:, c])[:len(a) + SR // 2] for c in (0, 1)], 1)
        dry = np.pad(np.stack([a, a], 1), ((0, SR // 2), (0, 0)))
        return dry * 0.9 + wet * 0.18
    wet = np.stack([fftconvolve(a, reverb_ir(0.9, 7.0, 7)[:, c])[:len(a) + SR // 2] for c in (0, 1)], 1)
    dry = np.pad(np.stack([a, a], 1), ((0, SR // 2), (0, 0)))
    return dry * 0.95 + wet * 0.12


def envelope(a):
    """Enveloppe RMS à 24 i/s -> ouverture de bouche 0..1 (synchronisation labiale)."""
    hop = SR // FPS
    n = len(a) // hop
    rms = np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2)) for i in range(n)])
    if rms.max() > 0:
        rms = rms / np.percentile(rms, 95)
    m = np.clip((rms - 0.12) * 1.25, 0, 1)
    return [round(float(x), 2) for x in m]


def main():
    t = 0.0
    timeline = dict(fps=FPS, shots=[], lines=[], sfx=[], marks=[], scenes=[])
    li = 0
    for item in SCRIPT:
        kind = item[0]
        if kind == 'scene':
            timeline['scenes'].append(dict(name=item[1], music=item[2], t=round(t, 3)))
        elif kind == 'shot':
            timeline['shots'].append(dict(name=item[1], t=round(t, 3)))
        elif kind == 'wait':
            t += item[1]
        elif kind == 'mark':
            timeline['marks'].append(dict(name=item[1], t=round(t, 3)))
        elif kind == 'sfx':
            timeline['sfx'].append(dict(name=item[1], gain=item[2], t=round(t + item[3], 3)))
        elif kind == 'line':
            d = item[1]
            v = VOICES[d['who']]
            sid = v['styles'][d['style']]
            speed = d['speed'] or v['speed']
            pitch = v['pitch'] + (d['pitch'] or 0) + v.get('style_pitch', {}).get(d['style'], 0)
            inton = d['inton'] or v['inton']
            layer = None
            if d['who'] == 'demon':
                layer = pitch - 0.2
            if d['who'] == 'mystery':
                layer = pitch - 0.25
            key = hashlib.md5(json.dumps([d['say'], sid, speed, pitch, inton, d['vol'], layer, d['who']]).encode()).hexdigest()[:12]
            path = os.path.join(VDIR, f'{li:03d}_{d["who"]}_{key}.wav')
            env_path = path + '.json'
            if not os.path.exists(path):
                layers = vv(d['say'], sid, speed, pitch, inton, d['vol'], layer)
                dry = layers[0]
                st = apply_fx(d['who'], layers)
                st = st / max(1e-6, np.abs(st).max()) * 0.89
                sf.write(path, st.astype(np.float32), SR)
                json.dump(dict(dur=len(dry) / SR, env=envelope(dry)), open(env_path, 'w'))
                print('TTS', li, d['who'], d['jp'], f'{len(dry)/SR:.2f}s', flush=True)
            info = json.load(open(env_path))
            dur = info['dur']
            start = t - d['overlap']
            timeline['lines'].append(dict(i=li, who=d['who'], jp=d['jp'], fr=d['fr'], t=round(start, 3),
                                          end=round(start + dur, 3), wav=os.path.relpath(path, HERE),
                                          env=info['env'], name=v['name'], frname=v['fr']))
            t = start + dur + d['gap']
            li += 1
    timeline['duration'] = round(t, 3)
    # fins de plans
    for a, b in zip(timeline['shots'], timeline['shots'][1:] + [dict(t=t)]):
        a['end'] = b['t']
    for a, b in zip(timeline['scenes'], timeline['scenes'][1:] + [dict(t=t)]):
        a['end'] = b['t']
    json.dump(timeline, open(os.path.join(HERE, 'build', 'timeline.json'), 'w'), ensure_ascii=False, indent=1)
    print(f'Durée totale : {t:.1f}s ({int(t // 60)}:{t % 60:04.1f})  lignes={li}  plans={len(timeline["shots"])}')
    for s in timeline['scenes']:
        print(f"  {s['name']:10s} {s['t']:7.1f} -> {s['end']:7.1f}  ({s['end'] - s['t']:.1f}s)")


if __name__ == '__main__':
    main()
