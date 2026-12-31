"""Offene Daten der Stadt Wien (data.wien.gv.at, CC BY 4.0) auf die Häuser übertragen: Bauzeit, Haustyp, vermessene Traufenhöhe, Geschoße, Dachfarbe.
OGD=<Ordner> mit GEBAEUDETYPOGD/, GEBAEUDEINFOOGD/, FMZKBKMOGD/ (GeoJSON-Kacheln) und luft/ (Orthofoto basemap.at, Zoom 17)."""
from common import *
import glob, json, re, colorsys, multiprocessing as mp
from shapely import STRtree
OGD = os.environ.get('OGD', '')
def lade(typ, felder):
    G, P, ids = [], [], set()
    for p in sorted(glob.glob(f'{OGD}/{typ}/*.json')):
        F = [f for f in json.load(open(p))['features'] if f['geometry'] and f['id'] not in ids]; ids.update(f['id'] for f in F)
        if F: G.append(shapely.from_geojson([json.dumps(f['geometry']) for f in F])); P += [[f['properties'].get(k) for k in felder] for f in F]
    g = shapely.transform(np.concatenate(G), proj); return shapely.make_valid(g), P
JAHR = {'Vor 1683':1650,'1683-1740':1715,'1741-1780':1765,'vor 1848':1800,'1781-1848':1820,'1849-1859':1855,'1860-1883':1874,'1848 -1918':1892,'1884-1918':1902,'1919-1945':1930,'1919 - 1945':1930,'nach 1945':1965,'1946-1976':1962,'Nach 1976':1990}
def zerlegen(out):
    """Häuser, deren Trakte laut Baukörpermodell deutlich verschieden hoch sind, in diese Trakte teilen; sonst nur die Höhe merken."""
    g, P = lade('FMZKBKMOGD', ['LAYER', 'O_KOTE', 'HOEHE_DGM', 'T_KOTE', 'U_KOTE']); k = np.array([p[0] == 'Gebäude' and p[1] is not None and (p[4] is None or p[4] - p[2] < 2.5) for p in P]); g = g[k]
    h = np.array([p[1] - min(p[2], p[3]) for p, q in zip(P, k) if q]); print('Baukörper', len(g), flush=True); T = STRtree(g); G = np.array([o['g'] for o in out], object)
    a, b = T.query(G, predicate='intersects'); S = shapely.intersection(G[a], g[b]); A = shapely.area(S); m = A > 2; a, b, S, A = a[m], b[m], S[m], A[m]; st = np.searchsorted(a, np.arange(len(out) + 1)); neu = []; n = 0; z = 0
    for i, o in enumerate(out):
        s = slice(st[i], st[i + 1]); w = A[s]; H = h[b[s]]; ar = o['g'].area
        if not len(w) or w.sum() < .45 * ar or o['part']: neu.append(o); continue
        n += 1; q = np.argsort(H); c = np.cumsum(w[q]); o['ha'] = float(H[q][np.searchsorted(c, c[-1] * .5)])
        if ar > 260 and H.max() - H.min() > 5 and o['mn'] < 1:       # bis zu drei Höhenstufen
            K = [[q[0]]]
            for x in q[1:]:
                if H[x] - np.average(H[K[-1]], weights=w[K[-1]]) > 3.4: K.append([x])
                else: K[-1].append(x)
            K = [k for k in K if w[k].sum() > max(70, .07 * ar)]
            if 1 < len(K) <= 5:
                rest = o['g']; T_ = []
                for k in sorted(K, key=lambda k: -np.average(H[k], weights=w[k])):
                    u = shapely.make_valid(shapely.union_all(S[s][k]).buffer(.35, join_style='mitre').buffer(-.35, join_style='mitre')); u = shapely.intersection(u, rest); rest = shapely.difference(rest, u); T_.append([u, float(np.average(H[k], weights=w[k]))])
                T_[-1][0] = shapely.union_all([T_[-1][0], rest.buffer(.01)]); L = [(shapely.geometry.polygon.orient(r, 1.), hh) for u, hh in T_ for r in polys(shapely.make_valid(u).simplify(.25)) if r.area > 14]
                if 1 < len(L) <= 9 and sum(r.area for r, _ in L) > .93 * ar:
                    z += 1; neu += [{**o, 'g': r, 'ha': hh, 'trakt': j} for j, (r, hh) in enumerate(L)]; continue
        neu.append(o)
    print('Höhen vermessen', n, 'in Trakte geteilt', z, '->', len(neu), flush=True); return neu
