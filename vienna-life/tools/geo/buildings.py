"""Schritt 1: Gebäude klassifizieren, Höhen schätzen, Feuermauern erkennen, Dachstühle bauen."""
from common import *
import ziele, wahr, json, pickle, subprocess, hashlib, multiprocessing as mp, sys, re
from collections import defaultdict
from shapely import STRtree
B = load('building'); PT = load('building_part')
bbox = shapely.box(CX0*CH+20, CZ0*CH+20, CX1*CH-20, CZ1*CH-20)
WEG = [(shapely.Point(x,z), r) for x,z,r in W.get('weg',[])]     # Wahrzeichen mit eigenem Modell: das Kartenhaus entfällt
def weg(g): return any(g.centroid.distance(p) < r and (r > 45 or g.distance(p) < 1) and g.area < 30000 for p,r in WEG)
B = [b for b in B if b['g'].geom_type in ('Polygon','MultiPolygon') and bbox.contains(b['g'].centroid) and not b['is_underground'] and b['g'].area > (8 if W.get('stil')!='dubai' else 30) and not weg(b['g'])]
# Flugfelder: maschinell erkannte Umrisse auf Pisten, Rollwegen und Vorfeldern sind Fehlerkennungen
def _feld():
    F = [i['g'] if i['g'].geom_type.endswith('Polygon') else i['g'].buffer(60) for i in load('infrastructure') if i['class'] in ('runway','taxiway','taxilane','apron')]
    return shapely.unary_union(F).buffer(40) if F else None
if any(str((b['sources'] or [{}])[0].get('dataset','')).startswith('doi') for b in B):
    _f = _feld(); _n = len(B)
    if _f is not None: shapely.prepare(_f); B = [b for b in B if not (str(b['sources'][0]['dataset']).startswith('doi') and _f.intersects(b['g']))]; print('Flugfeld: entfernt', _n-len(B), flush=True)
pidx = defaultdict(list)
for p in PT: pidx[p['building_id']].append(p)
nm = lambda b: ((b['names'] or {}).get('primary') or '')
# Eigene Landmarken: Bauteile kommen als Rohdaten in landmarks.json
LM = {} if ZIEL else {'Stephansdom':'steph','Wiener Staatsoper':'oper','Karlskirche':'karl','Hofburg':'hofburg','Rathaus':'rathaus','Parlament':'parlament','Burgtheater':'burg','Votivkirche':'votiv','Oberes Belvedere':'belvo','Unteres Belvedere':'belvu','Secession':'secession','Kunsthistorisches Museum':'khm','Naturhistorisches Museum':'nhm','Peterskirche':'peter','Donauturm':'donauturm','DC Tower 1':'dc','Millennium Tower':'millennium','Gloriette':'gloriette','Schloss Schönbrunn':'schoenbrunn','Haas-Haus':'haas'}
hsh = lambda s: int(hashlib.md5(s.encode()).hexdigest()[:8], 16)
fl = lambda v, d=None: d if v is None else float(v)
out = []; lms = []
def add(g, src, h, fl_, mn=0, part=None, gh=None):
    for p in polys(g):
        p = shapely.make_valid(p.simplify(.12))
        for q in polys(p):
            if q.area < 6: continue
            q = shapely.geometry.polygon.orient(q, 1.0)
            out.append(dict(g=q, id=src['id'], cls=src.get('class'), h=h, f=fl_, mn=mn, rs=(part or src).get('roof_shape'), rh=(part or src).get('roof_height'), rc=(part or src).get('roof_color'), fc=(part or src).get('facade_color') or src.get('facade_color'), fm=(part or src).get('facade_material') or src.get('facade_material'), rm=(part or src).get('roof_material') or src.get('roof_material'), name=nm(src), part=part is not None, gh=gh))
