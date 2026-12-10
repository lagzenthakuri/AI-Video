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
// a Claude-skills repo (skills/<name>/SKILL.md, or .claude/skills/…): one format per skill
function skillsIn(dir, srcId, srcName, repoUrl) {
  const out = [];
  for (const base of ['skills', '.claude/skills', 'plugins']) {
    const sd = path.join(dir, base); if (!fs.existsSync(sd)) continue;
    for (const slug of fs.readdirSync(sd).sort()) {
      const sp = path.join(sd, slug), md = path.join(sp, 'SKILL.md'); if (!fs.existsSync(md)) continue;
      const text = fs.readFileSync(md, 'utf8'), fm = (text.match(/^---\n([\s\S]*?)\n---/) || [, ''])[1];
      const field = k => { const m = fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm')); return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''; };
      const name = (field('name') || slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      const desc = field('description') || firstParagraph(text.replace(/^---[\s\S]*?---/, ''));
      const img = findImage(sp);
      out.push({ id: `${srcId}:${slug}`, source: srcId, sourceName: srcName, kind: 'skill', slug, name, category: `${srcName} skills`,
        line: desc.replace(/\s*Use (it )?when[\s\S]*$/i, '').slice(0, 320), uses: [], needs: [], poster: img ? `/media/src/${srcId}/${base}/${slug}/${img}` : null,
        preview: repoUrl ? `${repoUrl}/tree/HEAD/${base}/${slug}` : null, path: dir, skillDir: sp, skillFile: md });
    }
    if (out.length) break;
  }
  return out;
}
// a source with studio.json is a "pack\": a guide + one prompt library per format (e.g. finn-happywan for Higgsfield)
function packIn(dir, srcId, srcName) {
  const man = readJSON(path.join(dir, 'studio.json'), null); if (!man?.formats?.length) return [];
  return man.formats.map(x => ({ id: `${srcId}:${x.slug}`, source: srcId, sourceName: srcName, kind: 'pack', slug: x.slug, name: x.name, category: x.category || man.category || srcName,
    line: x.line || '', uses: x.uses || [], needs: x.needs || man.needs || [], poster: x.poster ? `/media/src/${srcId}/${x.poster}` : null, preview: null,
    path: dir, guide: man.guide ? path.join(dir, man.guide) : null, file: path.join(dir, x.file), shared: (man.shared || []).map(f => path.join(dir, f)) }));
}
// a zip/folder without studio.json: guess one. prompts/*.md (or styles/*.md) become formats; "asset/recipe" files are shared.
function autoManifest(dir) {
  if (fs.existsSync(path.join(dir, 'studio.json')) || fs.existsSync(path.join(dir, 'styles'))) return;
  const sub = ['prompts', 'formats', 'presets'].find(d => fs.existsSync(path.join(dir, d))); if (!sub) return;
  const md = fs.readdirSync(path.join(dir, sub)).filter(f => f.endsWith('.md')).sort(); if (!md.length) return;
  const all = md.map(f => fs.readFileSync(path.join(dir, sub, f), 'utf8')).join('\n') + (fs.existsSync(path.join(dir, 'SKILL.md')) ? fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8') : '');
  const guide = fs.readdirSync(dir).find(f => f.endsWith('.md') && !/^(SKILL|README|LICENSE|CHANGELOG)/i.test(f)) || (fs.existsSync(path.join(dir, 'SKILL.md')) ? 'SKILL.md' : null);
  const isShared = f => /asset|recipe|common|shared/i.test(f);
  const formats = md.filter(f => !isShared(f)).map(f => {
    const t = fs.readFileSync(path.join(dir, sub, f), 'utf8'), h = (t.match(/^#\s+(.+)$/m) || [, f.replace(/\.md$/, '')])[1];
    return { slug: slugify(f.replace(/\.md$/, '').replace(/^\d+-/, '')), name: h.replace(/[(].*$/, '').trim().slice(0, 48), file: `${sub}/${f}`, line: firstParagraph(t.replace(/^#.*$/m, '')) || h };
  });
  writeJSON(path.join(dir, 'studio.json'), { name: path.basename(dir), kind: 'pack', guide, shared: md.filter(isShared).map(f => `${sub}/${f}`),
    needs: /higgsfield/i.test(all) ? ['higgsfield'] : [], formats });
}
function sourceDir(id) { if (id === 'lemo') return LIB; const s = sources().find(x => x.id === id); return s ? s.path : null; }
const POSTERS = path.join(DATA, 'posters');                       // studio-side previews: data/posters/<source>/<slug>.jpg
function localPoster(src, slug) { for (const e of ['jpg', 'png', 'webp']) if (fs.existsSync(path.join(POSTERS, src, `${slug}.${e}`))) return `/media/poster/${src}/${slug}.${e}`; return null; }
function allFormats() { return allFormatsRaw().map(f => { const lp = localPoster(f.source, f.slug); return lp ? { ...f, poster: lp, posterTall: true } : f; }); }
function allFormatsRaw() {
  const out = [];
  if (fs.existsSync(path.join(LIB, 'styles'))) out.push(...stylesIn(LIB, 'lemo', 'lemo-opuscar', 'https://github.com/lemomo-ai/lemo-opuscar'));
  for (const s of sources()) {
    if (!fs.existsSync(s.path)) continue;
    const st = stylesIn(s.path, s.id, s.name, s.url);
    if (st.length) { out.push(...st); continue; }
    const pk = packIn(s.path, s.id, s.name);
    if (pk.length) { out.push(...pk); continue; }
    const sk = skillsIn(s.path, s.id, s.name, s.url);
    if (sk.length) { out.push(...sk); continue; }
    let readme = ''; for (const r of ['README.md', 'readme.md', 'README']) if (fs.existsSync(path.join(s.path, r))) { readme = fs.readFileSync(path.join(s.path, r), 'utf8'); break; }
    const img = findImage(s.path);
    out.push({ id: `${s.id}:repo`, source: s.id, sourceName: s.name, kind: 'repo', slug: s.id, name: s.name, category: 'My GitHub formats',
      line: firstParagraph(readme) || 'A video repo or template added from GitHub.', uses: [], needs: [], poster: img ? `/media/src/${s.id}/${img}` : null, preview: s.url, path: s.path });
  }
  return out;
}
async function addZipSource(req, name) {
  const up = await saveUpload(req, name, /\.zip$/i, 'Upload a .zip file.');
  const tmp = path.join(FORMATS_DIR, '.import-' + Date.now()); fs.mkdirSync(tmp, { recursive: true });
  try {
    const r = await run('unzip', ['-q', '-o', path.join(UPLOADS, up), '-d', tmp]); if (r.err) throw new Error('Could not unzip: ' + (r.stderr || r.err.message).trim().split('\n').pop());
    let root = tmp; const top = fs.readdirSync(tmp).filter(n => !n.startsWith('.') && n !== '__MACOSX');
    if (top.length === 1 && fs.statSync(path.join(tmp, top[0])).isDirectory()) root = path.join(tmp, top[0]);
    const id = slugify(path.basename(root === tmp ? name.replace(/\.zip$/i, '') : root)), list = sources();
    if (id === 'lemo' || list.some(s => s.id === id)) throw new Error(`A format source called "${id}" is already added. Remove it first to re-import.`);
    const dest = path.join(FORMATS_DIR, id); await fsp.rename(root, dest);
    autoManifest(dest);
    const s = { id, name: id, url: null, local: true, path: dest, addedAt: new Date().toISOString() };
    writeJSON(SOURCES_FILE, [...list, s]); return s;
  } finally { await fsp.rm(tmp, { recursive: true, force: true }); fs.rmSync(path.join(UPLOADS, up), { force: true }); }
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

// ------------------------------------------------------------------ cost tiers
// Each job picks a tier: model, effort (thinking) and an optional hard spend cap. Defaults live in config.json "tiers".
const TIERS = Object.fromEntries(Object.entries(CONFIG.tiers || {}).filter(([k]) => !k.startsWith('_'))); if (!Object.keys(TIERS).length) Object.assign(TIERS, {
  economy:  { label: 'Economy',  model: 'sonnet', effort: 'low',    maxBudgetUsd: 3, autoCompactWindow: 150000 },
  balanced: { label: 'Balanced', model: 'sonnet', effort: 'medium', maxBudgetUsd: 6, autoCompactWindow: 200000 },
  best:     { label: 'Best',     model: 'opus',   effort: 'high',   maxBudgetUsd: 0 },
});
const tierOf = job => TIERS[job?.brief?.tier] || TIERS[CONFIG.defaultTier] || TIERS.balanced;
// Lean working rules appended to every job: most of a job's cost is its context being re-read on every call.
const LEAN = `
Token budget (this job is billed per token; every call re-reads the whole conversation, so keep it small):
- Never print whole large files. Read docs and code with grep -n, head or sed -n ranges; read a demo/example's structure, not all of it. Do not re-read files you wrote yourself.
- Keep command output short: pipe noisy commands (renders, installs, ffmpeg) through tail -5 or grep for errors; use quiet flags.
- Look at a few frames, not many: check at most 6 to 8 stills per review pass, downscaled to 960 px or less, or tiled into one contact sheet with ffmpeg.
- Change existing files with small Edit calls instead of rewriting them. Split a big animation into a few files so each edit stays small.
- Plan once, then build; do not restate the plan or narrate between steps.`;

// ------------------------------------------------------------------ projects + jobs
const jobFile = slug => path.join(PROJECTS, slug, '.studio', 'job.json');
const logFile = slug => path.join(PROJECTS, slug, '.studio', 'log.jsonl');
// Jobs write Claude's output to .studio/stream.jsonl (not a pipe), so a job keeps running if the server restarts.
const isAlive = pid => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const ACTIVE = ['running', 'starting', 'preparing'];
const isRunning = slug => { const j = readJSON(jobFile(slug), null); return !!j && ACTIVE.includes(j.status) && isAlive(j.pid); };
const TAILS = new Map();                                         // slug → interval
function listProjects() {
  if (!fs.existsSync(PROJECTS)) return [];
  return fs.readdirSync(PROJECTS).filter(n => fs.statSync(path.join(PROJECTS, n)).isDirectory()).map(slug => {
    const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), null);
    const files = fs.readdirSync(dir);
    const videos = files.filter(f => /\.mp4$/i.test(f) && !/\.part\./.test(f)).map(f => ({ name: f, url: `/media/projects/${slug}/${encodeURIComponent(f)}`, size: fs.statSync(path.join(dir, f)).size }));
    const poster = files.find(f => /^poster.*\.(jpg|png)$/i.test(f));
    let status = job ? job.status : (videos.length ? 'done' : 'empty');
    if (job && ACTIVE.includes(job.status) && !isAlive(job.pid)) status = 'stopped';
    return { slug, title: job?.title || slug, format: job?.formatName || (job?.kind === 'clone' ? 'Clone of a reference video' : null), status, createdAt: job?.createdAt || fs.statSync(dir).mtime.toISOString(),
      updatedAt: job?.updatedAt || fs.statSync(dir).mtime.toISOString(), videos, poster: poster ? `/media/projects/${slug}/${poster}` : null, path: dir,
      canRevise: !!job?.sessionId, canContinue: !!job?.sessionId || job?.kind === 'clone' || job?.kind === 'script' || !!job?.brief?.scriptRefs?.length, savedStyle: job?.savedStyle || null, tier: job ? tierOf(job).label : null, kind: job?.kind || 'format', cost: job?.cost ?? null };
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
  const clone = job.kind === 'clone' ? [['Reference downloaded', has(/^reference\/reference\.mp4$/)], ['Shots + frames', has(/^reference\/SHOTS\.md$/)], ['Analysis', has(/^REFERENCE_ANALYSIS\.md$/)], ['Clone plan', has(/^CLONE_PLAN\.md$/)]] : [];
  const refs = job.brief?.scriptRefs?.length ? [['Script references', has(/^refs\/ref-\d+\/SHOTS\.md$/)], ['Script style', has(/^SCRIPT_STYLE\.md$/)], ['Your script', has(/^SCRIPT\.md$/)]] : [];
  const phases = (job.kind === 'script' ? [...(job.brief?.styleId ? [['Saved style', has(/^SCRIPT_STYLE\.md$/)], ['Your script', has(/^SCRIPT\.md$/)]] : refs), ['Done', has(/^SCRIPT\.txt$/)]] : [...clone, ...refs,
    ['Brief', has(/^BRIEF\.md$/)], ['Treatment', has(/^TREATMENT\.md$/)], ['Voice-over', has(/\.(wav|mp3|m4a)$/i) && has(/voice|vo|tts/i)],
    ['Page / animation', has(/^index\.html$/) || has(/\.(js|mjs)$/)], ['Test frames', has(/\.(png|jpe?g)$/i) && all.some(f => /\.(png|jpe?g)$/i.test(f.rel) && !/^poster/.test(f.rel))],
    ['Music + sound', has(/(mix|music|score|audio).*\.(wav|mp3|m4a|aac)$/i)], ['Render', has(/\.mp4$/i)], ['Final files', all.some(f => /\.mp4$/i.test(f.rel) && !f.rel.includes('/'))], ['Done', has(/^DONE\.md$/)],
  ]).map(([name, done]) => ({ name, done }));
  const img = all.filter(f => /\.(png|jpe?g|webp)$/i.test(f.rel) && f.size > 2000).sort((a, b) => b.mtime - a.mtime)[0];
  const lf = logFile(slug), log = fs.existsSync(lf) ? fs.readFileSync(lf, 'utf8').trim().split('\n') : [];
  let lastSay = null, lastTool = null;
  for (let i = log.length - 1; i >= 0 && !(lastSay && lastTool); i--) { try { const l = JSON.parse(log[i]); if (!lastSay && l.kind === 'say') lastSay = l; if (!lastTool && l.kind === 'tool') lastTool = l; } catch {} }
  const b = job.brief || {};
  return { phases, latestImage: img ? { url: `/media/projects/${slug}/${img.rel.split('/').map(encodeURIComponent).join('/')}?v=${Math.round(img.mtime)}`, name: img.rel, at: img.mtime } : null,
    now: lastSay?.text || null, nowTool: lastTool?.text || null, nowAt: Math.max(lastSay?.t || 0, lastTool?.t || 0) || null,
    brief: job.brief ? { format: job.formatName || (job.kind === 'clone' ? 'Clone' : ''), sizes: b.sizes, duration: b.duration, language: b.language, voice: b.voice, script: (b.script || b.change || '').slice(0, 1500) } : null,
    recentFiles: all.sort((a, b) => b.mtime - a.mtime).slice(0, 8).map(f => ({ name: f.rel, size: f.size, at: f.mtime })), startedAt: job.createdAt };
}

// ---- formats of a job: one or several the user mixed
function resolveFormats(ids) {
  const all = allFormats(), list = [...new Set((ids || []).filter(Boolean))].map(id => all.find(x => x.id === id));
  if (list.some(x => !x)) throw new Error('One of the chosen formats is no longer available.');
  return list;
}
const jobFormats = job => { try { return resolveFormats(job.formatIds || (job.formatId ? [job.formatId] : [])); } catch { return []; } };
const fmtDir = f => f.kind === 'style' ? sourceDir(f.source) : f.path;
const needsOf = fs_ => [...new Set(fs_.flatMap(f => f.needs || []))];
function howFor(f) {
  if (f.kind === 'style') return `"${f.name}" — a style in the library at ${sourceDir(f.source)} (style folder ${f.path}). Read that library's AGENTS.md, DIRECTOR.md and TECHNIQUE.md and the style's STYLE.md and follow its workflow (treatment, look, produce, self-check), building in this project folder, never inside the library.`;
  if (f.kind === 'skill') return `"${f.name}" — the Claude skill at ${f.skillDir} (from the repo ${f.path}). Read its SKILL.md and follow that workflow exactly, as if the user had typed /${f.slug}. It may use files shared across the repo (a kit/ folder, templates, fonts): read the repo README's install/setup section, and if the shared kit is not set up yet (e.g. no node_modules), run its setup script once — without global installs, without linking anything into ~/.claude, and without the optional voice download (this job's voice-over rules below take precedence). Copy templates and build scripts into this project folder and render here; do not edit the skill's own files.`;
  if (f.kind === 'pack') return `"${f.name}" — from the prompt pack at ${f.path}. Read its guide ${f.guide} in full, then the style's prompt library ${f.file}${f.shared?.length ? ` and the shared recipes ${f.shared.join(', ')}` : ''}. The libraries are long: list their headings with grep -n '^## ' first and read only the 2–4 prompts closest to this brief. Adapt those tested prompts to the brief rather than writing from scratch.`;
  return `"${f.name}" — the GitHub repo at ${f.path} (${f.preview}). Read its README and code, work out how it makes videos, and use it (copy what you need into this project folder; do not modify the repo).`;
}
function formatsBlock(fs_) {
  if (fs_.length === 1) return `The format is ${howFor(fs_[0])}`;
  return `The user picked ${fs_.length} formats to mix in this one video:\n${fs_.map((f, i) => `${i + 1}. ${howFor(f)}`).join('\n')}

Mixing them: before building, write FORMAT_PLAN.md — for each scene or beat of the script, which format serves it best and why (e.g. a painted story for the emotional opening, a 3D cutaway to explain the product, motion graphics for the hook and end card). Read each format's guide only as far as you need for the scenes it gets. Keep it ONE film: a shared palette and type system, one voice and one music bed, and deliberate transitions between formats (match-cuts, wipes, a recurring motif). Build each format's scenes with its own technique, then assemble them. If a picked format does not fit this brief, use it lightly or not at all, and say why in FORMAT_PLAN.md.`;
}
// Higgsfield (AI image/video generation) for formats that need it: connectors on, spending capped by the user's credit budget
function genRules(fs_, b) {
  if (!needsOf(fs_).includes('higgsfield')) return '';
  const cap = Math.max(0, Math.floor(+b.genCredits || 0));
  if (!cap) return `\nAI generation: the user set the Higgsfield credit budget to 0, so do NOT call any generate tool. Use the pack's prompts as creative direction and build those scenes yourself (code-made animation, HyperFrames, licensed stock). Write GENERATIONS.md with the exact Higgsfield prompts (images first, then videos, with durations and references) the user can run later.`;
  return `\nAI generation with Higgsfield (tools mcp__claude_ai_higgsfield__*): the user allows at most ${cap} credits for this whole job.
  - First call balance. Then, before EVERY generate call, get a quote (estimate_image_cost / estimate_video_cost) and generate with its quote_ref. Keep a running ledger in GENERATIONS.md (prompt, model, quote, job id, file). Never let the total pass ${cap} credits or the balance; when the next clip would, stop generating and build the remaining scenes with code-made visuals instead.
  - Follow the pack's anti-slop order: lock characters/props as images first (cheap), check them yourself (there is no user to approve them), then draft video at the lowest resolution and shortest duration, and only render finals for shots that work.
  - Never set use_unlim or use_free_gens, never buy credits, never publish, share or post anything; create no Higgsfield websites or projects beyond what generation needs. Download every result into this project folder (assets/gen/) and list it in CREDITS.`;
}
function briefMarkdown(fs_, b) {

  const sizes = (b.sizes || ['16:9']).map(s => s === '9:16' ? '1080×1920 (9:16 vertical reel)' : '1920×1080 (16:9)').join(' and ');
  const fl = fs_.map(f => `${f.name} (${f.sourceName}${f.kind === 'style' ? `, style \`${f.slug}\`` : ''}) — ${f.kind === 'pack' ? f.file : f.path}`);
  return `# Brief: ${b.title}\n\n- **Format${fs_.length > 1 ? 's (mix)' : ''}:** ${fs_.length > 1 ? '\n' + fl.map(x => '  - ' + x).join('\n') : fl[0]}\n` +
    (needsOf(fs_).includes('higgsfield') ? `- **Higgsfield credit budget:** ${Math.max(0, Math.floor(+b.genCredits || 0))}\n` : '') +
    `- **Sizes:** ${sizes}\n- **Length:** ${b.duration || 'about 60'} seconds\n- **Language (voice + subtitles):** ${b.language || 'English'}\n` +
    `- **Voice-over:** ${voiceBrief(b)}   **Burned-in subtitles:** ${b.subtitles === false ? 'no' : 'yes'}\n\n## Script / topic\n\n${b.script}\n\n` +
    (b.scriptRefs?.length ? `## Script references (write in this style, not these words)\n\n${b.scriptRefs.map((u, i) => `${i + 1}. ${u} → refs/ref-${i + 1}/`).join('\n')}\n\n` : '') +
    (b.notes ? `## Notes\n\n${b.notes}\n` : '');
}
function jobPrompt(fs_, b, slug, dir) {
  const files = (b.sizes || ['16:9']).map(s => s === '9:16' ? `${slug}-reel.mp4 (1080×1920)` : `${slug}.mp4 (1920×1080)`).join(' and ');
  const how = formatsBlock(fs_) + genRules(fs_, b);
  return `You are producing a finished video, unattended, from the web studio. There is nobody to answer questions: never ask, choose sensible defaults and keep going until the video files exist.

Project folder (your working directory): ${dir}
The brief is in BRIEF.md in this folder; read it first.

${how}

Rules:
${b.scriptRefs?.length ? '- The narration comes from SCRIPT.md, which you write from the references\' style and the user\'s topic (see "Script references" below). Keep the user\'s facts; check any you can and note changes in NOTES.md.' : '- Use the user\'s script as written for the narration unless it states facts you can check and find wrong; note any change in NOTES.md.'}
- Deliver in the project folder: ${files}, poster.jpg, subtitles_<lang>.srt if there is narration, CREDITS (every third-party asset and its licence), TREATMENT.md if the format has a directing guide, and a build.sh that rebuilds the video.
- Check your own work before finishing: look at frames from the rendered video, fix what is wrong once, verify the duration and loudness (about -14 LUFS).
- Keep everything inside the project folder; do not touch other projects. Do not publish or upload anything.
- When done, write a short DONE.md: what you made, any fact you changed, anything the user should check${fs_.length > 1 ? ', and which format each scene used' : ''}${b.scriptRefs?.length ? ', and what you took from each script reference' : ''}.
${scriptRefRules(b, dir)}
${voiceRules(b)}
${LEAN}`;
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
    if (/budget/i.test(m.subtype || '')) appendLog(slug, { kind: 'err', text: `Stopped at this job's spend cap ($${tierOf(j).maxBudgetUsd}). Press Continue job to give it another round, or pick a higher tier.` });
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
        const made = jj.kind === 'script' ? fs.existsSync(path.join(dir, 'SCRIPT.md')) : vids.length > 0;
        setJob(slug, { status: jj.status === 'cancelled' ? 'cancelled' : (made && !jj.isError ? 'done' : 'failed') });
        appendLog(slug, { kind: 'end', text: `Claude finished. Videos: ${vids.join(', ') || 'none'}` });
      }
    } catch (e) { console.error('tail', slug, e.message); } finally { busy = false; }
  };
  TAILS.set(slug, setInterval(tick, 2000)); tick();
}
function startClaude(slug, prompt, resumeId) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--permission-mode', CONFIG.permissionMode || 'acceptEdits'];
  const fmts = jobFormats(job), gen = needsOf(fmts).includes('higgsfield') && +(job.brief?.genCredits || 0) > 0;
  const allowed = [...(CONFIG.allowedTools || []), ...(gen ? ['mcp__claude_ai_higgsfield'] : [])];
  if (allowed.length) args.push('--allowedTools', ...allowed);
  for (const d of [...new Set(fmts.map(fmtDir).filter(Boolean))]) args.push('--add-dir', d);
  const tier = tierOf(job);
  const model = tier.model || CONFIG.model; if (model) args.push('--model', model);
  if (tier.effort) args.push('--effort', tier.effort);
  if (tier.maxBudgetUsd > 0) args.push('--max-budget-usd', String(tier.maxBudgetUsd));
  const lean = CONFIG.leanMcp !== false && !gen;                  // a video job needs no connectors, unless a format generates with Higgsfield
  if (lean) args.push('--strict-mcp-config', '--mcp-config', '{"mcpServers":{}}');
  if (resumeId) args.push('--resume', resumeId);
  const sf = path.join(dir, '.studio', 'stream.jsonl'), start = fs.existsSync(sf) ? fs.statSync(sf).size : 0;
  const out = fs.openSync(sf, 'a'), err = fs.openSync(path.join(dir, '.studio', 'stderr.log'), 'a');
  const child = spawn(CONFIG.claude || 'claude', args, { cwd: dir, env: { ...process.env, LIB, ...(lean ? { ENABLE_CLAUDEAI_MCP_SERVERS: 'false' } : {}), ...(tierOf(job).autoCompactWindow ? { CLAUDE_CODE_AUTO_COMPACT_WINDOW: String(tierOf(job).autoCompactWindow) } : {}), ...(CONFIG.jobEnv || {}) }, detached: true, stdio: ['ignore', out, err] });
  fs.closeSync(out); fs.closeSync(err); child.unref();
  child.on('error', e => appendLog(slug, { kind: 'err', text: 'Could not start Claude: ' + e.message }));
  setJob(slug, { status: 'running', pid: child.pid, streamOffset: start, costBefore: job.cost || 0, isError: false });
  tail(slug);
}
function cleanVoice(b) {
  const v = b.voiceChoice; if (!v) return;
  if (!/^[\w-]{6,64}$/.test(v.id || '') || !['elevenlabs', 'edge'].includes(v.provider)) throw new Error('That voice ID does not look right (letters, digits, - and _ only).');
  b.voiceChoice = { provider: v.provider, id: v.id, name: String(v.name || '').slice(0, 60).replace(/[`$\\]/g, '') };
}
async function createJob(b) {
  cleanVoice(b);
  const fs_ = resolveFormats(b.formatIds || [b.formatId]); if (!fs_.length) throw new Error('Pick a format first.');
  if (fs_.length > 6) throw new Error('Mix at most 6 formats.');
  if (!b.script || b.script.trim().length < 10) throw new Error('Write the script or topic (at least a sentence).');
  if (!b.sizes?.length) throw new Error('Choose at least one size.');
  const rawRefs = String(Array.isArray(b.scriptRefs) ? b.scriptRefs.join('\n') : b.scriptRefs || '').trim();
  b.scriptRefs = extractLinks(rawRefs);
  if (rawRefs && !b.scriptRefs.length) throw new Error('Script references must be links.');
  if (b.scriptRefs.length > 5) throw new Error('Paste at most 5 script references.');
  const title = (b.title || b.script.split('\n')[0]).trim().slice(0, 80);
  let slug = slugify(title), n = 2; while (fs.existsSync(path.join(PROJECTS, slug))) slug = `${slugify(title)}-${n++}`;
  const dir = path.join(PROJECTS, slug); fs.mkdirSync(path.join(dir, '.studio'), { recursive: true });
  const names = fs_.map(f => f.name).join(' + ');
  fs.writeFileSync(path.join(dir, 'BRIEF.md'), briefMarkdown(fs_, { ...b, title }));
  writeJSON(jobFile(slug), { title, formatIds: fs_.map(f => f.id), formatName: names, brief: { ...b, title }, status: 'starting', createdAt: new Date().toISOString() });
  appendLog(slug, { kind: 'info', text: `Started: ${names} · ${(b.sizes || []).join(' + ')}${b.scriptRefs.length ? ` · ${b.scriptRefs.length} script reference(s)` : ''}` });
  if (b.scriptRefs.length) runPrep(slug); else startClaude(slug, jobPrompt(fs_, b, slug, dir));
  return slug;
}


// ------------------------------------------------------------------ clone a reference video
// 1. tools/reference-prep.sh downloads the video (yt-dlp, any site it supports) or takes an upload, finds the
//    shots (ffmpeg scene detection), saves keyframes, contact sheets, a frame a second, audio and captions.
// 2. Claude watches that breakdown, writes REFERENCE_ANALYSIS.md + CLONE_PLAN.md, then rebuilds the video
//    shot for shot with the user's own content swapped in.
const UPLOADS = path.join(DATA, 'uploads');
const PREP = path.join(STUDIO, 'tools', 'reference-prep.sh');
async function saveUpload(req, name, okRe = /\.(mp4|mov|m4v|webm|mkv|avi)$/i, okMsg = 'Upload a video file (mp4, mov, webm, mkv).') {
  fs.mkdirSync(UPLOADS, { recursive: true });
  const safe = String(name || 'video.mp4').replace(/[^\w.-]+/g, '_').slice(-80);
  if (!okRe.test(safe)) throw new Error(okMsg);
  const id = `${Date.now()}-${safe}`, dest = path.join(UPLOADS, id), MAX = 4e9;
  await new Promise((ok, bad) => {
    let n = 0; const out = fs.createWriteStream(dest);
    req.on('data', c => { n += c.length; if (n > MAX) { req.destroy(); out.destroy(); fs.rmSync(dest, { force: true }); bad(new Error('File is larger than 4 GB.')); } });
    req.pipe(out); out.on('finish', ok); out.on('error', bad); req.on('error', bad);
  });
  return id;
}
function cloneBrief(b) {
  const sizes = (b.sizes || ['9:16']).map(s => s === '9:16' ? '1080×1920 (9:16 vertical)' : s === 'match' ? 'same as the reference' : '1920×1080 (16:9)').join(' and ');
  return `# Brief: ${b.title}\n\n**Job type:** clone a reference video\n\n- **Reference:** ${b.url || 'uploaded file ' + b.upload}\n- **Reference breakdown:** reference/ (see reference/SHOTS.md)\n` +
    `- **Keep from the reference:** ${(b.keep || []).join(', ') || 'structure, pacing, shot rhythm, caption style, look'}\n` +
    `- **Look / format:** ${b.formatName || 'match the reference\'s own look'}\n- **Sizes:** ${sizes}\n` +
    `- **Length:** ${b.duration === 'match' || !b.duration ? 'same as the reference' : b.duration + ' seconds'}\n- **Language (voice + subtitles):** ${b.language || 'English'}\n` +
    `- **Voice-over:** ${voiceBrief(b)}   **Burned-in subtitles:** ${b.subtitles === false ? 'no' : 'yes'}\n` +
    `- **Reference footage is the user's own and may be reused:** ${b.reuseFootage ? 'yes' : 'no'}\n\n## What the clone is about (what to change)\n\n${b.change}\n\n` + (b.notes ? `## Notes\n\n${b.notes}\n` : '');
}
function clonePrompt(b, slug, dir, fs_) {
  const files = (b.sizes || ['9:16']).map(s => s === '9:16' ? `${slug}-reel.mp4 (1080×1920)` : s === 'match' ? `${slug}.mp4 (the reference's size)` : `${slug}.mp4 (1920×1080)`).join(' and ');
  const look = fs_.length
    ? formatsBlock(fs_) + ` Keep the reference's structure and timing inside ${fs_.length > 1 ? 'these looks' : 'that look'}.` + genRules(fs_, b)
    : `Match the reference's own look (palette, type, caption treatment, framing, transitions, motion). Build it with HyperFrames (use the hyperframes skill and its registry blocks) unless another tool is clearly better for this kind of video.`;
  return `You are cloning a reference video, unattended, from the web studio. There is nobody to answer questions: never ask, choose sensible defaults and keep going until the video files exist.

Project folder (your working directory): ${dir}
Read BRIEF.md first. The reference has already been broken down in reference/:
- reference/reference.mp4 the video; reference/info.json its metadata (if it came from a link)
- reference/SHOTS.md + shots.json every shot with start/end/length; reference/shots/shot-NNN.jpg a frame from each
- reference/sheets/sheet-NN.jpg contact sheets (look at these first); reference/timeline/t-NNNN.jpg a frame every second (or 2 s)
- reference/audio.wav 16 kHz mono; reference/captions.*.vtt platform captions; reference/transcript.* if a local Whisper ran; reference/loudness.txt

Step 1, understand the reference. Look at the contact sheets and the timeline frames (not just the metadata). If there is speech and no transcript.json, make a word-timed transcript (${fs.existsSync(path.join(STUDIO, '.venv/bin/python')) ? path.join(STUDIO, '.venv/bin/python') + ' has faster-whisper; pass it the 16 kHz wav as a numpy array' : 'pip install faster-whisper into a .venv in this folder'}; captions .vtt are a fallback). Write REFERENCE_ANALYSIS.md: the hook (first 3 s, word for word), the beat structure (each beat with time range, purpose, shots in it), pacing (cuts per 10 s, average shot length), caption style (font feel, size, position, colour, word-by-word or phrase, emphasis), on-screen text and graphics, camera/framing, transitions, music and SFX feel and where the drops/hits land, voice delivery, and the call to action. This is the recipe.

Step 2, plan the clone. Write CLONE_PLAN.md: a table mapping every reference beat/shot to the clone's shot with the same timing and job, swapping in the new subject from BRIEF.md. Keep what the brief says to keep. Write a new script that follows the reference's script pattern (hook formula, sentence rhythm, length) but is about the new subject, in the brief's language; anchor captions and visual hits to words, not just seconds.

Step 3, produce. ${look}

Rules:
- Clone the format, not the content: do not copy the reference's footage, music, voice, logos, faces or exact script into the final video${b.reuseFootage ? ', except that the user says the reference footage is their own, so you may reuse its clips' : ''}. Make or source new visuals (code-made graphics, licensed stock from Pexels/Pixabay, or the user's assets), music and voice (e.g. edge-tts). Never impersonate the person in the reference.
- Deliver in the project folder: ${files}, poster.jpg, subtitles_<lang>.srt if there is narration, CREDITS (every third-party asset and its licence), REFERENCE_ANALYSIS.md, CLONE_PLAN.md, and a build.sh that rebuilds the video.
- Check your own work: put frames of your render next to the reference's at the same beats and compare pacing, caption style and framing; fix what is off once; verify duration and loudness (match the reference's, or about -14 LUFS).
- Keep everything inside the project folder; do not touch other projects. Do not publish or upload anything.
- When done, write a short DONE.md: what you kept from the reference, what you changed, anything the user should check.
${voiceRules(b)}
${LEAN}`;
}
// what to break down: a clone has one reference; a script-reference job has up to 5 links in refs/ref-N
const prepTargets = (job, dir) => job.kind === 'clone'
  ? [[job.brief.url || path.join(UPLOADS, job.brief.upload || ''), path.join(dir, 'reference')]]
  : (job.brief?.scriptRefs || []).map((u, i) => [u, path.join(dir, 'refs', `ref-${i + 1}`)]);
const refsReady = (job, dir) => job.kind === 'clone' ? (fs.existsSync(path.join(dir, 'reference', 'SHOTS.md')) ? 1 : 0)
  : prepTargets(job, dir).filter(([, o]) => fs.existsSync(path.join(o, 'SHOTS.md'))).length;
function runPrep(slug) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  const lf = path.join(dir, '.studio', 'prep.log');
  fs.writeFileSync(lf, '');
  const out = fs.openSync(lf, 'a');
  const loop = 'while [ $# -gt 0 ]; do echo "[prep] ── $1"; bash "$PREP" "$1" "$2" || echo "[prep] ERROR: could not break down $1"; shift 2; done';
  const child = spawn('bash', ['-c', loop, '_', ...prepTargets(job, dir).flat()], { cwd: dir, detached: true, stdio: ['ignore', out, out],
    env: { ...process.env, PREP, YTDLP_COOKIES_BROWSER: CONFIG.cookiesFromBrowser || '', WHISPER_MODEL: CONFIG.whisperModel || 'small' } });
  fs.closeSync(out); child.unref();
  child.on('error', e => appendLog(slug, { kind: 'err', text: 'Could not start the reference breakdown: ' + e.message }));
  setJob(slug, { status: 'preparing', pid: child.pid, prepOffset: 0 });
  appendLog(slug, { kind: 'info', text: job.kind === 'clone' ? 'Breaking down the reference video…' : `Downloading and transcribing ${prepTargets(job, dir).length} script reference(s)…` });
  watchPrep(slug);
}
function watchPrep(slug) {
  if (TAILS.has(slug)) return;
  const dir = path.join(PROJECTS, slug), lf = path.join(dir, '.studio', 'prep.log');
  const tick = () => {
    try {
      const j = readJSON(jobFile(slug), {});
      if (fs.existsSync(lf)) {
        const text = fs.readFileSync(lf, 'utf8'), rest = text.slice(j.prepOffset || 0), cut = rest.lastIndexOf('\n');
        if (cut >= 0) { for (const l of rest.slice(0, cut).split('\n')) if (l.trim()) appendLog(slug, { kind: /ERROR/.test(l) ? 'err' : 'info', text: l.replace(/^\[prep\] /, '') }); setJob(slug, { prepOffset: (j.prepOffset || 0) + cut + 1 }); }
      }
      if (isAlive(j.pid)) return;
      clearInterval(TAILS.get(slug)); TAILS.delete(slug);
      if (j.status === 'cancelled') return;
      const ok = refsReady(j, dir), total = prepTargets(j, dir).length;
      if (!ok) { setJob(slug, { status: 'failed' }); appendLog(slug, { kind: 'err', text: `The reference breakdown failed (see the lines above). Check the link${total > 1 ? 's' : ''}${j.kind === 'clone' ? ', or upload the file instead' : ''}.` }); return; }
      if (j.kind === 'clone') return startCloneClaude(slug);
      if (j.kind === 'script') return startScriptOnly(slug);
      if (ok < total) appendLog(slug, { kind: 'err', text: `${total - ok} of ${total} references could not be read; going on with the other ${ok}.` });
      startScriptRefJob(slug);
    } catch (e) { console.error('prep', slug, e.message); }
  };
  TAILS.set(slug, setInterval(tick, 1500)); tick();
}
// pull links out of anything pasted: new lines, commas, markdown [x](url), angle brackets
const extractLinks = v => [...new Set((String(Array.isArray(v) ? v.join('\n') : v || '').match(/https?:\/\/[^\s,\])"'<>`$\\]+/g) || []).map(u => u.replace(/[.;]+$/, '')))];
function scriptRefRules(b, dir) {
  const refs = b.scriptRefs || []; if (!refs.length) return '';
  const lc = langCode(b.language) || 'the brief\'s language';
  return `
Script references: the user pasted ${refs.length} video${refs.length > 1 ? 's' : ''} whose SCRIPT they like. Do not copy them; write a new, original script in the same style about the user's topic. Their breakdowns are in refs/ref-1 … refs/ref-${refs.length}/ (the link list is in BRIEF.md):
- transcript.txt (timed lines) / transcript.json (word timings), captions.*.vtt from the platform, info.json (title, description, duration); a reference with no usable speech may carry its script as on-screen text: then read sheets/sheet-*.jpg (one frame per shot) and, only if needed, a few timeline/ frames.
- Missing transcript but audio.wav present: transcribe it (${fs.existsSync(path.join(STUDIO, '.venv/bin/python')) ? path.join(STUDIO, '.venv/bin/python') + ' has faster-whisper' : 'pip install faster-whisper into a .venv here'}).
Step 1. Write SCRIPT_STYLE.md, the recipe: the hook formula (quote each reference's first line and name the device: question, bold claim, number, "POV", call-out…), the beat structure with timings, words per second, sentence length and rhythm, person and tone (who speaks to whom), recurring devices (lists, contrasts, callbacks, rhetorical questions, humour), how on-screen text works with the voice, and the ending/CTA. Say what the references share and where they differ.
Step 2. Write SCRIPT.md: an original script on the user's topic (BRIEF.md "Script / topic" — use its facts, names and offers) that follows the recipe, timed to the brief's length, in ${b.language || 'English'}${lc === 'ne' ? ' (Devanagari; natural spoken Nepali, not translated English)' : ''}. Originality: new wording and new examples; never reuse a sentence or more than four words in a row from a reference (common phrases aside); never imitate a named creator's identity or catchphrase. Put the hook first and mark each line's beat. Then use SCRIPT.md as the narration and on-screen text for the video.`;
}
// ---- Script writer: references in, an original script out (no video)
// ---- saved script styles: a SCRIPT_STYLE.md recipe (+ reference transcripts) kept for reuse, so later scripts skip download/transcribe/analysis
const STYLES_DIR = path.join(DATA, 'script-styles');
function listStyles() {
  if (!fs.existsSync(STYLES_DIR)) return [];
  return fs.readdirSync(STYLES_DIR).map(id => ({ id, ...readJSON(path.join(STYLES_DIR, id, 'style.json'), null) })).filter(x => x.name).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
function saveStyle(slug, name) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {}), src = path.join(dir, 'SCRIPT_STYLE.md');
  if (!fs.existsSync(src)) throw new Error('This job has no SCRIPT_STYLE.md yet.');
  name = String(name || job.title || 'Style').replace(/^Script: /, '').trim().slice(0, 60);
  let id = slugify(name), n = 2; while (fs.existsSync(path.join(STYLES_DIR, id))) id = `${slugify(name)}-${n++}`;
  const out = path.join(STYLES_DIR, id); fs.mkdirSync(out, { recursive: true });
  fs.copyFileSync(src, path.join(out, 'SCRIPT_STYLE.md'));
  // the references' own words, short, for rhythm examples
  const refs = job.brief?.scriptRefs || [], tx = refs.map((u, i) => { const f = path.join(dir, 'refs', `ref-${i + 1}`, 'transcript.txt'); return fs.existsSync(f) ? `## Reference ${i + 1}: ${u}\n${fs.readFileSync(f, 'utf8').slice(0, 4000)}` : ''; }).filter(Boolean).join('\n\n');
  if (tx) fs.writeFileSync(path.join(out, 'REF_TRANSCRIPTS.txt'), tx);
  writeJSON(path.join(out, 'style.json'), { name, refs, language: job.brief?.language || '', from: slug, createdAt: new Date().toISOString() });
  setJob(slug, { savedStyle: id });
  return { id, name };
}
function scriptOnlyPrompt(b, dir) {
  const lc = langCode(b.language), len = /^\d+$/.test(String(b.duration)) ? `${b.duration} s` : "the references' typical length (measure it)";
  return `You are a scriptwriter working unattended for the web studio. Your ONLY job is to write a script; do not make images, audio or video, and do not install video tools. There is nobody to answer questions: never ask, choose sensible defaults.

Working directory: ${dir}. Read BRIEF.md first.
${b.styleId ? `The style recipe is ALREADY WRITTEN: SCRIPT_STYLE.md in this folder (the user's saved style "${b.styleName}", learned earlier from ${b.styleRefs?.length || 'some'} reference video(s)). Do not download or re-analyse anything. Read SCRIPT_STYLE.md; open REF_TRANSCRIPTS.txt only if you need an example of the rhythm. Then write SCRIPT.md: an original script on the user's topic (BRIEF.md) that follows the recipe, in ${b.language || 'English'}${langCode(b.language) === 'ne' ? ' (Devanagari; natural spoken Nepali, not translated English)' : ''}. Never reuse a sentence or more than four words in a row from the transcripts.` : scriptRefRules(b, dir).replace('Then use SCRIPT.md as the narration and on-screen text for the video.', '')}

SCRIPT.md must contain, in this order:
1. A one-line title and the target length (${len}) with the word count and words per second you aimed for.
2. Three alternative hooks (first 2–3 seconds), each using a different device from SCRIPT_STYLE.md; mark the one you used.
3. The script as a table: time range | beat | voice-over (spoken words) | on-screen text | visual idea. Spoken words in ${b.language || 'English'}${lc === 'ne' ? ' (Devanagari, natural spoken Nepali)' : ''}.
4. Caption for the post (2–3 lines) and up to 8 hashtags, in the same voice.
5. "Why it works": 3–5 bullets tying the script back to the references' recipe.
Also write SCRIPT.txt: only the voice-over, one line per beat, nothing else (it is pasted into a video job later).

Rules: original wording (never a sentence, or more than four words in a row, from a reference; no creator's catchphrases or identity); keep the user's facts and offers exactly; do not invent prices, numbers or claims; flag anything you had to assume at the end of SCRIPT.md under "Check before using". Keep reads and command output short; look at frames only when a reference's script is on-screen text. When done, reply with a two-line summary.`;
}
function startScriptOnly(slug) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  appendLog(slug, { kind: 'info', text: job.brief?.styleId ? 'Using your saved style. Claude is writing the script.' : 'References ready. Claude is learning the style and writing your script.' });
  startClaude(slug, scriptOnlyPrompt(job.brief, dir));
}
async function createScript(b) {
  b.scriptRefs = extractLinks(b.scriptRefs);
  const st = b.styleId ? listStyles().find(x => x.id === b.styleId) : null;
  if (b.styleId && !st) throw new Error('That saved style no longer exists.');
  if (st) { b.scriptRefs = []; b.styleName = st.name; b.styleRefs = st.refs; }
  else if (!b.scriptRefs.length) throw new Error('Paste at least one reference link, or pick a saved style.');
  if (b.scriptRefs.length > 5) throw new Error('Paste at most 5 references.');
  b.topic = String(b.topic || '').trim();
  b.sameConcept = !b.topic;                                       // no topic: a new episode of the same concept
  if (b.sameConcept) b.topic = '(No topic given: write a NEW episode of the same concept/series as the references (see SCRIPT_STYLE.md for what they cover). Work out the concept they share, then choose a fresh subject that fits it and has not been covered by any of the references; say which subject you chose and why at the top of SCRIPT.md, and offer 3 more subject ideas for future episodes at the end.)';
  b.script = b.topic; b.tier = TIERS[b.tier] ? b.tier : 'economy';
  const title = (b.title || 'Script: ' + (b.sameConcept ? (st ? `new episode · ${st.name}` : `same concept as ${b.scriptRefs.length} reference${b.scriptRefs.length > 1 ? 's' : ''}`) : b.topic.split('\n')[0])).trim().slice(0, 80);
  let slug = slugify(title), n = 2; while (fs.existsSync(path.join(PROJECTS, slug))) slug = `${slugify(title)}-${n++}`;
  const dir = path.join(PROJECTS, slug); fs.mkdirSync(path.join(dir, '.studio'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'BRIEF.md'), `# Script brief: ${title}\n\n- **Language:** ${b.language || 'English'}\n- **Length:** ${/^\d+$/.test(String(b.duration)) ? b.duration + ' seconds' : 'same as the references'}\n` +
    (b.tone ? `- **Tone / notes:** ${b.tone}\n` : '') + `\n## What the video is about (topic, facts, offer, call to action)\n\n${b.topic}\n\n` +
    (st ? `## Style\n\nSaved style "${st.name}" → SCRIPT_STYLE.md (learned from: ${(st.refs || []).join(', ') || 'earlier references'})\n`
        : `## Script references (write in this style, not these words)\n\n${b.scriptRefs.map((u, i) => `${i + 1}. ${u} → refs/ref-${i + 1}/`).join('\n')}\n`));
  if (st) for (const f of ['SCRIPT_STYLE.md', 'REF_TRANSCRIPTS.txt']) if (fs.existsSync(path.join(STYLES_DIR, st.id, f))) fs.copyFileSync(path.join(STYLES_DIR, st.id, f), path.join(dir, f));
  writeJSON(jobFile(slug), { kind: 'script', title, formatName: 'Script writer', brief: { ...b, title }, status: 'starting', createdAt: new Date().toISOString() });
  appendLog(slug, { kind: 'info', text: `Script job: ${st ? `saved style "${st.name}"` : `${b.scriptRefs.length} reference(s)`} · ${b.language || 'English'}` });
  if (st) startScriptOnly(slug); else runPrep(slug);
  return slug;
}
function startScriptRefJob(slug) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  const fmts = jobFormats(job); if (!fmts.length) { setJob(slug, { status: 'failed' }); return appendLog(slug, { kind: 'err', text: 'The chosen format is no longer available.' }); }
  appendLog(slug, { kind: 'info', text: 'References ready. Claude is learning the script style and writing yours.' });
  startClaude(slug, jobPrompt(fmts, job.brief, slug, dir));
}
function startCloneClaude(slug) {
  const dir = path.join(PROJECTS, slug), job = readJSON(jobFile(slug), {});
  appendLog(slug, { kind: 'info', text: 'Reference ready. Claude is analysing it and building the clone.' });
  startClaude(slug, clonePrompt(job.brief, slug, dir, jobFormats(job)));
}
async function createClone(b) {
  cleanVoice(b);
  b.url = String(b.url || '').trim();
  if (!b.url && !b.upload) throw new Error('Paste a video link or upload a file.');
  if (b.url && !/^https?:\/\/\S+$/.test(b.url)) throw new Error('That does not look like a link.');
  if (b.upload && !fs.existsSync(path.join(UPLOADS, path.basename(b.upload)))) throw new Error('The upload is missing; upload it again.');
  if (b.upload) b.upload = path.basename(b.upload);
  if (!b.change || b.change.trim().length < 10) throw new Error('Say what your version is about (at least a sentence).');
  if (!b.sizes?.length) throw new Error('Choose at least one size.');
  const fs_ = resolveFormats(b.formatIds || (b.formatId ? [b.formatId] : []));
  if (fs_.length > 6) throw new Error('Mix at most 6 formats.');
  const fname = fs_.map(f => f.name).join(' + ');
  const title = (b.title || 'Clone: ' + b.change.split('\n')[0]).trim().slice(0, 80);
  let slug = slugify(title), n = 2; while (fs.existsSync(path.join(PROJECTS, slug))) slug = `${slugify(title)}-${n++}`;
  const dir = path.join(PROJECTS, slug); fs.mkdirSync(path.join(dir, '.studio'), { recursive: true });
  const brief = { ...b, title, formatName: fname || null };
  fs.writeFileSync(path.join(dir, 'BRIEF.md'), cloneBrief(brief));
  writeJSON(jobFile(slug), { kind: 'clone', title, formatIds: fs_.map(f => f.id), formatName: fname ? `Clone · ${fname}` : null, brief, status: 'starting', createdAt: new Date().toISOString() });
  appendLog(slug, { kind: 'info', text: `Clone started from ${b.url || 'an uploaded file'} · ${b.sizes.join(' + ')}` });
  runPrep(slug);
  return slug;
}


// ------------------------------------------------------------------ voices (ElevenLabs + free edge-tts)
// The ElevenLabs key lives in studio/.env (ElevenLabs_API=… or ELEVENLABS_API_KEY=…) and is only read by
// tools/eleven-tts.py and this server; it is never put into a prompt or a log.
const VOICE_DIR = path.join(DATA, 'voice-previews');
const ELEVEN_TTS = path.join(STUDIO, 'tools', 'eleven-tts.py');
function elevenKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  try { const m = fs.readFileSync(path.join(STUDIO, '.env'), 'utf8').match(/^\s*(?:ElevenLabs_API|ELEVENLABS_API_KEY|ELEVEN_API_KEY)\s*=\s*(.+)$/m); return m ? m[1].trim().replace(/^["']|["']$/g, '') : ''; } catch { return ''; }
}
// ElevenLabs' default voices: usable on every plan, and with eleven_v4 + language_code they speak Nepali too.
const ELEVEN_STOCK = [['Adam', 'pNInz6obpgDQGcFmaJgB', 'male', 'deep, steady narrator'], ['Brian', 'nPczCjzI2devNBz1zQrb', 'male', 'warm, deep'], ['George', 'JBFqnCBsd6RMkjVDRZzb', 'male', 'warm storyteller'],
  ['Daniel', 'onwK4e9ZLuTAKqWW03F9', 'male', 'news presenter'], ['Bill', 'pqHfZKP75CvOlQylNhV4', 'male', 'older, trustworthy'], ['Eric', 'cjVigY5qzO86Huf0OWal', 'male', 'smooth, friendly'],
  ['Chris', 'iP95p4xoKVk53GoZ742B', 'male', 'casual, natural'], ['Will', 'bIHbv24MWmeRgasZH58o', 'male', 'young, upbeat'], ['Liam', 'TX3LPaxmHKxFdv7VOQHJ', 'male', 'young, energetic'],
  ['Roger', 'CwhRBWXzGAHq8TQ4Fs17', 'male', 'confident, easy'], ['Charlie', 'IKne3meq5aSn9XLyUdCD', 'male', 'natural, conversational'], ['Callum', 'N2lVS1w4EtoT3dr4eOWO', 'male', 'gravelly, intense'],
  ['Antoni', 'ErXwobaYiN019PkySvjV', 'male', 'well-rounded'], ['Sarah', 'EXAVITQu4vr4xnSDxMaL', 'female', 'soft, confident'], ['Jessica', 'cgSgspJ2msm6clMCkdW9', 'female', 'young, expressive'],
  ['Laura', 'FGY2WhTYpPnrIDTdsKH5', 'female', 'upbeat, quirky'], ['Alice', 'Xb7hH8MSUJpSbSDYk0k2', 'female', 'clear, professional'], ['Matilda', 'XrExE9yKIg1WjnnlVkGX', 'female', 'warm, friendly'],
  ['Lily', 'pFZP5JQG7iQjIQuC4Bku', 'female', 'warm, gentle'], ['River', 'SAz9YHcvj6GT2YYXdXww', 'neutral', 'calm, relaxed']]
  .map(([name, id, gender, desc]) => ({ provider: 'elevenlabs', id, name, gender, desc, group: 'ElevenLabs · stock voices (any language, Nepali included)' }));
const EDGE_VOICES = [['Sagar', 'ne-NP-SagarNeural', 'male', 'Nepali'], ['Hemkala', 'ne-NP-HemkalaNeural', 'female', 'Nepali'], ['Guy', 'en-US-GuyNeural', 'male', 'English (US)'],
  ['Jenny', 'en-US-JennyNeural', 'female', 'English (US)'], ['Madhur', 'hi-IN-MadhurNeural', 'male', 'Hindi'], ['Swara', 'hi-IN-SwaraNeural', 'female', 'Hindi']]
  .map(([name, id, gender, desc]) => ({ provider: 'edge', id, name, gender, desc, group: 'Free · Microsoft edge-tts (one language each)' }));
let ownVoices = null;                                              // the account's own/cloned voices, if the key may list them
async function listVoices() {
  const key = elevenKey();
  if (key && ownVoices === null) {
    ownVoices = [];
    try {
      const r = await fetch('https://api.elevenlabs.io/v2/voices?page_size=100', { headers: { 'xi-api-key': key } });
      if (r.ok) ownVoices = ((await r.json()).voices || []).filter(v => !ELEVEN_STOCK.some(x => x.id === v.voice_id))
        .map(v => ({ provider: 'elevenlabs', id: v.voice_id, name: v.name, gender: v.labels?.gender || '', desc: [v.category, v.labels?.accent, v.labels?.description].filter(Boolean).join(', '), group: 'ElevenLabs · your voices' }));
    } catch {}
  }
  const mine = (CONFIG.myVoices || []).map(v => ({ provider: 'elevenlabs', id: v.id, name: v.name, gender: v.gender || '', desc: v.fallback ? `falls back to ${v.fallbackName || 'a stock voice'} on a free plan` : '', group: 'ElevenLabs · my voices', mine: true }));
  return { elevenlabs: !!key, voices: [...(key ? [...mine, ...(ownVoices || []).filter(v => !mine.some(m => m.id === v.id)), ...ELEVEN_STOCK] : []), ...EDGE_VOICES],
    note: key ? (ownVoices?.length ? '' : 'Your ElevenLabs key cannot list voices (no voices_read permission), so the stock voices are shown. Paste any voice ID from your ElevenLabs account to use another one. Free plans cannot use Voice Library voices through the API.') : 'Add ElevenLabs_API=… to studio/.env to use ElevenLabs voices.' };
}
const LANG_CODES = { nepali: 'ne', english: 'en', hindi: 'hi', maithili: 'mai', bhojpuri: 'bho', newari: 'new', japanese: 'ja', korean: 'ko', chinese: 'zh', spanish: 'es', french: 'fr', german: 'de', arabic: 'ar', urdu: 'ur', bengali: 'bn', tamil: 'ta' };
const langCode = l => LANG_CODES[String(l || '').trim().toLowerCase()] || (/^[a-z]{2}$/i.test(String(l || '').trim()) ? String(l).trim().toLowerCase() : '');
const SAMPLE = { ne: 'नमस्ते! म तपाईंको भिडियोको आवाज हुँ। सुन्नुहोस्, कस्तो लाग्यो?', hi: 'नमस्ते! मैं आपके वीडियो की आवाज़ हूँ। सुनिए, कैसा लगा?', en: "Hi! I'm the voice of your next video. Have a listen, how does this sound?" };
const fallbackFor = id => (CONFIG.myVoices || []).find(v => v.id === id)?.fallback || '';
async function voicePreview(b) {
  const lc = langCode(b.language) || 'en', text = String(b.text || SAMPLE[lc] || SAMPLE.en).slice(0, 200);
  if (!/^[\w-]{6,64}$/.test(b.id || '')) throw new Error('Pick a voice.');
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  const name = `${b.provider}-${b.id}-${lc}-${Buffer.from(text).toString('base64url').slice(0, 24)}.mp3`, out = path.join(VOICE_DIR, name);
  if (fs.existsSync(out + '.fallback') && Date.now() - fs.statSync(out + '.fallback').mtimeMs > 3600e3) { fs.rmSync(out, { force: true }); fs.rmSync(out + '.fallback', { force: true }); }   // retry the real voice (plan may have changed)
  if (!fs.existsSync(out)) {
    const r = b.provider === 'edge'
      ? await run(fs.existsSync(path.join(LIB, '.venv/bin/python')) ? path.join(LIB, '.venv/bin/python') : 'python3', ['-m', 'edge_tts', '--voice', b.id, '--text', text, '--write-media', out], { timeout: 60000 })
      : await run('python3', [ELEVEN_TTS, '--voice', b.id, '--lang', lc, '--text', text, '--out', out, ...(fallbackFor(b.id) ? ['--fallback-voice', fallbackFor(b.id)] : []), ...(CONFIG.elevenModel ? ['--model', CONFIG.elevenModel] : [])], { timeout: 90000 });
    if (r.err || !fs.existsSync(out)) { fs.rmSync(out, { force: true }); throw new Error('Preview failed: ' + (r.stderr || r.stdout || r.err?.message || '').trim().split('\n').pop()); }
    if (/FALLBACK/.test(r.stdout)) fs.writeFileSync(out + '.fallback', '');
  }
  const fb = fs.existsSync(out + '.fallback') ? (CONFIG.myVoices || []).find(v => v.id === b.id) : null;
  return { url: `/media/voice/${encodeURIComponent(name)}`, note: fb ? `This voice needs a paid ElevenLabs plan for API use, so you are hearing the fallback (${fb.fallbackName || 'stock voice'}). Jobs do the same until you upgrade.` : '' };
}
// what the job is told about the voice
function voiceBrief(b) {
  if (b.voice === false) return 'none';
  const v = b.voiceChoice;
  if (!v?.id) return 'yes (choose a voice that fits)';
  return v.provider === 'edge' ? `yes · edge-tts voice ${v.id} (${v.name})` : `yes · ElevenLabs voice "${v.name || 'custom'}" (id ${v.id})`;
}
function voiceRules(b) {
  const v = b.voiceChoice; if (b.voice === false || !v?.id) return '';
  const lc = langCode(b.language);
  if (v.provider === 'edge') return `\nVoice-over: use edge-tts with the voice ${v.id} (${v.name}), as the user chose. If the format's own pipeline has a TTS step, swap its voice for this one.`;
  return `\nVoice-over: the user chose the ElevenLabs voice "${v.name || 'custom'}" (voice id ${v.id}). Make every narration line with:
  python3 ${ELEVEN_TTS} --voice ${v.id}${fallbackFor(v.id) ? ` --fallback-voice ${fallbackFor(v.id)}` : ''}${lc ? ` --lang ${lc}` : ''}${CONFIG.elevenModel ? ` --model ${CONFIG.elevenModel}` : ''} --in vo.txt --out vo.mp3 --words vo_words.json --srt subtitles_${lc || 'xx'}.srt
  (add --stability 0.3 for a livelier read, 0.7 for a steadier one). The tool reads the API key itself: never print, copy or log the key.
  - This replaces edge-tts or any other TTS step in the format's pipeline. Write the script in the brief's language and script (Nepali in Devanagari).
  - ElevenLabs bills per character: finalise the script first, generate the whole narration once (or one file per scene), then time the edit to the audio. Regenerate only lines that change.
  - Use vo_words.json (word start/end times) to anchor captions and visual hits to words.${fallbackFor(v.id) ? `
  - If the tool prints FALLBACK, the user's chosen voice needs a paid ElevenLabs plan and the stock fallback spoke instead: keep going, and state this at the top of DONE.md.` : ''}
  - If ElevenLabs fails (quota, network), fall back to edge-tts (${langCode(b.language) === 'ne' ? 'ne-NP-SagarNeural or ne-NP-HemkalaNeural' : 'a matching voice'}) and say so in DONE.md.`;
}

// ------------------------------------------------------------------ static + media (with Range for video)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.srt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.vtt': 'text/vtt', '.mp3': 'audio/mpeg' };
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
    if (p === '/api/formats' && M === 'GET') return json(res, 200, { tiers: Object.entries(TIERS).map(([id, t]) => ({ id, ...t })), defaultTier: CONFIG.defaultTier || 'balanced', formats: allFormats().map(({ path: _, guide: _g, file: _f, shared: _s, skillDir: _d, skillFile: _k, ...f }) => f), sources: [{ id: 'lemo', name: 'lemo-opuscar', url: 'https://github.com/lemomo-ai/lemo-opuscar', builtIn: true }, ...sources()] });
    if (p === '/api/sources/zip' && M === 'POST') return json(res, 200, { source: await addZipSource(req, req.headers['x-filename']) });
    if (p === '/api/sources' && M === 'POST') { const b = await body(req); return json(res, 200, { source: await addSource(b.url) }); }
    let m;
    if ((m = p.match(/^\/api\/sources\/([\w-]+)\/update$/)) && M === 'POST') {
      const dir = sourceDir(m[1]); if (!dir) return json(res, 404, { error: 'unknown source' });
      if (sources().find(x => x.id === m[1])?.local) return json(res, 400, { error: 'This source was imported from a zip; re-import a newer zip to update it.' });
      const r = await run('git', ['-C', dir, 'pull', '--ff-only']); return json(res, r.err ? 500 : 200, { output: (r.stdout + r.stderr).trim(), error: r.err ? 'git pull failed' : undefined });
    }
    if ((m = p.match(/^\/api\/sources\/([\w-]+)$/)) && M === 'DELETE') {
      if (m[1] === 'lemo') return json(res, 400, { error: 'The built-in library cannot be removed.' });
      const list = sources(), s = list.find(x => x.id === m[1]); if (!s) return json(res, 404, { error: 'unknown source' });
      const dir = inside(FORMATS_DIR, s.id); if (dir) await fsp.rm(dir, { recursive: true, force: true });
      writeJSON(SOURCES_FILE, list.filter(x => x.id !== s.id)); return json(res, 200, { ok: true });
    }
    if (p === '/api/voices' && M === 'GET') return json(res, 200, await listVoices());
    if (p === '/api/voice-preview' && M === 'POST') { const b = await body(req); return json(res, 200, await voicePreview(b)); }
    if ((m = p.match(/^\/media\/poster\/([\w-]+)\/([\w-]+\.(?:jpg|png|webp))$/))) return sendFile(req, res, path.join(POSTERS, m[1], m[2]));
    if ((m = p.match(/^\/media\/voice\/([\w.-]+\.mp3)$/))) return sendFile(req, res, path.join(VOICE_DIR, m[1]));
    if (p === '/api/upload' && M === 'POST') return json(res, 200, { upload: await saveUpload(req, req.headers['x-filename']) });
    if (p === '/api/clone' && M === 'POST') { const b = await body(req); return json(res, 200, { slug: await createClone(b) }); }
    if (p === '/api/script-styles' && M === 'GET') return json(res, 200, { styles: listStyles() });
    if ((m = p.match(/^\/api\/script-styles\/([\w-]+)$/)) && M === 'DELETE') { const d = inside(STYLES_DIR, m[1]); if (d && d !== STYLES_DIR) await fsp.rm(d, { recursive: true, force: true }); return json(res, 200, { ok: true }); }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/save-style$/)) && M === 'POST') { const b = await body(req); return json(res, 200, saveStyle(m[1], b.name)); }
    if (p === '/api/scripts' && M === 'POST') { const b = await body(req); return json(res, 200, { slug: await createScript(b) }); }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/script$/)) && M === 'GET') {
      const d = path.join(PROJECTS, m[1]), rd = f => fs.existsSync(path.join(d, f)) ? fs.readFileSync(path.join(d, f), 'utf8') : null;
      return json(res, 200, { script: rd('SCRIPT.md'), text: rd('SCRIPT.txt'), style: rd('SCRIPT_STYLE.md'), brief: readJSON(jobFile(m[1]), {}).brief || null });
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
      if (isRunning(m[1])) return json(res, 400, { error: 'Still running.' });
      if (j?.kind === 'script' && j.brief?.styleId && !j.sessionId) { startScriptOnly(m[1]); return json(res, 200, { ok: true }); }
      if ((j?.kind === 'clone' || j?.brief?.scriptRefs?.length) && !j.sessionId) {
        const d = path.join(PROJECTS, m[1]);
        if (refsReady(j, d)) (j.kind === 'clone' ? startCloneClaude : j.kind === 'script' ? startScriptOnly : startScriptRefJob)(m[1]); else runPrep(m[1]);
        return json(res, 200, { ok: true });
      }
      if (!j?.sessionId) return json(res, 400, { error: 'No saved Claude session for this project.' });
      appendLog(m[1], { kind: 'info', text: 'Continuing the interrupted job from where it stopped.' });
      startClaude(m[1], 'The previous run was interrupted (the machine or server stopped). Check which files already exist, then continue the job from where it stopped until the finished video files, poster, subtitles, CREDITS, build.sh and DONE.md exist. Never ask questions.', j.sessionId);
      return json(res, 200, { ok: true });
    }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)\/revise$/)) && M === 'POST') {
      const b = await body(req), j = readJSON(jobFile(m[1]), null);
      if (!j?.sessionId) return json(res, 400, { error: 'This project was not made in the studio, so it cannot be revised here.' });
      if (isRunning(m[1])) return json(res, 400, { error: 'Still running.' });
      if (!b.note || b.note.trim().length < 3) return json(res, 400, { error: 'Write what should change.' });
      if (b.tier && TIERS[b.tier]) setJob(m[1], { brief: { ...j.brief, tier: b.tier } });
      appendLog(m[1], { kind: 'info', text: 'Revision: ' + b.note.trim() });
      if (j.kind === 'script') { startClaude(m[1], `The user read SCRIPT.md and asks for this change:\n\n${b.note.trim()}\n\nRevise SCRIPT.md and SCRIPT.txt accordingly (same rules as before: original wording, keep the user's facts). Do not make any video. Never ask questions.`, j.sessionId); return json(res, 200, { ok: true }); }
      startClaude(m[1], `The user watched the video and asks for this change:\n\n${b.note.trim()}\n\nMake only that change, rebuild the video files, check them (a few frames around the change, not the whole film), and update DONE.md. Never ask questions. Keep reads and command output short.`, j.sessionId);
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
for (const slug of fs.existsSync(PROJECTS) ? fs.readdirSync(PROJECTS) : []) { const j = readJSON(jobFile(slug), null); if (j?.status === 'preparing' && isAlive(j.pid)) { watchPrep(slug); continue; } if (j && (j.status === 'running' || j.status === 'starting') && fs.existsSync(path.join(PROJECTS, slug, '.studio', 'stream.jsonl'))) tail(slug); }
server.listen(PORT, '127.0.0.1', () => console.log(`AI-Video Studio → http://127.0.0.1:${PORT}\n  projects: ${PROJECTS}\n  style library: ${LIB}`));
