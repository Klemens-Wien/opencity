"""Skigebiet aus den echten Kartendaten: public/<ziel>/ski.json mit Liften (Stützen, Seilhöhe, Sitze, Fahrzeit) und Pisten (Name, Nummer, Schwierigkeit, Verlauf bergab).
Aufruf: GEO=... ZIEL=engadin python tools/geo/ski.py"""
from common import *
import json, collections
from shapely.ops import linemerge
OUT = f'public/{ZIEL}/ski.json'; BOX = shapely.box(CX0*CH+30, CZ0*CH+30, CX1*CH-30, CZ1*CH-30)
inf = load('infrastructure'); lu = load('land_use'); seg = load('segment'); tag = lambda x: dict(x['source_tags'] or []); nam = lambda x: (x['names'] or {}).get('primary') or ''
ART = dict(chair_lift='sessel', gondola='gondel', cable_car='bahn', magic_carpet='band'); ART.update({'t-bar': 'buegel', 'platter': 'teller', 'rope_tow': 'seil'})
TEMPO = dict(sessel=4.6, gondel=5.5, bahn=9, buegel=2.9, teller=2.6, seil=1.6, band=.8, zug=8)
py = [x['g'] for x in inf if x['class'] == 'pylon' and x['g'].geom_type == 'Point']
h1 = lambda x, z: float(dem(x, z)[0])
L = []; gesehen = set()
def lift(n, k, g, sitze, min_, ref=''):
    if g.geom_type != 'LineString' or not BOX.contains(g): return
    a, b = g.coords[0], g.coords[-1]
    if h1(*b) < h1(*a): g = g.reverse()
    N = g.length; st = sorted({round(float(g.project(p)), 1) for p in py if g.distance(p) < 9}); st = [s for s in st if 12 < s < N-12]; sel = []
    for s in st:
        if not sel or s-sel[-1] > 14: sel.append(s)
    # Fehlen Stützen in der Karte, stehen sie alle 110 m
    if k in ('sessel', 'gondel', 'buegel', 'teller') and len(sel) < N/260: sel = [round(float(s), 1) for s in np.linspace(0, N, max(3, int(N/(110 if k != 'gondel' else 150))+1))[1:-1]]
    L.append(dict(n=n, k=k, ref=ref, sitze=sitze, v=round(N/(min_*60), 2) if min_ else TEMPO[k], p=[[round(x, 1), round(z, 1)] for x, z in g.coords], st=sel, l=round(N), h0=round(h1(*g.coords[0])-OFF), h1=round(h1(*g.coords[-1])-OFF)))
for x in inf:
    k = ART.get(x['class']) if x['subtype'] == 'aerialway' else None
    if not k: continue
    t = tag(x); d = t.get('aerialway:duration') or ''; m = (float(d.split(':')[0])+float(d.split(':')[1])/60 if ':' in d else float(d)) if d else None
    occ = t.get('aerialway:occupancy') or (t.get('aerialway:capacity') if len(t.get('aerialway:capacity') or '') == 1 else None); lift(nam(x), k, x['g'], int(occ or dict(sessel=4, gondel=6, bahn=100).get(k, 1)), m, t.get('ref') or '')
# Standseilbahnen: Teilstücke zu ganzen Strecken verbinden
fu = collections.defaultdict(list)
for s in seg:
    if s['class'] == 'funicular': n = nam(s); fu['Chantarella' if 'Moritz' in n else 'Corviglia' if 'Corviglia' in n else 'rest'].append(s['g'])
def verbinde(G):
    """Längste durchgehende Strecke durch ein Liniennetz"""
    import networkx as nx
    g = nx.Graph(); K = lambda p: (round(p[0]), round(p[1]))
    for l in G:
        c = l.coords
        for p, q in zip(c, c[1:]):
            if K(p) != K(q): g.add_edge(K(p), K(q), w=math.dist(p, q))
    c = max(nx.connected_components(g), key=len); u = next(iter(c)); D = nx.single_source_dijkstra_path_length(g, u, weight='w'); a = max(D, key=D.get); D = nx.single_source_dijkstra_path_length(g, a, weight='w'); b = max(D, key=D.get); return shapely.LineString(nx.dijkstra_path(g, a, b, weight='w'))
