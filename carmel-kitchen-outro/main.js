import * as film from './film.js';
const Q = new URLSearchParams(location.search);
const cv = document.getElementById('c'), g = cv.getContext('2d');
await Promise.all(['80px Limelight', '80px Poiret', '600 40px Josefin'].map(f => document.fonts.load(f)));
window.DUR = film.DUR;
window.EV = film.events();
window.TEXTS = t => film.texts(t);
window.render = t => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080);
  if (Q.get('logo')) film.renderLogo(g); else film.renderFilm(g, t);
};
window.READY = true;
