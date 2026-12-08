// Subtitle cues straight from the film's timeline: node tools/cues.mjs > out/cues.json
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const D = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const film = await import(path.join(D, 'film.js'));
film.setup(JSON.parse(fs.readFileSync(path.join(D, 'voices/dur.json'))), {}, [1920, 1080]);
console.log(JSON.stringify(film.srtCues(), null, 1));
