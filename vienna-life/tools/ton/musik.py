"""Rendert die Radiomusik: eigene Kompositionen und eigene Bearbeitungen gemeinfreier Werke.
Klangquelle: FluidR3 GM (MIT). Aufruf: python musik.py <Zielordner> [Stückname …]"""
import random, re, struct, subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
SF = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
class Song:
    def __init__(s, bpm, seed=1): s.bpm, s.ev, s.prog, s.r = bpm, [], {}, random.Random(seed)
    def ins(s, ch, prog, vol=100, pan=64, rev=50): s.ev += [(0, 0, bytes([0xC0 | ch, prog])), (0, 0, bytes([0xB0 | ch, 7, vol])), (0, 0, bytes([0xB0 | ch, 10, pan])), (0, 0, bytes([0xB0 | ch, 91, rev]))]
    def n(s, ch, t, d, p, v=80, hum=1):
        t = max(0, t + s.r.uniform(-.012, .012) * hum); v = int(max(1, min(127, v + s.r.uniform(-6, 6) * hum))); s.ev += [(t, 1, bytes([0x90 | ch, int(p), v])), (t + max(.05, d), 0, bytes([0x80 | ch, int(p), 0]))]
    def ch(s, c, t, d, P, v=70, roll=0.): [s.n(c, t + i * roll, d, p, v) for i, p in enumerate(P)]
    def cc(s, c, t, k, v): s.ev.append((t, 0, bytes([0xB0 | c, k, int(v)])))
    def write(s, f):
        T, last, o = 480, 0, bytearray(); us = int(6e7 / s.bpm); o += b'\0\xff\x51\x03' + us.to_bytes(3, 'big')
        def vl(n):
            b = [n & 127]
            while n > 127: n >>= 7; b.insert(0, n & 127 | 128)
            return bytes(b)
        for t, _, m in sorted(s.ev, key=lambda e: (round(e[0] * T), e[1])): k = round(t * T); o += vl(k - last) + m; last = k
        o += b'\0\xff\x2f\0'; open(f, 'wb').write(b'MThd' + struct.pack('>IHHH', 6, 0, 1, T) + b'MTrk' + struct.pack('>I', len(o)) + o)
D = 9; KICK, SN, RIM, CLAP, HH, OH, RIDE, CR, SHK = 36, 38, 37, 39, 42, 46, 51, 49, 70
# ---- Walzer Wien ----
def walzermelodie():
    q = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/game/walzer.ts')).read(); return eval(re.search(r'MELODIE[^=]*= (\[\[.*?\]\])', q, re.S).group(1), dict(D4=62, E4=64, FS=66, G4=67, A4=69, B4=71, CS=61, D5=74, O=12))
def donau():
    s = Song(168, 3); s.ins(0, 48, 100, 50, 80); s.ins(1, 40, 82, 44, 80); s.ins(2, 60, 70, 84, 80); s.ins(3, 43, 105, 64, 60); s.ins(4, 48, 62, 78, 80); s.ins(5, 73, 74, 90, 80); s.ins(6, 46, 74, 30, 90)
    M = walzermelodie(); off = 4 * 3
    for i, k in enumerate([62, 66, 69, 74, 78, 81]): s.n(0, i * 1.5, 14, k, 38 + i * 5)
    for i in range(18): s.n(6, i * .5, 2, 62 + [0, 4, 7, 12, 16, 19][i % 6], 46)
    H = [(38, [57, 62, 66])] * 7 + [(33, [55, 61, 64])] + [(33, [55, 61, 64])] * 8 + [(38, [57, 62, 66])] * 8 + [(43, [55, 59, 62]), (43, [55, 59, 62]), (40, [56, 59, 64]), (38, [57, 62, 66]), (45, [57, 62, 66]), (45, [55, 61, 64]), (38, [57, 62, 66]), (38, [57, 62, 66])]
    H = [(38, [57, 62, 66])] * 7 + H[7:] ; H = H[:32]
    for rep in range(3):
        o = off + rep * 96
        for b, (ba, c) in enumerate(H):
            t = o + b * 3; s.n(3, t, .9, ba, 92); [s.ch(4, t + q + .03 * (q == 1) * -1, .45, c, 58) for q in (1, 2)]; s.n(2, t, 2.8, c[0], 42) if rep else 0
        for k, q, d, p in M:
            t = o + k * 3 + q; lo = p < 72; ch = 0; s.n(0, t, d * 1.02, p, 88 if lo else 66); s.n(1, t, d, p, 80 if lo else 60); (s.n(0, t, d * .9, p - 5 if (p - 5) % 12 in (2, 6, 9, 1, 4, 7, 11) else p - 3, 52) if not lo else 0); (s.n(5, t, d * .8, p + 12 if p < 84 else p, 62) if rep == 1 else 0); (s.n(0, t, d, p + 12 if p < 80 else p, 78) if rep == 2 else 0)
    s.ch(0, off + 288, 5, [62, 66, 69, 74, 78], 96); s.n(3, off + 288, 5, 38, 100); return s
