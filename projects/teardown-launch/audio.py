"""Score + foley + narration mix for "One Link" (Teardown AI launch). Original West-Coast cool-jazz combo, 120 BPM:
vibraphone, flute, jazz bass, brushes/ride, celesta. F major, up a whole step to G for the pull-back and the brand.
Two real silences (10.0-10.5 the freeze, 13.5-14.0 before the press). Run: $LIB/.venv/bin/python audio.py → mix.wav"""
import sys, os, json
LIB = os.environ.get('LIB') or os.path.expanduser('~/lemo-opuscar'); sys.path.insert(0, LIB)
import numpy as np, soundfile as sf, soxr
from scipy.signal import butter, sosfilt
from core.audio import sampler as S
from core.audio.sfx import SR, t_, env_exp, bp, lp, hp, noise, norm, brown, click, clack, whoosh, thump, ding, pop, add, compress, limit

D = os.path.dirname(os.path.abspath(__file__))
E = json.load(open(os.path.join(D, 'events.json'))); DUR = E['dur']; EV = E['ev']; N = int(round(DUR * SR))
S.seed(21); rng = np.random.default_rng(21)
evs = lambda ty: [e for e in EV if e['type'] == ty]
VO = {e['id']: e['t'] for e in evs('vo')}
B = 0.5; BAR = 2.0; SW = 0.6

def T(bar, beat=0.0, swing=SW):
    whole = np.floor(beat + 1e-9); frac = beat - whole
    if abs(frac - .5) < 1e-6: frac = swing
    return (bar - 1) * BAR + (whole + frac) * B
def M(p): return S.midi(p) if isinstance(p, str) else p
def jit(ms=5): return float(rng.uniform(-ms, ms)) / 1000
st = {k: np.zeros((N, 2), np.float32) for k in ('drums', 'bass', 'vib', 'lead', 'fx', 'amb', 'vo')}

# ---------------------------------------------------------------- instruments (after the style's demo wrappers)
def motor(x, rate=5.2, depth=.3):
    tt = np.arange(len(x)) / SR; return x * (1 - depth * (.5 + .5 * np.sin(2 * np.pi * rate * tt))).astype(np.float32)
def vib(t, ps, d, vel=.45, pan=-.25, hard=False, trem=0., gain=1.):
    if t >= DUR: return
    for i, p in enumerate(ps if isinstance(ps, (list, tuple)) else [ps]):
        x = S.note('vibraphone_hard' if hard else 'vibraphone', M(p), d, vel=vel)
        if trem: x = motor(x, depth=trem)
        add(st['vib'], x, t + i * .008, gain, pan + (i - 1.5) * .08)
def vib_run(t0, ps, step, v0=.3, v1=.6, pan=-.2, ring=1.1, gain=1.):
    for i, p in enumerate(ps): add(st['vib'], S.note('vibraphone_hard', M(p), ring, vel=v0 + (v1 - v0) * i / max(1, len(ps) - 1)), t0 + i * step, gain, pan + .5 * i / len(ps) - .25)
def flute(t, p, beats, vel=.5, pan=.22, gain=1.):
    add(st['lead'], S.note('flute', M(p), max(.12, beats * B * .92), vel=vel, release=.09), t - .02, gain, pan)
def celesta(t, p, vel=.5, pan=.35, gain=1.):
    g = S.note('glockenspiel', M(p), 2.0, vel=min(.5, vel * .7)); f = S.hz(M(p)); d = 1.5; tt = np.arange(int(d * SR)) / SR
    s = np.sin(2 * np.pi * f * tt) * np.exp(-tt / .5) + .35 * np.sin(4 * np.pi * f * tt) * np.exp(-tt / .16)
    x = np.zeros(max(len(g), len(s)), np.float32); x[:len(g)] += g * .6; x[:len(s)] += (s * .22 * vel).astype(np.float32)
    add(st['lead'], x, t, gain, pan)
def bass(t, p, beats=.9, vel=.6, gain=1.):
    if t < DUR: add(st['bass'], S.note('jazz_bass', M(p), max(.1, beats * B), vel=vel, release=.08), t - .015, gain, 0)
def dk(t, var, vel, dur=None, pan=.3, gain=1.):
    if t < DUR: add(st['drums'], S.hit('drum_kit', var, vel, dur), t, gain, pan)
def bpf(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def brush_tap(t, v=.5, pan=-.1):
    d = .16; tt = np.arange(int(d * SR)) / SR; n = rng.standard_normal(len(tt))
    x = bpf(n, 1500, 9000) * np.exp(-tt / .045) + .5 * bpf(n, 300, 1200) * np.exp(-tt / .02) + .25 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / .03)
    add(st['drums'], (x / 3.2 * v).astype(np.float32), t, 1, pan)
