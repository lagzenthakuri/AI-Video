"""Narration timing -> subtitle cues (voice/cues.json, read by the page and mix.py) and subtitles_en.srt.

START = where each voice line begins (film seconds). Lines with several parts are split at a word (word timestamps from
asr_check's words.json). Each cue is held >= max(1.8 s, its spoken part + 0.6 s).
Run: <LIB>/.venv/bin/python tools/cues.py   (build.sh does)
"""
import json, os
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(HERE, 'voice')
START = {'v01': 0.45, 'v02': 2.35, 'v03': 7.35, 'v04': 11.20, 'v05': 17.00, 'v06': 21.00, 'v07': 23.25, 'v08': 26.85,
         'v09': 32.05, 'v10': 35.30, 'v11': 39.05, 'v12': 44.95, 'v13': 49.80, 'v14': 52.20, 'v15': 56.55}
# subtitle text per line; a list = parts, split at the (n-th) word given in SPLIT
SUB = {
    'v01': 'Your website needs content.',
    'v02': ['But you have a business to run,', 'clients to serve, and a hundred\nother things to do.'],
    'v03': 'Research. Writing. Editing.\nSEO. Publishing.',
    'v04': ['One article can take hours.', 'Now imagine doing that\nconsistently.'],
    'v05': 'What if creating website content\ndidn’t have to be this difficult?',
    'v06': 'Meet WPLekhak.',
    'v07': 'Choose your topic. Set your tone.\nSelect your website.',
    'v08': ['Let AI turn your ideas\ninto structured,', 'SEO-focused articles\nin minutes.'],
    'v09': 'Then download, publish,\nor schedule your content.',
    'v10': 'One workflow. Less manual work.\nMore consistency.',
    'v11': ['Whether you’re a blogger,\nan SEO professional,', 'a digital marketing agency,\nor a business owner…'],
    'v12': 'WPLekhak helps you scale\nyour content without\nscaling your workload.',
    'v13': 'Stop letting your website\ngo silent.',
    'v14': 'Write smarter. Publish faster.\nGrow with WPLekhak.',
    'v15': 'Start creating today.',
}
SPLIT = {'v02': ('clients', 0), 'v04': ('now', 0), 'v08': ('seo', 0), 'v11': ('a', 1)}
dur = json.load(open(os.path.join(V, 'dur.json')))
words = json.load(open(os.path.join(V, 'words.json')))
cues = []
for i, t in START.items():
    d = dur[i]; s = SUB[i]
    if isinstance(s, list):
        w, n = SPLIT[i]
        hits = [x for x in words[i] if x[0].strip('.,').lower() == w]
        sp = hits[n][1]
        b = t + sp - 0.05
        cues.append({'id': i + 'a', 't0': t - 0.35, 't1': b, 'en': s[0], 'spoken': sp, 'need': sp + 0.3})
        cues.append({'id': i + 'b', 't0': b, 't1': t + d + 0.6, 'en': s[1], 'spoken': d - sp, 'need': d - sp + 0.3})
    else:
        cues.append({'id': i, 't0': t - 0.35, 't1': t + d + 0.6, 'en': s, 'spoken': d, 'need': d + 0.6})
cues.sort(key=lambda c: c['t0'])
for a, b in zip(cues, cues[1:]):   # an overlap is shared: the earlier cue gives back its tail first
    if a['t1'] > b['t0'] - 0.04:
        m = (a['t1'] + b['t0']) / 2; a['t1'] = m - 0.02; b['t0'] = m + 0.02
cues[-1]['t1'] = max(cues[-1]['t1'], 59.2)
# a cue cut inside a spoken line (parts a/b) needs speech + 0.3 s; a whole line speech + 0.6 s; every cue >= 1.8 s
bad = [c for c in cues if c['t1'] - c['t0'] < max(1.8, c['need']) - 0.05]
for c in cues:
    print(f"{c['id']:5} {c['t0']:6.2f}-{c['t1']:6.2f}  {c['t1'] - c['t0']:.2f}s (spoken {c['spoken']:.2f})  {c['en']!r}")
if bad: print('SHORT (held < speech + 0.6 or < 1.8 s):', [c['id'] for c in bad])
json.dump({'start': START, 'dur': dur, 'cues': cues}, open(os.path.join(V, 'cues.json'), 'w'), ensure_ascii=False, indent=1)
fmt = lambda s: f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{int(s % 60):02d},{int(round(s % 1 * 1000)) % 1000:03d}"
with open(os.path.join(HERE, 'subtitles_en.srt'), 'w', encoding='utf-8') as f:
    for n, c in enumerate(cues, 1):
        f.write(f"{n}\n{fmt(c['t0'])} --> {fmt(c['t1'])}\n{c['en']}\n\n")
print('cues', len(cues), '-> voice/cues.json, subtitles_en.srt')