def elise():
    s = Song(140, 5); s.ins(0, 0, 118, 64, 70); E = lambda t, L: [s.n(0, t + i * .5, .75, p, 66 + (i % 3 == 0) * 8) for i, p in enumerate(L)]; t = 0
    th = [76, 75, 76, 75, 76, 71, 74, 72]
    def lh(t, a): [s.n(0, t + i * .5, 1.2, p, 50) for i, p in enumerate(a)]
    A, G = [45, 52, 57], [40, 52, 56]
    def teil(t, ende):
        E(t, th); t += 4; s.n(0, t, 1, 69, 78); lh(t, A); E(t + 1.5, [60, 64, 69]); s.n(0, t + 3, 1, 71, 76); lh(t + 3, G); E(t + 4.5, [64, 68, 71] if not ende else [64, 72, 71]); s.n(0, t + 6, 1.4 if not ende else 2.8, 72 if not ende else 69, 80); lh(t + 6, A); return t + (7.5 if not ende else 9)
    def mitte(t):
        for b, m, z in [([48, 55, 60], [71, 72, 74], [76, 67, 77, 76]), ([43, 55, 59], [], [74, 65, 76, 74]), ([45, 52, 57], [], [72, 64, 74, 72])]:
            if m: E(t, m); t += 1.5
            s.n(0, t, 1.5, z[0], 84); lh(t, b); E(t + 1.5, z[1:]); t += 3
        s.n(0, t, 1.2, 71, 78); lh(t, [40, 52, 64]); E(t + 1.5, [64, 76, 64, 76, 76, 75, 76, 75]); return t + 5.5
    for r in range(2):
        t = teil(t, 0); s.n(0, t, .75, 64, 60); t += .5; t = teil(t, 1); t = mitte(t - 1); t = teil(t - .5, 0); s.n(0, t, .75, 64, 60); t += .5; t = teil(t, 1) + 1
    s.ch(0, t, 5, [45, 57, 60, 64, 69], 50, .08); return s
def freude():
    s = Song(116, 6); s.ins(0, 42, 112, 70, 80); s.ins(1, 48, 100, 50, 80); s.ins(2, 60, 88, 84, 80); s.ins(3, 71, 84, 40, 80); s.ins(4, 43, 104, 64, 60); s.ins(5, 47, 92, 64, 70); s.ins(6, 56, 82, 88, 80)
    a = [(66, 1), (66, 1), (67, 1), (69, 1), (69, 1), (67, 1), (66, 1), (64, 1), (62, 1), (62, 1), (64, 1), (66, 1)]; A1, A2 = a + [(66, 1.5), (64, .5), (64, 2)], a + [(64, 1.5), (62, .5), (62, 2)]; B = [(64, 1), (64, 1), (66, 1), (62, 1), (64, 1), (66, .5), (67, .5), (66, 1), (62, 1), (64, 1), (66, .5), (67, .5), (66, 1), (64, 1), (62, 1), (64, 1), (57, 2)]
    H1 = [38, 38, 45, 45, 38, 38, 45, 45]; H2 = [38, 38, 45, 45, 38, 38, 45, 38]; HB = [45, 38, 45, 38, 45, 42, 40, 45]; C = {38: [57, 62, 66], 45: [57, 61, 64], 42: [54, 61, 66], 40: [56, 59, 64]}; t = 0
    for v in range(4):
        for L, H in ((A1, H1), (A2, H2), (B, HB), (A2, H2)):
            u = t
            for p, d in L:
                if v == 0: s.n(0, u, d, p - 12, 84)
                if v >= 1: s.n(1, u, d, p, 80); s.n(3, u, d * .95, p + (12 if v > 1 else 0), 62)
                if v == 3: s.n(6, u, d * .8, p + 12, 88); s.n(1, u, d, p + 12, 92)
                u += d
            for i, b in enumerate(H):
                if v: s.n(4, t + i * 2, 1.9, b, 80 + v * 6); s.ch(1 if v < 3 else 2, t + i * 2, 1.9, C[b], 44 + v * 8)
                if v == 3 and i % 2 == 0: s.n(5, t + i * 2, 1, b if b < 45 else 45, 92)
            t += 16
    s.ch(1, t, 5, [50, 57, 62, 66, 74], 100); s.n(5, t, 3, 38, 110); return s