for b in B:
    n = nm(b); ps = pidx.get(b['id'], []) if b['has_parts'] else []
    if ZIEL and not n: n, wk0 = wahr.ohne(ZIEL, b['g'].centroid.x, b['g'].centroid.y, b['g'].area)
    else: wk0 = None
    wk = wk0 or wahr.key(ZIEL, n, b['g'].centroid.x, b['g'].centroid.y, b['g'].area) if ZIEL else LM.get(n) if ps or n == 'Schloss Schönbrunn' else None
    if wk:
        c = b['g'].centroid
        lms.append(dict(key=wk, name=n, x=round(c.x,2), z=round(c.y,2), h=b['height'],
            outline=[[ [round(x,2),round(y,2)] for x,y in r.coords[:-1]] for p in polys(b['g']) for r in [p.exterior,*p.interiors]],
            parts=[dict(p=[[[round(x,2),round(y,2)] for x,y in r.coords[:-1]] for r in [q.exterior,*q.interiors]], h=p['height'], mn=p['min_height'] or (p['min_floor'] or 0)*3.5, f=p['num_floors'], rs=p['roof_shape'], rh=p['roof_height'], rc=p['roof_color'], ro=p['roof_orientation'], rd=p['roof_direction'], fc=p['facade_color'], rm=p['roof_material'], n=nm(p)) for p in ps for q in polys(p['g'])]))
        continue
    if ps and sum(p['g'].area for p in ps) > .55*b['g'].area:
        gh = max([b['height'] or 0, *[p['height'] or 0 for p in ps]])
        for p in ps:
            if p['is_underground']: continue
            add(p['g'], b, p['height'], p['num_floors'] or (b['num_floors'] if not p['height'] else None), p['min_height'] or (p['min_floor'] or 0)*3.2, p, gh)
    else: add(b['g'], b, b['height'], b['num_floors'], b['min_height'] or 0)
print('buildings', len(out), 'landmarks', [ (l['key'],len(l['parts'])) for l in lms])
ADR = []
if os.environ.get('OGD'):
    import amtlich
    zw = f'{GEO}/amtlich.pkl'                                # Zwischenstand, spart beim nächsten Lauf Minuten
    if '-z' in sys.argv: out, ADR = pickle.load(open(zw,'rb'))
    else: out = amtlich.zerlegen(out); ADR = amtlich.steckbrief(out); amtlich.dachfarben(out); pickle.dump((out,ADR), open(zw,'wb'))
    json.dump(ADR, open(f'{GEO}/haus.json','w'), ensure_ascii=False, separators=(',',':'))
if ZIEL and W.get('kern'):      # Stadtkern und Zufahrt zum Flughafen genau, dahinter nur die Landkarte
    _k = shapely.union(shapely.box(*W['kern']['kasten']), shapely.LineString(W['kern']['weg']).buffer(W['kern']['breit'])); shapely.prepare(_k); _n=len(out)
    out = [o for o in out if _k.contains(o['g'].centroid)]; print('Kern', _n, '->', len(out))
C = np.array([[o['g'].centroid.x, o['g'].centroid.y] for o in out]); A = np.array([o['g'].area for o in out])
R = np.hypot(C[:,0], C[:,1])
NASS = None
if ZIEL:
    _w = [shapely.make_valid(x['g']) for x in load('water') if x['g'].geom_type in ('Polygon','MultiPolygon') and x['class'] not in ('bay','cape')]; NASS = STRtree(_w)
