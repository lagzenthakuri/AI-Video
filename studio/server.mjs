// AI-Video Studio: pick a format (style), give a script, press Generate.
// Plain Node (no dependencies). Listens on 127.0.0.1 only: it can start Claude Code jobs that run commands.
//   node studio/server.mjs            → http://127.0.0.1:4777
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const STUDIO = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(STUDIO, '..');                       // AI-Video/
const PROJECTS = path.join(ROOT, 'projects');
const FORMATS_DIR = path.join(STUDIO, 'formats');              // cloned GitHub repos
const DATA = path.join(STUDIO, 'data');
const CONFIG = JSON.parse(fs.readFileSync(path.join(STUDIO, 'config.json'), 'utf8'));
const LIB = (CONFIG.lemoOpuscar || '~/lemo-opuscar').replace(/^~/, os.homedir());
const PORT = +(process.env.PORT || CONFIG.port || 4777);
for (const d of [PROJECTS, FORMATS_DIR, DATA]) fs.mkdirSync(d, { recursive: true });

// ------------------------------------------------------------------ small helpers
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 1)); };
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'film';
const inside = (base, p) => { const r = path.resolve(base, p); return r === base || r.startsWith(base + path.sep) ? r : null; };
function body(req) {
  return new Promise((ok, bad) => { let s = ''; req.on('data', c => { s += c; if (s.length > 2e6) req.destroy(); }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } }); });
}
const run = (cmd, args, opts = {}) => new Promise(ok => execFile(cmd, args, { timeout: 600000, ...opts }, (err, stdout, stderr) => ok({ err, stdout, stderr })));

// ------------------------------------------------------------------ formats
// Sources: the local lemo-opuscar library (built in) + any GitHub repo the user adds.
const SOURCES_FILE = path.join(DATA, 'sources.json');
const sources = () => readJSON(SOURCES_FILE, []);
function firstParagraph(md) {
  const lines = md.split('\n').map(l => l.trim());
  const p = []; for (const l of lines) { if (!l || l.startsWith('#') || l.startsWith('!') || l.startsWith('<') || l.startsWith('[!') || l.startsWith('|')) { if (p.length) break; continue; } p.push(l); }
  return p.join(' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').slice(0, 320);
}
function findImage(dir) {
  const cands = ['poster.jpg', 'poster.png', 'preview.png', 'preview.jpg', 'preview.gif', 'cover.png', 'cover.jpg', 'screenshot.png', 'demo.gif'];
  for (const sub of ['', 'docs', 'assets', 'public', '.github']) for (const c of cands) if (fs.existsSync(path.join(dir, sub, c))) return path.join(sub, c);
  for (const sub of ['', 'docs', 'assets']) { try { const f = fs.readdirSync(path.join(dir, sub)).find(n => /\.(png|jpe?g|gif|webp)$/i.test(n)); if (f) return path.join(sub, f); } catch {} }
  return null;
}
// a repo with styles/<slug>/STYLE.md is read like lemo-opuscar: one format per style
function stylesIn(dir, srcId, srcName, repoUrl) {
  const sd = path.join(dir, 'styles'); if (!fs.existsSync(sd)) return [];
  const out = [];
  for (const slug of fs.readdirSync(sd).sort()) {
    if (slug.startsWith('_')) continue;
    const sp = path.join(sd, slug); if (!fs.existsSync(path.join(sp, 'STYLE.md'))) continue;
    const meta = readJSON(path.join(sp, 'style.json'), {});
    let line = meta.line; if (!line) { const m = fs.readFileSync(path.join(sp, 'STYLE.md'), 'utf8').match(/^>\s*(.+)$/m); line = m ? m[1].slice(0, 240) : ''; }
    out.push({ id: `${srcId}:${slug}`, source: srcId, sourceName: srcName, kind: 'style', slug, name: meta.en || slug, category: meta.category_en || 'Styles',
      line, uses: meta.uses || [], needs: meta.needs || [], dur: meta.dur || null, film: meta.film || '',
      poster: fs.existsSync(path.join(sp, 'poster.jpg')) ? `/media/src/${srcId}/styles/${slug}/poster.jpg` : null,
      preview: srcId === 'lemo' ? `https://lemomo-ai.github.io/lemo-opuscar/styles/${slug}/` : (repoUrl ? `${repoUrl}/tree/HEAD/styles/${slug}` : null),
      path: sp });
  }
  return out;
}
function sourceDir(id) { if (id === 'lemo') return LIB; const s = sources().find(x => x.id === id); return s ? s.path : null; }
function allFormats() {
  const out = [];
  if (fs.existsSync(path.join(LIB, 'styles'))) out.push(...stylesIn(LIB, 'lemo', 'lemo-opuscar', 'https://github.com/lemomo-ai/lemo-opuscar'));
  for (const s of sources()) {
    if (!fs.existsSync(s.path)) continue;
    const st = stylesIn(s.path, s.id, s.name, s.url);
    if (st.length) { out.push(...st); continue; }
    let readme = ''; for (const r of ['README.md', 'readme.md', 'README']) if (fs.existsSync(path.join(s.path, r))) { readme = fs.readFileSync(path.join(s.path, r), 'utf8'); break; }
    const img = findImage(s.path);
    out.push({ id: `${s.id}:repo`, source: s.id, sourceName: s.name, kind: 'repo', slug: s.id, name: s.name, category: 'My GitHub formats',
      line: firstParagraph(readme) || 'A video repo or template added from GitHub.', uses: [], needs: [], poster: img ? `/media/src/${s.id}/${img}` : null, preview: s.url, path: s.path });
  }
  return out;
}
async function addSource(url) {
  const m = String(url || '').trim().match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  if (!m) throw new Error('Paste a GitHub repo link like https://github.com/owner/repo');
  const [, owner, repo] = m, id = slugify(`${owner}-${repo}`), list = sources();
  if (id === 'lemo' || list.some(s => s.id === id)) throw new Error('That repo is already added.');
  const dest = path.join(FORMATS_DIR, id);
  const r = await run('git', ['clone', '--depth', '1', `https://github.com/${owner}/${repo}.git`, dest]);
  if (r.err) { await fsp.rm(dest, { recursive: true, force: true }); throw new Error('git clone failed: ' + (r.stderr || r.err.message).trim().split('\n').pop()); }
  const s = { id, name: repo, owner, url: `https://github.com/${owner}/${repo}`, path: dest, addedAt: new Date().toISOString() };
  writeJSON(SOURCES_FILE, [...list, s]); return s;
}

