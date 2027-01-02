"""Stellplätze für Privatjets auf dem Vorfeld am Privatterminal eines Reiseziels (fehlen in OSM). Aufruf: ZIEL=… python tools/geo/stellplaetze.py"""
import json,math,os,shapely
z=os.environ['ZIEL']; f=f'public/{z}/airport.json'; A=json.load(open(f)); G=json.load(open('src/reise/orte.json'))[z]['gacenter']; g=shapely.Point(G['x'],G['z'])
if not A["aprons"] or not A["runways"] or not A["stands"]: print("keine Abstellflächen"); raise SystemExit
P=[shapely.make_valid(shapely.Polygon(p)) for p in A['aprons'] if len(p)>3]; Q=[p for p in P if p.distance(g)<260 and p.area>6000]
if not Q:      # Vorfeld in viele kleine Flächen geteilt: zusammenfassen, Häuser abziehen
    import pickle; H=[o['g'].buffer(3) for o in pickle.load(open(os.environ['GEO']+'/buildings.pkl','rb'))[0] if o['g'].distance(g)<400]
    U=shapely.union_all([p.buffer(14) for p in P if p.distance(g)<300]).difference(shapely.union_all(H)); Q=[max(getattr(U,'geoms',[U]),key=lambda p:p.area)]
P=Q; ap=min(P,key=lambda p:p.distance(g))
A['stands']=[s for s in A['stands'] if not str(s.get('ref','')).startswith('PJ')]
alt=[shapely.Point(s['x'],s['z']) for s in A['stands']]; r=min(A['runways'],key=lambda r:shapely.LineString([r['a'],r['b']]).distance(g)); dx,dz=r['b'][0]-r['a'][0],r['b'][1]-r['a'][1]; L=math.hypot(dx,dz); dx/=L; dz/=L
nx,nz=dz,-dx                                                   # Nase zur Piste
if nx*(r['a'][0]-G['x'])+nz*(r['a'][1]-G['z'])<0: nx,nz=-nx,-nz
best=None; c=list(ap.minimum_rotated_rectangle.exterior.coords); ex=max(((c[i],c[i+1]) for i in range(4)),key=lambda e:math.dist(*e)); l=math.dist(*ex); ux,uz=(ex[1][0]-ex[0][0])/l,(ex[1][1]-ex[0][1])/l
for (dx,dz),(mx,mz) in (((dx,dz),(nx,nz)),((ux,uz),(uz,-ux)),((ux,uz),(-uz,ux)),((uz,-ux),(ux,uz)),((uz,-ux),(-ux,-uz))):
  for o in range(0,40,4):
    for reihe in range(-200,200,5):
        R=[]
        for i in range(-9,10):
            x=G['x']+dx*(i*37+o)+mx*reihe; q=G['z']+dz*(i*37+o)+mz*reihe; b=shapely.Polygon([(x+dx*u*16+mx*v*17,q+dz*u*16+mz*v*17) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))])
            if ap.buffer(2).contains(b) and all(b.distance(a)>7 for a in alt): R.append((x,q))
        R=sorted(R,key=lambda p:math.dist(p,(G['x'],G['z'])))[:7]; k=(len(R),-sum(math.dist(p,(G['x'],G['z'])) for p in R))
        if not best or k>best[0]: best=(k,R,(mx,mz))
nx,nz=best[2]
for i,(x,q) in enumerate(best[1]): A['stands'].append(dict(ref=f'PJ{i+1}',x=round(x,2),z=round(q,2),yaw=round(math.atan2(nx,nz),4),y=G['y'],k='jet'))
json.dump(A,open(f,'w'),separators=(',',':')); print(z,len(best[1]),[(round(x),round(q)) for x,q in best[1]],'Terminal',G['x'],G['z'],'Nase',round(nx,3),round(nz,3))
