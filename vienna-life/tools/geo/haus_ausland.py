"""Stadtführer und Häusermarkt im Ausland: Gebäude mit Straße, Geschoßen, Grundfläche und Namen.
Aufruf: GEO=<Ordner mit buildings.pkl und roads.json> python haus_ausland.py <ziel> <Ausgabeordner> <Auswahl.json>"""
import pickle, json, gzip, re, sys, random
import numpy as np
from scipy.spatial import cKDTree
import os
Z, OUT, WAHL = sys.argv[1:4]; GEO = os.environ['GEO']
B, _ = pickle.load(open(f'{GEO}/buildings.pkl', 'rb')); R = json.load(open(f'{GEO}/roads.json')); N = R['names']
NEIN = re.compile(r'kirche|church|église|eglise|chapel|chiesa|mosque|masjid|cath|school|schul|école|ecole|spital|hospital|hôpital|hopital|police|polizei|palais|palace|casino|burj al|burj khalifa|museum|musée|mall|station|bahnhof|gare|airport|terminal|stade|stadium|arena|embassy|consul|ministry|government|parking|garage|tower of|frame|metro|pompier|feuer|ambass|mairie|gemeinde|library|univers|college|zoo|aquarium|opera|theat|théât|souk|fort|hotel|hôtel|marriott|hilton|hyatt|sheraton|ritz|accor|ibis|novotel|radisson|rotana|kempinski|bank|emaar|klinik|clinic|clinique|ovaverva|werkstatt|rathaus|\bbus\b|fairmont|vida|address|cum[uü]nela|jugend|herberge|hostel|temple|dioc|aloft|anantara|rixos|doubletree|intercontinental|restaurant|programme immo|petrol|millennium', re.I)
LATIN = re.compile(r"^[A-Za-zÀ-ÿ0-9 .,'’\-/()&]+$")
P, K = [], []
for e in R['edges']:
    L = e[6]; name = N[e[5]]
    if e[2] == 9 or not name or not LATIN.match(name) or re.search('residence|fairmont|^vida|tram|metro|parking|entrance|tunnel|interchange|exit|bridge|trail', name, re.I): continue
    q = np.array(L, float).reshape(-1, 2)
    for a, b in zip(q[:-1], q[1:]):
        m = max(1, int(np.hypot(*(b - a)) // 12))
        for t in range(m): P.append(a + (b - a) * t / m); K.append(name)
VT = VN = None
if Z in ('tokio', 'hongkong', 'singapur'):   # viele Gassen ohne Namen: dort gilt der Name des Viertels als Adresse, wie in Japan üblich
    os.environ.setdefault('ZIEL', Z); sys.path.insert(0, os.path.dirname(__file__)); from common import load
    V = [(v['g'].representative_point(), (v['names'] or {}).get('primary') or '') for v in load('division', ['id', 'names', 'subtype', 'geometry']) if v['subtype'] in ('neighborhood', 'microhood', 'macrohood', 'locality')]; V = [(p, n) for p, n in V if len(n) > 2 and LATIN.match(n)]
    VT = cKDTree([(p.x, p.y) for p, _ in V]); VN = [n for _, n in V]; print('Viertel', len(VN), VN[:12])
T = cKDTree(np.array(P)); H = []; seen = set()
for b in B:
    if b['part'] or b['mn'] > 1: continue
    g = b['g']; A = g.area; F = int(b['F'] or 1)
    if A < 70 or b['H'] < 3 or b['cls'] in ('garage', 'garages', 'shed', 'hangar', 'greenhouse', 'church', 'mosque', 'school', 'hospital', 'parking', 'train_station', 'stadium', 'roof', 'carport', 'service', 'hut', 'grandstand', 'chapel', 'cathedral', 'farm_auxiliary', 'industrial', 'warehouse'): continue
    nm = b['name'] or ''
    if NEIN.search(nm): continue
    if not LATIN.match(nm) or len(nm) < 4: nm = ''
    c = g.representative_point(); d, i = T.query((c.x, c.y)); r = max(0, d - A ** .5 / 2)
    if VT and (r > 40 or NEIN.search(K[i])):
        d2, k = VT.query((c.x, c.y))
        if d2 < 1500: H.append([round(c.x, 1), round(c.y, 1), '', min(F, 90), nm, '', VN[k], '', int(min(A, 6000))])
        continue
    if r > 40 or NEIN.search(K[i]) or len(K[i]) < 3 or re.search('tower$|access|rashid al maktoum city', K[i], re.I): continue
    H.append([round(c.x, 1), round(c.y, 1), '', min(F, 90), nm, '', K[i], '', int(min(A, 6000))])
MAX = 14000
if len(H) > MAX: random.seed(5); H = [h for h in H if h[4]] + random.sample([h for h in H if not h[4]], MAX - sum(1 for h in H if h[4]))
S = sorted({h[6] for h in H}); I = {s: i for i, s in enumerate(S)}
raw = json.dumps(dict(s=S, h=[h[:6] + [I[h[6]]] + h[7:] for h in H]), ensure_ascii=False, separators=(',', ':')).encode(); z = gzip.compress(raw, 9); open(f'{OUT}/haus.bin', 'wb').write(z)
# Auswahl für den Fernkauf: begehrte Lagen, gemischte Größen
MITTE = dict(riviera=[(0, 0, 1600), (-7750, 5950, 1800), (-13000, 4600, 2400)], engadin=[(0, 0, 1700), (3700, -2600, 900)], dubai=[(0, 0, 2400), (-13500, 12900, 2600), (-13700, 9400, 3200)], london=[(-1000, -250, 1500), (-2500, 900, 1400), (3000, -600, 1300)], newyork=[(700, -1800, 1500), (-900, 2700, 1500), (-2150, 4500, 1100)], paris=[(-900, -200, 1500), (1500, 1200, 1500), (-2500, 300, 1200)], zuerich=[(100, 100, 1200), (1100, 1500, 1500)], kitz=[(0, 0, 1500), (-1700, -1200, 1300)], lech=[(0, 0, 900), (-950, -400, 700)], aspen=[(100, 100, 1500), (-11130, -2100, 2200)], tokio=[(700, -600, 1500), (3000, 0, 1600), (5700, -1700, 1500)], hongkong=[(-100, 250, 1500), (1300, -1800, 1200), (-900, 1350, 1300), (3700, 4700, 1500)], singapur=[(-400, 400, 1400), (-2100, -1600, 1500), (-1100, 3900, 1600)])[Z]
W = [h for h in H if any((h[0] - x) ** 2 + (h[1] - y) ** 2 < r * r for x, y, r in MITTE) and h[3] >= 2 and h[3] <= 60]; random.seed(11); random.shuffle(W); n_ = lambda h: min(range(len(MITTE)), key=lambda i: (h[0] - MITTE[i][0]) ** 2 + (h[1] - MITTE[i][1]) ** 2); W.sort(key=lambda h: (not h[4])); best = []; st = {}; je = {}
for h in W:
    if st.get(h[6], 0) >= 2 or je.get(n_(h), 0) >= (30 if n_(h) == 0 else 14) or (not h[4] and h[8] < 110): continue
    je[n_(h)] = je.get(n_(h), 0) + 1
    st[h[6]] = st.get(h[6], 0) + 1; best.append(dict(x=h[0], z=h[1], adr=h[6], name=h[4], zeit='', stock=h[3], f=h[8]))
    if len(best) >= 56: break
D = json.load(open(WAHL)) if os.path.exists(WAHL) else {}; D[Z] = best; json.dump(D, open(WAHL, 'w'), ensure_ascii=False, separators=(',', ':'))
print(Z, len(B), len(H), len(S), len(z), len(W), len(best), [(b['adr'], b['name'], b['stock'], b['f']) for b in best[:9]])