def brush_sweep(t, d, v=.3, pan=-.15):
    tt = np.arange(int(d * SR)) / SR; n = rng.standard_normal(len(tt))
    add(st['drums'], ((bpf(n, 1800, 7500) + .35 * bpf(n, 500, 1800)) * np.sin(np.pi * tt / d) ** 1.5 / 4 * v).astype(np.float32), t, 1, pan)
def brushes(b0, b1, v=.3, half=False):
    for bar in range(b0, b1):
        for h in ((0,) if half else (0, 2)): brush_sweep(T(bar, h) + jit(4), (4 if half else 2) * B * 1.05, v * .8)
        for bt in ((2,) if half else (1, 3)):
            brush_tap(T(bar, bt) + jit(4), v * 1.25); add(st['drums'], S.hit('hihat', 'pedal', .35 * v / .3, .3), T(bar, bt) + .004, .45, .45)
def ride(b0, b1, vel=.3, eighths=False):
    for bar in range(b0, b1):
        for b in ([0, .5, 1, 1.5, 2, 2.5, 3, 3.5] if eighths else [0, 1, 1.5, 2, 3, 3.5]):
            dk(T(bar, b, .56 if eighths else SW) + jit(4), 'ride_right', vel * (1 if b in (1, 3) else .7), dur=1.4, pan=.35, gain=.55)

VC = {'F6': ['A3', 'C4', 'D4', 'F4'], 'Dm9': ['F3', 'A3', 'C4', 'E4'], 'Gm7': ['F3', 'Bb3', 'D4'], 'C13': ['Bb3', 'E4', 'A4'],
      'G6': ['B3', 'D4', 'E4', 'G4'], 'Em9': ['G3', 'B3', 'D4', 'F#4'], 'Am7': ['G3', 'C4', 'E4'], 'D9': ['F#3', 'C4', 'E4', 'A4'],
      'Cmaj7': ['C4', 'E4', 'G4', 'B4'], 'G69': ['G3', 'B3', 'E4', 'A4', 'D5'], 'Bbmaj7': ['Bb3', 'D4', 'F4', 'A4']}
WALK = {'F6': ['F2', 'A2', 'C3', 'E2'], 'Dm9': ['D2', 'F2', 'A2', 'F#2'], 'Gm7': ['G2', 'Bb2', 'D3', 'B2'], 'C13': ['C2', 'E2', 'G2', 'E2'],
        'G6': ['G2', 'B2', 'D3', 'D#3'], 'Em9': ['E2', 'G2', 'B2', 'G#2'], 'Am7': ['A2', 'C3', 'E3', 'C#3'], 'D9': ['D2', 'F#2', 'A2', 'F#2'],
        'Cmaj7': ['C3', 'E3', 'G2', 'C#3'], 'Bbmaj7': ['Bb2', 'D3', 'F2', 'B2']}
PF = ['F6', 'Dm9', 'Gm7', 'C13']; PG = ['G6', 'Em9', 'Am7', 'D9']
def comp(bar, ch, vel=.3):
    vib(T(bar, 0) + jit(3), VC[ch], 1.4 * B, vel); vib(T(bar, 1.5) + jit(3), VC[ch], .6 * B, vel * .8)
def walk(bar, ch, vel=.55, half=False):
    w = WALK[ch]
    if half: bass(T(bar, 0), w[0], 1.9, vel); bass(T(bar, 2), w[2], 1.9, vel * .85)
    else:
        for i in range(4): bass(T(bar, i), w[i], .9, vel * (1 if i % 2 == 0 else .85))

# ================================================================ 1. the problem (bars 1-5, 0-10): brushes + walking bass, accelerating
for bar in range(1, 6):
    ch = PF[(bar - 1) % 4]; walk(bar, ch, .5); comp(bar, ch, .26)
