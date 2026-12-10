"""Builds timeline.json from the voice durations: line start/end times, sections and the beat grid.
Everything else (picture, mix, subtitles) reads timeline.json."""
import json, os
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
dur = json.load(open(f'{HERE}/voice/wav/dur.json'))
script = {L['id']: L['text'] for L in json.load(open(f'{HERE}/voice/script.json'))}
# (line, gap before it). Sections start on the first line listed after the section name.
PLAN = [('S1', 1.3), 'l01', ('l02', .35),
        ('S2', .55), 'l03', ('l04', .3),
        ('S3', 1.35), 'l05', ('l06', .45), ('l07', .35),
        ('S4', .75), 'l08', ('l09', .55), ('l10', .55), ('l11', .55), ('l12', .55), ('l13', .55),
        ('S5', .8), 'l14', ('l15', .35), ('l16', .35),
        ('S6', .75), 'l17', ('l18', .4),
        ('S7', .9), 'l19', ('l20', .7)]
t, lines, secs, pend = 0.0, [], {}, None
for it in PLAN:
    if isinstance(it, tuple) and it[0].startswith('S'):
        pend = it; continue
    lid, gap = (it, 0) if isinstance(it, str) else it
    if pend: gap = pend[1]
    t += gap
    if pend: secs[pend[0]] = round(t, 3); pend = None
    lines.append({'id': lid, 't0': round(t, 3), 't1': round(t + dur[lid], 3), 'text': script[lid]})
    t += dur[lid]
END = round(t + 4.6, 2)
secs['S1'] = 0.0
# section boundaries in picture: a section's visuals start slightly before its first line
cut = {k: (0.0 if k == 'S1' else round(v - .45, 3)) for k, v in secs.items()}
cut['S3'] = round(secs['S3'] - 1.25, 3)          # the time stop starts 1.25 s before "That's where Rahaar comes in"
cut['END'] = END
json.dump({'dur': END, 'bpm': 150, 'lines': lines, 'cut': cut, 'first_line': secs}, open(f'{HERE}/timeline.json', 'w'), indent=1)
print('dur', END); print(cut)

# ── subtitle cues: one per line, long lines split at a comma/word near the middle (word timings from words.json)
words = json.load(open(f'{HERE}/voice/wav/words.json'))
cues = []
for i, l in enumerate(lines):
    nxt = lines[i + 1]['t0'] if i + 1 < len(lines) else END
    end = min(l['t1'] + .35, nxt - .05)
    txt = l['text']
    if len(txt) <= 78:
        cues.append({'t0': l['t0'], 't1': round(end, 3), 'text': txt}); continue
    ws = txt.split(' '); best, bi = 1e9, 1
    for k in range(2, len(ws) - 1):
        left = len(' '.join(ws[:k])); score = abs(left - len(txt) / 2) - (25 if ws[k - 1].endswith(',') else 0)
        if score < best: best, bi = score, k
    wl = words[l['id']]
    tsplit = l['t0'] + (wl[bi][1] if bi < len(wl) else dur[l['id']] / 2)
    cues.append({'t0': l['t0'], 't1': round(tsplit - .02, 3), 'text': ' '.join(ws[:bi])})
    cues.append({'t0': round(tsplit, 3), 't1': round(end, 3), 'text': ' '.join(ws[bi:])})
T = json.load(open(f'{HERE}/timeline.json')); T['cues'] = cues
json.dump(T, open(f'{HERE}/timeline.json', 'w'), indent=1)
json.dump(cues, open(f'{HERE}/out/cues.json', 'w'), indent=1)
print(len(cues), 'cues')
