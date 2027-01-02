"""Schritt 2: Bodenpartition, Straßen, Brücken, Straßenmöbel, Verkehrsgraph -> Regionsdateien."""
from common import *
import colorsys, re
import json, pickle, struct, gzip, sys, multiprocessing as mp, collections
from shapely import STRtree
from shapely.ops import substring
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
bld, lms = pickle.load(open(f'{GEO}/buildings.pkl','rb')); hang(bld)
seg = load('segment'); lu = load('land_use'); land = load('land'); wat = load('water'); inf = load('infrastructure')
W2 = dict(motorway=11.5,trunk=10.5,primary=12.5,secondary=11,tertiary=9.4,residential=9,living_street=7,unclassified=7.5,service=4.2)
W1 = dict(motorway=11.5,trunk=9.5,primary=9.8,secondary=8.4,tertiary=7.6,residential=7.4,living_street=6,unclassified=6.4,service=3.8)
CLS = ['motorway','trunk','primary','secondary','tertiary','residential','living_street','unclassified','service','tram','pedestrian']
import airport
TAXI, APR, AMARK, AJS = airport.build(inf, bld, lu); AIR = TAXI.union(APR).buffer(3); shapely.prepare(AIR); VORF = APR.buffer(70); shapely.prepare(VORF)
names = {}; roads = []; feet = []; trams = []; rails=[]; peds = []
def rng(r): return r.get('between') or [0,1]
for s in seg:
    c = s['class']; g = s['g']
    if g.geom_type != 'LineString' or g.length < .5: continue
    fl = (s['road_flags'] or []) + (s['rail_flags'] or [])
    tun = [rng(f) for f in fl if {'is_tunnel','is_indoor'} & set(f['values'])]
    br = [rng(f) for f in fl if 'is_bridge' in f['values']]
    for l in s['level_rules'] or []:
        if l['value'] < 0: tun.append(rng(l))
    if c in ('primary','secondary','tertiary','residential','unclassified'): tun = [t for t in tun if not galerie(substring(g, *t, normalized=True))]
    link = any('is_link' in f['values'] for f in fl)
    cuts = sorted({0.,1.,*[x for t in tun+br for x in t]})
    con = [(k['at'], k['connector_id']) for k in s['connectors'] or []]
    w = next((float(r['value']) for r in s['width_rules'] or [] if r.get('value')), None)
    ow = 0; no = False
    for a in s['access_restrictions'] or []:
        wh = a.get('when') or {}
        if a['access_type']=='denied' and not wh.get('mode') and not wh.get('using') and not wh.get('vehicle') and not wh.get('during'):
            if wh.get('heading')=='backward': ow = 1
            elif wh.get('heading')=='forward': ow = -1
            elif not wh.get('recognized'): no = True
    for a,b in zip(cuts, cuts[1:]):
        if b-a < 1e-6: continue
        m = (a+b)/2
        if any(t[0]<=m<=t[1] for t in tun): continue
        gg = substring(g, a, b, normalized=True)
        if gg.geom_type!='LineString' or gg.length<.3: continue
        if c in ('service','unclassified','track','footway','path') and s['subtype']!='rail' and AIR.intersects(gg) and AIR.intersection(gg).length > gg.length*.3: continue   # Vorfeldstraßen sind nur Markierung
        r = dict(g=gg, c=c, b=any(t[0]<=m<=t[1] for t in br), ow=ow, no=no, link=link, n=(s['names'] or {}).get('primary'),
                 con=[((k-a)/(b-a), i) for k,i in con if a-1e-9<=k<=b+1e-9], surf={x['value'] for x in s['road_surface'] or []}, tram=c=='tram')
        if s['subtype']=='rail':
            if c=='tram': r['w']=2.6; trams.append(r)
            elif c in ('standard_gauge','light_rail','unknown'): r['w']=3.4; rails.append(r)   # U-Bahn: eigene Trasse, siehe ubahn.py
        elif c in W2:
            r['w'] = min(max(w,3.2),20) if w and 3<=w<=24 else (5.5 if link else (W1 if ow else W2)[c])
            if ow==-1: r['g']=gg.reverse(); r['con']=[(1-k,i) for k,i in r['con']]; r['ow']=1
            roads.append(r)
        elif c=='pedestrian': r['w']=min(max(w or 9,4),24); peds.append(r)
        elif c in ('footway','path','cycleway','track','steps','bridleway'): r['w']=2.8 if c!='steps' else 2.4; feet.append(r)
