"""RAHAAR — score, foley and voice, all from timeline.json + film/events.json. Writes out/mix.wav (mux.sh masters to -14 LUFS).
Score: 150 BPM, E minor, a small anime-opening rock kit kept under a narrator (synth drums, picked bass, muted power-chord
stabs, a bright pluck for the idea). Foley follows the picture's events. Sketch/ink/paper sounds never sit on the voice:
they are pulled down 14 dB whenever the narrator is speaking, and the pen scratch only plays in the silence before the first line."""
import os, sys, json
import numpy as np
import soundfile as sf
import soxr
HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB', '/home/lagzen/lemo-opuscar')
sys.path.insert(0, os.path.join(LIB, 'core', 'audio'))
from sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, add, compress, limit

TL = json.load(open(f'{HERE}/timeline.json'))
EVJ = json.load(open(f'{HERE}/film/events.json'))
DUR = TL['dur']; C = TL['cut']; LN = {l['id']: l for l in TL['lines']}
N = int((DUR + 1) * SR)
mus = np.zeros((N, 2)); drm = np.zeros((N, 2)); fx = np.zeros((N, 2)); vox = np.zeros((N, 2))
B = 60 / 150
mtof = lambda m: 440 * 2 ** ((m - 69) / 12)
A = add

# ── voice ──
for l in TL['lines']:
    x, sr = sf.read(f'{HERE}/voice/wav/{l["id"]}.wav', dtype='float32')
    if x.ndim > 1: x = x.mean(1)
    x = soxr.resample(x, sr, SR)
    x = hp(x, 70); x = compress(norm(x, .9), thr=.22, ratio=3.0)
    A(vox, x, l['t0'], 1.0)
vox_m = np.abs(vox[:, 0]) + np.abs(vox[:, 1])
from scipy.ndimage import maximum_filter1d, uniform_filter1d
speak = uniform_filter1d(maximum_filter1d((vox_m > .02).astype(float), int(.25 * SR)), int(.12 * SR))   # 0/1 envelope, ±0.12 s
def talking(t0, d):
    a, b = int(t0 * SR), int((t0 + d) * SR); a = max(0, a); b = min(N, max(a + 1, b)); return speak[a:b].max() > .5

# ── instruments ──
def kick(v=1.):
    d = .32; tt = t_(d); f = 48 + 130 * np.exp(-tt / .025)
    return np.tanh(np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(d, .1) * 2) * v
def snare(v=1.):
    d = .24; tt = t_(d)
    body = np.sin(2 * np.pi * np.cumsum(190 + 50 * np.exp(-tt / .01)) / SR) * env_exp(d, .04)
    return norm(np.tanh((body * .7 + bp(noise(d), 1500, 9000) * env_exp(d, .055)) * 1.6)) * v
def hat(v=1., d=.04): return norm(hp(noise(d), 8000) * env_exp(d, d / 4)) * v
def crash(v=1., d=2.4): return norm(hp(noise(d), 3600) * env_exp(d, .6) + bp(noise(d), 5000, 11000) * env_exp(d, .2) * .5) * v
def saw(f, d, det=0.): ph = (t_(d) * f * (1 + det)) % 1; return 2 * ph - 1
def power(root, d, v=1., mute=True):
    tt = t_(d); x = sum(saw(mtof(n), d, dt) for n in (root, root + 7, root + 12) for dt in (-.004, .005))
    x = lp(np.tanh(x * 3), 1100 if mute else 3200, 2)
    e = np.minimum(1, tt / .003) * (np.exp(-tt / .07) if mute else (np.exp(-tt / .5) * .5 + .5))
    return x * e * np.minimum(1, (d - tt) / .02) * v
def bass(n, d, v=1.):
    tt = t_(d); f = mtof(n)
    x = lp(np.tanh((saw(f, d) * .6 + np.sign(np.sin(2 * np.pi * f * tt)) * .4) * 1.5), 900)
    x = x + np.sin(2 * np.pi * 2 * f * tt) * .25                   # 2nd harmonic so it speaks on small speakers
    return x * np.minimum(1, tt / .004) * np.exp(-tt / (d * .9 + .05)) * np.minimum(1, (d - tt) / .015) * v
def pad(ns, d, v=1.):
    tt = t_(d); x = sum(saw(mtof(n), d, dt) for n in ns for dt in (-.006, .006)); x = lp(x, 1400, 2)
    return x * np.minimum(1, tt / .6) * np.minimum(1, (d - tt) / .8) * v / len(ns)
def pluck(n, v=1., d=1.2):
    tt = t_(d); f = mtof(n); x = (np.sin(2 * np.pi * f * tt) + .4 * np.sin(4 * np.pi * f * tt) + .15 * np.sin(6 * np.pi * f * tt))
    return x * np.exp(-tt / .35) * np.minimum(1, tt / .002) * v