// ------------------------------------------------------------------ projects + jobs
const jobFile = slug => path.join(PROJECTS, slug, '.studio', 'job.json');
const logFile = slug => path.join(PROJECTS, slug, '.studio', 'log.jsonl');
// Jobs write Claude's output to .studio/stream.jsonl (not a pipe), so a job keeps running if the server restarts.
const isAlive = pid => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const isRunning = slug => { const j = readJSON(jobFile(slug), null); return !!j && (j.status === 'running' || j.status === 'starting') && isAlive(j.pid); };
const TAILS = new Map();                                         // slug → interval
function listProjects() {
  if (!fs.existsSync(PROJECTS)) return [];
  return fs.readdirSync(PROJECTS).filter(n => fs.statSync(path.join(PROJECTS, n)).isDirectory()).map(slug => {
    const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), null);
    const files = fs.readdirSync(dir);
    const videos = files.filter(f => /\.mp4$/i.test(f) && !/\.part\./.test(f)).map(f => ({ name: f, url: `/media/projects/${slug}/${encodeURIComponent(f)}`, size: fs.statSync(path.join(dir, f)).size }));
    const poster = files.find(f => /^poster.*\.(jpg|png)$/i.test(f));
    let status = job ? job.status : (videos.length ? 'done' : 'empty');
    if (job && (job.status === 'running' || job.status === 'starting') && !isAlive(job.pid)) status = 'stopped';
    return { slug, title: job?.title || slug, format: job?.formatName || null, status, createdAt: job?.createdAt || fs.statSync(dir).mtime.toISOString(),
      updatedAt: job?.updatedAt || fs.statSync(dir).mtime.toISOString(), videos, poster: poster ? `/media/projects/${slug}/${poster}` : null, path: dir,
      canRevise: !!job?.sessionId, cost: job?.cost ?? null };
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// ---- token usage + cost, read from Claude Code's own session transcripts (works while the job runs)
const CLAUDE_PROJECTS = path.join(os.homedir(), '.claude', 'projects');
function transcriptFiles(sessionIds) {
  const out = [];
  if (!fs.existsSync(CLAUDE_PROJECTS)) return out;
  for (const d of fs.readdirSync(CLAUDE_PROJECTS)) for (const sid of sessionIds) {
    const f = path.join(CLAUDE_PROJECTS, d, sid + '.jsonl'); if (fs.existsSync(f)) out.push(f);
    const sub = path.join(CLAUDE_PROJECTS, d, sid);              // subagent transcripts, if any
    if (fs.existsSync(sub)) for (const e of fs.readdirSync(sub, { recursive: true })) if (String(e).endsWith('.jsonl')) out.push(path.join(sub, String(e)));
  }
  return [...new Set(out)];
}
const USAGE_CACHE = new Map();                                    // file → {mtime, msgs}
function usageFor(job) {
  const sids = [...new Set([...(job?.sessions || []), job?.sessionId].filter(Boolean))];
  const msgs = new Map();
  for (const f of transcriptFiles(sids)) {
    const mt = fs.statSync(f).mtimeMs; let c = USAGE_CACHE.get(f);
    if (!c || c.mtime !== mt) {
      const m = new Map();
      for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
        if (!line.includes('"usage"')) continue;
        let o; try { o = JSON.parse(line); } catch { continue; }
        const msg = o.message; if (o.type !== 'assistant' || !msg?.usage) continue;
        m.set(msg.id || o.uuid, { u: msg.usage, model: msg.model });   // a message is logged once per streamed block: keep one
      }
      c = { mtime: mt, m }; USAGE_CACHE.set(f, c);
    }
    for (const [k, v] of c.m) msgs.set(f + k, v);
  }
  const P = CONFIG.pricing || {}, t = { calls: 0, input: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, output: 0, cost: 0 }, models = {};
  for (const { u, model } of msgs.values()) {
    const cc = u.cache_creation || {}, w1h = cc.ephemeral_1h_input_tokens ?? 0, w5m = cc.ephemeral_5m_input_tokens ?? ((u.cache_creation_input_tokens || 0) - w1h);
    const p = P[model] || P.default || { input: 4, output: 20, cacheRead: 0.2 };
    t.calls++; t.input += u.input_tokens || 0; t.cacheWrite5m += w5m; t.cacheWrite1h += w1h; t.cacheRead += u.cache_read_input_tokens || 0; t.output += u.output_tokens || 0;
    t.cost += ((u.input_tokens || 0) * p.input + w5m * p.input * 1.25 + w1h * p.input * 2 + (u.cache_read_input_tokens || 0) * p.cacheRead + (u.output_tokens || 0) * p.output) / 1e6;
    models[model] = (models[model] || 0) + 1;
  }
  t.total = t.input + t.cacheWrite5m + t.cacheWrite1h + t.cacheRead + t.output; t.models = models;
  t.reportedCost = job?.cost ?? null;                             // Claude Code's own figure, known once a run ends
  return t;
}

