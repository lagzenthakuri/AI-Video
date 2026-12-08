# Done: RAHAAR, "The Empty Panel" (Manga Panels)

**Made:** a company introduction film for Rahaar, styled as a black-and-white manga page with one spot colour (Rahaar coral).
An idea starts as an empty dashed panel and gets crowded out by problem panels. Time stops, and the Rahaar R breaks out of its
panel. The six services then fill a six-panel page, one per line, and the camera glides through the real work (Kripa Therapy,
SecYourFlow, FlagForge, Thaun) and the team at work. The film ends on the empty panel again ("Have an idea?"), which opens
into the end card: logo, tagline, CTA, www.rahaar.com, "Kathmandu, Nepal | Working Beyond Borders".

- `rahaar.mp4`: 1920×1080, 24 fps, 112.5 s, -14.6 LUFS
- `rahaar-reel.mp4`: 1080×1920, same timeline, re-laid for vertical
- `poster.jpg`, `subtitles_en.srt` (subtitles are also burned in), `TREATMENT.md`, `NOTES.md`, `CREDITS`
- `build.sh` rebuilds everything (`SKIP_VOICE=1` keeps the current voice; needs the lemo-opuscar library)

**Facts changed:** none. The script is used word for word.

**Please check:**
1. **Length is 112.5 s, not 90 s.** The full script doesn't fit 90 s at a clear speaking pace. To reach 90 s, cut lines or use
   the brief's 75-second version.
2. **No generated drawings.** This style normally draws characters with an image generator. Codex's image tool isn't
   available on your account right now, and the Higgsfield connector needed a permission I couldn't get unattended. So the
   people in the film are your own team/office photos printed as screentone, and the service panels are ink diagrams.
   Prompts for a drawn founder character are in `prompts/` if you want a second pass with generated art.
3. **Client permission:** the film shows screenshots of Kripa Therapy, SecYourFlow, FlagForge and Thaun, and photos of
   team members. Confirm everyone is happy to appear.
4. **Brand colour:** I used the site's coral #FF755E as the spot colour, not the brief's blue suggestion.
5. The voice is synthetic (Kokoro, "am_michael"). "Rahaar" is pronounced "Ra-haar"; listen once to confirm it sounds right.
