#!/usr/bin/env python3
"""ElevenLabs voice-over for studio jobs (standard library only).

  python3 eleven-tts.py --voice <voice_id> --lang ne --in script.txt --out vo.mp3 [--words words.json]
                        [--model eleven_v4] [--stability 0.5] [--speed 1.0] [--srt subs.srt]

Reads the key from ELEVENLABS_API_KEY, or from studio/.env (ElevenLabs_API= or ELEVENLABS_API_KEY=), never prints it.
Long scripts are split at sentence ends (। . ! ? ॥) and joined; each piece passes the previous text for a continuous read.
--words writes word timings [{"w": "नमस्ते", "s": 0.12, "e": 0.55}, ...] from ElevenLabs' character alignment, so captions
and visual hits can be anchored to words. --srt writes phrase subtitles (up to ~6 words or 2.5 s each) from the same timings.
"""
import argparse, base64, json, os, re, subprocess, sys, tempfile, urllib.request, urllib.error
from pathlib import Path

STUDIO = Path(__file__).resolve().parent.parent
API = 'https://api.elevenlabs.io'


def api_key():
    k = os.environ.get('ELEVENLABS_API_KEY')
    if k: return k.strip()
    env = STUDIO / '.env'
    if env.exists():
        for line in env.read_text().splitlines():
            m = re.match(r'\s*(ElevenLabs_API|ELEVENLABS_API_KEY|ELEVEN_API_KEY)\s*=\s*(.+)', line)
            if m: return m.group(2).strip().strip('"\'')
    sys.exit('No ElevenLabs key: set ELEVENLABS_API_KEY or put ElevenLabs_API=... in studio/.env')


def chunks(text, limit):
    parts, cur = [], ''
    for s in re.split(r'(?<=[।॥.!?])\s+', text.strip()):
        if cur and len(cur) + len(s) + 1 > limit: parts.append(cur); cur = s
        else: cur = (cur + ' ' + s).strip()
    if cur: parts.append(cur)
    return parts


def tts(key, voice, text, a, prev=''):
    body = {'text': text, 'model_id': a.model, 'voice_settings': {'stability': a.stability, 'similarity_boost': 0.75}}
    if a.lang: body['language_code'] = a.lang
    if a.speed != 1.0: body['voice_settings']['speed'] = a.speed
    if prev: body['previous_text'] = prev[-100:]
    req = urllib.request.Request(f'{API}/v1/text-to-speech/{voice}/with-timestamps?output_format=mp3_44100_128',
                                 data=json.dumps(body).encode(), headers={'xi-api-key': key, 'content-type': 'application/json'})
    for attempt in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=180))
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:400]
            if e.code in (429, 500, 502, 503) and attempt < 2: import time; time.sleep(4 * (attempt + 1)); continue
            if e.code in (402, 403, 404) and a.fallback_voice and voice != a.fallback_voice:
                print(f'NOTE: voice {voice} is not available on this ElevenLabs plan/key ({e.code}: {msg[:120]}); using fallback voice {a.fallback_voice}', file=sys.stderr)
                a.used_fallback = True
                return tts(key, a.fallback_voice, text, a, prev)
            if 'speed' in msg and 'speed' in body['voice_settings']:      # some models ignore/reject speed
                body['voice_settings'].pop('speed'); req.data = json.dumps(body).encode(); continue
            sys.exit(f'ElevenLabs error {e.code}: {msg}')


def words_from(al, offset):
    out, cur = [], None
    for ch, s, e in zip(al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']):
        if ch.isspace():
            if cur: out.append(cur); cur = None
            continue
        if cur is None: cur = {'w': ch, 's': round(s + offset, 3), 'e': round(e + offset, 3)}
        else: cur['w'] += ch; cur['e'] = round(e + offset, 3)
    if cur: out.append(cur)
    return out


def srt(words, path):
    def ts(t): h, r = divmod(t, 3600); m, s = divmod(r, 60); return f'{int(h):02}:{int(m):02}:{int(s):02},{int(round((s % 1) * 1000)):03}'
    lines, grp, n = [], [], 1
    for w in words + [None]:
        if grp and (w is None or len(grp) >= 6 or w['e'] - grp[0]['s'] > 2.5 or re.search(r'[।॥.!?]$', grp[-1]['w'])):
            lines.append(f"{n}\n{ts(grp[0]['s'])} --> {ts(grp[-1]['e'])}\n{' '.join(x['w'] for x in grp)}\n"); n += 1; grp = []
        if w: grp.append(w)
    Path(path).write_text('\n'.join(lines), encoding='utf-8')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--voice', required=True); p.add_argument('--lang', default='')
    p.add_argument('--in', dest='inp'); p.add_argument('--text'); p.add_argument('--out', required=True)
    p.add_argument('--words'); p.add_argument('--srt'); p.add_argument('--model', default=os.environ.get('ELEVEN_MODEL', 'eleven_v4'))
    p.add_argument('--stability', type=float, default=0.5); p.add_argument('--speed', type=float, default=1.0)
    p.add_argument('--chunk', type=int, default=1500)
    p.add_argument('--fallback-voice', default='', help='used when --voice needs a paid plan or is missing (402/403/404)')
    a = p.parse_args(); a.used_fallback = False
    text = a.text if a.text is not None else Path(a.inp).read_text(encoding='utf-8')
    text = re.sub(r'\s+', ' ', text).strip()
    if not text: sys.exit('empty text')
    key, pieces, words, offset, prev = api_key(), chunks(text, a.chunk), [], 0.0, ''
    with tempfile.TemporaryDirectory() as td:
        files = []
        for i, piece in enumerate(pieces):
            d = tts(key, a.fallback_voice if a.used_fallback else a.voice, piece, a, prev)
            f = Path(td) / f'{i:03}.mp3'; f.write_bytes(base64.b64decode(d['audio_base64'])); files.append(f)
            al = d.get('alignment') or d.get('normalized_alignment')
            dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)], capture_output=True, text=True).stdout or 0)
            if al:
                words += words_from(al, offset)
                dur = max(dur, al['character_end_times_seconds'][-1] + 0.05)   # mp3 duration can under-report
            offset += dur; prev = piece
        if len(files) == 1: Path(a.out).write_bytes(files[0].read_bytes())
        else:
            lst = Path(td) / 'list.txt'; lst.write_text(''.join(f"file '{f}'\n" for f in files))
            subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c:a', 'libmp3lame', '-b:a', '192k', a.out], check=True)
    if a.words: Path(a.words).write_text(json.dumps(words, ensure_ascii=False, indent=0), encoding='utf-8')
    if a.srt: srt(words, a.srt)
    if a.used_fallback: print(f'FALLBACK: spoken by {a.fallback_voice} instead of {a.voice}')
    print(f'{a.out}: {offset:.2f} s, {len(words)} words, {len(text)} characters, {len(pieces)} request(s), model {a.model}')


if __name__ == '__main__':
    main()