// ---- what the job is making right now: phase checklist from the files it has written + its newest picture
function peek(slug) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  const all = [];
  (function walk(d, depth) {
    if (depth > 4) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'fonts') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1); else { const s = fs.statSync(p); all.push({ rel: path.relative(dir, p), size: s.size, mtime: s.mtimeMs }); }
    }
  })(dir, 0);
  const has = re => all.some(f => re.test(f.rel));
  const phases = [
    ['Brief', has(/^BRIEF\.md$/)], ['Treatment', has(/^TREATMENT\.md$/)], ['Voice-over', has(/\.(wav|mp3|m4a)$/i) && has(/voice|vo|tts/i)],
    ['Page / animation', has(/^index\.html$/) || has(/\.(js|mjs)$/)], ['Test frames', has(/\.(png|jpe?g)$/i) && all.some(f => /\.(png|jpe?g)$/i.test(f.rel) && !/^poster/.test(f.rel))],
    ['Music + sound', has(/(mix|music|score|audio).*\.(wav|mp3|m4a|aac)$/i)], ['Render', has(/\.mp4$/i)], ['Final files', all.some(f => /\.mp4$/i.test(f.rel) && !f.rel.includes('/'))], ['Done', has(/^DONE\.md$/)],
  ].map(([name, done]) => ({ name, done }));
  const img = all.filter(f => /\.(png|jpe?g|webp)$/i.test(f.rel) && f.size > 2000).sort((a, b) => b.mtime - a.mtime)[0];
  const lf = logFile(slug), log = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').trim().split('\n') : [];
  let lastSay = null, lastTool = null;
  for (let i = log.length - 1; i >= 0 && !(lastSay && lastTool); i--) { try { const l = JSON.parse(log[i]); if (!lastSay && l.kind === 'say') lastSay = l; if (!lastTool && l.kind === 'tool') lastTool = l; } catch {} }
  const b = job.brief || {};
  return { phases, latestImage: img ? { url: `/media/projects/${slug}/${img.rel.split('/').map(encodeURIComponent).join('/')}?v=${Math.round(img.mtime)}`, name: img.rel, at: img.mtime } : null,
    now: lastSay?.text || null, nowTool: lastTool?.text || null, nowAt: Math.max(lastSay?.t || 0, lastTool?.t || 0) || null,
    brief: job.brief ? { format: job.formatName, sizes: b.sizes, duration: b.duration, language: b.language, voice: b.voice, script: (b.script || '').slice(0, 1500) } : null,
    recentFiles: all.sort((a, b) => b.mtime - a.mtime).slice(0, 8).map(f => ({ name: f.rel, size: f.size, at: f.mtime })), startedAt: job.createdAt };
}

