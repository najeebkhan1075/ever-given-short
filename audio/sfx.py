# Every sound effect + ambience bed of the Ever Given short as a cue list timed to the
# narration (timeline.py / words.json), rendered into one stereo SFX stem.
# Levels follow the user's standard mix: each EVENT has a "naive" level (LU relative
# to the voice stem, measured as the event's max momentary loudness) and is placed
# SFX_DB = -6 dB under it; ambience BEDS (integrated loudness) are not reduced.
# All sound is original: synthesized in numpy/scipy by sfx_gen.py / instruments.py.
import math
import numpy as np
from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, peq, shelf, pan, st, place, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal)
import instruments as I
import sfx_gen as G
import timeline as T

N = ns(T.DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        self.applied = naive + (SFX_DB if kind == "event" else 0.0) + extra
        self.measured = None


def _cut(gen, dur, fin, fout):
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def _env(gen, dur, fin, fout):
    return _cut(gen, dur, fin, fout)


def _pad(x, dur):
    """pad (or trim) a mono clip to exactly dur seconds so `+` never broadcasts wrong"""
    n = ns(dur)
    x = np.asarray(x, float)
    if len(x) >= n:
        return x[:n]
    return np.pad(x, (0, n - len(x)))


def _canalbank(dur, r):
    """Suez canal day air: canal water + breeze + birds (hook-setting)."""
    x = G.water_bed(dur, r, close=0.7, slosh_rate=0.6) * 0.8
    x += G.breeze(dur, r, 0.9, 0.15, 850) * 0.5  # breeze is already stereo
    x += pan(G.bird_chirps(dur, r, 0.4, "sparrow") * 0.07, 0.5)
    x += pan(G.bird_chirps(dur, r, 0.25, "sparrow") * 0.05, -0.6)
    return x


def _sandstorm(dur, r):
    """the sandstorm: hard wind bed + deep rumble that swells, plus sand rattle."""
    n = ns(dur)
    t = np.arange(n) / SR
    wind = G.breeze(dur, r, 1.6, 0.5, 700) * 1.1
    rum = modal(dur, [(38, 1.0, 0.5), (55, 0.8, 0.4), (82, 0.5, 0.25)], r) * 1.0
    ratt = G.rattle(dur, r, density=30, heavy=True) * 0.4
    env = np.interp(t, [0, dur * 0.3, dur], [0.5, 1.0, 0.8])
    return wind * env[None, :] + st(rum) * env[None, :] + pan(ratt, 0.0) * env


def _horn(r, dur=1.8, midi=41):
    """a container ship's horn: low brass, slow attack, two notes a fifth apart"""
    y = I.brass(I.m2f(midi), dur, 0.75, r, "horn", scoop=-10)
    y += I.brass(I.m2f(midi + 7), dur, 0.45, r, "horn", scoop=-10) * 0.7
    return y


def _groan(r, dur=1.8):
    """steel groaning as the hull twists: chain creak + low modal strain"""
    y = G.creak(dur, r, 40, 90, G.CHAIN, [(0, 0), (0.5, 1), (1, 0.6)], 0.25, 0.05) * 0.9
    y = st(y) + st(modal(dur, [(55, 1.0, 0.35), (110, 0.5, 0.2)], r) * 0.7)
    return y


def _thud(r, big=1.0):
    """soft earth thud: low modal thump + dirt rustle"""
    y = modal(0.4, [(70, 1.0, 0.12), (140, 0.6, 0.07), (260, 0.3, 0.04)], r) * big
    y += bp(r.standard_normal(ns(0.4)), 500, 2500, 1) * np.exp(-tt(0.4) / 0.06) * 0.3 * big
    return y


def _crash(r):
    """the ship wedges fast: deep boom + big splash + grinding earth"""
    y = G.splash_big(r) * 0.9
    boom = modal(1.6, [(42, 1.0, 0.5), (84, 0.6, 0.32), (168, 0.3, 0.16)], r)
    y = np.pad(y, (0, max(0, ns(1.6) - len(y))))[: ns(1.6)] + boom
    y += G.whoosh(1.6, r, 0.5, 120, 800, 1.0, 0.4, 0.1)
    return y


def _murmur(dur, r, voices, early=False):
    n = ns(dur)
    out = np.zeros((2, n))
    for v in range(voices):
        kind = r.uniform()
        base, scale = ((r.uniform(95, 140), r.uniform(0.95, 1.05)) if kind < 0.45 else
                       (r.uniform(175, 235), r.uniform(1.12, 1.2)) if kind < 0.85 else (r.uniform(260, 330), r.uniform(1.25, 1.35)))
        y = G.babble(dur, r, base, scale, r.uniform(3.6, 4.8), r.uniform(0.55, 0.8), fmax=3400)
        y = lp(y, r.uniform(2200, 3600), 1) * r.uniform(0.3, 1.0)
        out += pan(y, r.uniform(-0.85, 0.85))
    if early:
        for k in range(4):
            h = G.hurrah(r, r.uniform(110, 230), r.uniform(1.0, 1.18))
            place(out, pan(lp(h, 3000, 1) * 0.5, r.uniform(-0.8, 0.8)), r.uniform(0.2, 1.6))
    return fades(out, 0.25, 0.8)


def _groans(r, parts):
    out = np.zeros((2, ns(0.9)))
    for tm, kd, g in parts:
        o = G.oof(r, kd, base=r.uniform(90, 125), scale=r.uniform(0.95, 1.05))
        place(out, pan(o * g, r.uniform(-0.6, 0.6)), tm)
    return out


def _pool(dur, r):
    """a kid at the pool edge: close water sloshes + drips + a small splash"""
    x = G.water_bed(dur, r, close=1.4, slosh_rate=2.2) * 1.1
    place(x, pan(G.splash_big(r) * 0.25, 0.1), 1.4)  # a toe dips in and the water pulls
    return x


def cues():
    C = []
    R = rng(2021)
    rr = lambda: rng(int(R.integers(1 << 30)))
    add = C.append

    # ------------------------------------------------ ambience beds (not reduced by the -6 dB event rule)
    add(Cue(0.0, "amb_canal", "Suez canal day air: water, breeze, birds (hook-setting)",
            _cut(lambda: (_canalbank(T.SAND, rng(1)), 0.0), T.SAND, 0.4, 0.5), -29, "bed", send=0.0))
    add(Cue(T.SAND, "amb_storm", "sandstorm bed: hard wind + deep rumble through the snap (storm through deadpan)",
            _env(lambda: (_sandstorm(T.RETURN - T.SAND, rng(41)), 0.0), T.RETURN - T.SAND, 0.2, 0.6),
            -18, "bed", send=0.0))
    add(Cue(T.RETURN, "amb_canal2", "quiet canal returns: gentle water, faint birds (deadpan-pool-callback)",
            _cut(lambda: (_canalbank(T.DUR - T.RETURN, rng(52)), 0.0), T.DUR - T.RETURN, 0.5, 0.05), -30, "bed", send=0.0))

    # ------------------------------------------------ canal-side watchers (setting)
    add(Cue(T.HOOK_END, "canal_murmur", "watchers on the canal bank: murmur of ~18 voices",
            lambda: (_murmur(8.0, rng(21), 18, early=False), 0.0), -10, lpf=3600, send=0.35))

    # ------------------------------------------------ the ship sails in (setting)
    add(Cue(T.SENT[2], "ship_horn", "the Ever Given sounds her horn as she enters the canal",
            lambda: (_horn(rng(22), 1.8, 41), 0.0), -8, p=0.0, send=0.2))

    # ------------------------------------------------ the sandstorm: wind, sail, drift, bow, stern, wedge
    add(Cue(T.SAND, "storm_hit", "a sandstorm hit, winds over forty knots: big wind whoosh + sand rattle",
            lambda: (G.whoosh(2.2, rng(24), 0.6, 150, 1600, 1.0, 0.3, 0.1)
                     + G.rattle(2.2, rng(25), density=45, heavy=True) * 0.6, 0.0), -4, send=0.2))
    add(Cue(T.SAIL, "sail_catch", "the containers caught the wind like a sail: rising whoosh + flag flutter",
            lambda: (G.whoosh(1.8, rng(26), 0.5, 200, 1800, 1.0, 0.35, 0.12)
                     + G.flag_flutter(1.8, rng(27)) * 0.7, 0.0), -7, send=0.15))
    add(Cue(T.DRIFT, "drift_groan", "the ship drifted sideways: steel groan + low water swell",
            lambda: (_groan(rng(28), 1.6)
                     + st(modal(1.6, [(48, 1.0, 0.4), (96, 0.5, 0.25)], rng(29)) * 0.6), 0.0), -7, send=0.15))
    add(Cue(T.BOW, "bow_crunch", "the bow dug into one bank: earth thud + grinding steel + splash",
            lambda: (_pad(_thud(rng(30), 1.4), 1.6)
                     + _pad(G.timber_tear(rng(31), 0.8) * 0.8, 1.6) + _pad(G.splash_big(rng(32)) * 0.5, 1.6), 0.0),
            -5, send=0.2))
    add(Cue(T.STERN, "stern_swing", "the stern swung into the other bank: groan + whoosh + splash",
            lambda: (_groan(rng(33), 1.6)
                     + G.whoosh(1.6, rng(34), 0.5, 150, 900, 1.0, 0.3, 0.1)
                     + _pad(G.splash_big(rng(35)) * 0.5, 1.6), 0.0), -6, send=0.15))
    add(Cue(T.WEDGE, "wedge_crash", "BIG SNAP as the ship wedges across the only lane: deep boom + big splash + grinding earth",
            lambda: (_crash(rng(36)), 0.0), -3, send=0.15))

    # ------------------------------------------------ the queue grows
    add(Cue(T.QUEUE, "queue_horns", "ships queued behind: distant horns from the waiting convoy",
            lambda: (_pad(_horn(rng(37), 1.4, 46), 1.4) * 0.5 + _pad(_horn(rr(), 1.2, 43), 1.4) * 0.4, 0.0), -11, p=-0.4, send=0.2))
    add(Cue(T.DAY5, "queue_horns2", "by day five, three hundred and sixty-nine waiting: more distant horns",
            lambda: (_pad(_horn(rng(38), 1.4, 44), 1.4) * 0.5 + _pad(_horn(rr(), 1.2, 48), 1.4) * 0.4, 0.0), -12, p=0.4, send=0.2))

    # ------------------------------------------------ the snap: twelve percent of world trade stuck
    add(Cue(T.SNAP, "snap_gasp", "the snap: deep boom + a crowd gasp as the trade figure lands",
            lambda: (_crash(rng(39)) * 0.8 + _pad(G.whoa(rng(40)), 1.6) * 0.7, 0.0), -3, send=0.15))

    # ------------------------------------------------ deadpan: groans on "Unluckily..."
    add(Cue(T.UNLUCKY + 0.2, "groans", "a few quiet groans from the bank on 'Unluckily...'",
            lambda: (_groans(rng(41), [(0.0, "ugh", 1.0), (0.15, "ow", 0.6)]), 0.0), -14, lpf=5000, send=0.2, group="groans"))

    # ------------------------------------------------ explanation: bank effect
    add(Cue(T.BANK, "bank_groan", "the bank effect: low steel groan as the stern is pulled in",
            lambda: (_groan(rng(42), 1.8), 0.0), -9, send=0.15))
    add(Cue(T.SQUEEZE, "squeeze", "the water between ship and bank gets squeezed: bubbles + rushing water",
            lambda: (_pad(G.bubbles(2.0, rng(43), 120, 300, 2500) * 0.8, 2.0)
                     + G.whoosh(2.0, rng(44), 0.5, 200, 1200, 0.9, 0.3, 0.1), 0.0), -10, send=0.15))
    add(Cue(T.PULL, "pull_splash", "the stern is pulled toward the bank: water rush + small splash",
            lambda: (G.whoosh(1.4, rng(45), 0.5, 180, 1000, 0.9, 0.3, 0.1)
                     + _pad(G.splash_big(rng(46)) * 0.4, 1.4), 0.0), -10, send=0.15))

    # ------------------------------------------------ pool analogy
    add(Cue(T.POOL, "pool_splash", "walking too close to the pool edge: close sloshes, drips, a toe dips in",
            lambda: (_pool(3.4, rng(47)), 0.0), -10, send=0.1))

    # ------------------------------------------------ consequence: the sign is hammered in
    for k, tm in enumerate([56.09, 56.72, 58.45]):
        add(Cue(tm, "sign_hammer", f"hammer blow {k + 1}/3 on the widened-canal sign ('widened' / 'narrow' / 'world')",
                (lambda r=rr(): (G.hammer_hit(r, 1.0), 0.0)), -8, p=0.2, send=0.2, group="sign_hammer"))

    # ------------------------------------------------ callback: spring tide, digger, sails on
    add(Cue(T.TIDE, "tide_rise", "the high spring tide: gentle swell + water rising around the hull",
            lambda: (G.water_bed(3.0, rng(48), close=0.6, slosh_rate=0.5) * 0.9
                     + pan(G.bird_chirps(3.0, rng(49), 0.5, "sparrow") * 0.08, -0.4), 0.0), -12, send=0.1))
    add(Cue(T.DIGGER, "digger_rattle", "one small digger beside it: engine rattle + a metallic clink",
            lambda: (G.rattle(1.6, rng(50), density=25, heavy=False) * 0.7
                     + _pad(G.clink(rng(51), 1900, 0.12) * 0.5, 1.6), 0.0), -11, p=-0.2, send=0.15))
    add(Cue(T.SAILON, "sail_horn", "the Ever Given sails on: a farewell horn as she leaves the canal",
            lambda: (_horn(rng(52), 2.0, 41), 0.0), -8, p=0.0, send=0.2))
    add(Cue(67.9, "final_chime", "soft triangle chime on the final chord",
            lambda: (G.clink(rng(53), 2600, 0.5) * 0.7, 0.0), -12, p=0.3, send=0.25))
    return C


# ================================================================ render
def render(v_ref, on_event=None):
    """v_ref = integrated loudness of the voice stem (stereo). Returns (stereo stem, cue list with measured levels)."""
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    field = make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)])
    out += 0.55 * convolve_st(send, field)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