def steckbrief(out):
    """Bauzeit (Jahr), Haustyp, Geschoße je Haus; Liste aller Adressen für den Stadtführer im Spiel"""
    G = np.array([o['g'] for o in out], object); T = STRtree(G)
    g, P = lade('GEBAEUDETYPOGD', ['OBJ_STR_TXT', 'OBJ_STR2_TXT', 'BAUTYP_TXT']); a, b = T.query(g, predicate='intersects'); A = shapely.area(shapely.intersection(g[a], G[b])); best = {}
    for x, y, w in zip(a, b, A):
        p = P[x]; j = JAHR.get(p[0]) or JAHR.get(p[1]); t = p[2] or ''; t = '' if 'Keine' in t else t.split('.-')[0]
        if (j or t) and w > max(3, .12 * out[y]['g'].area) and w > best.get(y, (0,))[0]: best[y] = (w, j, t)
    for y, (w, j, t) in best.items(): out[y]['jahr'] = j; out[y]['typ'] = t
    g, P = lade('GEBAEUDEINFOOGD', ['BAUJAHR', 'L_BAUJ', 'GESCH_ANZ', 'ARCHITEKT', 'HA_NAME', 'STRNAML', 'VONN', 'VONA', 'ORIG_FASS', 'L_BAUTYP']); a, d = T.query_nearest(g, max_distance=9, return_distance=True, all_matches=False); H = []; seen = {}
    for x, y in a.T:
        o = out[y]; q = P[x]; j = q[0] if q[0] and 1100 < q[0] < 2026 else None; f = q[2] if q[2] and 0 < q[2] < 60 else None
        if j: o['jahr'] = j; o['genau'] = True
        elif not o.get('jahr') and JAHR.get(q[1]): o['jahr'] = JAHR[q[1]]
        if f: seen.setdefault(y, []).append(f)
        if q[8] == -1: o['fassade'] = True
        if q[9] and 'Keine' not in q[9] and not o.get('typ'): o['typ'] = q[9].split('.-')[0]
        c = shapely.centroid(g[x]); H.append([round(c.x), round(c.y), j or (q[1] if q[1] in JAHR else ''), f or 0, (q[4] or '').strip()[:60], (q[3] or '').strip()[:70], (q[5] or '').strip(), f"{q[6] or ''}{(q[7] or '').lower()}"])
    for y, f in seen.items(): out[y]['ga'] = max(set(f), key=f.count)
    print('Bauzeit', sum(bool(o.get('jahr')) for o in out), 'Typ', sum(bool(o.get('typ')) for o in out), 'Geschoße', len(seen), 'Adressen', len(H), flush=True); return H
# ---------- Dachfarben aus dem Orthofoto ----------
Z = 17; N2 = 2 ** Z * 256
def pix(x, z):
    lon = LON0 + x / KX; la = np.radians(LAT0 - z / KY); return (lon + 180) / 360 * N2, (1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * N2
def _farbe(L):
    from PIL import Image, ImageDraw
    cache = {}; res = []
    def kachel(t):
        if t not in cache:
            if len(cache) > 60: cache.pop(next(iter(cache)))
            try: cache[t] = np.asarray(Image.open(f'{OGD}/luft/{t[0]}_{t[1]}.jpg').convert('RGB'))
            except Exception: cache[t] = None
        return cache[t]
    for i, c in L:
        x, y = pix(c[:, 0], c[:, 1]); x0, y0 = int(x.min()) - 1, int(y.min()) - 1; w, h = min(400, int(x.max()) - x0 + 2), min(400, int(y.max()) - y0 + 2); im = np.zeros((h, w, 3), np.uint8); ok = True
        for tx in range(x0 // 256, (x0 + w - 1) // 256 + 1):
            for ty in range(y0 // 256, (y0 + h - 1) // 256 + 1):
                k = kachel((tx, ty))
                if k is None: ok = False; continue
                a, b = max(x0, tx * 256), min(x0 + w, tx * 256 + 256); c0, d = max(y0, ty * 256), min(y0 + h, ty * 256 + 256); im[c0 - y0:d - y0, a - x0:b - x0] = k[c0 - ty * 256:d - ty * 256, a - tx * 256:b - tx * 256]
        if not ok: continue
        m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon(list(zip(x - x0 - .5, y - y0 - .5)), fill=1); q = im[np.asarray(m) > 0].astype(float)
        if len(q) < 4: continue
        l = q.mean(1); q = q[l >= np.percentile(l, 40)]; r = np.median(q, 0); res.append((i, r, float((q.max(1) - q.min(1)).mean())))
    return res
def dachton(c):
    """Luftbildfarbe -> Materialfarbe. Geeicht am Asphalt der Straßen (Median 125/130/122) und an den Schatten: Dunst abziehen, Farbstich ausgleichen."""
    R, G, B = np.clip((np.asarray(c, float) - [30, 38, 38]) * [.926, .957, 1.05] + 12, 8, 235) / 255; h, s, v = colorsys.rgb_to_hsv(R, G, B)
    s = s * .7 if .2 < h < .47 and s > .12 else s * 1.15          # Baumkronen über dem Dach nicht als grünes Dach lesen
    return [int(255 * q) for q in colorsys.hsv_to_rgb(h, min(.62, s), v)]
def dachfarben(out):
    L = []
    for i, o in enumerate(out):
        g = o['g']; e = g.buffer(-1.1 if g.area > 60 else -.5); e = max(polys(e), key=lambda p: p.area, default=g); x, z = e.centroid.x, e.centroid.y; L.append((int(x // 400), int(z // 400), i, np.asarray(e.exterior.coords)))
    L.sort(key=lambda t: t[:3]); L = [t[2:] for t in L]; n = 0
    with mp.get_context('fork').Pool(4) as p:
        for r in p.imap_unordered(_farbe, [L[k:k + 1500] for k in range(0, len(L), 1500)]):
            for i, c, _ in r:
                out[i]['luft'] = dachton(c); n += 1
    print('Dachfarben', n, 'von', len(out), flush=True)
