# Done: WPLekhak official launch video, vertical reel

**What I made:** `wplekhak-official-launch-video-reel.mp4` is 1080×1920, 24 fps and exactly 60.0 s. Loudness is −14.1 LUFS with a true peak of about −1.5 dBTP. It's in the Tablet Sketch Explainer style: one cream pencil page that fills up as the voice speaks.

- 0–15 s: a laptop showing a dead blog, a tired owner, a ticking clock, an empty content calendar and a list of unfinished ideas. Five task cards (Research, Writing, Editing, SEO, Publishing) pile up next to "ONE ARTICLE. HOURS OF WORK."
- 15–23 s: everything is rubbed out and the music stops. The laptop screen turns dark navy, "WPLekhak" appears in light letters with a blue glow, and "AI content automation for modern websites." is written underneath.
- 23–39 s: a hand-drawn version of the app goes through topic → tone and word count → website → Generate. It then shows an article with H1/H2 headings, the Download / Publish / Schedule buttons, and IDEA → ARTICLE → PUBLISH.
- 39–49 s: four user cards (blogger, SEO pro, agency, business owner) and a calendar filling with scheduled posts. The texts "ONE PLATFORM.", "MULTIPLE WEBSITES." and "CONTENT AT SCALE." are on the page.
- 49–60 s: the whole page is seen once. The camera goes back to the first laptop, whose blog is now full and in colour, and the owner smiles. The end card follows: WPLEKHAK, "Your AI-powered content engine.", "WRITE SMARTER. PUBLISH FASTER. GROW.", a START FREE button and wplekhak.com.

**Revision 1 (your notes):**
- The sketching sounds are now about 10 dB quieter, with the high hiss filtered out. That covers pencil, lettering, colouring, eraser and the tiny pen taps. The voice, music and clock are unchanged, and the overall loudness is still −14.1 LUFS.
- "Powered by Rahaar." is removed from the end card.
- Only the last 10 seconds of picture were re-rendered. I checked the join at 50 s, the end card, the length (60.0 s) and for black frames (none).

**Other files:** `poster.jpg` (the end card), `subtitles_en.srt` (subtitles are also burned into the video), `TREATMENT.md`, `CREDITS`, `NOTES.md` and `build.sh`. Run `sh build.sh` to rebuild everything; it expects the lemo-opuscar library at `/home/lagzen/lemo-opuscar`, or wherever `LIB=` points. The source is `index.html` (picture), `mix.py` (sound) and `tools/`.

**Facts changed:** none. The voiceover is the script word for word. The text-to-speech input spells some words out so they're pronounced correctly ("S E O", "A-I", "W P Lekhak"), but the subtitles keep the script's spelling.

**Please check:**
1. **Logo:** no logo file was supplied, so "WPLekhak" is hand-lettered. If you need the real logo, send the file.
2. **Screen recordings:** the brief asked for real screen recordings of the app. This style uses a hand-drawn version instead. The values shown in it ("10 local SEO tips for bakeries", "mybakery.com", "1,500" words) are made up, as is "Last post: 8 months ago" on the old blog.
3. **Music:** it follows the brief's shape (quiet start, build-up, resolving reveal) but uses the style's acoustic instruments (nylon guitar, double bass, shaker, vibraphone, kalimba) rather than electronic sounds.
4. **Pronunciation:** the voice is the offline Kokoro voice `af_bella`. Listen to how it says "WPLekhak" ("W P Lekhak"). Every line passed the speech-to-text check.
5. **Subtitle timing:** the voice is almost continuous, so a few subtitles stay up for their speech plus about 0.3 s instead of the style's 0.6 s.
6. **Not run:** the on-page reading-time check (`readcheck`) was killed twice by low memory on this machine. The timings were planned against its rule, and I checked frames from the finished video by eye.
7. **Rights:** you're responsible for the brand names and other material used in the video. `CREDITS` lists every third-party asset and its licence.