def melodie(s, H, sk, lo, hi, dens, per):
    """Motiv über zwei Takte, danach mit den Akkorden weitergeführt"""
    r = s.r; raster = [i * .5 for i in range(per * 4)]; rh = lambda: sorted(set([0] + [x for x in raster if r.random() < dens * (1.25 if x % 1 == 0 else .7)])); m1, m2 = rh(), rh(); ko = [r.choice([-2, -1, -1, 1, 1, 2]) for _ in range(40)]; out = []; p = (lo + hi) // 2
    for b in range(0, len(H), 2):
        m = m1 if b % 8 < 6 else m2; T0 = b * per
        for i, x in enumerate(m):
            c = H[min(len(H) - 1, b + int(x // per))]; stark = x % 1 == 0; z = p + ko[i] * (1 if b % 4 < 2 else -1) * r.choice([1, 2]); K = [q for q in range(lo, hi) if (q % 12 in [y % 12 for y in c[1:]] if stark else q % 12 in sk)]; p = min(K, key=lambda q: abs(q - z) + (3 if q == p else 0)); nx = m[i + 1] if i + 1 < len(m) else per * 2; out.append((T0 + x, min(nx - x, 2) * .92, p))
    return out
def prater():
    s = Song(178, 21); s.ins(0, 21, 98, 50, 60); s.ins(1, 40, 92, 84, 70); s.ins(2, 24, 88, 40, 50); s.ins(3, 32, 108, 64, 40); G = [43, 59, 62, 67]; DD = [38, 57, 60, 66]; C = [48, 60, 64, 67]; E = [40, 59, 64, 67]; A = [45, 61, 64, 67]; H = [G, G, DD, DD, DD, DD, G, G, G, G, C, C, G, DD, G, G] + [E, E, A, A, DD, DD, G, G, C, C, G, E, A, DD, G, G]; sk = [0, 2, 4, 6, 7, 9, 11]
    for r in range(2):
        o = r * 96
        for b, h in enumerate(H): s.n(3, o + b * 3, 1, h[0] if b % 2 == 0 else h[0] - 5 if h[0] > 40 else h[0] + 7, 92); [s.ch(2, o + b * 3 + q, .4, h[1:], 62, .015) for q in (1, 2)]
        for t, d, p in melodie(s, H, sk, 67, 86, .42, 3): s.n(0 if r == 0 else 1, o + t, d, p, 88); s.n(1 if r == 0 else 0, o + t, d, p - 12 if r else p - (3 if (p - 3) % 12 in sk else 4), 62)
    s.ch(0, 192, 3, [55, 59, 62, 67], 90); s.n(3, 192, 3, 43, 90); return s
# ---- Beisl FM ----
def augustin():
    s = Song(150, 8); s.ins(0, 21, 104, 60, 50); s.ins(1, 40, 86, 90, 60); s.ins(2, 25, 90, 40, 40); s.ins(3, 32, 110, 64, 40)
    a = [(74, 1.5), (76, .5), (74, .5), (72, .5), (71, 1), (67, 1), (67, 1)]; b = [(69, 1), (62, 1), (62, 1), (71, 1), (67, 1), (67, 1)]; c = [(69, 1), (62, 1), (62, 1), (67, 3)]; m = [(74, 1), (71, 1), (71, 1), (72, 1), (69, 1), (69, 1), (71, 1), (67, 1), (67, 1), (69, 1), (66, 1), (62, 1)]; L = a + b + a + c + a + b + a + c; G, DD = [43, 59, 62, 67], [38, 57, 60, 66]; H = [G, G, DD, G, G, G, DD, G] * 2; t = 0
    for v in range(4):
        tr = [0, 0, 5, 0][v]; u = t
        for p, d in (L if v != 2 else m * 2 + a + b + a + c): s.n(0 if v % 2 == 0 else 1, u, d * .92, p + tr, 92); s.n(1 if v % 2 == 0 else 0, u, d * .9, p + tr - (3 if (p - 3) % 12 in (7, 9, 11, 0, 2, 4, 6) else 4), 60 if v else 1); u += d
        for i, h in enumerate(H if v != 2 else [G, DD, G, DD] * 2 + H[:8]): s.n(3, t + i * 3, 1, h[0] + tr, 92); [s.ch(2, t + i * 3 + q, .35, [x + tr for x in h[1:]], 66, .012) for q in (1, 2)]
        t += 48
    s.ch(0, t, 3, [55, 59, 62, 67], 90); return s
def beisl():
    s = Song(96, 31); s.ins(0, 25, 104, 40, 40); s.ins(1, 26, 92, 90, 50); s.ins(2, 33, 108, 64, 20); s.ins(3, 21, 78, 80, 60); s.ins(D, 0, 92, 64, 30); C = [48, 60, 64, 67]; G = [43, 59, 62, 67]; A = [45, 60, 64, 69]; F = [41, 60, 65, 69]; H = [C, C, G, G, A, A, F, G] * 2 + [F, G, C, A, F, G, C, C] + [C, C, G, G, A, A, F, G]
    for b, h in enumerate(H):
        t = b * 4; [s.n(0, t + i * .5, .9, ([h[0]] + h[1:] + h[1:] + [h[2]])[k], 72) for i, k in enumerate([0, 2, 3, 1, 0, 3, 2, 3])]; s.n(2, t, 1.4, h[0] - (12 if h[0] > 45 else 0), 92); s.n(2, t + 2.5, 1.2, h[0] - (12 if h[0] > 45 else 0), 80)
        if b >= 4: [s.n(D, t + q, .2, KICK, 88) for q in (0, 2.5)]; [s.n(D, t + q, .2, SN, 78) for q in (1, 3)]; [s.n(D, t + q * .5, .1, HH, 50 + (q % 2 == 0) * 14) for q in range(8)]
        if b >= 16: s.ch(3, t, 3.8, h[1:], 50)
    for t, d, p in melodie(s, H, [0, 2, 4, 7, 9], 64, 84, .34, 4):
        if t >= 16: s.n(1 if t < 64 or t >= 96 else 3, t, d, p, 88)
    s.ch(0, len(H) * 4, 4, [48, 55, 60, 64, 67], 80, .05); return s
# ---- Lounge 1010 ----
def lounge(bpm, seed, H, sk, lead, bossa):
    s = Song(bpm, seed); s.ins(0, 4 if seed % 2 else 0, 94, 50, 60); s.ins(1, 32, 116, 64, 30); s.ins(2, lead, 98, 80, 70); s.ins(3, 26, 74, 30, 50); s.ins(D, 0, 80, 64, 40); H = H * 4; sw = 0 if bossa else .16
    for b, h in enumerate(H):
        t = b * 4; nx = H[(b + 1) % len(H)][0]
        if bossa: [s.n(1, t + q, d, h[0] + o, 92) for q, d, o in ((0, 1.4, 0), (1.5, .5, 7), (2, 1.4, 7), (3.5, .5, 0))]; [s.ch(3, t + q, .4, h[1:], 60, .01) for q in ((0, 1.5, 3) if b % 2 == 0 else (1, 2.5))]; [s.n(D, t + i * .5, .1, SHK, 46 + (i % 2) * 10) for i in range(8)]; [s.n(D, t + q, .1, RIM, 60) for q in ((0, 1.5, 3) if b % 2 == 0 else (1, 2.5))]; s.n(D, t, .1, KICK, 66); s.n(D, t + 2, .1, KICK, 60)
        else: [s.n(1, t + i, .92, p, 90) for i, p in enumerate([h[0], h[2] - 24 if h[2] - 24 > 33 else h[2] - 12, h[0] + 7, nx + s.r.choice([-1, 1])])]; [s.n(D, t + q, .3, RIDE, v) for q, v in ((0, 66), (1, 74), (1.66, 50), (2, 66), (3, 74), (3.66, 50))]; [s.n(D, t + q, .1, 44, 56) for q in (1, 3)]
        [s.ch(0, t + q + sw, d, h[1:], 58, .008) for q, d in (((.5, .8), (2.5, 1.2)) if b % 2 else ((0, 1.6), (3.5, .4)))]
    for t, d, p in melodie(s, H, sk, 65, 86, .36, 4):
        if 16 <= t < len(H) * 4 - 32 or t >= len(H) * 4 - 16: s.n(2, t + (sw if t % 1 else 0), d, p, 86)
    for t, d, p in melodie(s, H, sk, 67, 91, .55, 4):
        if len(H) * 4 - 32 <= t < len(H) * 4 - 16: s.n(0, t + (sw if t % 1 else 0), d, p, 84)
    s.ch(0, len(H) * 4, 5, H[0][1:] + [H[0][1] + 14], 66, .06); s.n(1, len(H) * 4, 4, H[0][0], 90); return s
II = [[38, 60, 64, 65, 69], [43, 59, 64, 65, 69], [36, 59, 62, 64, 67], [33, 61, 64, 67, 70], [38, 60, 64, 65, 69], [43, 59, 63, 65, 69], [36, 59, 62, 64, 67], [36, 59, 62, 64, 67]]
MO = [[45, 60, 64, 67, 71], [38, 60, 65, 66, 69], [43, 59, 62, 66, 69], [36, 59, 62, 64, 67], [42, 57, 60, 64, 69], [35, 57, 63, 66, 69], [40, 59, 62, 66, 67], [40, 59, 62, 64, 67]]
# ---- Nachtfahrt / Gürtel Beats ----
def nacht(bpm, seed, H, lead):
    s = Song(bpm, seed); s.ins(0, 38, 112, 64, 20); s.ins(1, 89, 86, 64, 90); s.ins(2, 81, 80, 40, 80); s.ins(3, lead, 88, 88, 90); s.ins(D, 25 if False else 24, 112, 64, 20); H = H * 8; n = len(H)
    for b, h in enumerate(H):
        t = b * 4; f = b / n; s.ch(1, t, 3.95, h[1:], 58)
        if b >= 4: [s.n(0, t + i * .5, .4, h[0] + (12 if i % 2 else 0), 96 - (i % 2) * 14, .2) for i in range(8)]; [s.n(D, t + q, .2, KICK, 118, .1) for q in range(4)]
        if b >= 8: [s.n(D, t + q, .2, CLAP, 92, .2) for q in (1, 3)]; [s.n(D, t + q + .5, .15, OH, 66, .2) for q in range(4)]; [s.n(D, t + q * .25, .05, HH, 44, .3) for q in range(16)]
        if b >= 4 and f < .9: [s.n(2, t + i * .25, .22, (h[1:] + [h[1] + 12])[[0, 2, 1, 3, 2, 1, 3, 2][i % 8] % len(h)] + 12, 50 + (i % 4 == 0) * 14, .2) for i in range(16)]
        if b and b % 8 == 0: s.n(D, t, 2, CR, 90)
    for t, d, p in melodie(s, H, [9, 0, 2, 4, 7], 69, 89, .26, 4):
        if t >= 48: s.n(3, t, d, p, 84)
    s.ch(1, n * 4, 6, H[0][1:], 60); s.n(0, n * 4, 4, H[0][0], 90); return s
def beats(bpm, seed, H, key, lead):
    s = Song(bpm, seed); s.ins(0, 4, 98, 50, 60); s.ins(1, 39, 118, 64, 10); s.ins(2, lead, 82, 86, 70); s.ins(3, 48, 60, 64, 80); s.ins(D, 25, 118, 64, 20); H = H * 6; sw = .08
    for b, h in enumerate(H):
        t = b * 4; [s.n(0, t + q, d, p, 66) for q, d in ((0, 1.6), (2.5, 1.2)) for p in h[1:]]; s.n(0, t + 1.75, .3, h[-1] + 12, 54)
        if b >= 2: [s.n(1, t + q, d, h[0] + o, 100) for q, d, o in ((0, .9, 0), (1.5, .4, 0), (2.5, .9, 0), (3.5, .4, 7 if b % 2 else 3))]; [s.n(D, t + q, .2, KICK, 116) for q in ((0, 1.5, 2.5) if b % 2 == 0 else (0, .75, 2.5, 3.75))]; [s.n(D, t + q, .2, SN, 100) for q in (1, 3)]; [s.n(D, t + q * .5 + (sw if q % 2 else 0), .1, HH, 60 + (q % 2 == 0) * 14) for q in range(8)]; s.n(D, t + 3.75 + sw / 2, .1, HH, 48) if b % 2 else 0
        if b >= 8: s.ch(3, t, 3.9, h[1:3], 46)
    for t, d, p in melodie(s, H, key, 67, 86, .24, 4):
        if t >= 32 and (t // 32) % 2: s.n(2, t, d, p, 80)
    s.ch(0, len(H) * 4, 4, H[0][1:], 66, .04); return s
AM = [[33, 57, 60, 64, 67], [29, 57, 60, 65], [36, 55, 60, 64], [31, 55, 59, 62]]; DM = [[38, 57, 62, 65], [34, 58, 62, 65], [29, 57, 60, 65], [36, 55, 60, 64]]
def strasse(art):
    if art == 'akkordeon':
        s = augustin(); s.ev = [e for e in s.ev if e[2][0] & 15 == 0 or e[2][0] & 15 == 2]; s.ins(2, 21, 74, 64, 40); return s
    if art == 'geige': s = Song(100, 44); s.ins(0, 40, 118, 64, 70); H = [[57, 57, 60, 64], [55, 55, 59, 62], [53, 57, 60, 65], [52, 56, 59, 64]] * 5; [s.n(0, t, d, p, 88) for t, d, p in melodie(s, H, [9, 11, 0, 2, 4, 5, 8], 67, 90, .5, 4)]; [s.n(0, b * 4, 3.6, h[1], 46) for b, h in enumerate(H)]; return s
    s = Song(88, 47); s.ins(0, 24, 120, 64, 50); H = [[45, 57, 60, 64], [43, 55, 59, 62], [41, 57, 60, 65], [40, 56, 59, 64]] * 5
    for b, h in enumerate(H): [s.n(0, b * 4 + i * .5, 1.4, (h + [h[2]] * 2)[k], 70 + (i == 0) * 14) for i, k in enumerate([0, 1, 2, 3, 2, 3, 1, 2])]
    [s.n(0, t, d, p, 94) for t, d, p in melodie(s, H, [9, 11, 0, 2, 4, 5, 8], 69, 86, .28, 4)]; return s
S = dict(walzer0=donau, walzer1=prater, walzer2=elise, walzer3=freude, beisl0=augustin, beisl1=beisl, lounge0=lambda: lounge(132, 11, II, [0, 2, 4, 5, 7, 9, 11], 66, 0), lounge1=lambda: lounge(124, 14, MO, [7, 9, 11, 0, 2, 4, 6], 73, 1), lounge2=lambda: lounge(108, 17, [h[:] for h in MO[2:] + MO[:2]], [7, 9, 11, 0, 2, 4, 6], 11, 0), nacht0=lambda: nacht(118, 23, AM, 80), nacht1=lambda: nacht(124, 26, DM, 87), beats0=lambda: beats(88, 33, [[33, 57, 60, 64, 67], [38, 57, 60, 65, 69], [40, 56, 59, 62, 64], [33, 57, 60, 64, 67]], [9, 0, 2, 4, 7], 11), beats1=lambda: beats(78, 36, [[36, 58, 60, 63, 67], [32, 56, 60, 63, 67], [29, 56, 60, 63, 65], [31, 55, 59, 62, 65]], [0, 3, 5, 7, 10], 73), akkordeon=lambda: strasse('akkordeon'), geige=lambda: strasse('geige'), gitarre=lambda: strasse('gitarre'))
def mach(k):
    m, w, o = f'{Z}/{k}.mid', f'{Z}/{k}.wav', f'{Z}/{k}.mp3'; S[k]().write(m); subprocess.run(['fluidsynth', '-ni', '-g', '.55', '-r', '44100', '-F', w, SF, m], check=True, capture_output=True); solo = k in ('geige', 'gitarre', 'akkordeon')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'silenceremove=stop_periods=-1:stop_duration=1.2:stop_threshold=-60dB,loudnorm=I=-17:TP=-1.5:LRA=9,afade=t=in:d=0.05', '-ar', '32000' if solo else '44100', '-ac', '1' if solo else '2', '-b:a', '40k' if solo else '72k', o], check=True); os.remove(w); os.remove(m)
    d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', o], capture_output=True, text=True).stdout.strip(); print(k, d[:5], os.path.getsize(o) // 1000, 'kB', flush=True)
if __name__ == '__main__':
    Z = sys.argv[1]; os.makedirs(Z, exist_ok=True)
    with ThreadPoolExecutor(3) as ex: list(ex.map(mach, sys.argv[2:] or S))
