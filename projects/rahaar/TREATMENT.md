# RAHAAR — "The Empty Panel"

> **Production change (read first).** The plan below was written around a generated founder character. When production started, no image generator could be used: Codex's built-in image tool isn't available on this account, and the Higgsfield connector needs a permission that can't be granted in an unattended run. The style forbids code-drawn stand-in characters, so the film follows the style's "materials first" rule instead. The people are **Rahaar's own photos** (team, office, expo), printed as screentone. The founder's notebook became **the idea itself**: a light bulb drawn in ink and filled in coral. The service panels are ink diagrams drawn in code (props, not characters). The structure, timings, camera grammar and sound plan are unchanged. The prompts for the planned drawings are kept in `prompts/` for a later pass.

Company introduction film for Rahaar (rahaar.com), Kathmandu. Manga Panels style (lemo-opuscar `manga-panels`).
16:9 1920×1080 master and a 9:16 1080×1920 reel, 24 fps, English voice-over with burned-in subtitles.

## Three candidate structures

1. **A list that turns.** Six service panels in a row, each a slam title; the turn is the portfolio page. Clear, but it is the brief's "company presentation" shape, and the list is the cliché of every agency film.
2. **The chase.** The founder runs from problem to problem across a page wider than the frame; Rahaar catches up. Energetic, but running doesn't match a calm, confident voice and buries the services in action.
3. **The empty panel (chosen).** The film opens on one dashed, empty panel: an idea not yet drawn. A founder sketches it in a coral notebook. Problems crash in as panels around it and crack it. Time stops; the Rahaar mark breaks the frame. Then a six-panel page builds itself: each service fills one empty slot, on the line that names it. Proof is the camera gliding through a page of real Rahaar work. The ending pulls back to the whole page, and the last panel is left empty again, dashed, for the viewer: "Have an idea? Let's build it together."

