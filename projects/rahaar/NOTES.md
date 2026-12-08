# Production notes

## Script and facts
- The narration uses the brief's 90-second script word for word (20 lines). No facts were changed.
- Facts checked against the Rahaar site repository (~/Documents/rahartech: llms.txt, data/projects.json, lib/site.ts):
  - Kathmandu, Nepal; clients in Nepal and abroad ("Working Beyond Borders"): consistent.
  - The six services (digital marketing, SEO, software, VAPT, branding, product development): consistent with the site.
  - Portfolio: Kripa Therapy (client), Thaun (own product), FlagForge (listed as a client brand), SecYourFlow (screenshot in
    public/assets, not on the projects page). All four are shown as the brief asked. On-screen one-liners are mine:
    "Website for a therapy clinic", "Cyber-risk command centre", "Cybersecurity CTF platform", "Café & workspace finder app".
- TTS spelling: "Rahaar" is spoken from "Ra-haar"; "SEO" from "S-E-O". Subtitles use the normal spelling.

## Length
- The brief asks for 90 s, but the full script takes about 95 s to speak at a clear pace (voice speed 1.2, the
  last line slower), so the film runs 112.5 s with breaths, a 1 s silence before the reveal and a 4.6 s end card.
  Getting to 90 s means cutting words (the 75-second "retention" version in the brief would fit).

## Look
- Spot colour: Rahaar's real brand coral #FF755E (from the live site) instead of the brief's suggested blue palette.
  The brand's real colours (coral, near-black, off-white) match the manga palette.
- No image generator was available (see TREATMENT.md, top note), so no characters were invented. People are Rahaar's own
  photos in screentone.

## Sound
- The brief's note: sketch sounds must not cover the voice. The pen scratch plays only before the first line. Ink-in, paper
  and other foley that falls under speech is pulled down 14 dB, and the music ducks about 6 dB under the voice and sits ~12 dB
  below it.

## Checks
- Voice: every line passes the speech-to-text check (asr_check.py, 0 mismatches).
- Reading time: readcheck passes for 16:9 and 9:16.
- Loudness: -14.6 LUFS integrated, true peak below -1 dBTP (mux.sh), both files. No black frames.