for k, n in (('Chantarella', 'Standseilbahn St. Moritz–Chantarella'), ('Corviglia', 'Standseilbahn Chantarella–Corviglia')):
    if fu[k]: lift(n, 'zug', verbinde(fu[k]), 120, None)
mm = [g for g in fu['rest'] if g.centroid.x > 3000]
if mm: lift('Standseilbahn Muottas Muragl', 'zug', verbinde(mm), 60, None)
# ---------- Pisten
GR = dict(novice=0, easy=0, intermediate=1, advanced=2, expert=3, freeride=3); BR = [36, 30, 25, 26]
G = collections.defaultdict(list)
for x in lu:
    if x['class'] != 'downhill' or x['g'].geom_type != 'LineString': continue
    t = tag(x); g = x['g'].intersection(BOX)
    if g.is_empty: continue
    G[(nam(x), GR.get(t.get('piste:difficulty'), 1))].append((g, (t.get('ref') or t.get('piste:ref') or '').split(',')[0].split(';')[0]))
P = []
for (n, gr), V in G.items():
    m = linemerge([g for v, _ in V for g in (v.geoms if hasattr(v, 'geoms') else [v])]); nr = next((r for _, r in V if r), '')
    for g in (m.geoms if hasattr(m, 'geoms') else [m]):
        if g.length < 12: continue
        a, b = g.coords[0], g.coords[-1]
        if h1(*a) < h1(*b): g = g.reverse()
        g = g.simplify(1.2); N = g.length; s = np.linspace(0, N, max(2, int(N/10)+1)); q = np.array([g.interpolate(v).coords[0] for v in s]); h = dem(q[:, 0], q[:, 1]); st = -np.gradient(h, s) if len(s) > 2 else np.array([0.])
        P.append(dict(n=n, nr=nr, g=gr, b=BR[gr] if n else BR[gr]*.7, l=round(N), h0=round(float(h[0])-OFF), h1=round(float(h[-1])-OFF), steil=round(float(np.percentile(st, 92))*100), p=[[round(x, 1), round(z, 1)] for x, z in shapely.segmentize(g, 40).coords]))
# Streif und Ganslernhang sind in der Karte in Stücke geteilt: hier als ganze Rennstrecken, Lücken über die Familienabfahrt geschlossen
if ZIEL == 'kitz':
    def stueck(n, l): return min((p for p in P if p['n'].startswith(n)), key=lambda p: abs(p['l']-l))['p']
    def teil(Q, a, b):
        g = shapely.LineString(Q); return [list(c) for c in shapely.ops.substring(g, g.project(shapely.Point(a)), g.project(shapely.Point(b))).coords]
    R = 'Streif-Rennstrecke'; fam = stueck('Streif Familien', 2745); unten = stueck(R, 508)
    for n, gr, T in (('Streif', 3, [stueck(R, 313), stueck(R, 515), teil(fam, (-1660, 1718), (-1652, 1394)), stueck(R, 360), stueck(R, 159), teil(fam, (-1440, 900), (-1004, 770)), stueck(R, 450), unten]), ('Ganslernhang', 2, [stueck('Ganslern', 195), stueck('Streif Familien', 270), unten])):
        g = shapely.LineString([c for t in T for c in t]).simplify(4); N = g.length; s = np.linspace(0, N, int(N/10)+1); q = np.array([g.interpolate(v).coords[0] for v in s]); h = dem(q[:, 0], q[:, 1]); st = -np.gradient(h, s)
        if n == 'Ganslernhang': P = [p for p in P if p['n'] != n]
        else: P = [p for p in P if not p['n'].startswith(R)]
        P.append(dict(n=n, nr='', g=gr, b=30, l=round(N), h0=round(float(h[0])-OFF), h1=round(float(h[-1])-OFF), steil=round(float(np.percentile(st, 92))*100), p=[[round(x, 1), round(z, 1)] for x, z in shapely.segmentize(g, 40).coords])); print(n, round(N), 'm')
P.sort(key=lambda p: -p['l'])
json.dump(dict(lifte=L, pisten=P), open(OUT, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(L), 'Lifte', len(P), 'Pisten', round(sum(p['l'] for p in P)/1000, 1), 'km', os.path.getsize(OUT))
for l in L: print(l['n'] or '-', l['k'], l['l'], l['h0'], l['h1'], 'v', l['v'], 'Stützen', len(l['st']))
