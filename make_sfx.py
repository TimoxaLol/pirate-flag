#!/usr/bin/env python3
"""Deterministic procedural SFX for «Пираты и флаги» (no music): sea, rope, canvas, wood, bell, gulls."""
import os
import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sfx')
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(1775)


def save(name, x):
    x = np.clip(x, -0.98, 0.98)
    wavfile.write(os.path.join(OUT, name + '.wav'), SR, (x * 32767).astype(np.int16))


def noise(n):
    return R.standard_normal(n)


def bp(x, lo, hi, order=3):
    sos = signal.butter(order, [lo / (SR / 2), min(0.99, hi / (SR / 2))], btype='band', output='sos')
    return signal.sosfilt(sos, x)


def lp(x, hz, order=3):
    return signal.sosfilt(signal.butter(order, hz / (SR / 2), btype='low', output='sos'), x)


def env(n, a=0.01, d=0.10, sustain=0.6, r=0.20):
    e = np.ones(n)
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    e[:na] = np.linspace(0, 1, na)
    e[na:na + nd] = np.linspace(1, sustain, nd)
    e[max(0, n - nr):] *= np.linspace(1, 0, min(nr, n))
    return e


# 1) continuous sea swell + wind + foam hiss (68 s, very quiet bed)
n = int(68.0 * SR); t = np.arange(n) / SR
swell = lp(noise(n), 260, 2) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.115 * t) ** 2)
foam = bp(noise(n), 700, 3200, 2) * (0.20 + 0.80 * np.maximum(0, np.sin(2 * np.pi * 0.115 * t - 0.5)) ** 3)
wind = bp(noise(n), 140, 700, 2) * (0.45 + 0.25 * np.sin(2 * np.pi * 0.043 * t + 0.9))
sea = (swell * 0.55 + foam * 0.16 + wind * 0.28) * env(n, 0.8, 0, 1, 1.4)
save('sea', sea * 0.42)

# 2) seagull cry (two descending squawks)
n = int(1.15 * SR); t = np.arange(n) / SR
g = np.zeros(n)
for st, f0, f1, dur in [(0.05, 1750, 920, 0.36), (0.52, 1620, 860, 0.34)]:
    p = int(st * SR); m = int(dur * SR); tt = np.arange(m) / SR
    ph = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * tt / dur) / SR
    s = (np.sin(ph) + 0.42 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph))
    s *= np.exp(-tt * 5.0) * (1 - np.exp(-tt * 45))
    s *= 0.7 + 0.3 * np.sin(2 * np.pi * 26 * tt)
    g[p:p + m] += s * 0.22
save('gull', g)

# 3) rope running through a pulley + sharp tug
n = int(1.55 * SR); t = np.arange(n) / SR
rp = bp(noise(n), 350, 2600, 2) * np.exp(-np.maximum(0, t - 0.12) * 2.4) * env(n, 0.02, 0.1, 0.8, 0.25)
rp += np.sin(2 * np.pi * (145 + 35 * np.sin(2 * np.pi * 4 * t)) * t) * np.exp(-t * 4.5) * 0.07
for k in np.arange(0.08, 0.95, 0.11):
    p = int(k * SR); m = int(0.03 * SR)
    rp[p:p + m] += bp(noise(m), 800, 3400) * np.exp(-np.arange(m) / (0.007 * SR)) * 0.16
save('rope', rp * 0.48)

# 4) heavy canvas snapping in the wind (flag hoist / reveal)
n = int(1.25 * SR); t = np.arange(n) / SR
fl = bp(noise(n), 110, 1600, 2) * (np.sin(np.pi * np.minimum(1, t / 1.25)) ** 0.7)
fl += lp(noise(n), 140, 2) * np.exp(-t * 7) * 1.5 * (t < 0.25)
for k, amp in [(0.04, 0.9), (0.22, 0.55), (0.44, 0.40), (0.70, 0.28)]:
    p = int(k * SR); m = int(0.09 * SR)
    fl[p:p + m] += bp(noise(m), 250, 4200) * np.exp(-np.arange(m) / (0.018 * SR)) * amp
save('flag', fl * 0.42)

# 5) wooden hull / mast creak (low groaning timber)
n = int(1.8 * SR); t = np.arange(n) / SR
cr = bp(noise(n), 80, 520, 2) * env(n, 0.15, 0.3, 0.55, 0.55)
cr += np.sin(2 * np.pi * (58 + 14 * np.sin(2 * np.pi * 0.9 * t)) * t) * env(n, 0.1, 0.4, 0.4, 0.6) * 0.24
cr += np.sin(2 * np.pi * (116 + 28 * np.sin(2 * np.pi * 1.4 * t)) * t) * env(n, 0.2, 0.4, 0.3, 0.6) * 0.10
save('creak', cr * 0.38)

