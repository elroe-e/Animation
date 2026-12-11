import * as film from './film.js';
const cv = document.getElementById('c'), g = cv.getContext('2d');
await document.fonts.load('700 80px Fredoka');
window.DUR = film.DUR;
window.EV = film.events();
window.TEXTS = t => film.texts(t);
window.render = t => {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (new URLSearchParams(location.search).get('logo')) return film.renderLogo(g);
  g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080);
  film.renderFilm(g, t);
};
window.READY = true;