function briefMarkdown(f, b) {

  const sizes = (b.sizes || ['16:9']).map(s => s === '9:16' ? '1080×1920 (9:16 vertical reel)' : '1920×1080 (16:9)').join(' and ');
  return `# Brief: ${b.title}\n\n- **Format:** ${f.name} (${f.sourceName}${f.kind === 'style' ? `, style \`${f.slug}\`` : ''})\n- **Format files:** ${f.path}\n` +
    `- **Sizes:** ${sizes}\n- **Length:** ${b.duration || 'about 60'} seconds\n- **Language (voice + subtitles):** ${b.language || 'English'}\n` +
    `- **Voice-over:** ${b.voice === false ? 'none' : 'yes'}   **Burned-in subtitles:** ${b.subtitles === false ? 'no' : 'yes'}\n\n## Script / topic\n\n${b.script}\n\n` +
    (b.notes ? `## Notes\n\n${b.notes}\n` : '');
}
function jobPrompt(f, b, slug, dir) {
  const files = (b.sizes || ['16:9']).map(s => s === '9:16' ? `${slug}-reel.mp4 (1080×1920)` : `${slug}.mp4 (1920×1080)`).join(' and ');
  const how = f.source === 'lemo' || f.kind === 'style'
    ? `The format is the style "${f.name}" in the style library at ${sourceDir(f.source)} (style folder: ${f.path}). Read that library's AGENTS.md, DIRECTOR.md and TECHNIQUE.md and the style's STYLE.md, and follow its workflow (treatment, look, produce, self-check), building in this project folder, never inside the library.`
    : `The format is the GitHub repo at ${f.path} (${f.preview}). Read its README and code, work out how it makes videos, and use it (copy what you need into this project folder; do not modify the repo).`;
  return `You are producing a finished video, unattended, from the web studio. There is nobody to answer questions: never ask, choose sensible defaults and keep going until the video files exist.

Project folder (your working directory): ${dir}
The brief is in BRIEF.md in this folder; read it first.

${how}

Rules:
- Use the user's script as written for the narration unless it states facts you can check and find wrong; note any change in NOTES.md.
- Deliver in the project folder: ${files}, poster.jpg, subtitles_<lang>.srt if there is narration, CREDITS (every third-party asset and its licence), TREATMENT.md if the format has a directing guide, and a build.sh that rebuilds the video.
- Check your own work before finishing: look at frames from the rendered video, fix what is wrong once, verify the duration and loudness (about -14 LUFS).
- Keep everything inside the project folder; do not touch other projects. Do not publish or upload anything.
- When done, write a short DONE.md: what you made, any fact you changed, anything the user should check.`;
}
function appendLog(slug, obj) { fs.appendFileSync(logFile(slug), JSON.stringify({ t: Date.now(), ...obj }) + '\n'); }
function setJob(slug, patch) { const j = { ...readJSON(jobFile(slug), {}), ...patch, updatedAt: new Date().toISOString() }; writeJSON(jobFile(slug), j); return j; }
function handleLine(slug, line) {
  if (!line.trim()) return;
  let m; try { m = JSON.parse(line); } catch { appendLog(slug, { kind: 'raw', text: line.slice(0, 500) }); return; }
  if (m.type === 'system' && m.session_id) { const j = readJSON(jobFile(slug), {}); setJob(slug, { sessionId: m.session_id, sessions: [...new Set([...(j.sessions || []), m.session_id])] }); }
  if (m.type === 'assistant') for (const c of m.message?.content || []) {
    if (c.type === 'text' && c.text.trim()) appendLog(slug, { kind: 'say', text: c.text.trim().slice(0, 2000) });
    if (c.type === 'tool_use') appendLog(slug, { kind: 'tool', text: `${c.name}: ${(c.input?.description || c.input?.command || c.input?.file_path || c.input?.pattern || '').toString().slice(0, 200)}` });
  }
  if (m.type === 'result') {
    const j = readJSON(jobFile(slug), {});
    appendLog(slug, { kind: 'result', text: (m.result || '').slice(0, 4000), cost: m.total_cost_usd });
    setJob(slug, { sessionId: m.session_id || j.sessionId, cost: (j.costBefore || 0) + (m.total_cost_usd || 0), isError: !!m.is_error });
  }
}
// follow .studio/stream.jsonl from the saved offset; finish the job when Claude's process is gone
function tail(slug) {
  if (TAILS.has(slug)) return;
  const sf = path.join(PROJECTS, slug, '.studio', 'stream.jsonl'), ef = path.join(PROJECTS, slug, '.studio', 'stderr.log');
  let busy = false;
  const tick = () => {
    if (busy) return; busy = true;
    try {
      const j = readJSON(jobFile(slug), {}); let off = j.streamOffset || 0;
      const alive = isAlive(j.pid);
      if (fs.existsSync(sf)) {
        const size = fs.statSync(sf).size;
        if (size > off) {
          const fd = fs.openSync(sf, 'r'), buf = Buffer.alloc(size - off); fs.readSync(fd, buf, 0, buf.length, off); fs.closeSync(fd);
          const text = buf.toString('utf8'), cut = text.lastIndexOf('\n');
          if (cut >= 0) { for (const line of text.slice(0, cut).split('\n')) handleLine(slug, line); off += Buffer.byteLength(text.slice(0, cut + 1)); setJob(slug, { streamOffset: off }); }
        }
      }
      if (!alive) {
        clearInterval(TAILS.get(slug)); TAILS.delete(slug);
        const dir = path.join(PROJECTS, slug), vids = fs.readdirSync(dir).filter(f => /\.mp4$/i.test(f)), jj = readJSON(jobFile(slug), {});
        const err = fs.existsSync(ef) ? fs.readFileSync(ef, 'utf8').trim().slice(-800) : '';
        if (err && jj.status !== 'cancelled') appendLog(slug, { kind: 'err', text: err });
        setJob(slug, { status: jj.status === 'cancelled' ? 'cancelled' : (vids.length && !jj.isError ? 'done' : 'failed') });
        appendLog(slug, { kind: 'end', text: `Claude finished. Videos: ${vids.join(', ') || 'none'}` });
      }
    } catch (e) { console.error('tail', slug, e.message); } finally { busy = false; }
  };
  TAILS.set(slug, setInterval(tick, 2000)); tick();
}
function startClaude(slug, prompt, resumeId) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--permission-mode', CONFIG.permissionMode || 'acceptEdits'];
  if (CONFIG.allowedTools?.length) args.push('--allowedTools', ...CONFIG.allowedTools);
  const fdir = job.formatPath ? (job.formatSource === 'lemo' ? LIB : job.formatPath) : null;
  if (fdir) args.push('--add-dir', fdir);
  if (CONFIG.model) args.push('--model', CONFIG.model);
  if (resumeId) args.push('--resume', resumeId);
  const sf = path.join(dir, '.studio', 'stream.jsonl'), start = fs.existsSync(sf) ? fs.statSync(sf).size : 0;
  const out = fs.openSync(sf, 'a'), err = fs.openSync(path.join(dir, '.studio', 'stderr.log'), 'a');
  const child = spawn(CONFIG.claude || 'claude', args, { cwd: dir, env: { ...process.env, LIB }, detached: true, stdio: ['ignore', out, err] });
  fs.closeSync(out); fs.closeSync(err); child.unref();
  child.on('error', e => appendLog(slug, { kind: 'err', text: 'Could not start Claude: ' + e.message }));
  setJob(slug, { status: 'running', pid: child.pid, streamOffset: start, costBefore: job.cost || 0, isError: false });
  tail(slug);
}
async function createJob(b) {
  const f = allFormats().find(x => x.id === b.formatId); if (!f) throw new Error('Pick a format first.');
  if (!b.script || b.script.trim().length < 10) throw new Error('Write the script or topic (at least a sentence).');
  if (!b.sizes?.length) throw new Error('Choose at least one size.');
  const title = (b.title || b.script.split('\n')[0]).trim().slice(0, 80);
  let slug = slugify(title), n = 2; while (fs.existsSync(path.join(PROJECTS, slug))) slug = `${slugify(title)}-${n++}`;
  const dir = path.join(PROJECTS, slug); fs.mkdirSync(path.join(dir, '.studio'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'BRIEF.md'), briefMarkdown(f, { ...b, title }));
  writeJSON(jobFile(slug), { title, formatId: f.id, formatName: f.name, formatSource: f.source, formatPath: f.path, brief: { ...b, title }, status: 'starting', createdAt: new Date().toISOString() });
  appendLog(slug, { kind: 'info', text: `Started: ${f.name} · ${(b.sizes || []).join(' + ')}` });
  startClaude(slug, jobPrompt(f, b, slug, dir));
  return slug;
}