# 6) boots on oak deck (6 steps)
n = int(2.0 * SR); st = np.zeros(n)
for k in range(6):
    p = int((0.04 + k * 0.31 + R.random() * 0.03) * SR)
    m = min(int(0.24 * SR), n - p); tt = np.arange(m) / SR
    step = bp(noise(m), 170, 2200) * np.exp(-tt * 24)
    step += lp(noise(m), 150) * np.exp(-tt * 32) * 0.9
    st[p:p + m] += step * (0.75 + 0.25 * R.random())
save('steps', st * 0.36)

# 7) ship's bell (two bronze strikes)
n = int(2.4 * SR); b = np.zeros(n)
for st0, amp in [(0.02, 0.9), (0.68, 0.8)]:
    p = int(st0 * SR); m = min(int(1.5 * SR), n - p); tt = np.arange(m) / SR
    tone = np.zeros(m)
    for f, a, dec in [(512, 0.6, 3.6), (1038, 0.34, 5.0), (1580, 0.22, 7.0), (2340, 0.12, 10.0)]:
        tone += np.sin(2 * np.pi * f * tt) * np.exp(-tt * dec) * a
    tone += bp(noise(m), 1800, 6200) * np.exp(-tt * 70) * 0.20
    b[p:p + m] += tone * amp
save('bell', b * 0.30)

# 8) distant cannon boom + shot whistle
n = int(1.6 * SR); t = np.arange(n) / SR
cn = lp(noise(n), 220, 3) * np.exp(-t * 3.5) * 1.4
cn += bp(noise(n), 120, 900, 2) * np.exp(-t * 6) * 0.5
cn += np.sin(2 * np.pi * (62 * np.exp(-t * 2.2)) * t) * np.exp(-t * 4) * 0.35
save('cannon', cn * 0.50)

# 9) muffled sailors' laughter / murmur (voice-like formant bursts, not words)
n = int(2.1 * SR); t = np.arange(n) / SR
mu = bp(noise(n), 220, 1100) * (0.5 + 0.5 * np.sin(2 * np.pi * 5.4 * t))
mu += bp(noise(n), 650, 2100) * np.maximum(0, np.sin(2 * np.pi * 3.2 * t)) * 0.32
save('murmur', mu * env(n, 0.12, 0.2, 0.7, 0.45) * 0.24)

# 10) sharp startled gasp (breath only, no spoken word)
n = int(0.55 * SR); t = np.arange(n) / SR
ga = bp(noise(n), 450, 2600, 2) * env(n, 0.06, 0.08, 0.55, 0.28)
ga += bp(noise(n), 1600, 4600, 2) * env(n, 0.04, 0.06, 0.4, 0.22) * 0.35
save('gasp', ga * 0.32)

# 11) three firm knocks on an oak door
n = int(1.2 * SR); kn = np.zeros(n)
for k, amp in [(0.03, 0.9), (0.30, 1.0), (0.57, 1.0)]:
    p = int(k * SR); m = int(0.22 * SR); tt = np.arange(m) / SR
    hit = lp(noise(m), 420) * np.exp(-tt * 34)
    hit += np.sin(2 * np.pi * (170 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 28) * 0.65
    hit += bp(noise(m), 900, 3200) * np.exp(-tt * 85) * 0.35
    kn[p:p + m] += hit * amp
save('knock', kn * 0.52)

# 12) bow wave / water splash
n = int(1.4 * SR); t = np.arange(n) / SR
sp = bp(noise(n), 300, 3600, 2) * env(n, 0.05, 0.35, 0.45, 0.55)
sp += lp(noise(n), 190, 2) * env(n, 0.08, 0.4, 0.5, 0.5) * 0.6
save('splash', sp * 0.42)

# 13) brass compass / tankard clink (desk detail)
n = int(0.7 * SR); t = np.arange(n) / SR
cl = np.zeros(n)
for f, amp, dec in [(1120, 0.5, 14), (1960, 0.30, 18), (3120, 0.14, 24)]:
    cl += np.sin(2 * np.pi * f * t) * np.exp(-t * dec) * amp
cl += bp(noise(n), 2000, 6500) * np.exp(-t * 70) * 0.25
save('brass', cl * 0.26)

print('wrote', sorted(os.listdir(OUT)))