E, G, Am, Cn, D = 40, 43, 45, 48, 50
PROG = [E, Cn, G, D]
CH = {E: [52, 55, 59], Cn: [48, 52, 55], G: [50, 55, 59], D: [50, 54, 57]}
def grid(t0, t1):
    n = int(np.ceil(t0 / B)); out = []
    while n * B < t1: out.append(n * B); n += 1
    return out

# S1: pad + plucks for the idea
A(mus, pad([52, 59, 64], C['S2'] + .5, .5), 0)
for i, b in enumerate(grid(.55, C['S2'])):
    if i % 4 == 0: A(mus, pluck([76, 79, 83, 81][(i // 4) % 4], .22), b, 1, .2 * (-1) ** i)
A(mus, pluck(88, .35, 2), .55, 1)
# S2: half-time drums + muted stabs + bass, building; snare roll on l04, then silence at the time stop
for i, b in enumerate(grid(C['S2'], C['S3'])):
    bar = i // 4; beat = i % 4; root = PROG[bar % 4]
    if beat == 0: A(drm, kick(.9), b)
    if beat == 2: A(drm, snare(.7), b)
    A(drm, hat(.35), b, 1, .3); A(drm, hat(.2), b + B / 2, 1, -.3)
    A(mus, power(root, B * .5, .32), b); A(mus, power(root, B * .45, .22), b + B / 2)
    A(mus, bass(root - 12, B * .9, .55), b)
rl = LN['l04']['t0']
for k, b in enumerate(np.arange(rl, C['S3'] - .05, B / 4)): A(drm, snare(.15 + .6 * (b - rl) / (C['S3'] - rl)), b, 1, (k % 2 - .5) * .3)
# S3: true silence until "That's where Rahaar comes in", then the hit
l5 = LN['l05']['t0']
A(drm, crash(1.), l5, .8); A(drm, kick(1.2), l5, 1.)
A(mus, power(E, 2.2, .7, mute=False), l5); A(mus, bass(E - 12, 2.0, .8), l5)
A(mus, pad(CH[E] + [64], C['S4'] - l5 + .3, .55), l5 + .2)
for i, b in enumerate(grid(l5 + 4 * B, C['S4'])):
    beat = i % 4; root = PROG[(i // 4) % 4]
    if beat in (0, 2): A(drm, kick(.6), b)
    if beat in (1, 3): A(drm, snare(.35), b)
    A(drm, hat(.22), b + B / 2, 1, .3)
    if beat == 0: A(mus, bass(root - 12, B * 3.5, .45), b)
# S4: steady groove, a chord stab on every new panel
for i, b in enumerate(grid(C['S4'], C['S5'])):
    beat = i % 4; root = PROG[(i // 4) % 4]
    if beat in (0, 2): A(drm, kick(.75), b)
    if beat in (1, 3): A(drm, snare(.42), b)
    A(drm, hat(.25), b, 1, .3); A(drm, hat(.16), b + B / 2, 1, -.3)
    A(mus, power(root, B * .45, .22), b + B / 2 if beat % 2 else b)
    A(mus, bass(root - 12, B * .9, .5), b); A(mus, bass(root - 12 + (7 if beat == 3 else 0), B * .4, .3), b + B / 2)
    if beat == 0: A(mus, pad(CH[root], 4 * B, .35), b)
for e in EVJ['ev']:
    if e['type'] == 'click' and C['S4'] <= e['t'] < C['S5']:
        A(mus, power(E, .5, .45, mute=False), e['t'] - .05)
A(drm, crash(.6), C['S4'], .6)
# S5: lighter (hats, bass, pad)
for i, b in enumerate(grid(C['S5'], C['S6'])):
    beat = i % 4; root = PROG[(i // 4) % 4]
    if beat == 0: A(drm, kick(.6), b); A(mus, pad(CH[root], 4 * B, .4), b)
    A(drm, hat(.2), b + B / 2, 1, .3)
    A(mus, bass(root - 12, B * .9, .42), b)
    if beat == 2: A(mus, pluck(CH[root][2] + 12, .12), b, 1, .4)
# S6: drums drop, pad + bass, a pluck per word
for i, b in enumerate(grid(C['S6'], C['S7'])):
    beat = i % 4; root = [Cn, G, D, E][(i // 4) % 4]
    if beat == 0: A(mus, pad(CH[root] + [CH[root][0] + 12], 4 * B, .5), b); A(mus, bass(root - 12, 4 * B * .95, .45), b)
# S7: pad, then the last hit on the end card, ringing out
tf = next(e['t'] for e in EVJ['ev'] if e['type'] == 'impact' and e['t'] > C['S7']) + .05
A(mus, pad([52, 59, 64, 67], tf - C['S7'] + .4, .45), C['S7'])
A(drm, crash(1., 4), tf, .8); A(drm, kick(1.2), tf, 1.)
A(mus, power(E, 4.5, .6, mute=False), tf); A(mus, bass(E - 12, 4., .7), tf); A(mus, pad([52, 59, 64, 71], DUR - tf, .6), tf)
A(mus, pluck(88, .3, 3), tf + .4, 1)

# ── foley ──
def ink(): d = .16; return norm(bp(noise(d), 900, 6000) * np.minimum(1, t_(d) / .03) * env_exp(d, .05))
def paper(d=.5): return norm(bp(noise(d), 1500, 7000) * (np.abs(np.sin(np.pi * t_(d) / d)) ** 2) * (1 + .5 * np.sin(2 * np.pi * 23 * t_(d))))
def pen(d=1.0):
    tt = t_(d); m = (np.sin(2 * np.pi * 7 * tt) > 0).astype(float) * .7 + .3
    return norm(bp(noise(d), 2500, 9000) * m * np.minimum(1, tt / .05) * np.minimum(1, (d - tt) / .1))
def thud(): d = .3; tt = t_(d); return norm(np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-tt / .02)) / SR) * env_exp(d, .08) + lp(noise(d), 400) * env_exp(d, .02) * .4)
def kiin(): d = 1.4; tt = t_(d); return norm(sum(np.sin(2 * np.pi * f * tt) * a for f, a in ((2637, 1), (3951, .5), (5274, .35), (7040, .2))) * env_exp(d, .35))
def pipi(): d = .5; out = np.zeros(int(d * SR)); bb = np.sin(2 * np.pi * 2093 * t_(.07)) * .8; out[:len(bb)] += bb; s = int(.13 * SR); out[s:s + len(bb)] += bb; return out
def rumble(d): return norm(lp(noise(d), 120) * np.minimum(1, t_(d) / .3)) * .8
def click(): d = .03; return norm(hp(noise(d), 3000) * env_exp(d, .004) + np.sin(2 * np.pi * 3200 * t_(d)) * env_exp(d, .003) * .5)
def pop(): d = .12; tt = t_(d); return norm(np.sin(2 * np.pi * np.cumsum(500 + 900 * np.exp(-tt / .015)) / SR) * env_exp(d, .03))
def impact(): d = 1.2; tt = t_(d); return norm(np.tanh(np.sin(2 * np.pi * np.cumsum(40 + 120 * np.exp(-tt / .04)) / SR) * env_exp(d, .25) * 3) + lp(noise(d), 1500) * env_exp(d, .06))

FOL = {'ink': (ink, .32), 'paper': (paper, .25), 'thud': (thud, .5), 'kiin': (kiin, .22), 'pipi': (pipi, .18), 'click': (click, .3),
       'pop': (pop, .35), 'impact': (impact, .75), 'hit': (thud, .55)}
SKETCH = {'ink', 'paper', 'pen'}
for e in EVJ['ev']:
    t, ty, g = e['t'], e['type'], e.get('g', 1.)
    if ty == 'pen':
        # the pen scratch plays only in the silence before the first line (never under the voice)
        A(fx, pen(1.0), .15, .2, -.2); continue
    if ty == 'rumble': A(fx, rumble(e['d']), t, .35); continue
    if ty == 'freeze': continue
    if ty not in FOL: continue
    fn, base = FOL[ty]; x = fn()
    gain = base * g
    if ty in SKETCH and talking(t, len(x) / SR): gain *= .2          # -14 dB under the voice
    elif talking(t, len(x) / SR): gain *= .5
    A(fx, x, max(0, t), gain, (sum(map(ord, ty)) % 7 - 3) / 10)

# room tone (very low), off during the time stop
room = lp(noise(DUR + 1), 500)[:N] * .004
room[int(C['S3'] * SR):int(l5 * SR)] = 0
amb = np.stack([room, np.roll(room, 977)], 1)

# ── mix: voice on top, music ducked under the voice ──
duck = 1 - .5 * speak                             # about -6 dB while speaking
music = (mus * .5 + drm * .55) * duck[:, None]
music[int(C['S3'] * SR):int(l5 * SR)] *= 0       # the real silence before Rahaar arrives
def rms(x): return np.sqrt(np.mean(x[np.abs(x).sum(1) > 1e-4] ** 2) + 1e-12)
v_r, m_r = rms(vox), rms(music)
music *= (v_r / m_r) * 10 ** (-12 / 20)          # music sits about 12 dB below the voice
mix = vox + music + fx * .55 + amb
mix[:, 0] = limit(mix[:, 0], .95); mix[:, 1] = limit(mix[:, 1], .95)
mix = mix[:int((DUR + .02) * SR)]
# low-end balance check
from scipy.signal import welch
f, p = welch(mix.mean(1), SR, nperseg=8192)
lo, rest = p[(f > 20) & (f < 120)].sum(), p[(f >= 120) & (f < 8000)].sum()
print(f'low/rest energy: {10 * np.log10(lo / rest):.1f} dB')
os.makedirs(f'{HERE}/out', exist_ok=True)
sf.write(f'{HERE}/out/mix.wav', mix.astype(np.float32), SR)
print('out/mix.wav', round(len(mix) / SR, 2), 's')
