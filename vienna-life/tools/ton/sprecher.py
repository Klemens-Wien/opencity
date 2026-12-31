"""Spricht die gesammelten Sätze mit dem freien Sprachmodell Supertonic 3 (über sherpa-onnx) und packt sie in eine Datei.
Aufruf: python sprecher.py <saetze.json> <Modellordner> <Zwischenordner> <stimmen.bin> [Whisper-Ordner]
Mit Whisper-Ordner wird jeder Satz gegengehört; was undeutlich ist, wird neu gesprochen."""
import json, os, re, struct, subprocess, sys, time, difflib
from concurrent.futures import ProcessPoolExecutor
SJ, VO, ZW, ZI = sys.argv[1:5]; OHR = sys.argv[5] if len(sys.argv) > 5 else ''
# Frauen: helle, lebendige Stimme; Ansagen: ruhigere Frauenstimme; Männer: warme tiefe Stimme
AUS = {'f': 1, 'a': 0, 'm': 6}
ROEM = {'I': 'Erste', 'II': 'Zweite', 'III': 'Dritte', 'IV': 'Vierte', 'V': 'Fünfte', 'VI': 'Sechste', 'VII': 'Siebte'}
def norm(t):
    t = re.sub(r'\b(Karl|Joseph|Leopold|Franz|Rudolf|Ferdinand|Maximilian|Napoleon) (I{1,3}|IV|VI{0,2})\b\.?', lambda m: m[1] + ' der ' + ROEM[m[2]], t)
    for a, b in ((r'\bU([1-6])\b', lambda m: 'U ' + ['', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs'][int(m[1])]), (r'€', ' Euro'), (r'(\d)\.(\d{3})', r'\1\2'), (r'S’', 'Sie'), (r'…', '.'), (r'\bDr\.', 'Doktor'), (r'\s–\s', ', ')): t = re.sub(a, b, t)
    return t if t[-1:] in '.!?:' else t + '.'
def modell(th=1):
    import sherpa_onnx as so
    D = VO.rstrip('/') + '/'; q = so.OfflineTtsSupertonicModelConfig(D + 'duration_predictor.int8.onnx', D + 'text_encoder.int8.onnx', D + 'vector_estimator.int8.onnx', D + 'vocoder.int8.onnx', D + 'tts.json', D + 'unicode_indexer.bin', D + 'voice.bin')
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=q, num_threads=th)))
def ohr(th=1):
    import sherpa_onnx as so
    W = OHR.rstrip('/') + '/small-'; return so.OfflineRecognizer.from_whisper(encoder=W + 'encoder.int8.onnx', decoder=W + 'decoder.int8.onnx', tokens=W + 'tokens.txt', language='de', num_threads=th)
glatt = lambda t: re.sub(r'[^a-zäöüß]', '', t.lower())
def teil(L):
    import numpy as np, sherpa_onnx as so
    v = modell(); r = ohr() if OHR else None; schlecht = []
    for k, g, t in L:
        z = f'{ZW}/{k}.mp3'
        if os.path.exists(z): continue
        best = (-1, None); txt = norm(t)
        for n, (st, sp) in enumerate(((8, .74), (12, .68), (14, .72), (16, .64))):
            c = so.GenerationConfig(); c.sid = AUS[g]; c.num_steps = st; c.speed = 1.04 if g == 'a' else sp; c.extra = {'lang': 'de'}; w = v.generate(txt, c); a = np.array(w.samples, 'f4'); sr = w.sample_rate
            if r is None: best = (1, a); break
            q = r.create_stream(); q.accept_waveform(sr, np.concatenate([np.zeros(sr // 4, 'f4'), a, np.zeros(sr // 2, 'f4')])); r.decode_stream(q); m = difflib.SequenceMatcher(None, glatt(txt), glatt(q.result.text)).ratio()
            e = np.flatnonzero(np.abs(a) > .012); hast = len(txt) > 14 and len(e) and len(txt) * sr / (e[-1] - e[0] + 1) > 20; m -= .1 * bool(hast)  # gehetzt klingt nicht nach Mensch
            if m > best[0]: best = (m, a)
            if m > .86 and not hast or re.search(r'\d', txt) and m > .7 or len(txt) < 14 and n or n == 2 and m > .84: break
        m, a = best
        if m < .75: schlecht.append((round(m, 2), t))
        e = np.flatnonzero(np.abs(a) > .012); a = a[max(0, e[0] - 900):e[-1] + 2600] if len(e) else a[:800]; a = a / max(.05, np.abs(a).max()) * .82; p = np.sqrt((a * a).mean()); a = np.tanh(a * min(2.2, .15 / max(p, .01))) * .9; n = min(700, len(a) // 4); a[:n] *= np.linspace(0, 1, n); a[-n:] *= np.linspace(1, 0, n)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', z + '.neu'], input=(a * 32767).astype('<i2').tobytes(), check=True); os.replace(z + '.neu', z)
    return schlecht
if __name__ == '__main__':
    os.makedirs(ZW, exist_ok=True); L = json.load(open(SJ)); off = [q for q in L if not os.path.exists(f'{ZW}/{q[0]}.mp3')]; N = int(os.environ.get('KERNE', 3)); t0 = time.time()
    if off:
        K = max(1, min(len(off), N * 12))
        with ProcessPoolExecutor(N) as ex:
            for i, s in enumerate(ex.map(teil, [off[i::K] for i in range(K)])): print(f'{i + 1}/{K} {time.time() - t0:.0f}s', *s, flush=True)
    I, B = {}, bytearray()
    for k, _, _ in L: b = open(f'{ZW}/{k}.mp3', 'rb').read(); I[k] = [len(B), len(b)]; B += b
    j = json.dumps(I, separators=(',', ':')).encode(); open(ZI, 'wb').write(struct.pack('<I', len(j)) + j + B); print(len(L), 'Sätze', (len(j) + len(B)) // 1000, 'kB')
