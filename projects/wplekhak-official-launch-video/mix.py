"""Sound for «WPLekhak — From Empty Blog to Content Engine» (0-60 s): English narration + pencil on paper + a small acoustic score.

- Foley is driven by the page (events.json: one event per mark, eraser passes, gestures, clock ticks, the reveal, the click).
- Score, 100 bpm (beat 0.6 s), D major, in the style's palette: nylon guitar, jazz double bass, egg shaker, vibraphone, kalimba.
  0-7.35 sparse (kalimba + guitar), 7.35-15.4 the pile (shaker, a guitar stab per card), 15.4-20.45 near-silence (pencil,
  eraser, clock, room), 20.45 the reveal chord, 23.2-49.3 the full groove (the build-up), 49.3-60 bass + vibraphone, last chord.
- Narration: voice/<id>.wav at voice/cues.json "start"; compressed, ~10 dB (RMS) over the music, which dips 300 Hz-4 kHz.
Run from the library root:  .venv/bin/python <project>/mix.py   (build.sh does)
"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
LIB = os.environ.get('LIB') or '/home/lagzen/lemo-opuscar'
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio.sfx import SR, bp, lp, hp, add, compress, limit, click, thump

HERE = os.path.dirname(os.path.abspath(__file__))
FULL = 60.0
D = json.load(open(os.path.join(HERE, 'events.json')))
DUR = float(D['dur']); EV = D['ev']; N = int(round(DUR * SR))
tt = np.arange(N) / SR
rng = np.random.default_rng(7)
VO = json.load(open(os.path.join(HERE, 'voice', 'cues.json')))


# ---------------- pencil foley ----------------
def activity(kinds):
    a = np.zeros(N); pw = np.zeros(N)
    for e in EV:
        if e['type'] not in kinds: continue
        i0 = int(e['t'] * SR); i1 = min(N, int((e['t'] + max(e['d'], 0.035)) * SR))
        if i1 <= i0: continue
        n = i1 - i0; env = np.ones(n)
        r = min(n // 3, int(0.01 * SR))
        if r > 0: env[:r] = np.linspace(0, 1, r); env[-r:] = np.linspace(1, 0, r)
        a[i0:i1] += env; pw[i0:i1] += env * e.get('pan', 0)
    pan = np.where(a > 1e-6, pw / np.maximum(a, 1e-6), 0)
    level = 1 - np.exp(-a * 1.1)
    k = int(0.015 * SR); ker = np.ones(k) / k
    return np.convolve(level, ker, 'same'), np.convolve(pan, ker, 'same')


def tooth_noise(lo, hi, grain_hz, depth, seed):
    r = np.random.default_rng(seed)
    x = bp(r.standard_normal(N), lo, hi, 2)
    g = lp(np.abs(r.standard_normal(N)), grain_hz, 1); g = g / (np.percentile(g, 95) + 1e-9)
    return x * ((1 - depth) + depth * np.clip(g, 0, 2.5))


def hand(rate, seed, sharp=1.0):
    r = np.random.default_rng(seed)
    ph = np.cumsum(rate * (1 + 2.5 * lp(r.standard_normal(N), 3, 1)) / SR) * 2 * np.pi
    return (0.5 + 0.5 * np.abs(np.sin(ph))) ** sharp


def pan_st(x, pan):
    th = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(th), x * np.sin(th)], 1)


fol = np.zeros((N, 2))
scr = np.zeros((N, 2))   # the pencil, lettering, colouring and eraser scrape: kept soft and low (user note: too loud)
lv, pn = activity(['pencil']); scr += pan_st(tooth_noise(700, 4200, 380, 0.9, 1) * hand(5, 2) * lv, pn * 0.55) * 0.28
lv, pn = activity(['light']); scr += pan_st(tooth_noise(1400, 5200, 500, 0.9, 3) * hand(7, 4) * lv, pn * 0.55) * 0.11
lv, pn = activity(['write']); scr += pan_st(tooth_noise(900, 4800, 450, 0.92, 5) * hand(10, 6, 1.6) * lv, pn * 0.55) * 0.27
lv, pn = activity(['color']); scr += pan_st(tooth_noise(320, 2600, 220, 0.75, 7) * hand(13, 8, 2.0) * lv, pn * 0.55) * 0.23
lv, pn = activity(['erase']); scr += pan_st(tooth_noise(250, 2200, 160, 0.8, 9) * hand(9, 10, 1.4) * lv, pn * 0.5) * 0.34   # rubber on paper
SCRAPE_GAIN = 0.3        # about -10 dB from the first cut
scr = np.stack([lp(scr[:, c], 2400, 2) for c in (0, 1)], 1) * SCRAPE_GAIN   # take the hiss off the top
fol += scr
for e in EV:
    t, d, p = e['t'], e['d'], e.get('pan', 0)
    if e['type'] == 'tap':
        add(fol, hp(click(pitch=0.7 + rng.random() * 0.25, v=1.0), 1800) * 0.012, t, 1.0, p * 0.5)
    elif e['type'] in ('gesture', 'punch'):
        n = int(d * SR); x = lp(hp(rng.standard_normal(n), 150), 1300, 2)
        u = np.linspace(0, 1, n); env = np.sin(np.pi * u) ** 1.5
        g = np.stack([x * env, np.roll(x, 211) * env], 1) * (0.05 if e['type'] == 'gesture' else 0.07)
        i0 = int(t * SR); i1 = min(N, i0 + n); fol[i0:i1] += g[:i1 - i0]
    elif e['type'] == 'tick':     # the clock
        c = hp(click(pitch=1.6, v=1.0), 1500) * 0.09
        add(fol, c, t, 1.0, p)
    elif e['type'] == 'click':    # Generate
        add(fol, hp(click(pitch=1.0, v=1.0), 900) * 0.16, t, 1.0, p)
    elif e['type'] == 'reveal':   # a soft low thump under the reveal chord
        add(fol, thump(0.8, 58) * 0.2, t, 1.0, 0)
room = lp(rng.standard_normal(N), 420, 2) * 0.003
fol += np.stack([room, np.roll(room, 1013)], 1)

# ---------------- score ----------------
BEAT = 0.6; BAR = 4 * BEAT
CH = {'Dmaj7': ([50, 57, 61, 66], 38, 45), 'Bm7': ([47, 54, 57, 62], 35, 42), 'Gmaj7': ([55, 59, 62, 66], 31, 38),
      'A7sus': ([57, 62, 64, 67], 33, 40), 'Em7': ([52, 55, 59, 62], 40, 47), 'F#m7': ([54, 57, 61, 64], 42, 49),
      'Dmaj9': ([54, 57, 61, 64], 38, 45)}
PROG_A = ['Bm7', 'Gmaj7', 'Em7', 'F#m7']           # the problem
PROG_B = ['Dmaj7', 'Bm7', 'Gmaj7', 'A7sus']        # the solution
QUIET = (15.4, 20.45)
ev = []
def strum(t, name, vel, dur=0.32, rest=0.011):
    for j, p in enumerate(CH[name][0]): ev.append((t + j * rest, 'guitar_nylon', p, dur, vel, -0.18 + j * 0.06, 0.62))
# 0-15.4: the silence and the pile, in B minor
for b in range(int(15.4 / BAR) + 1):
    t0 = b * BAR; name = PROG_A[b % 4]
    if t0 >= QUIET[0]: break
    for k in range(8):                                # kalimba pulse, eighths, quiet
        t = t0 + k * BEAT / 2
        if t >= QUIET[0]: break
        ev.append((t, 'kalimba', CH[name][0][(k * 3) % 4] + 12, 0.4, 0.22 + 0.06 * (k % 2 == 0), 0.3, 0.5))
    if t0 >= 2.4:
        ev.append((t0, 'jazz_bass', CH[name][1], BEAT * 3.5, 0.55, -0.05, 0.9))
    if t0 >= 7.2:
        ev.append((t0 + 2 * BEAT, 'jazz_bass', CH[name][2], BEAT * 1.6, 0.5, -0.05, 0.9))
for t in [7.35, 8.0, 8.62, 9.45, 10.05]:            # a stab on every card
    strum(t, 'Bm7', 0.42)
for i in range(int(7.2 / (BEAT / 2)), int(15.4 / (BEAT / 2))):
    t = i * BEAT / 2
    ev.append((t, 'world_perc', 'egg_shaker_soft', 0.2, 0.18 + 0.08 * (i % 2), 0.3, 0.45))
# 20.45: the reveal
for j, p in enumerate([38, 50, 57, 61, 66, 69]): ev.append((20.45 + j * 0.03, 'guitar_nylon', p, 2.2, 0.5, -0.25 + j * 0.08, 0.7))
ev.append((20.45, 'jazz_bass', 38, 2.0, 0.7, 0, 1.0))
for t, p in [(20.45, 78), (20.47, 81)]: ev.append((t, 'vibraphone', p, 2.0, 0.42, 0.2, 0.6))
for k, p in enumerate([69, 73, 76, 78, 81, 78, 76, 73]): ev.append((21.05 + k * 0.25, 'kalimba', p, 0.5, 0.3, 0.3, 0.5))
# 23.2-49.3: the groove (the build-up): guitar comping, bass on 1 and 3, shaker eighths
G0 = 23.2
gpat = [[1, 3, 4, 6], [1, 3, 5, 6]]
b = 0
while G0 + b * BAR < 49.3:
    t0 = G0 + b * BAR; name = PROG_B[b % 4]; vo, root, fifth = CH[name]
    ev.append((t0, 'jazz_bass', root, BEAT * 1.6, 0.62, -0.05, 0.95))
    ev.append((t0 + 2 * BEAT, 'jazz_bass', fifth, BEAT * 1.6, 0.58, -0.05, 0.95))
    for k in gpat[b % 2]:
        t = t0 + k * BEAT / 2
        if t < 49.3: strum(t, name, 0.32 + 0.05 * (k % 2) + 0.06 * (t > 39))
    for i in range(8):
        t = t0 + i * BEAT / 2
        if t < 49.3: ev.append((t, 'world_perc', 'egg_shaker_soft', 0.2, 0.2 + 0.1 * (i % 2) + 0.05 * (t > 39), 0.3, 0.45))
    b += 1
# one soft vibraphone note on each new idea
for t, p in [(27.12, 81), (28.35, 78), (30.4, 85), (32.95, 81), (33.55, 83), (36.72, 85), (39.55, 74), (40.45, 76), (42.15, 78),
             (43.45, 81), (46.05, 78), (47.4, 81), (48.42, 85)]:
    ev.append((t, 'vibraphone', p, 1.2, 0.34, 0.25, 0.55))
# 49.3-60: the landing; the end card chords
for t, name in [(49.3, 'Gmaj7'), (51.35, 'Dmaj7'), (53.78, 'Dmaj9'), (56.36, 'Dmaj9')]:
    vo = CH[name][0]
    for j, p in enumerate([vo[0] - 12] + vo + [vo[1] + 12]): ev.append((t + j * 0.03, 'guitar_nylon', p, 2.0, 0.46, -0.25 + j * 0.08, 0.7))
    ev.append((t, 'jazz_bass', CH[name][1], 2.0, 0.66, 0, 1.0))
for t, p in [(51.35, 78), (53.78, 81), (55.5, 85), (56.36, 81), (56.38, 85)]:
    ev.append((t, 'vibraphone', p, 1.8, 0.38, 0.25, 0.55))
S.seed(11)
music = S.render(ev, dur=FULL + 2.5, master=False)
music = S.room(music, size=0.3, mix=0.16)[:N]
if len(music) < N: music = np.vstack([music, np.zeros((N - len(music), 2))])
q = np.ones(N); q[(tt >= QUIET[0]) & (tt < QUIET[1])] = 0                       # the near-silence before the reveal
k = int(0.25 * SR); q = np.convolve(q, np.ones(k) / k, 'same'); q[tt >= QUIET[1] - 0.02] = 1
music *= q[:, None]
music *= np.clip((FULL - tt) / 2.0, 0, 1)[:, None] ** 1.3

# ---------------- narration ----------------
voice = np.zeros((N, 2)); speak = np.zeros(N)
for vid, st in VO['start'].items():
    x, sr = sf.read(os.path.join(HERE, 'voice', vid + '.wav'))
    if x.ndim > 1: x = x.mean(1)
    x = hp(resample_poly(x, SR, sr), 80)
    x = compress(x / (np.abs(x).max() + 1e-9) * 0.6, thr=0.18, ratio=3.0)
    s = int(round(st * SR)); a, b2 = max(0, s), min(N, s + len(x))
    voice[a:b2] += np.stack([x[a - s:b2 - s]] * 2, 1)
    speak[max(0, s - int(0.15 * SR)):min(N, s + len(x) + int(0.25 * SR))] = 1
k = int(0.12 * SR); speak = np.convolve(speak, np.ones(k) / k, 'same')
mid = np.stack([bp(music[:, c], 300, 4000, 2) for c in (0, 1)], 1)
music = music - mid * (0.55 * speak)[:, None]
music *= (1 - 0.4 * speak)[:, None]
rms = lambda x, m: np.sqrt(np.mean(x[m] ** 2) + 1e-12)
on = (speak > 0.5) & (q > 0.5)
vg = 10 ** (10 / 20) * rms(music.mean(1), on) / rms(voice.mean(1), voice.mean(1) != 0)
voice *= vg
mix = voice + music + fol * (1 - 0.35 * speak)[:, None] * 0.9 * (vg / 1.0) ** 0.0
mix = np.stack([compress(mix[:, 0], thr=0.35, ratio=2.2), compress(mix[:, 1], thr=0.35, ratio=2.2)], 1)
mix = np.stack([limit(mix[:, 0]), limit(mix[:, 1])], 1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)
print('mix', mix.shape, 'peak', round(float(np.abs(mix).max()), 3), '| voice vs music (speaking) dB', round(db(voice.mean(1)[on]) - db(music.mean(1)[on]), 1))
cr = S.credits(['guitar_nylon', 'jazz_bass', 'world_perc', 'vibraphone', 'kalimba'])
open(os.path.join(HERE, 'out', 'instruments.txt'), 'w').write('\n'.join(cr) if isinstance(cr, list) else str(cr))