SMALL = {'shed','garage','garages','carport','hut','allotment_house','roof','shelter','toilets','kiosk','greenhouse','service','bungalow'}
# Geschoßzahlen: OSM -> ML-Höhe -> Nachbarschaft
F = np.array([fl(o['f'], np.nan) for o in out])
from scipy.spatial import cKDTree
big = (A > 120) & np.array([o['cls'] not in SMALL for o in out])
kn = np.where(big & ~np.isnan(F))[0]; tree = cKDTree(C[kn])
d, ii = tree.query(C, k=6); w = 1/(d+15); nb = (F[kn][ii]*w).sum(1)/w.sum(1)
dens = np.array([len(x) for x in cKDTree(C[big]).query_ball_point(C, 90)])
inner = np.zeros(len(C),bool) if ZIEL else np.array([(-2900 < x < 2300 and -2700 < z < 2500 and not (x>1200 and z<-900)) for x,z in C])
def stil(o, f, a, u, core):
    """Fassadenstil aus amtlicher Bauzeit und Haustyp; None, wenn beides fehlt"""
    j, t = o.get('jahr'), o.get('typ') or ''; W = t[:2]
    if not j and not t: return None
    alt = j and j < 1919
    if t == '2': return 'stone'
    if t in ('12','13','9'): return 'indus' if f <= 3 else ('plain' if alt else 'office')
    if t in ('10','11','6','14') and not alt: return 'office'
    if t in ('W5.1','W5.2','W4.4') and f <= 2 or W == 'W1' and f <= 1: return 'house'
    if f <= 2 and a < 260 and (not j or j > 1918): return 'house'
    if not j: return None
    if t in ('3','4','5','15','W6.2','W6.3','W6.1','7') and not alt: return 'post' if j < 1970 else 'office' if u < .5 else 'modern'
    if j < 1781: return 'baroque' if f >= 3 or a > 500 else 'bieder'
    if j < 1849: return 'bieder' if t != 'W2.5' else 'baroque'
    if j < 1919:
        if t in ('3','4','W2.5'): return 'rich'
        if t in ('5','15','W6.2','W6.3','6','14'): return 'plain'
        if f <= 2 and t in ('W5.1','W5.2'): return 'house'
        if j >= 1898 and (o.get('genau') and u < .55 or u < .22): return 'jugend'
        return 'rich' if o.get('fassade') or u < (.72 if core else .5) else 'plain'
    if j < 1946: return 'gemeinde' if t.startswith('W4') or not t else 'post' if f >= 3 else 'house'
    if f >= 9: return 'modern'
    if o.get('genau') or j > 1980: return 'post' if j < 1972 else 'modern'
    return 'gemeinde' if t in ('W4.2','W4.3') and u < .2 else 'post' if u < .62 else 'modern'
STY = dict(rich=0,plain=1,baroque=2,bieder=3,jugend=4,post=5,gemeinde=6,modern=7,office=8,glass=9,house=10,indus=11,shed=12,stone=13,blind=14,green=15)
FREI = None
if ZIEL and W['stil'] not in ('alpen',):                      # kleine Häuser ohne Höhenangabe, die ganz allein stehen: Pavillons, Kioske, Pförtnerhäuser
    _t = STRtree([o['g'] for o in out]); _n = np.bincount(_t.query([o['g'] for o in out],predicate='dwithin',distance=1.2)[0],minlength=len(out)); FREI = (_n <= 1) & (A < 190)
