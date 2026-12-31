"""Spricht die gesammelten Sätze mit den freien Piper-Stimmen Thorsten und Kerstin (Aufnahmen CC0) und packt sie in eine Datei.
Aufruf: python sprecher.py <saetze.json> <Stimmenordner> <Zwischenordner> <stimmen.bin>"""
import json, os, re, struct, subprocess, sys, wave, io
from concurrent.futures import ProcessPoolExecutor
SJ, VO, ZW, ZI = sys.argv[1:5]; AUS = {'m': 'thorsten-low/de-thorsten-low.onnx', 'f': 'kerstin-low/de-kerstin-low.onnx'}
def norm(t):
    for a, b in ((r'\bU([1-6])\b', lambda m: 'U ' + ['', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs'][int(m[1])]), (r'€', ' Euro'), (r'(\d)\.(\d{3})', r'\1\2'), (r'S’', 'Sie'), (r'\bgell\b', 'gell'), (r'…', '.'), (r'\bDr\.', 'Doktor')): t = re.sub(a, b, t)
    return t if t[-1:] in '.!?:' else t + '.'
def kurz(P):
    # Die Lautschrift liefert „ç“ zerlegt; das Modell kennt nur das ganze Zeichen
    o = []
    for q in P:
        if q == '\u0327' and o and o[-1] == 'c': o[-1] = 'ç'
        else: o.append(q)
    return o
def teil(L):
    from piper import PiperVoice, SynthesisConfig; import numpy as np
    V = {}
    for k, g, t in L:
        z = f'{ZW}/{k}.mp3'
        if os.path.exists(z): continue
        v = V.get(g) or V.setdefault(g, PiperVoice.load(f'{VO}/{AUS[g]}')); c_ = SynthesisConfig(length_scale=1.02 if g == 'm' else 1.0, noise_scale=.6, noise_w_scale=.75); a = np.concatenate([v.phoneme_ids_to_audio(v.phonemes_to_ids(kurz(p)), c_).astype(np.float32).ravel() for p in v.phonemize(norm(t))])
        e = np.flatnonzero(np.abs(a) > .012); a = a[max(0, e[0] - 400):e[-1] + 1100] if len(e) else a[:800]; a = a / max(.05, np.abs(a).max()) * .82; r = np.sqrt((a * a).mean()); a = np.tanh(a * min(2.2, .15 / max(r, .01))) * .9; n = min(300, len(a) // 4); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(v.config.sample_rate), '-ac', '1', '-i', '-', '-b:a', '24k', '-write_xing', '0', '-id3v2_version', '0', z], input=(a * 32767).astype('<i2').tobytes(), check=True)
if __name__ == '__main__':
    os.makedirs(ZW, exist_ok=True); L = json.load(open(SJ)); off = [q for q in L if not os.path.exists(f'{ZW}/{q[0]}.mp3')]; N = 3
    if off:
        with ProcessPoolExecutor(N) as ex: list(ex.map(teil, [off[i::N * 8] for i in range(N * 8)]))
    I, B = {}, bytearray()
    for k, _, _ in L: b = open(f'{ZW}/{k}.mp3', 'rb').read(); I[k] = [len(B), len(b)]; B += b
    j = json.dumps(I, separators=(',', ':')).encode(); open(ZI, 'wb').write(struct.pack('<I', len(j)) + j + B); print(len(L), 'Sätze', (len(j) + len(B)) // 1000, 'kB')