print('roads',len(roads),'trams',len(trams),'peds',len(peds),'feet',len(feet), flush=True)
# ---------- Häuser: Wegliste nachziehen, Brückentürme mit eigenem Modell, schwebende Bauteile stützen
def stuetzen(bld):
    """Bauteile, unter denen in den Kartendaten nichts steht, bekommen ein Untergeschoß (Fahrbahnen bleiben frei); dünne freischwebende Platten entfallen."""
    weg=[(shapely.Point(x,z),r) for x,z,r in W.get('weg',[])]; br=shapely.union_all([shapely.LineString([b[1:3],b[3:5]]).buffer(45) for b in W.get('bruecken',[])])
    B=[b for b in bld if not any(b['g'].centroid.distance(p)<r and (r>45 or b['g'].distance(p)<1 or b['g'].centroid.distance(p)<3) and b['g'].area<30000 for p,r in weg) and not (b['cls']=='bridge_structure' and (W.get('bruecken') or W.get('weg')) and (br.intersects(b['g']) or b['H']>25))]
    G=[b['g'] for b in B]+[shapely.Polygon(l['outline'][0]).buffer(0) for l in lms]; T=STRtree(G); n0=len(B); fest=[b['mn']<2.5 for b in B]; RP=[r['g'].buffer(r['w']/2+1.2) for r in roads+trams+peds if not r['b']]; RT=STRtree(RP); raus=set(); neu=[]; z=[0,0,0]
    for i in sorted((i for i in range(n0) if not fest[i]),key=lambda i:B[i]['mn']):
        b=B[i]; g=b['g']; mn=b['mn']; N=[j for j in T.query(g,predicate='intersects') if j!=i]; U=[G[j] for j in N if j>=n0 or fest[j] and B[j]['mn']<mn-.5 and B[j]['H']>=mn-2.5]
        if U and shapely.union_all(U).intersection(g).area>=.35*g.area: fest[i]=True; continue
        seite=any(j>=n0 or fest[j] and B[j]['H']>mn+1 for j in N)
        if seite and (b['H']-mn<8 or g.area<150): fest[i]=True; z[0]+=1; continue
        if b['H']-mn<5 and not seite and g.area<400: raus.add(i); z[1]+=1; continue
        rest=g
        for u in U: rest=rest.difference(u)
        for j in RT.query(rest,predicate='intersects'): rest=rest.difference(RP[j])
        rest=rest.buffer(-.4).buffer(.4,join_style='mitre')
        for p in ([rest] if rest.geom_type=='Polygon' else getattr(rest,'geoms',[])):
            if p.geom_type!='Polygon' or p.area<12: continue
            p=p.simplify(.15); rr=[p.exterior,*p.interiors]; neu.append({**b,'g':p,'H':mn+.05,'mn':0,'F':max(1,round(mn/3.6)),'roof':None,'edges':[([0]*(len(r.coords)-1),[False]*(len(r.coords)-1)) for r in rr]})
        fest[i]=True; z[2]+=1
    print('Bauteile: seitlich getragen, entfernt, gestützt',z,'weg',len(bld)-len(B),flush=True)
    return [b for i,b in enumerate(B) if i not in raus]+neu
if ZIEL: bld=stuetzen(bld)
# ---------- Brückenhöhen
key = lambda p: (round(p[0],1), round(p[1],1))
allb = [r for r in roads+trams+rails+peds+feet if r['b']]
fixed = collections.Counter(); 
for r in roads+trams+rails+peds+feet:
    if not r['b']: 
        for p in (r['g'].coords[0], r['g'].coords[-1]): fixed[key(p)] += 1
        for t,_ in r['con']: q=r['g'].interpolate(t,normalized=True); fixed[key((q.x,q.y))]+=1
hN = {}; adj = collections.defaultdict(list)
for r in allb:
    a,b = key(r['g'].coords[0]), key(r['g'].coords[-1]); L=max(r['g'].length,1)
    adj[a].append((b,1/L)); adj[b].append((a,1/L))
for k in adj: hN[k]=float(dem(k[0],k[1])[0])
fx = {k for k in adj if fixed[k] or len(adj[k])==1}
def hoch(n, x, z):
    """Hohe Brücken (reiseziele.json: Name, Anfang, Ende, Scheitel über dem Wasser): die Karte kennt ihre Höhe nicht"""
    for s, x0, z0, x1, z1, H in W.get('bruecken', []) if ZIEL else []:
        if n and s in n:
            L=math.hypot(x1-x0,z1-z0); quer=abs((x-x0)*(z1-z0)-(z-z0)*(x1-x0))/L
            if quer>(30 if s=='*' else 200): continue
            t=min(1,max(0,((x-x0)*(x1-x0)+(z-z0)*(z1-z0))/L/L)); a,b=float(dem(x0,z0)[0]),float(dem(x1,z1)[0]); lo=a+(b-a)*t
            return lo+(OFF+H-lo)*math.sin(math.pi*t) if 0<t<1 else None
def bn(r): return r['n'] or ('*' if r.get('b') and r['g'].length>800 else '')   # lange Brücken ohne Namen: untere Fahrbahn
for r in allb:
    for k in (key(r['g'].coords[0]), key(r['g'].coords[-1])):
        h=hoch(bn(r),*k)
        if h: hN[k]=h; fx.add(k)
for _ in range(600):
    for k in adj:
        if k not in fx: s=sum(w for _,w in adj[k]); hN[k]=sum(hN[j]*w for j,w in adj[k])/s