Why 3: the dashed empty panel is the medium's own word for "a promise, what comes next", which is exactly Rahaar's line "we build what comes next". It gives the film one subject (the founder's idea), one turn (Rahaar arrives) and a bookend (the blank panel returns, now as an invitation).

## Logline and arc

A founder's idea sits in an empty panel; one team fills the page around it, panel by panel, until the only empty panel left is yours.

- **Setup** (0–20 s): the idea, then the pressure: outdated site, no visibility, tangled systems, a security warning.
- **Turn** (≈20 s): time stops; the coral R breaks out of its panel. Meet Rahaar.
- **Build** (≈27–68 s): six services fill a six-panel page, one per line.
- **Proof** (≈68–83 s): gutter travel through Kripa Therapy, SecYourFlow, FlagForge and Thaun, printed as manga panels.
- **Ending** (≈83–102 s): the team at work, pull back to the whole page; the last panel is dashed and empty. Logo, tagline, URL.

## Spot colour

Rahaar's own brand coral `#FF755E` (from the live site) replaces the default vermilion. It belongs to one subject: **the idea**, which is the founder's notebook and, once Rahaar arrives, the R mark itself. The idea and the company share the colour. Everything else stays ink and paper. (The brief's navy/blue palette is a generic suggestion; the site's real brand is coral on near-black and paper, which is also the manga palette.)

## Benchmark

- *TV anime openings that animate manga panels* and *shōnen chapter title pages*. Learn: the panel is the cut, panels open in reading order on the beat, big slammed lettering, impact frames on section cuts. Don't take: any character design, layout or lettering from a specific work.
- *Linear / Apple product films* (the brief's reference). Learn: one idea per shot, confident pacing, quiet under the voice, the logo earned at the end. Don't take: their glass-and-gradient look (no greys here).

## Shot list

| # | Shot | Framing / angle | Camera | Dur | Why |
|---|---|---|---|---|---|
| 1 | Empty dashed panel on bare paper, a coral spark ink-ins inside | wide, flat | static, slow push | 2.0 | hook: an empty panel is a question |
| 2 | Hands sketching in the coral notebook | insert, high angle | push in | 2.5 | "starts with an idea" |
| 3 | Founder at whiteboard, founder with phone | medium / close, triptych | gutter glide | 4.5 | the ambition, three panels in reading order |
| 4 | Problems crash in: broken laptop, overwhelmed founder | full-frame panels, slanted | shake on each hit | 10 | tension: more panels per beat |
| 5 | Time stop: tone wipes away, boil freezes, silence | close on the notebook | hold | 1.0 | the breath before the turn |
| 6 | Coral R breaks out of its panel (出格) + team low angle | wide, low angle | pull back + impact | 9 | the reveal, signature shot |
| 7–12 | Six service panels fill a 3×2 page, numbered 01–06 | each panel close, then the page | push into each slot, pull back | 6–8 each | one line, one panel, one shouted title |
| 13 | Portfolio page: four device panels with real screens | medium | gutter travel along the page | 15 | proof, "oh, they built that" |
| 14 | Team around a table, sticky notes | wide | slow push, emotion tone | 7 | philosophy: calm after the run |
| 15 | Pull back to the whole page; last panel dashed and empty | full page | pull back | 4 | the bookend |
| 16 | Logo end card: R mark, RAHAAR, tagline, URL, colophon box | wide | static, sparkle | 6 | CTA held long enough to read |

Native moves used: the empty panel (open and end), break the frame (Rahaar reveal), time stop (before the reveal), panel = cut one per line (services), gutter travel (portfolio), pull back to the page (ending), impact frames on section cuts, colophon box on the end card.

## Beat sheet (seconds, locked to the voice; `timeline.json` is the source)

The script is used word for word. At a clear natural pace it runs about 95 s of speech, so the film runs about 102 s rather than 90 (noted in NOTES.md).

- 0.0 empty panel, coral spark · 0.8 l01 · l02 over the sketch/whiteboard/phone triptych
- ~9 problems: l03 over four crashing panels · l04 over the overwhelmed founder
- ~20 time stop (silence 0.9 s) · l05 "That's where Rahaar comes in" on the R breaking out · l06, l07 over the team and MEET RAHAAR
- ~33 services page: l08 01 Digital marketing · l09 02 SEO · l10 03 Software · l11 04 Cybersecurity & VAPT · l12 05 Branding · l13 06 Product
- ~75 proof: l14–l16 across Kripa Therapy, SecYourFlow, FlagForge, Thaun
- ~88 philosophy: l17, l18 · THINK. CREATE. BUILD. EVOLVE.
- ~96 the empty panel returns: l19 · l20 over the logo · end card held 4 s

## Cue map

- Tempo 150 BPM (bar 1.6 s), anime-opening rock grammar kept small under a voice: tight synth drums, melodic picked bass, muted power-chord stabs, a bright lead only in gaps.
- Intro: no drums, a single high note and room tone. Problems: drums in, half-time, building. Time stop: everything cuts to silence. Reveal: full kit + chord hit on the R. Services: steady groove, a stab on each new panel. Proof: groove continues, lighter. Philosophy: drums drop, pad + bass. Ending: last chord hit on the logo, ring out.
- Every panel ink-in lands on the nearest beat to the start of the line that names it.

## Sound design

| Section | Ambience | Foley | Music |
|---|---|---|---|
| Ambition | quiet room tone | pen scratch, page rustle (only in gaps between lines) | single note, pad |
| Challenge | room tone | impacts on panel crashes, alert "pi-pi" | drums in, building |
| Time stop | none | none (real silence) | stops |
| Reveal | low swell | "kiin" glint on the R, impact | full hit |
| Services | room tone | ink brush per panel ink-in, soft click per number | groove, ducked under voice |
| Proof | room tone | paper rustle on camera travels | groove, light |
| Philosophy | room tone | pen tap | pad + bass |
| End | none | glint on the logo | final chord ring-out |

The brief asks that sketch sounds never cover the voice: pen and brush sounds are placed in the gaps between lines, and any foley that falls under speech is cut by 12 dB; music is ducked under the voice.

## Subtitle and title design

- Subtitles: burned in at the bottom, inside a paper narration box with a 5 px ink border and offset ink shadow (the style's narration box, set horizontally for English), heavy serif (Noto Serif 900). Never over a face.
- On-screen titles: the brief's lines as hand-lettered shouts (Noto Sans 900, slammed letter by letter); service numbers "01"–"06" in Barlow Condensed 800 slanted; one katakana sound effect per big hit (ドンッ on the reveal, シャッ on the time stop).
- The end card: R mark in coral, RAHAAR, "Crafting Structural Digital Solutions.", "LET'S BUILD WHAT'S NEXT.", www.rahaar.com, and a colophon box "Kathmandu, Nepal | Working Beyond Borders".

## The 9:16 reel

Same timeline, voice and mix. Panels re-laid for a tall page: triptychs stack vertically, the six-service page becomes 2×3, the portfolio travels top to bottom. Subtitles sit above the bottom safe area (≈ 300 px from the bottom).
