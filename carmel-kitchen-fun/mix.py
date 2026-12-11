# Score + toy foley for the Carmel Kitchen game-show outro → out/mix.wav
# Every sound is placed from events.json (exported from film.js), so picture and sound share one grid.
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'audio'))
import numpy as np, soundfile as sf
import synth_lib as S
from synth_lib import *

EVJ = json.load(open(os.path.join(HERE, 'events.json')))
TOTAL = EVJ['dur']
BEAT = 60 / 144
at = lambda bar, beat=0: (bar * 4 + beat) * BEAT
E = {}
for e in EVJ['ev']: E.setdefault(e['type'], []).append(e)
PHOTO = E['photo'][0]['t']; CUT = E['cut'][0]['t']; TAG = E['tag'][0]['t']; GROOVE = E['groove'][0]['t']

# foley bus (ducks the music a little)
VL = np.zeros(S.N); VR = np.zeros(S.N)
def addv(sig, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i >= S.N or i < 0: return
    sig = sig[: S.N - i] * gain
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    VL[i:i + len(sig)] += sig * l * 1.414; VR[i:i + len(sig)] += sig * r * 1.414

def slide_whistle(f0, f1, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur) * (1 + .01 * np.sin(2 * np.pi * 7 * t))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + .08 * hp(rng.standard_normal(n), 3000)
    return s * np.minimum(1, t / .02) * np.clip((dur - t) / .05, 0, 1) * .35

# ---------- music ----------
C, F, G = [60, 64, 67], [65, 69, 72], [67, 71, 74]
# bar 0: light — kick on the beat, hats, bass on C
for b in range(4):
    add(kick(.8), at(0, b), .7)
    add(bass(36 if b % 2 == 0 else 43, .3), at(0, b), .5)
for k in range(8): add(hat(k == 7), at(0, k / 2), .35)
for b in (1, 3): add(clap(), at(0, b), .35)
# bar 1: big F chord on the downbeat, then the groove from beat 3
add(brass_stab([65, 69, 72, 77], .5), CUT, .7)
add(crash(1.6), CUT, .6)
add(kick(1.0), CUT, .9)
for b, m in ((1, 41), (1.5, 53), (2, 41), (2.5, 48), (3, 41), (3.5, 53)): add(slap(m, .22), at(1, b), .55)
for b in (2, 3): add(kick(.8), at(1, b), .65)
for k in range(2, 8): add(hat(False), at(1, k / 2), .3)
add(clap(), at(1, 3), .45)
# bar 2: G, a square-lead hook, a stop, then the photo chord on C
for b in (0, 1): add(kick(.9), at(2, b), .75)
add(brass_stab([67, 71, 74, 79], .18), at(2, 0), .6)
add(clap(), at(2, 1), .45)
for b, m in ((0, 43), (.5, 55), (1, 43), (1.5, 50)): add(slap(m, .2), at(2, b), .55)
for k in range(0, 3): add(hat(False), at(2, k / 2), .3)
for b, m in ((0, 79), (.5, 81), (1, 83), (1.5, 86)): add(square_lead(m, .19), at(2, b), .32, pan=.15)
# — a 1/8-beat breath, then the photo: shutter, crash, the C chord rings, music-box sparkle
add(brass_stab([60, 64, 67, 72, 76], .75), PHOTO, .75)
add(pad([60, 64, 67, 72], TOTAL - PHOTO + .2), PHOTO, .5)
add(kick(1.0), PHOTO, .85)
add(crash(1.4), PHOTO, .5)
add(bass(36, .7), PHOTO, .6)
add(sparkle(), PHOTO + BEAT * .5, .55)
add(bell(96, 1.2), PHOTO + BEAT * 1.5, .25, -.3)
add(bell(100, 1.0), PHOTO + BEAT * 1.75, .22, .3)

# ---------- foley ----------
addv(slide_whistle(1600, 500, .4), 0.0, .6)                 # chef falling
for e in E['land']:
    if 'i' not in e:                                         # the chef's landing
        addv(plop(), e['t'], .9); addv(boing(180, 420, .4), e['t'] + .01, .45)
    else:
        pan = [-.6, .6, -.8, .8][e['i']]
        addv(plop(), e['t'], .7, pan); addv(pop(mtof(e['pitch']) * 2), e['t'], .35, pan); addv(pluck(e['pitch'], .35), e['t'], .45, pan)
addv(whoosh(.25, up=False), E['dip'][0]['t'] - .05, .25)
for e in E['flip']:
    addv(clink(1900), e['t'], .5, .3)                        # pan tick
    addv(pluck(e['pitch'], .4), e['t'], .55, .2 - .15 * e['i'])
    addv(whoosh(.35, up=True), e['t'], .22, .2)
addv(slide_whistle(500, 1700, .35), E['flip'][3]['t'] + .05, .35)   # chef "whee", arms up
addv(stamp(big=True), CUT, .75)
scale = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100]
for j, e in enumerate(E['glyph']): addv(pop(mtof(scale[j])), e['t'], .32, -.6 + 1.2 * j / 12)
addv(stamp(), TAG, .7); addv(boing(300, 700, .35), TAG + .02, .4)
addv(shutter(), PHOTO, .9)

# ---------- mix ----------
n = int(TOTAL * SR)
mus = np.stack([S.L, S.R], 1)[:n]; fol = np.stack([VL, VR], 1)[:n]
envf = np.convolve(np.abs(fol).mean(1), np.ones(int(.03 * SR)) / int(.03 * SR), 'same')
duck = 1 - .35 * np.clip(envf / (envf.max() + 1e-9) * 3, 0, 1)
mix = mus * duck[:, None] + fol * .9
f = int(.15 * SR); mix[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 1.4) * .9
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
sf.write(os.path.join(HERE, 'out', 'mix.wav'), mix.astype(np.float32), SR)
print('wrote out/mix.wav', len(mix) / SR, 's')