for r in allb:
    p=np.asarray(shapely.segmentize(r['g'],12).coords); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; t=d/d[-1]
    a,b=hN[key(p[0])],hN[key(p[-1])]; z=a+(b-a)*t; under=dem(p[:,0],p[:,1])
    need=max(0,(np.minimum(under+4.6,z+3)-z)[len(z)//4:3*len(z)//4+1].max()) if d[-1]>25 else 0
    z=np.maximum(z+np.sin(np.pi*t)*min(need*.5,1.6), under+.02)
    if ZIEL and W.get('bruecken'): z=np.array([max(hoch(bn(r),*q) or v, v) for q,v in zip(p,z)])
    r['p3']=np.column_stack([p,z])
# ---------- Verkehrsgraph
cnt = collections.Counter(i for r in roads for i in {i for _,i in r['con']}); cntt = collections.Counter(i for r in trams for i in {i for _,i in r['con']})
nodes={}; NX=[]; edges=[]
def node(k,p):
    if k not in nodes: nodes[k]=len(NX); NX.append([round(p[0],1),round(p[1],1)])
    return nodes[k]
nmi={None:0}; NM=['']
for r in roads+trams+peds:
    if r['c']=='service' and r['no']: continue
    ct = cntt if r['tram'] else cnt
    cs = sorted((min(max(t,0),1),i) for t,i in r['con'] if t in(0,1) or ct[i]>1 or t<1e-6 or t>1-1e-6)
    if not cs or cs[0][0]>1e-6: cs=[(0,key(r['g'].coords[0]))]+cs
    if cs[-1][0]<1-1e-6: cs=cs+[(1,key(r['g'].coords[-1]))]
    if r['n'] not in nmi: nmi[r['n']]=len(NM); NM.append(r['n'])
    for (a,i),(b,j) in zip(cs,cs[1:]):
        if b-a<1e-6: continue
        g=substring(r['g'],a,b,normalized=True)
        if g.geom_type!='LineString' or g.length<.4: continue
        g=g.simplify(.15); p=np.asarray(g.coords)
        pre='t' if r['tram'] else ''
        e=[node(pre+str(i),p[0]),node(pre+str(j),p[-1]),CLS.index(r['c']),int(r['ow']!=0),round(r['w'],1),nmi[r['n']],[round(float(v),1) for v in p.ravel()]]
        if r['b']:
            q=r['p3']; t0=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; pp=np.asarray(shapely.segmentize(g,14).coords); 
            e[6]=[round(float(v),1) for v in pp.ravel()]
            e.append([round(float(np.interp(r['g'].project(shapely.Point(x)),t0,q[:,2])),2) for x in pp])
        edges.append(e)
sig=np.array([[x['g'].x,x['g'].y] for x in inf if x['class']=='traffic_signals' and x['g'].geom_type=='Point'])
deg=collections.Counter(); 
for e in edges:
    if e[2]!=9: deg[e[0]]+=1; deg[e[1]]+=1
from scipy.spatial import cKDTree
j3=[i for i in range(len(NX)) if deg[i]>=3]; nt=cKDTree(np.array(NX)[j3]); d,k=nt.query(sig.reshape(-1,2)); SG=sorted({j3[k[i]] for i in range(len(sig)) if d[i]<28})
print('graph',len(NX),len(edges),'signals',len(SG), flush=True)
json.dump(dict(cls=CLS,names=NM,nodes=NX,edges=edges,signals=SG),open(f'{GEO}/roads.json','w'),separators=(',',':'))
# ---------- Flächen
GREEN={'park','grass','garden','village_green','recreation_ground','allotments','playground','dog_park','meadow','cemetery','orchard','golf_course','flowerbed','greenfield','zoo','animal_keeping','fairway','green','rough','grassland','shrub','scrub','heath','shrubbery','wetland','plant_nursery','grave_yard','public'}
lay=collections.defaultdict(list)
for x in lu+land:
    c=x['class']; g=x['g']
    if g.geom_type not in('Polygon','MultiPolygon'): continue
    k = 5 if c in('forest','wood') else 11 if c=='vineyard' else 8 if c=='farmland' else 10 if c in('pitch','track') else 9 if c in('beach','sand','bunker') else 2 if c=='pedestrian' else 4 if c in GREEN else 15 if ZIEL and c in('bare_rock','rock','scree','shingle','glacier') else None
    if k is not None: lay[k].append(shapely.make_valid(g))
if ZIEL:                                                 # Landbedeckung füllt, wo die Karte nichts weiß
    for x in load('land_cover',['geometry','subtype']):
        k={'forest':5,'grass':4,'shrub':4,'crop':4,'wetland':4,'barren':9 if W['stil']=='dubai' else 15}.get(x['subtype'])
        if k and x['g'].geom_type in('Polygon','MultiPolygon'): lay[100+k].append(shapely.make_valid(x['g']))
for r in roads+peds: r['poly']=r['g'].buffer(r['w']/2, quad_segs=3)
for r in feet: r['poly']=r['g'].buffer(r['w']/2, cap_style='flat')
for r in rails: r['poly']=r['g'].buffer(2.6, cap_style='flat')
PK=[]
for x in inf:
    t=dict(x['source_tags'] or [])
    if x['class']=='parking' and x['g'].geom_type in('Polygon','MultiPolygon') and t.get('parking') not in('underground','multi-storey','rooftop','street_side','lane') and x['g'].area>180: PK.append(shapely.make_valid(x['g']))
Wp=[shapely.make_valid(x['g']) for x in wat if x['g'].geom_type in('Polygon','MultiPolygon') and x['class'] not in('bay','cape','waterfall')]
g_road=[r for r in roads if not r['b']]; cob=[r for r in g_road if 'paving_stones' in r['surf']]
urb=[b['g'] for b in bld if b['F']>=3 and b['g'].area>110]+[shapely.Polygon(l['outline'][0]) for l in lms]
allg=[b['g'] for b in bld]+[shapely.Polygon(l['outline'][0]).buffer(0) for l in lms]
def kachel(L,n=250,g=1024):                                # Riesige Flächen (Meer, Wälder) in Kacheln teilen, sonst dauert jeder Verschnitt ewig
    o=[]
    for p in [q for x in L for q in polys(x)]:
        if len(p.exterior.coords)+sum(len(r.coords) for r in p.interiors)<n: o.append(p); continue
        x0,z0,x1,z1=p.bounds; shapely.prepare(p)
        for i in range(int(x0//g),int(x1//g)+1):
            for j in range(int(z0//g),int(z1//g)+1):
                if not(CX0*CH-g<i*g<CX1*CH+g and CZ0*CH-g<j*g<CZ1*CH+g): continue
                o+=polys(shapely.intersection(p,shapely.box(i*g,j*g,i*g+g,j*g+g)))
    return o
if ZIEL:
    Wp=kachel(Wp); [lay.__setitem__(k,kachel(v)) for k,v in list(lay.items())]
PST=[]; LTR=[]
if os.path.exists(f'{OUT}/ski.json'):                     # Präparierte Pisten und Liftschneisen; querende Forstwege verschwinden im Winter unter der Piste
    J=json.load(open(f'{OUT}/ski.json')); PST=polys(shapely.union_all([shapely.LineString(p['p']).buffer(p['b']/2,quad_segs=4) for p in J['pisten']]).buffer(6).buffer(-6)); LTR=[shapely.LineString(l['p']).buffer(6) for l in J['lifte']]
    PST=kachel(PST); frei_=shapely.union_all([r['poly'].buffer(1) for r in g_road if r['c'] in('motorway','trunk','primary','secondary','tertiary','residential')]); PST=[q for p in PST for q in polys(p.difference(frei_))]
S={k:(STRtree(v),v) for k,v in dict(road=[r['poly'] for r in g_road if 'paving_stones' not in r['surf']],cob=[r['poly'] for r in cob],ped=[r['poly'] for r in peds if not r['b']]+lay[2],feet=[r['poly'] for r in feet if not r['b']],rail=[r['poly'] for r in rails if not r['b']],water=Wp,bld=allg,urb=urb,l4=lay[4],l5=lay[5],l8=lay[8],l9=lay[9],l10=lay[10],l11=lay[11],l15=lay[15],c5=lay[105],c4=lay[104],c9=lay[109],c15=lay[115],pst=PST,ltr=LTR,taxi=polys(TAXI),apr=polys(APR),park=PK).items()}
if ZIEL=='dubai':                                          # Zwischen den Hochhäusern liegt Pflaster und Rasen, kein Wüstensand
    for k,f in(('pfl',lambda b:b['F']>=5 or b['g'].area>700),('tur',lambda b:b['F']>=12),('hof',lambda b:True)): v=[b['g'] for b in bld if f(b)]; S[k]=(STRtree(v),v)
def near(k,box):
    t,v=S[k]; 
    return [v[i] for i in t.query(box)]
def PO(g): 
    p=[x for x in polys(g) if x.area>1e-4]; return p[0] if len(p)==1 else shapely.MultiPolygon(p)
def U(l,box):
    l=[y for x in l for y in polys(shapely.intersection(x,box))]; return PO(shapely.union_all(l,grid_size=.01)) if l else shapely.Polygon()
def ground(box):
    big=box.buffer(14); wtr=U(near('water',box),box); B=U(near('bld',big),big); Bb=B.buffer(1.5,join_style='mitre')
    road=shapely.difference(U(near('road',big),big),Bb).buffer(-1.2).buffer(1.2,quad_segs=2)
    cb=shapely.difference(U(near('cob',big),big),Bb).buffer(-1).buffer(1,quad_segs=2)
    ped=U(near('ped',box),box); feet=U(near('feet',box),box); rail=U(near('rail',box),box)
    ub=U([g.buffer(10,quad_segs=1) for g in near('urb',box.buffer(12))],box); 
    if not ub.is_empty: ub=ub.buffer(5,quad_segs=1).buffer(-6,quad_segs=1)
    side=shapely.intersection(road.union(cb).buffer(2.6,quad_segs=2),box)
    res=[]; free=box
    def take(l,g,eps=.05):
        nonlocal free
        g=shapely.intersection(free,PO(g),grid_size=.01)
        ps=[p for p in polys(g) if p.area>eps]
        if ps: free=PO(shapely.difference(free,shapely.union_all(ps),grid_size=.01)); res.extend((l,p) for p in ps)
    take(13,U(near('taxi',box),box)); take(14,U(near('apr',box),box)); take(17,shapely.difference(U(near('pst',box),box),B.buffer(1.5)) if PST else shapely.Polygon()); take(0,road); take(1,cb); take(7,wtr); take(12,rail)
    greens=shapely.union_all([U(near(k,box),box) for k in('l4','l5','l11','l8','l10')])
    take(2,ped); take(13,shapely.difference(U(near('park',big),big),B.buffer(.3)))
    take(6,shapely.intersection(feet,greens)); take(10,U(near('l10',box),box)); take(9,U(near('l9',box),box)); take(11,U(near('l11',box),box)); 
    if LTR: take(4,U(near('ltr',box),box))
    take(5,U(near('l5',box),box)); take(4,U(near('l4',box),box)); take(8,U(near('l8',box),box))
    if ZIEL: take(15,U(near('l15',box),box))
    take(3,feet); take(3,side); take(3,ub)
    if 'pfl' in S:
        for l,k,r in((2,'pfl',21),(4,'tur',34),(3,'hof',5)): take(l,U([g.buffer(r,quad_segs=2) for g in near(k,box.buffer(r+4))],box))
    if ZIEL: [take(k,U(near('c%d'%k,box),box)) for k in(5,15,4,9)]
    take(W.get('grund',4),free,.2)
    return res, road.union(cb)
# ---------- Möbel und Markierungen
props=collections.defaultdict(list); marks=collections.defaultdict(list)
ck=lambda x,z:(int(x//CH),int(z//CH))
def P(t,x,z,rot=0,v=0): props[ck(x,z)].append((t,x,z,rot,v))
PT=dict(tree=1,lamp=2,bench=3,waste_basket=4,bus_stop=5,fire_hydrant=6,post_box=7,fountain=8,bollard=9,artwork=10,bicycle_parking=11,drinking_water=12,signal=13,parked=14,lampbig=15,vending_machine=16,recycling=17,information=18)
rt=STRtree([r['g'] for r in g_road]); rl=[r['g'] for r in g_road]
def ndir(x,z,md=25):
    i=rt.query_nearest(shapely.Point(x,z),max_distance=md)
    if len(i)==0: return None
    g=rl[i[0]]; s=g.project(shapely.Point(x,z)); a=g.interpolate(max(0,s-1)); b=g.interpolate(min(g.length,s+1)); q=g.interpolate(s)
    return math.atan2(b.y-a.y,b.x-a.x),q.x,q.y,g_road[i[0]]
R0=np.random.default_rng(1)
for x in land:
    if x['class']=='tree' and x['g'].geom_type=='Point': P(1,x['g'].x,x['g'].y,R0.random()*6.28,int(R0.integers(256)))
    elif x['class']=='tree_row' and x['g'].geom_type=='LineString':
        for s in np.arange(3,x['g'].length,8): q=x['g'].interpolate(s); P(1,q.x,q.y,R0.random()*6.28,int(R0.integers(256)))
lamps=[]
for x in inf:
    c=x['class']; g=x['g']
    if g.geom_type!='Point': continue
    if c=='street_lamp': lamps.append((g.x,g.y))
    elif c in PT:
        n=ndir(g.x,g.y); rot=math.atan2(n[2]-g.y,n[1]-g.x) if n else R0.random()*6.28
        P(PT[c],g.x,g.y,rot,int(R0.integers(256)))
    elif c=='crossing':
        n=ndir(g.x,g.y,4)
        if n and n[3]['c'] not in('service','motorway','living_street'):
            marks[ck(g.x,g.y)].append((1,[(n[1],n[2]),(n[1]+math.cos(n[0]),n[2]+math.sin(n[0]))],n[3]['w']-.7))
cro=cKDTree(np.array([[x['g'].x,x['g'].y] for x in inf if x['class']=='crossing' and x['g'].geom_type=='Point']))
BT=S['bld']; jn=cKDTree(np.array([NX[i] for i in j3]))
SGs=set(SG)
for e in edges:           # Ampelmasten je Zufahrt
    if e[2] in(9,10,8): continue
    p=np.array(e[6]).reshape(-1,2)
    for end,(n,flip) in enumerate(((e[1],0),(e[0],1))):
        if n not in SGs: continue
        if e[3] and flip: continue
        q=p[::-1] if flip else p; ln=shapely.LineString(q)
        if ln.length<14: continue
        s=ln.length-min(8.5,ln.length*.4); a=ln.interpolate(s-1); b=ln.interpolate(s); d=np.array([b.x-a.x,b.y-a.y]); d/=np.hypot(*d)+1e-9; r=np.array([-d[1],d[0]])
        q=np.array([b.x,b.y])+r*(e[4]/2+.6); P(13,q[0],q[1],math.atan2(d[1],d[0]),n%256)
        w=e[4]/2 if not e[3] else e[4]
        c0=np.array([b.x,b.y])+d*-.4; lo=0 if not e[3] else -e[4]/2+.3
        marks[ck(b.x,b.y)].append((2,[tuple(c0+r*lo),tuple(c0+r*(e[4]/2-.3))],.4))
for r in roads:
    g=r['g']; L=g.length; c=r['c']; w=r['w']; core=math.hypot(*g.interpolate(.5,normalized=True).coords[0])<4200
    if r['b']: continue
    if c in('primary','secondary','tertiary','unclassified') and not r['link'] and L>12 or c in('motorway','trunk'):
        p=list(g.simplify(.1).coords); q=g.interpolate(.5,normalized=True)
        if c in('motorway','trunk'):
            for o in(-w/2+.35,w/2-.35): 
                k=g.offset_curve(o); 
                if k.geom_type=='LineString' and not k.is_empty: marks[ck(q.x,q.y)].append((3,list(k.coords),.18))
            for o in(-w/6,w/6):
                k=g.offset_curve(o)
                if k.geom_type=='LineString' and not k.is_empty: marks[ck(q.x,q.y)].append((4,list(k.coords),.15))
        else: marks[ck(q.x,q.y)].append((4,p,.12))
    # Laternen, wo OSM keine kennt; geparkte Autos
    if c in W2 and c not in('service',):
        off=w/2+.9
        for k,s in enumerate(np.arange(10,L-4,30 if core else 42)):
            a=g.interpolate(s-.5); b=g.interpolate(s+.5); d=np.array([b.x-a.x,b.y-a.y]); d/=np.hypot(*d)+1e-9; n=np.array([-d[1],d[0]])*(1 if k%2 else -1)
            q=np.array([b.x,b.y])+n*off; lamps.append((q[0],q[1],math.atan2(-n[1],-n[0]),c))
    if c in('residential','tertiary','living_street') and L>22:
        for sd in(-1,1):
            for s in np.arange(9,L-9,6.1):
                b=g.interpolate(s); 
                if R0.random()>(.74 if core else .38): continue
                if jn.query((b.x,b.y))[0]<11 or cro.query((b.x,b.y))[0]<6: continue
                a=g.interpolate(s-1); e2=g.interpolate(s+1); d=np.array([e2.x-a.x,e2.y-a.y]); d/=np.hypot(*d)+1e-9; n=np.array([-d[1],d[0]])*sd
                q=np.array([b.x,b.y])+n*(w/2-1.05); pt=shapely.box(q[0]-1,q[1]-1,q[0]+1,q[1]+1)
                if any(BT[1][i].distance(shapely.Point(q))<2.2 for i in BT[0].query(pt.buffer(3))): continue
                P(14,q[0],q[1],math.atan2(d[1],d[0])+(math.pi if (sd<0 and not r['ow']) else 0),int(R0.integers(256)))
for t_,p_,w_ in AMARK: q=p_[len(p_)//2]; marks[ck((p_[0][0]+p_[-1][0])/2,(p_[0][1]+p_[-1][1])/2)].append((t_,p_,w_))
# Parkplätze: Reihen geparkter Autos
npk=0
for g in PK:
    for q in polys(g):
        r=np.asarray(q.minimum_rotated_rectangle.exterior.coords); e=r[1]-r[0]; e2=r[2]-r[1]; u=(e if np.hypot(*e)>np.hypot(*e2) else e2); R=np.hypot(*(e+e2))/2; u=u/np.hypot(*u); v=np.array([-u[1],u[0]]); c=np.array(q.centroid.coords[0]); inn=q.buffer(-2.6); shapely.prepare(inn); a=math.atan2(v[1],v[0])
        for j,o in enumerate(np.arange(-R,R,8.4)):
            for i in np.arange(-R,R,2.75):
                p=c+u*i+v*(o+(2.6 if j%2 else 0))
                if R0.random()>.5 or not inn.contains(shapely.Point(p)): continue
                if any(BT[1][k].distance(shapely.Point(p))<3 for k in BT[0].query(shapely.Point(p).buffer(3))) or len(S['road'][0].query(shapely.Point(p).buffer(1.4),predicate='intersects')): continue
                P(14,p[0],p[1],a+(math.pi if R0.random()<.3 else 0),int(R0.integers(256))); npk+=1
print('Parkplätze',len(PK),'Autos',npk,flush=True)
seen=set(); allr=STRtree([r['poly'] for r in g_road]); rp=[r['poly'] for r in g_road]
for l in lamps:
    k=(int(l[0]//13),int(l[1]//13))
    if k in seen: continue
    q=shapely.Point(l[0],l[1])
    if len(l)>2 and (len(allr.query(q,predicate='within')) or len(BT[0].query(q,predicate='within'))): continue
    seen.add(k); n=None if len(l)>2 else ndir(l[0],l[1])
    rot=l[2] if len(l)>2 else (math.atan2(n[2]-l[1],n[1]-l[0]) if n else 0); cl=l[3] if len(l)>2 else (n[3]['c'] if n else '')
    P(15 if cl in('primary','secondary','motorway','trunk') else 2,l[0],l[1],rot,int(R0.integers(256)))
tl=collections.defaultdict(list); dk=collections.defaultdict(list)
for r in trams:
    if not r['b']:
        q=r['g'].interpolate(.5,normalized=True); tl[ck(q.x,q.y)].append(np.asarray(r['g'].simplify(.04).coords))
for r in allb:
    q=r['p3'][len(r['p3'])//2]; dk[ck(q[0],q[1])].append((CLS.index(r['c']) if r['c'] in CLS else 11,r['w'],r['p3']))
bb=collections.defaultdict(list)
for i,b in enumerate(bld): c=b['g'].centroid; bb[ck(c.x,c.y)].append(i)
# Geschäfte aus echten POI-Kategorien (keine Markennamen übernommen)
KIND=dict(cafe=1,coffee_shop=1,bakery=1,restaurant=2,casual_eatery=2,bar=2,fast_food_restaurant=2,fashion_and_apparel_store=3,shopping=3,shoe_store=3,jewelry_store=4,flowers_and_gifts_store=5,food_and_beverage_store=6,grocery_store=6,bank_or_credit_union=7,pharmacy_and_drug_store=8,hotel=9,electronics_store=3,books_music_and_video_store=5,personal_care_and_beauty_store=3,art_gallery=5,specialty_store=5,hardware_home_and_garden_store=5,sporting_goods_store=3,second_hand_store=5,personal_or_beauty_service=5)
# Art des Hauses für die Innenräume, solange kein Geschäft darin ist: 10 Kirche, 11 Museum und Amt, 12 Schule, 13 Spital, 14 Halle für Sport und Bühne, 15 Bahnhof und Terminal
ART={**dict.fromkeys(('church','chapel','cathedral','mosque','synagogue','temple','shrine','monastery','religious'),10),**dict.fromkeys(('museum','civic','government','public','townhall','palace','castle','library','fire_station','police','courthouse'),11),**dict.fromkeys(('school','university','college','kindergarten','dormitory'),12),**dict.fromkeys(('hospital','clinic'),13),**dict.fromkeys(('sports_centre','sports_hall','stadium','theatre','grandstand','pavilion','cinema'),14),**dict.fromkeys(('train_station','transportation'),15)}
tb=STRtree([b['g'] for b in bld]); shop=collections.defaultdict(collections.Counter)
pl=load('place',['geometry','basic_category'])
pts=[p for p in pl if p['basic_category'] in KIND]; ip,ib=tb.query_nearest([p['g'] for p in pts],max_distance=6,all_matches=False)
for a,b in zip(ip,ib): shop[int(b)][KIND[pts[a]['basic_category']]]+=1
print('shops',len(shop), flush=True)
# Häuser, durch die die oberirdische U-Bahn-Trasse führt (Stationsgebäude): dort steht das eigene Modell aus ubahn.py
SKIP=set()
WMAT={'brick':1,'glass':2,'metal':3,'concrete':4,'wood':5,'stone':6,'plaster':7}; DMAT={'roof_tiles':1,'metal':2,'copper':3,'grass':4,'glass':5,'gravel':6,'concrete':6,'tar_paper':7,'slate':8,'eternit':8}
def rgb565(c,sat,lo,hi,dach=False):
    # Farbe aus der Karte als 16 Bit; grelle Platzhalterfarben werden auf Putz- und Dachtöne gezähmt. 0 = unbekannt
    if c is None: return 0
    if isinstance(c,str):
        if not re.fullmatch('#[0-9a-fA-F]{6}',c): return 0
        c=[int(c[j:j+2],16) for j in (1,3,5)]
    h,s,v=colorsys.rgb_to_hsv(*[x/255 for x in c])
    if ZIEL and dach and .2<h<.42 and s>.3: h,s,v=.24,.34,.4                     # Dachgärten statt Neongrün
    if ZIEL and dach and .5<h<.68: s,v=min(s,.1),min(v,.44 if s<.3 else .5)      # Schiefer und Blech, nicht himmelblau
    r,g,b=colorsys.hsv_to_rgb(h,min(s,sat),min(hi,max(lo,v))); return max(1,round(r*31)<<11|round(g*63)<<5|round(b*31))
SATT=.2 if ZIEL=='dubai' else .55      # gemalte Kartenfarben sind dort oft grell
def farben(b): return rgb565(b.get('fc') if b.get('fc')!='#000000' else None,SATT if not ZIEL or b['H']+(b.get('mn') or 0)<45 else .2,.3,.97),rgb565(b.get('rc'),.62,.16,.92,True),WMAT.get(b.get('fm'),0)|DMAT.get(b.get('rm'),0)<<4
UB='src/reise/metro.json' if ZIEL=='dubai' else 'public/%s/ubahn.json'%(ZIEL or 'world')
ANG=set()
if os.path.exists(UB):
    for L_,l in json.load(open(UB)).items():
        n=len(l['x']); z=[shapely.LineString([(l['x'][i],l['z'][i]),(l['x'][i+1],l['z'][i+1])]).buffer(5) for i,c in enumerate(l['k']) if c!='u']
        for s in l['st']:
            if s['k']=='e': u=(math.sin(s['yaw'])*61,math.cos(s['yaw'])*61); z.append(shapely.LineString([(s['x']-u[0],s['z']-u[1]),(s['x']+u[0],s['z']+u[1])]).buffer(9.2,cap_style='flat'))
        for g in z:
            for i in tb.query(g):
                b=bld[i]; a=b['g'].intersection(g).area
                if a>3 and b['mn']<14 and b['H']+b.get('mn',0)>3:
                    r_=max(polys(b['g'].difference(g.buffer(1.2))),key=lambda q:q.area,default=None) if ZIEL else None      # Große Häuser neben der Metro werden nur ausgeschnitten
                    if r_ is not None and r_.area>.55*b['g'].area and r_.area>60: b['g']=r_.simplify(.05); ANG.add(int(i))
                    else: SKIP.add(int(i))
    print('entfernt',len(SKIP),'angeschnitten',len(ANG),'groß',[(round(bld[i]['g'].area),round(bld[i]['H'])) for i in SKIP if bld[i]['g'].area>2500],flush=True)
def chunk(k):
    cx,cz=k; x0,z0=cx*CH,cz*CH; box=shapely.box(x0,z0,x0+CH,z0+CH); o=bytearray()
    q=lambda x,z:struct.pack('<hh',max(-32767,min(32767,round((x-x0)*Q))),max(-32767,min(32767,round((z-z0)*Q))))
    def ring(c):
        b=bytearray(struct.pack('<H',len(c)))
        for p in c: b+=q(p[0],p[1])
        return b
    L=[i for i in bb.get(k,[]) if i not in SKIP]; o+=struct.pack('<H',len(L))
    for i in L:
        b=bld[i]; g=b['g']; c=np.asarray(g.exterior.coords)[:-1]; hs=dem(c[:,0],c[:,1]); sh=shop.get(i)
        if ZIEL and VORF.intersects(g): sh=None; b['s']=9 if b['s']==8 else b['s']      # Terminals und Hallen am Vorfeld ohne Auslagen
        kd=sh.most_common(1)[0][0] if sh else ART.get(b['cls'],0)
        R=[g.exterior,*g.interiors]; wf,df,mt=farben(b)
        o+=struct.pack('<BBBBHHHHHBBB',b['s'],b['seed'],min(b['F'],255),min(255,kd|((min(sh.total(),15) if sh else 0)<<4)),round(b['H']*20),max(0,round((hs.min()-100)*HY)),round(min(b['mn'],300)*20),wf,df,mt,min(255,int((hs.max()-hs.min())*10)),len(R))
        for r,(cv,st) in zip(R,b['edges']):
            o+=ring(list(r.coords)[:-1]); o+=bytes([0 if (s and v<=0) else 1 if v<=0 else min(255,2+round(v)) for v,s in zip(cv,st)])
        rf=b['roof'] or []; o+=struct.pack('<B',min(255,len(rf)))
        for f in rf[:255]:
            f=np.asarray(f)
            if len(f)>127: f=f[np.linspace(0,len(f)-1,127).astype(int)]
            ho=max(p[2] for p in f)>12.7; hs=2.5 if ho else 20      # Turmhelme über 12,7 m in grobem Maßstab, Bit 7 zeigt es an
            o+=struct.pack('<B',len(f)|(128 if ho else 0))
            for p in f: o+=q(p[0],p[1])+struct.pack('<B',min(255,round(p[2]*hs)))
    try: gr,rd=ground(box)
    except Exception as e: print('ground',k,e); gr=[(4,box)]; rd=shapely.Polygon()
    gp=[]
    for l,p in gr:
        p=p.simplify(.03) if p.simplify(.03).is_valid else p
        if p.area>.05: gp.append((l,p))
    o+=struct.pack('<H',len(gp))
    for l,p in gp:
        R=[p.exterior,*[r for r in p.interiors if shapely.Polygon(r).area>.05]]; o+=struct.pack('<BB',l,min(255,len(R)))
        for r in R[:255]: o+=ring(list(r.coords)[:-1])
    M=marks.get(k,[]); o+=struct.pack('<H',len(M))
    for t,p,w in M: o+=struct.pack('<BB',t,min(255,round(w*10)))+ring(p)
    T=tl.get(k,[]); o+=struct.pack('<H',len(T))
    for p in T: o+=ring(p)
    D=dk.get(k,[]); o+=struct.pack('<H',len(D))
    for c,w,p in D:
        o+=struct.pack('<BBH',c,round(w*10),len(p))
        for v in p: o+=q(v[0],v[1])+struct.pack('<H',max(0,round((v[2]-100)*HY)))
    pr=props.get(k,[]); o+=struct.pack('<H',len(pr))
    for t,x,z,r,v in pr: o+=struct.pack('<B',t)+q(x,z)+struct.pack('<BB',int((r%6.28319)/6.28319*256)%256,v)
    return k,bytes(o),[(l,p) for l,p in gp]
if __name__=='__main__':
    ks=[(x,z) for z in range(CZ0,CZ1) for x in range(CX0,CX1)]
    if len(sys.argv)>2: a_=[int(v) for v in sys.argv[2].split(',')]; ks=[(x,z) for x,z in ks if a_[0]<=x<a_[1] and a_[2]<=z<a_[3]]   # nur ein Ausschnitt: x0,x1,z0,z1
    done={}; cov=[]
    with mp.get_context('fork').Pool(4) as pool:
        for k,b,gp in pool.imap_unordered(chunk,ks,chunksize=8):
            done[k]=b; cov.append(gp)
            if len(done)%300==0: print(len(done),flush=True)
    reg=collections.defaultdict(list); idx={}
    for k in ks: reg[((k[0]-CX0)//RG,(k[1]-CZ0)//RG)].append(k)
    for r,kk in reg.items():
        blob=b''.join(done[k] for k in kk); idx[f'{r[0]}_{r[1]}']=[[k[0],k[1],len(done[k])] for k in kk]
        open(f'{OUT}/r_{r[0]}_{r[1]}.bin','wb').write(gzip.compress(blob,9))
    json.dump(dict(q=Q,chunk=CH,region=RG,cx0=CX0,cz0=CZ0,cx1=CX1,cz1=CZ1,grid=G,hw=HG.shape[1],hh=HG.shape[0],lon0=LON0,lat0=LAT0,kx=KX,ky=KY,hs=HS,hy=HY,off=OFF,regions=idx),open(f'{OUT}/meta.json','w'),separators=(',',':'))
    h=np.clip((HG-100)/HS,0,65535).astype(int); open(f'{OUT}/height.bin','wb').write(gzip.compress(np.diff(np.diff(h,axis=1,prepend=0),axis=0,prepend=0).astype('<i2').tobytes(),9))   # zweifache Differenz: Zeile und Spalte
    json.dump(AJS,open(f'{OUT}/airport.json','w'),separators=(',',':'))
    if os.path.exists(f'{GEO}/haus.json'):                   # Stadtführer: Adressen, Bauzeit, Architekten
        H=json.load(open(f'{GEO}/haus.json')); S=sorted({h[6] for h in H}); I={s:i for i,s in enumerate(S)}; q=lambda t:re.sub(r'\s+',' ',t.replace('"','')).strip(' ,;-')
        open(f'{OUT}/haus.bin','wb').write(gzip.compress(json.dumps(dict(s=S,h=[[h[0],h[1],h[2],h[3],q(h[4]),q(h[5]),I[h[6]],h[7]] for h in H]),ensure_ascii=False,separators=(',',':')).encode(),9))
    open(f'{OUT}/roads.bin','wb').write(gzip.compress(open(f'{GEO}/roads.json','rb').read(),9))
    json.dump(lms,open(f'{OUT}/landmarks.json','w'),separators=(',',':'))
    pickle.dump(cov,open(f'{GEO}/cov.pkl','wb'))
    print('fertig',sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT))/1e6,'MB')
