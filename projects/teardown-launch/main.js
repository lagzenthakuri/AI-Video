// Page contract: window.READY, window.render(t), window.DUR, window.EV, window.SRT
import { textures } from './engine/toon.js';
const Q = new URLSearchParams(location.search);
const cv = document.getElementById('c'), g = cv.getContext('2d');
cv.width = innerWidth; cv.height = innerHeight;
await Promise.all(['700 80px Oleo', '400 80px Oleo', '80px Slab', '400 40px Jost', '500 40px Jost', '600 40px Jost', '700 40px Jost'].map(f => document.fonts.load(f)));
textures();
const get = async u => { try { return await (await fetch(u)).json(); } catch (e) { return {}; } };
const [durs, words] = await Promise.all([get('voices/dur.json'), get('voices/words.json')]);
const film = await import('./film.js');
film.setup(durs, words, [cv.width, cv.height]);
window.DUR = film.DUR; window.EV = film.events(); window.SRT = film.srtCues();
window.render = async t => { g.setTransform(1, 0, 0, 1, 0, 0); film.renderFilm(g, t, Q); };
window.READY = true;