// ------------------------------------------------------------------ static + media (with Range for video)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.srt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
function sendFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('not found'); }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', range = req.headers.range;
    if (range) {
      const [a, b] = range.replace('bytes=', '').split('-'), start = +a || 0, end = b ? +b : st.size - 1;
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
    } else { res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes' }); fs.createReadStream(file).pipe(res); }
  });
}

// ------------------------------------------------------------------ router
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname), M = req.method;
  try {
    // refuse cross-site requests: the API can start jobs
    if (M !== 'GET' && req.headers.origin && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.origin)) return json(res, 403, { error: 'forbidden' });
    if (p === '/api/formats' && M === 'GET') return json(res, 200, { formats: allFormats().map(({ path: _, ...f }) => f), sources: [{ id: 'lemo', name: 'lemo-opuscar', url: 'https://github.com/lemomo-ai/lemo-opuscar', builtIn: true }, ...sources()] });
    if (p === '/api/sources' && M === 'POST') { const b = await body(req); return json(res, 200, { source: await addSource(b.url) }); }
    let m;
    if ((m = p.match(/^\/api\/sources\/([\w-]+)\/update$/)) && M === 'POST') {
      const dir = sourceDir(m[1]); if (!dir) return json(res, 404, { error: 'unknown source' });
      const r = await run('git', ['-C', dir, 'pull', '--ff-only']); return json(res, r.err ? 500 : 200, { output: (r.stdout + r.stderr).trim(), error: r.err ? 'git pull failed' : undefined });
    }
    if ((m = p.match(/^\/api\/sources\/([\w-]+)$/)) && M === 'DELETE') {
      if (m[1] === 'lemo') return json(res, 400, { error: 'The built-in library cannot be removed.' });
      const list = sources(), s = list.find(x => x.id === m[1]); if (!s) return json(res, 404, { error: 'unknown source' });
      const dir = inside(FORMATS_DIR, s.id); if (dir) await fsp.rm(dir, { recursive: true, force: true });
      writeJSON(SOURCES_FILE, list.filter(x => x.id !== s.id)); return json(res, 200, { ok: true });
    }
    if (p === '/api/projects' && M === 'GET') return json(res, 200, { projects: listProjects() });
    if (p === '/api/jobs' && M === 'POST') { const b = await body(req); return json(res, 200, { slug: await createJob(b) }); }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/log$/)) && M === 'GET') {
      const since = +(u.searchParams.get('since') || 0), lf = logFile(m[1]);
      const lines = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
      const job = readJSON(jobFile(m[1]), null);
      return json(res, 200, { log: lines.filter(l => l.t > since).slice(-400), job, running: isRunning(m[1]), usage: usageFor(job), peek: peek(m[1]) });
    }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/cancel$/)) && M === 'POST') {
      const j = readJSON(jobFile(m[1]), {}); if (!isRunning(m[1])) return json(res, 400, { error: 'not running' });
      setJob(m[1], { status: 'cancelled' }); try { process.kill(-j.pid, 'SIGTERM'); } catch { try { process.kill(j.pid, 'SIGTERM'); } catch {} }
      appendLog(m[1], { kind: 'info', text: 'Cancelled by you.' }); return json(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/continue$/)) && M === 'POST') {
      const j = readJSON(jobFile(m[1]), null);
      if (!j?.sessionId) return json(res, 400, { error: 'No saved Claude session for this project.' });
      if (isRunning(m[1])) return json(res, 400, { error: 'Still running.' });
      appendLog(m[1], { kind: 'info', text: 'Continuing the interrupted job from where it stopped.' });
      startClaude(m[1], 'The previous run was interrupted (the machine or server stopped). Check which files already exist, then continue the job from where it stopped until the finished video files, poster, subtitles, CREDITS, build.sh and DONE.md exist. Never ask questions.', j.sessionId);
      return json(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/revise$/)) && M === 'POST') {
      const b = await body(req), j = readJSON(jobFile(m[1]), null);
      if (!j?.sessionId) return json(res, 400, { error: 'This project was not made in the studio, so it cannot be revised here.' });
      if (isRunning(m[1])) return json(res, 400, { error: 'Still running.' });
      if (!b.note || b.note.trim().length < 3) return json(res, 400, { error: 'Write what should change.' });
      appendLog(m[1], { kind: 'info', text: 'Revision: ' + b.note.trim() });
      startClaude(m[1], `The user watched the video and asks for this change:\n\n${b.note.trim()}\n\nMake only that change, rebuild the video files, check them, and update DONE.md. Never ask questions.`, j.sessionId);
      return json(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/media\/projects\/([\w-]+)\/(.+)$/))) { const f = inside(path.join(PROJECTS, m[1]), m[2]); return f ? sendFile(req, res, f) : json(res, 403, { error: 'no' }); }
    if ((m = p.match(/^\/media\/src\/([\w-]+)\/(.+)$/))) {
      const base = sourceDir(m[1]); if (!base || !/\.(jpe?g|png|gif|webp|svg|mp4)$/i.test(m[2])) return json(res, 404, { error: 'no' });
      const f = inside(base, m[2]); return f ? sendFile(req, res, f) : json(res, 403, { error: 'no' });
    }
    if (M === 'GET') { const f = inside(path.join(STUDIO, 'public'), p === '/' ? 'index.html' : p.slice(1)); if (f) return sendFile(req, res, f); }
    json(res, 404, { error: 'not found' });
  } catch (e) { json(res, 400, { error: e.message }); }
});
for (const slug of fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS) : []) { const j = readJSON(jobFile(slug), null); if (j && (j.status === 'running' || j.status === 'starting') && fs.existsSync(path.join(PROJECTS, slug, '.studio', 'stream.jsonl'))) tail(slug); }
server.listen(PORT, '127.0.0.1', () => console.log(`AI-Video Studio → http://127.0.0.1:${PORT}\n  projects: ${PROJECTS}\n  style library: ${LIB}`));