brushes(1, 4, .28); ride(4, 6, .32, eighths=True)            # overload: sticks, straight eighths
for bt in (0, 1, 2, 3): dk(T(5, bt), 'kick_drum_left', .25, pan=0, gain=.4)
pent = ['F4', 'A4', 'C5', 'D5', 'F5', 'A5', 'C6', 'D6']
for e in evs('tab'): vib(e['t'], pent[min(7, e['n'] // 3)], .5, .36 + .012 * e['n'], pan=.3 - .03 * e['n'], hard=True, gain=.7)
dk(8.0, 'crash_right', .45, dur=1.8, pan=.4, gain=.45); vib(8.0, ['C4', 'E4', 'Bb4', 'D5'], 1.6, .45, hard=True)   # the title lands on a C9 stab

# ================================================================ 2. the hook: freeze (silence), one bowed chord under the field
add(st['vib'], S.note('vibraphone_bowed', M('D3'), 2.5, vel=.4), 11.0, .55, -.2)
for p in ['A3', 'E4']: add(st['vib'], S.note('vibraphone_bowed', M(p), 2.5, vel=.35), 11.02, .45, .2)
for i, e in enumerate(evs('key')): celesta(e['t'], ['F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'D6', 'C6', 'A5', 'C6'][i], .25, gain=.35)
vib(12.5, ['F4', 'A4', 'C5', 'E5'], 1.0, .45, hard=True)

# ================================================================ 3. intro (bars 8-12, 14-24): the click, then the full combo
vib_run(14.0, ['C4', 'D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'G5', 'A5', 'C6'], .035, .3, .65, ring=1.2)
dk(14.0, 'crash_right', .5, dur=2.0, pan=.4, gain=.5); dk(14.0, 'kick_drum_left', .5, pan=0, gain=.55)
for bar in range(8, 13):
    ch = PF[(bar - 8) % 4]; walk(bar, ch, .58); comp(bar, ch, .3)
brushes(8, 11, .32); ride(11, 13, .3)
for i, e in enumerate(evs('agent')): celesta(e['t'], ['F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'G6', 'A6', 'C7', 'D7'][i], .45, pan=-.4 + .08 * i, gain=.55)
MEL = [(9, 0, 'A4', 1), (9, 1.5, 'C5', .5), (9, 2, 'D5', 1), (9, 3, 'C5', 1), (10, 0, 'A4', 2), (10, 2.5, 'F4', 1.5),
       (11, 0, 'G4', 1), (11, 1, 'A4', .5), (11, 1.5, 'C5', 1.5), (11, 3.5, 'D5', .5), (12, 0, 'E5', 2), (12, 2, 'C5', 2)]
for bar, bt, p, d in MEL: flute(T(bar, bt), p, d, .42, gain=.55)
vib(21.5, ['F4', 'A4', 'C5', 'E5', 'G5'], 1.6, .5, hard=True)

# ================================================================ 4. the report (bars 13-20, 24-40): groove, one chord per section, key up at 37
for bar in range(13, 19):
    ch = PF[(bar - 13) % 4]; walk(bar, ch, .55); comp(bar, ch, .24)
brushes(13, 19, .3)
ROWC = [['A4', 'C5', 'F5'], ['F4', 'A4', 'D5'], ['Bb4', 'D5', 'F5'], ['C5', 'E5', 'Bb5'], ['A4', 'D5', 'F5'], ['C5', 'F5', 'A5'], ['D5', 'G5', 'Bb5'], ['E5', 'G5', 'C6']]
for e in evs('tick'): vib(e['t'], ROWC[e['n']], .9, .42, hard=True, pan=.25, gain=.6)
# bar 19 (36-38): turnaround into G
walk(19, 'Bbmaj7', .55); comp(19, 'Bbmaj7', .26); brushes(19, 20, .3)
vib_run(37.0, ['D4', 'E4', 'G4', 'A4', 'B4', 'D5', 'E5', 'G5', 'A5', 'B5', 'D6'], .09, .3, .6, ring=1.3)
dk(37.0, 'crash_right', .4, dur=2, pan=.4, gain=.45)
walk(20, 'D9', .6); comp(20, 'D9', .3); ride(20, 21, .34, eighths=True)
for i, e in enumerate(evs('pip')): celesta(e['t'], ['G5', 'A5', 'B5', 'D6', 'E6', 'G6'][i % 6], .3, pan=-.5 + i * .06, gain=.3)
vib(38.9, VC['G69'], 1.6, .5, hard=True)

# ================================================================ 5. before / after (bars 21-25, 40-50): half time, the breath
for bar in range(21, 25):
    ch = PG[(bar - 21) % 4]; walk(bar, ch, .5, half=True); vib(T(bar, 0), VC[ch], 3.6 * B, .3, trem=.3)
brushes(21, 25, .22, half=True)
for bar, bt, p, d in [(21, 0, 'D5', 3), (21, 3, 'B4', 1), (22, 0, 'G4', 4), (23, 0, 'A4', 2), (23, 2, 'C5', 2), (24, 0, 'B4', 4)]: flute(T(bar, bt), p, d, .38, gain=.45)
for i, e in enumerate(evs('pop')):
    if 41 < e['t'] < 47.5: celesta(e['t'], ['B5', 'D6', 'E6', 'G6'][min(3, i % 4)], .4, gain=.45)
# 48.0 "Stop guessing": stop-time hit; 49.0 "Start understanding": the band comes back in time
dk(48.0, 'kick_drum_left', .5, pan=0, gain=.6); vib(48.0, ['C4', 'E4', 'G4', 'B4'], .45, .5, hard=True)
dk(49.0, 'crash_right', .45, dur=2, pan=.4, gain=.45); walk(25, 'D9', .6); vib(49.0, VC['D9'], 1.0, .45, hard=True); brushes(25, 26, .3)
# ================================================================ 6. brand (bars 26-30, 50-60): resolve, hold, iris
for bar, ch in zip(range(26, 28), ['G6', 'Em9']): walk(bar, ch, .55); comp(bar, ch, .28)
brushes(26, 28, .28)
walk(28, 'Cmaj7', .55); comp(28, 'Cmaj7', .28); ride(28, 29, .3)
vib(T(29, 0), VC['D9'], 1.2, .4, hard=True); bass(T(29, 0), 'D2', 1.9, .55)
vib(56.1, VC['G69'], 3.4, .42, trem=.35); bass(56.1, 'G1', 6, .55); dk(56.1, 'ride_right', .35, dur=3, pan=.35, gain=.5)
for i, p in enumerate(['G5', 'B5', 'D6']): celesta(56.6 + i * .5, p, .35, gain=.35)
celesta(59.3, 'G6', .5, gain=.5)

# ---------------------------------------------------------------- foley
def nz(d): return rng.standard_normal(len(t_(d)))
def sine(f, d): return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, len(t_(d))).astype(float)) / SR)
def env_ad(d, a=.004, tau=.1):
    x = env_exp(d, tau); n = int(a * SR); x[:n] *= np.linspace(0, 1, n); return x
def Mx(*xs): n = max(len(x) for x in xs); return sum(np.pad(x, (0, n - len(x))) for x in xs)
def stamp():
    d = .3; tt = t_(d); return norm(sine(140 * (1 - .4 * tt), d) * env_exp(d, .035) + lp(nz(d), 1800) * env_exp(d, .012) * .9)
def paper_flick(p=1.):
    d = .14; return norm(bp(nz(d), 1500 * p, 7000) * env_ad(d, .003, .03) + sine(220 * p, d) * env_exp(d, .02) * .3)
def paper_swish(d=.3): return norm(bp(nz(d), 1800, 8000)) * np.sin(np.pi * t_(d) / d) ** 2
def pen_write(d=.5): return norm(bp(nz(d), 2000, 7000) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 11 * t_(d))))) * np.sin(np.pi * t_(d) / d)
def plastic(p=1., d=.18): return norm(hp(nz(d), 1500) * env_exp(d, .003) + sine(620 * p, d) * env_exp(d, .025) * .6 + sine(1340 * p, d) * env_exp(d, .015) * .3)
def thock(): return norm(Mx(plastic(.8, .25), thump(.6, 85)[:int(.25 * SR)] * .6))
def key(n):
    d = .09; return norm(Mx(clack(1.4 + .08 * (n % 3), 1)[:int(d * SR)], hp(nz(d), 3000) * env_exp(d, .006) * .5))
def click_big():
    d = .6; x = np.zeros(len(t_(d))); a = norm(clack(.9, 1)[:int(.1 * SR)]); x[:len(a)] += a
    b = plastic(1.4, .12); o = int(.035 * SR); x[o:o + len(b)] += b * .8; ch = ding(1)[:len(x)]; x[:len(ch)] += ch * .5; return norm(x)
def iris(d): tt = t_(d); return norm(bp(nz(d), 1000, 6000) * np.linspace(1, .2, len(tt))) * np.sin(np.pi * tt / d)
def whistle(d):
    f = np.linspace(600, 1500, len(t_(d))) ** 1.0
    return norm(sine(f * (1 + .012 * np.sin(2 * np.pi * 6 * t_(d))), d) + .1 * bp(nz(d), 1000, 3000)) * np.sin(np.pi * t_(d) / d) ** .6
def pip(n): d = .12; f = 1318.5 * 2 ** ((n % 8) / 12); return norm(sine(f, d) * env_ad(d, .003, .04))
def rustle(d): x = bp(nz(d), 1200, 6000) * (.3 + .7 * (rng.random(len(t_(d))) > .985).astype(float).cumsum() % 2); return norm(lp(x, 6000)) * .5
def soft_tap(): return norm(Mx(plastic(1.9, .08) * .7, lp(nz(.08), 2000) * env_exp(.08, .006)))
def tick(): return norm(clack(1.1, 1)[:int(.08 * SR)])
fx, amb = st['fx'], st['amb']
for e in EV:
    t, ty, gn = e['t'], e['type'], e.get('gain', 1.)
    if ty == 'tab': add(fx, Mx(paper_flick(1 + .02 * e['n']), stamp() * .45), t, .45, (hash(e['n']) % 7 - 3) * .1)
    elif ty == 'stamp': add(fx, stamp(), t, .7 * gn)
    elif ty == 'pop': add(fx, pop(1), t, .3 * gn, .25)
    elif ty == 'flick': add(fx, paper_flick(1.3), t, .3 * gn, .2)
    elif ty == 'swish': add(fx, paper_swish(.3), t, .35 * gn, .3)
    elif ty == 'thock': add(fx, thock(), t, .6)
    elif ty == 'key': add(fx, key(e['n']), t, .45, .1)
    elif ty == 'click_big': add(fx, click_big(), t, 1.)
    elif ty == 'iris': add(fx, iris(e.get('dur', .4)), t, .25)
    elif ty == 'pen': add(fx, pen_write(e.get('dur', .5)), t, .2 * gn, -.3)
    elif ty == 'agent': add(fx, Mx(stamp() * .6, plastic(1.2 + .05 * e['n'], .12) * .4), t, .45, -.4 + .08 * e['n'])
    elif ty == 'tick': add(fx, soft_tap(), t, .35, .3)
    elif ty == 'whistle': add(fx, whistle(e.get('dur', 2)), t, .14)
    elif ty == 'pip': add(fx, pip(e['n']), t, .12, -.5 + e['n'] * .06)
    elif ty == 'rustle': add(amb, rustle(e.get('dur', 6)), t, .05, -.5)
    elif ty == 'ding': add(fx, ding(1), t, .3 * gn, .2)
    elif ty == 'paste': add(fx, Mx(thock(), pop(1) * .5), t, .6)
    elif ty == 'tap': add(fx, soft_tap(), t, .55, .25)
    elif ty == 'typing':
        tt = t
        while tt < t + e['dur']: add(fx, key(int(tt * 10)), tt, .12, .3); tt += .083 + rng.random() * .05
    elif ty == 'clock':
        tt = t; k = 0
        while tt < t + e['dur']: add(amb, tick(), tt, .06, .6); tt += max(.12, .5 - k * .02); k += 1

# ---------------------------------------------------------------- narration
venv = np.zeros(N)
for e in evs('vo'):
    y, sr = sf.read(os.path.join(D, 'voices', e['id'] + '.wav'))
    if y.ndim > 1: y = y.mean(1)
    y = soxr.resample(y, sr, SR); y = compress(norm(y, .9), thr=.3, ratio=3.)
    add(st['vo'], y, e['t'], .85, 0); s = int(e['t'] * SR); venv[s:s + len(y)] = 1

# ---------------------------------------------------------------- ambience
room = lp(brown(DUR), 900) * .018; amb += np.stack([room, np.roll(room, 311)], 1).astype(np.float32)
hum = lp(brown(3.0), 160) * .05; add(amb, (hum * np.sin(np.pi * t_(3.0) / 3.0)).astype(np.float32), 10.6, 1.)

# ---------------------------------------------------------------- mix, ducking, silences
mus = st['drums'] * .9 + st['bass'] * 1.0 + st['vib'] * .8 + st['lead'] * .9
k = int(.12 * SR); sm = np.convolve(venv, np.ones(k) / k, 'same'); mus *= (1 - sm * (1 - 10 ** (-8 / 20)))[:, None]
def gate(buf, a, b, keep=0., fade=.025):
    s, e = int(a * SR), int(b * SR); f = int(fade * SR); m = np.ones(N); m[s:e] = keep
    m[max(0, s - f):s] = np.linspace(1, keep, min(f, s)); m[e:e + f] = np.linspace(keep, 1, len(m[e:e + f])); buf *= m[:, None]
for buf in (mus, amb, fx): gate(buf, 10.0, 10.5)          # A: the freeze — nothing at all
gate(mus, 10.5, 11.0); gate(amb, 10.5, 10.6)
for buf in (mus, amb, fx): gate(buf, 13.5, 13.995)        # B: the beat before the press
mix = mus + fx * .9 + st['vo'] + amb
mix = limit(mix, .95)
sf.write(os.path.join(D, 'mix.wav'), mix.astype(np.float32), SR)
print('mix.wav', mix.shape, 'peak', float(np.abs(mix).max()))