for i,o in enumerate(out):
    r = np.random.default_rng(hsh(o['id'])); c = o['cls']; a = A[i]; u = r.random(); f = F[i]; h = fl(o['h']); ha = o.get('ha'); ga = o.get('ga')
    if ha and not (o['part'] and h): h = None
    if ha:                                                   # vermessene Traufe: Geschoße aus der Zählung, sonst aus Höhe und Bauzeit
        alt = (o.get('jahr') or 1960) < 1919; gh = 4.0 if alt and ha > 7 else 3.1 if ha > 6 else 2.9; f = max(1, round((ha - .6) / gh))
        if ga and 2.5 <= ha / ga <= 5.4 and not o.get('trakt'): f = ga
    elif ga: f = ga
    if np.isnan(f):
        if c in SMALL: f = 1
        elif c in ('detached','house','semidetached_house','terrace'): f = 2
        elif c in ('church','chapel','cathedral'): f = 4
        elif c in ('industrial','warehouse','retail','greenhouse','hangar','sports_centre'): f = 2
        elif h and not inner[i]: f = max(1, round((h-1)/3.2))
        elif a < 45: f = 1
        else: f = max(1, round(nb[i] + (r.random()-.5)*.9))
    f = int(max(1, f)); core = R[i] < 900
    if FREI is not None and FREI[i] and not h and not o['f'] and not ha and not o['part'] and f > 2: f = 1 if a < 90 else 2
    if c in ('church','chapel','cathedral','mosque','synagogue','temple'): s='stone'
    elif c == 'greenhouse': s='green'
    elif c in ('shed','hut','carport','garage','garages','allotment_house','roof','shelter') : s='shed'
    elif c in ('industrial','warehouse','hangar'): s='indus'
    elif f >= 13 or (h or 0) > 48: s = 'glass' if (c in ('office','commercial','hotel') or u<.45) else 'modern'
    elif c in ('detached','house','bungalow','semidetached_house','terrace') or (f <= 2 and a < 260): s='house'
    elif c in ('office','commercial','retail','parking','hospital') and not core: s='office'
    elif inner[i] and f >= 3:
        if core: s = 'baroque' if u<.3 else 'rich' if u<.68 else 'bieder' if u<.8 else 'jugend' if u<.88 else 'post' if u<.96 else 'office'
        else: s = 'rich' if u<.38 else 'plain' if u<.66 else 'bieder' if u<.72 else 'jugend' if u<.79 else 'post' if u<.93 else 'modern'
    elif f >= 3: s = 'gemeinde' if u<.34 else 'modern' if u<.66 else 'post' if u<.88 else 'plain'
    else: s = 'post' if a<900 else 'office'
    amt = None if c in SMALL and a < 90 or s == 'glass' and f >= 13 or c in ('church','chapel','cathedral','greenhouse') else stil(o, f, a, u, core)
    if amt: s = amt
    if f == 1 and a > 900 and s not in ('stone',): s='indus' if u<.6 else 'office'
    if ZIEL and W['stil']=='alpen' and s!='stone' and not o['part'] and a<170 and f>(2 if a<80 else 3): f = 2 if a<80 else 3; h = None      # schmale Häuser am Hang: die gemessene Höhe zählt das Gefälle mit
    if ZIEL and s not in ('stone','green','shed'): s = ziele.stil(W['stil'], o, f, a, u, C[i], h)
    if ZIEL == 'riviera':
        if a < 120 and not o['f'] and not h: f = min(f, 3)                     # Torhäuschen und Hafenmeisterei, keine Türme
        f, s = ziele.monaco(o, f, a, u, C[i], h, s)
    air = not ZIEL and C[i][0] > 11500 and C[i][1] > 8200                       # Flughafen: Glas für Terminals und Piers, hohe Hangars
    if air and (c == 'transportation' or re.search('Terminal|Pier|Office Park|General Aviation', o['name'])): s = 'glass'
    if air and (c == 'hangar' or 'hangar' in o['name'].lower()) and not h: s = 'indus'; h = 19 if a > 3500 else 11
    if ZIEL and (c in('hangar','transportation') and a>600 or re.search('Terminal|Hangar',o['name'])): s = 'indus' if c=='hangar' or 'angar' in o['name'] else 'glass'
    old = s in ('rich','plain','baroque','bieder','jugend','stone')
    est = 4.7+4.0*(f-1)+.5 if old else {'glass':3.7*f+1,'office':3.6*f+.8,'indus':max(5.5,4.2*f),'shed':2.8,'green':4}.get(s, 3.05*f+.6)
    hh = h if (h and (o['part'] or not o['f'])) else est
    if air and h: hh = h
    if h and hh == h and o.get('rh') and o.get('rs') not in (None,'flat') and h > float(o['rh']) + 2: hh = h - float(o['rh'])   # Kartenhöhe zählt bis zum First
    if s == 'stone' and h is None and not o['part']: hh = 14
    if old and not o['part'] and s!='stone': hh = est
    if ha and not (o['part'] and fl(o['h'])): hh = ha
    if ZIEL and NASS is not None and s not in ('shed','green') and len(NASS.query(o['g'].centroid,predicate='within')) and not o['name']: f, s = 1, 'house'      # Badehäuser, Stege und Bootshäuser im Wasser
    if ZIEL: ziele.farbe(W['stil'], o, s, f, a, r)
    if not o.get('rc') and o.get('luft'): o['rc'] = o['luft']
    o.update(s=STY[s], F=f, H=max(2.4, min(hh, W.get('hmax', 260))), old=old, seed=int(r.integers(256)))
# Feuermauern
T = STRtree([o['g'] for o in out]); gs=[o['g'] for o in out]
road = [s['g'] for s in load('segment', ['geometry','subtype','class']) if s['subtype']=='road' and s['class'] not in ('footway','path','steps','cycleway','track','bridleway')]
RT = STRtree(road)
mids=[];nrm=[];own=[]
for i,o in enumerate(out):
    for r in [o['g'].exterior, *o['g'].interiors]:
        p = np.asarray(r.coords); e = p[1:]-p[:-1]; L = np.hypot(*e.T)+1e-9
        m = (p[1:]+p[:-1])/2; n = np.column_stack([e[:,1],-e[:,0]])/L[:,None]
        mids.append(m); nrm.append(n); own += [i]*len(m)
