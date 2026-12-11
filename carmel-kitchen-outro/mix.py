# Score, foley and mix for the Carmel Kitchen outro → out/mix.wav
# Times come from events.json (exported from film.js), so picture and sound share one timeline.
import json, os, sys
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.environ.get('LIB') or sys.exit('set LIB to the library folder')
sys.path.insert(0, LIB)
from core.audio import sampler as S
from core.audio import sfx as X
from core.audio.sfx import SR, add

ev = json.load(open(os.path.join(HERE, 'events.json')))
DUR = ev['dur']
E = {}
for e in ev['ev']: E.setdefault(e['type'], []).append(e)
t_hit = E['hit'][0]['t']; t_tag = E['tag'][0]['t']; t_spark = E['sparkle_run'][0]['t']
t_lid = E['lid'][0]['t']; t_close = E['lid_close'][0]['t']; t_ding = E['ding'][0]['t']; t_doors = E['doors'][0]['t']

# ---------- score: E♭ 6/9 (E♭ G B♭ C F), 120 bpm ----------
score = []
# harp glissando, accelerating, landing on the hit
gl = ['Eb3', 'F3', 'G3', 'Bb3', 'C4', 'Eb4', 'F4', 'G4', 'Bb4', 'C5', 'Eb5', 'F5', 'G5', 'Bb5', 'C6', 'Eb6']
for i, p in enumerate(gl):
    tt = (t_hit - .04) * (i / len(gl)) ** .62
    score.append((tt, 'harp', p, 1.6, .42 + .3 * i / len(gl), -.5 + i / len(gl)))
# the hit: muted trumpets (stab + sustain), horns and trombones underneath, pizz bass, timpani
for p, pan in (('G4', -.25), ('Bb4', .2), ('C5', -.1), ('F5', .3)):
    score.append((t_hit, 'trumpet_mute', p, DUR - t_hit, .62, pan))
for p, pan in (('Eb4', -.35), ('Bb3', .35)):
    score.append((t_hit, 'horn', p, DUR - t_hit, .5, pan))
score.append((t_hit, 'trombone', 'Eb3', DUR - t_hit, .5, 0))
score.append((t_hit, 'contrabass_pizz', 'Eb2', 1.5, .8, 0))
score.append((t_hit, 'tuba', 'Eb2', DUR - t_hit, .7, 0, 2.2))
score.append((t_hit, 'contrabass', 'Eb2', DUR - t_hit, .6, .1, 2.0))
score.append((t_hit, 'timpani', 'G2', 2.0, .7, 0, 1.6))
score.append((t_hit, 'hand_chimes', 'Bb6', 2.4, .55, .25))
score.append((t_hit + .005, 'glockenspiel', 'Eb7', 1.6, .35, -.2))
# tagline: two vibraphone notes
score.append((t_tag, 'vibraphone', 'G5', 1.6, .55, -.2))
score.append((t_tag + .12, 'vibraphone', 'Bb5', 1.8, .6, .2))
# sheen: a glockenspiel sparkle run
for i, p in enumerate(['Eb6', 'F6', 'G6', 'Bb6', 'C7', 'Eb7']):
    score.append((t_spark + i * .045, 'glockenspiel', p, 1.0, .28 + .05 * i, -.6 + .24 * i))
# service bell
score.append((t_ding, 'glockenspiel', 'Bb6', 1.2, .5, .1))
score.append((t_ding, 'hand_chimes', 'Eb6', 1.4, .45, .1))

music = S.render(score, dur=DUR + 1.0)
music = S.room(music, size=.5, mix=.22)

# ---------- foley ----------
n = int((DUR + 1.0) * SR)
fol = np.zeros((n, 2), np.float32)
# knife-switch chunk + seam ignition
add(fol, X.thump(.6, f=90), 0.0, .5)
add(fol, X.click(.7, .8), 0.0, .35)
add(fol, X.ignite(.5), 0.01, .18)
# bronze door swish (two leaves, slightly apart in the stereo field)
add(fol, X.whoosh(.42, .8), t_doors, .32, -.45)
add(fol, X.whoosh(.42, .8), t_doors + .02, .32, .45)
# relay ticks for the bulb chase
for e in E['relay']:
    add(fol, X.click(1.6 + .1 * e['i'], .5), e['t'], .12, -.3 + .08 * e['i'])
# silver lid: a short metal scrape and a little click as it lifts
sc = X.bp(X.noise(.22), 2500, 7000) * X.env_exp(.22, .07)
add(fol, sc.astype(np.float32), t_lid, .1, -.15)
add(fol, X.click(2.2, .6), t_lid + .02, .18)
# the lid settles back on the platter: a soft silver clink
add(fol, X.click(2.8, .5), t_close, .14, -.1)
# the bell itself (synthetic partials on top of the sampled chime)
add(fol, X.ding(.8), t_ding, .28, .1)
# room tone of a dining room, very low
room = X.lp(X.brown(DUR + 1.0), 900)
room = room / (np.abs(room).max() + 1e-9)
add(fol, (room * .012).astype(np.float32), 0.0, 1.0)

mix = music * 1.0 + fol
mix = mix[: int(DUR * SR)]
# short fade on the last 0.12 s so the end doesn't click
f = int(.12 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
mix = X.limit(mix, .9) if mix.ndim == 1 else np.stack([X.limit(mix[:, 0], .9), X.limit(mix[:, 1], .9)], 1)
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('wrote out/mix.wav', mix.shape[0] / SR, 's')
