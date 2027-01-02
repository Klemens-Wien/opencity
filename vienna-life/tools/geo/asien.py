"""Stadtbilder Asiens: Leuchtschilder an echten Fassaden der Ausgehviertel, Standseilbahn, Stege und Türme aus der Karte. ZIEL/GEO wie bei allen Werkzeugen; schreibt src/reise/asien.json."""
import json, math, os, pickle, random
from common import *
import shapely
from shapely.strtree import STRtree
ZIEL = os.environ['ZIEL']; P = 'src/reise/asien.json'
ALLE = json.load(open(P)) if os.path.exists(P) else {}
VIERTEL = dict(tokio=[(-60,-60,330,1),(136,-3850,360,1),(6430,-4470,280,1),(5800,-1250,330,.35),(2750,150,260,.5)],
  hongkong=[(1092,-4148,460,1),(1380,-1724,420,.9),(2575,222,320,.8),(-330,111,260,.7),(1514,534,260,.8),(1000,-2900,420,.8)],
  singapur=[(-1168,422,260,.8),(-890,-423,170,.7),(430,-1650,260,.5),(-2055,-1687,330,.25)])[ZIEL]
GRENZE = dict(tokio=1000, hongkong=1000, singapur=420)[ZIEL]
BL = pickle.load(open(f'{GEO}/buildings.pkl','rb'))[0]
seg = [s for s in load('segment', ['id','names','class','subtype','geometry']) if s['subtype']=='road' and s['class'] in ('primary','secondary','tertiary','residential','unclassified','pedestrian','living_street','trunk','service')]
R = [s['g'] for s in seg]; T = STRtree(R); random.seed(5); out = []
G = [b['g'] for b in BL]; GT = STRtree(G)
for X, Z, r, dichte in VIERTEL:
    K = shapely.Point(X, Z).buffer(r); L = []
    for i in GT.query(K, predicate='intersects'):
        b = BL[i]; H = b.get('H') or b.get('h') or 12; mn = b.get('mn') or 0
        if mn > 1 or H < 7 or b['g'].area < 30: continue
        c = list(shapely.geometry.polygon.orient(b['g'], 1).exterior.coords) if b['g'].geom_type=='Polygon' else []
        for a, e in zip(c, c[1:]):
            l = math.hypot(e[0]-a[0], e[1]-a[1])
            if l < 4.5: continue
            nx, nz = (e[1]-a[1])/l, -(e[0]-a[0])/l; t = random.choice([.8/l, 1-.8/l]); x = a[0]+(e[0]-a[0])*t; z = a[1]+(e[1]-a[1])*t
            p = shapely.Point(x+nx*1.2, z+nz*1.2); j = T.nearest(p); d = R[j].distance(p)
            if d > 11 or d < 2.2 or not K.contains(p): continue
            s = shapely.LineString([(x+nx*.3, z+nz*.3), (x+nx*6, z+nz*6)])
            if any(k != i and G[k].intersects(s) for k in GT.query(s)): continue
            L.append((x, z, nx, nz, H))
    random.shuffle(L); ok = []
    for q in L:
        if all(math.hypot(q[0]-o[0], q[1]-o[1]) > 5.5 for o in ok): ok.append(q)
    ok = ok[:int(len(ok)*dichte)]
    for x, z, nx, nz, H in ok:
        y0 = random.choice([3.6, 4.2, 5]); h = min(random.choice([3.2, 4.5, 6, 8, 11]), H-y0-.6)
        if h < 1.6: continue
        out.append([round(x,1), round(z,1), round(nx,3), round(nz,3), y0, round(h,1), round(min(1.7, max(.8, h*.24)),2), random.randrange(32)])
    print('Viertel', X, Z, len(L), len(ok), flush=True)
random.shuffle(out); e = dict(schilder=out[:GRENZE])
if ZIEL == 'hongkong':
    S = [s for s in load('segment', ['id','names','class','geometry']) if (s['names'] or {}).get('primary')=='Peak Tram']; q = [[(round(x,1),round(z,1)) for x,z in s['g'].coords] for s in S]
    print([(c[0], c[-1], len(c)) for c in q]); e['bahn'] = q
if ZIEL == 'singapur':
    S = [s for s in load('segment', ['id','names','class','geometry']) if (s['names'] or {}).get('primary')=='The Helix' and s['g'].length > 200]; e['helix'] = [[round(x,1),round(z,1)] for x,z in S[0]['g'].coords]
    I = [s for s in load('infrastructure', ['id','names','class','geometry']) if (s['names'] or {}).get('primary')=='OCBC Skyway']; e['steg'] = [[round(x,1),round(z,1)] for x,z in I[0]['g'].coords]
    e['baeume'] = [[round(b['g'].centroid.x,1), round(b['g'].centroid.y,1), float(b['height']), round(b['g'].area)] for b in load('building', ['id','names','height','geometry']) if b['height'] and b['height'] >= 16 and b['g'].distance(shapely.Point(1045,540)) < 130 and b['g'].area < 700]
ALLE[ZIEL] = e; json.dump(ALLE, open(P, 'w'), separators=(',', ':')); print(ZIEL, {k: len(v) for k, v in e.items()}, os.path.getsize(P))