M = np.vstack(mids); N = np.vstack(nrm); own = np.array(own)
H = np.array([o['H'] for o in out]); base = HG_at = None
cov = np.zeros(len(M))
for d in (.35, 1.0):
    q = shapely.points(M + N*d); a,b = T.query(q, predicate='within')
    k = own[a] != b; np.maximum.at(cov, a[k], H[b[k]])
_, dist = RT.query_nearest(shapely.points(M), return_distance=True, all_matches=False)
street = dist < 21
k=0
for o,m in zip(out, [None]*len(out)):
    o['edges']=[]
    for r in [o['g'].exterior, *o['g'].interiors]:
        n=len(r.coords)-1; o['edges'].append((cov[k:k+n].copy(), street[k:k+n].copy())); k+=n
# Erweiterte Polygone für Giebel an Feuermauern
def expand(o):
    rings=[]
    for r,(cv,st) in zip([o['g'].exterior,*o['g'].interiors], o['edges']):
        p=np.asarray(r.coords)[:-1]; n=len(p); q=[]
        off=np.where(cv > o['H']*.6, 14.0, 0.0)
        for j in range(n):
            a,b,c=p[j-1],p[j],p[(j+1)%n]; u=b-a; v=c-b; u/=np.hypot(*u)+1e-9; v/=np.hypot(*v)+1e-9
            nu=np.array([u[1],-u[0]]); nv=np.array([v[1],-v[0]]); ou,ov=off[j-1],off[j]
            if ou==0 and ov==0: q.append(b); continue
            cr=u[0]*v[1]-u[1]*v[0]
            if abs(cr) < .17:
                q.append(b+nu*ou)
                if ou!=ov: q.append(b+nv*ov)
            else:
                P1=b+nu*ou; P2=b+nv*ov; t=((P2-P1)[0]*v[1]-(P2-P1)[1]*v[0])/cr; q.append(P1+u*t)
        rings.append(np.array(q))
    g=shapely.Polygon(rings[0], rings[1:])
    return g if g.is_valid and g.area>=o['g'].area*.99 else None
SPITZ=('pyramidal','onion','dome','cone','conical','round')   # laufen auf einen Punkt oder First zu, Höhe laut Karte
FLAT={9,8,11,15}
lines=[];idx=[]
for i,o in enumerate(out):
    rs=o['rs']; o['roof']=None
    if ZIEL and rs is None and not o['part']: rs = o['rs'] = ziele.dachform(W['stil'], o)
    want = rs in ('gabled','hipped','mansard','half_hipped','gambrel','saltbox',*SPITZ) or (rs is None and not o['part'] and (o['old'] or o['s'] in (6,10,5) or (o['s']==12 and o['g'].area<60 and o['seed']<128)) and o['F']<=8)
    if o['s']==5 and rs is None and o['seed']<90: want=False
    if not want or len(o['g'].exterior.coords)>90: continue
    g=expand(o) or o['g']
    if o['s']==10 or rs=='gabled':   # Einfamilienhäuser: Giebel an Schmalseiten
        r=o['g'].minimum_rotated_rectangle
        if r.geom_type=='Polygon' and o['g'].area>r.area*.86 and len(o['g'].exterior.coords)<=7:
            p=np.asarray(r.exterior.coords)[:4]; a=np.hypot(*(p[1]-p[0])); b=np.hypot(*(p[2]-p[1]))
            k=0 if a<b else 1; u=(p[(k+2)%4]-p[(k+1)%4]); u=u/np.hypot(*u)*14
            p=p.copy(); p[k]-=u; p[(k+1)%4]-=u; p[(k+2)%4]+=u; p[(k+3)%4]+=u   # Kanten k und k+2 nach außen
            q=shapely.Polygon(p); 
            if q.is_valid and q.contains(o['g'].buffer(-.2)): g=shapely.geometry.polygon.orient(q.union(o['g']) if q.union(o['g']).geom_type=='Polygon' else q,1.0)
    g=shapely.geometry.polygon.orient(g.simplify(.05),1.0)
    lines.append(json.dumps([[[round(x,2),round(y,2)] for x,y in r.coords] for r in [g.exterior,*g.interiors]])); idx.append(i)
print('roofs', len(lines))
# Viele kleine Pakete: Der Skelettbauer gibt seinen Speicher erst am Ende des Prozesses frei
NP=max(4,len(lines)//2500)
from concurrent.futures import ThreadPoolExecutor
def paket(k):
    open(f'{GEO}/sk{k}.in','w').write('\n'.join(lines[k::NP])); a=f'{GEO}/sk{k}.out'; open(a,'w').close()
    while subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'skeleton.mjs'),f'{GEO}/sk{k}.in',a,str(sum(1 for _ in open(a)))],stderr=subprocess.DEVNULL).returncode: pass
with ThreadPoolExecutor(4) as ex: list(ex.map(paket,range(NP)))
res=[None]*len(lines)
for k in range(NP):
    for j,l in enumerate(open(f'{GEO}/sk{k}.out')): res[k+j*NP]=json.loads(l)
def clip(a):
    i,faces=a; o=out[i]
    if not faces: return i,None
    fp=o['g'].buffer(.02); s=o['s']; rng=o['seed']/255
    slope={10:.72,5:.5,6:.5,12:.45,13:1.1}.get(s,.78+.22*rng); cap={10:4.2,5:3.2,6:3.4,12:1.6,13:9}.get(s,4.2+2.2*rng)
    if o['rs']=='mansard': slope=1.4; cap=4
    if o['rh']: cap=float(o['rh'])
    if o['rs'] in SPITZ:
        t=max((p[2] for f in faces for p in f),default=0)
        if t<.3: return i,None
        if not o['rh']: cap=min(30,t*(2.6 if o['rs']=='pyramidal' and o['H']>18 and o['g'].area<160 else 1.0))
        slope=cap/t*.999
    rec=[]; tm=cap/slope; top=0
    for f in faces:
        p=np.array(f); 
        z=p[:,2]
        base=np.where(z<.02)[0]
        if len(base)<2: continue
        # Grundkante = aufeinanderfolgende Punkte mit t=0
        e=None
        for j in range(len(p)):
            k=(j+1)%len(p)
            if z[j]<.02 and z[k]<.02 and np.hypot(*(p[k]-p[j])[:2])>.05: e=(p[j,:2],p[k,:2]); break
        if e is None: continue
        d=e[1]-e[0]; d/=np.hypot(*d); n=np.array([-d[1],d[0]])
        c=p[:,:2].mean(0)
        if (c-e[0])@n<0: n=-n
        g=shapely.Polygon(p[:,:2])
        if not g.is_valid: g=g.buffer(0)
        L=2000; band=shapely.Polygon([e[0]-d*L-n*.05,e[0]+d*L-n*.05,e[0]+d*L+n*tm,e[0]-d*L+n*tm])
        for q in polys(shapely.intersection(shapely.intersection(g,fp),band)):
            if q.area<.15: continue
            if q.interiors: q=shapely.Polygon(q.exterior)
            x=np.asarray(shapely.geometry.polygon.orient(q,1.0).exterior.coords)[:-1]
            h=np.clip((x-e[0])@n*slope,0,cap); rec.append(np.column_stack([x,h])); top=max(top,h.max())
    if not rec: return i,None
    if top>=cap-.02:   # Flachdach oben
        u=shapely.union_all([shapely.Polygon(r[:,:2]).buffer(.01) for r in rec]); rest=shapely.difference(o['g'],u).buffer(-.05).buffer(.07)
        for q in polys(rest):
            if q.area<.8 or q.interiors: 
                if q.area<.8: continue
            x=np.asarray(shapely.geometry.polygon.orient(q,1.0).exterior.coords)[:-1]; rec.append(np.column_stack([x,np.full(len(x),cap)]))
    return i,rec
with mp.get_context('fork').Pool(4) as pool:
    ok=0
    for i,r in pool.imap_unordered(clip, zip(idx,res), chunksize=400):
        out[i]['roof']=r; ok+=r is not None
print('roofs ok', ok, 'style hist', np.bincount([o['s'] for o in out]))
pickle.dump((out,lms), open(f'{GEO}/buildings.pkl','wb'))
