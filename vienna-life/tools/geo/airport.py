"""Flughafen Wien aus OSM: Pisten, Rollwege, Vorfelder, Standplätze. Liefert Flächen und Markierungen für chunks.py und schreibt public/world/airport.json."""
from common import *
import json, collections
from shapely import STRtree
from shapely.ops import substring
def seven(ch):                                     # Pistenziffern als Striche in einem Feld 0..1 x 0..2
    return {'1':[[(.5,0),(.5,2)],[(.5,2),(.25,1.6)]],'2':[[(0,2),(1,2),(1,1.1),(0,.7),(0,0),(1,0)]],'3':[[(0,2),(1,2),(1,0),(0,0)],[(.3,1.05),(1,1.05)]],'4':[[(.75,0),(.75,2),(0,.6),(1,.6)]],'0':[[(0,0),(1,0),(1,2),(0,2),(0,0)]],'5':[[(1,2),(0,2),(0,1.1),(1,.9),(1,0),(0,0)]],'7':[[(0,2),(1,2),(.3,0)]],'8':[[(0,0),(1,0),(1,2),(0,2),(0,0)],[(0,1),(1,1)]],'6':[[(1,2),(0,1.2),(0,0),(1,0),(1,1),(0,1)]],'9':[[(0,0),(1,.8),(1,2),(0,2),(0,1),(1,1)]]}[ch]
def build(inf, bld, lu):
    if ZIEL and W.get('piste'): # stückweise eingetragene Pisten zu ganzen verbinden, kurze Modellflugplätze weglassen
        rl=[x for x in inf if x['class']=='runway' and x['g'].geom_type=='LineString']; byr=collections.defaultdict(list)
        for x in rl: byr[dict(x['source_tags'] or []).get('ref')].append(x)
        inf=[x for x in inf if x['class']!='runway']
        for r,L in byr.items():
            P=np.array([p for x in L for p in x['g'].coords]); c=P.mean(0); u=np.linalg.svd(P-c,full_matrices=False)[2][0]; t=(P-c)@u; a,b=c+u*t.min(),c+u*t.max()
            if t.max()-t.min()>=W['piste']: inf.append({**L[0],'g':shapely.LineString([a,b])})
    inf=[x for x in inf if x['class']!='runway' or not dict(x['source_tags'] or []).get('ref','1').startswith('H')]   # Hubschrauberflächen sind keine Pisten
    A=[x for x in inf if x['class'] in('runway','taxiway','taxilane','stopway','apron','helipad','airport_gate')]
    tag=lambda x:dict(x['source_tags'] or [])
    P13=[];P14=[];M=[]                              # Markierungen: Art, Punkte, Breite. 5 = gelb, 6 = Pistenweiß
    def line(t,g,w,step=180):
        for h in polylines(g):
            n=max(1,math.ceil(h.length/step))
            for i in range(n):
                q=substring(h,h.length*i/n,h.length*(i+1)/n)
                if q.geom_type=='LineString' and q.length>.05: M.append((t,list(q.coords),w))
    def polylines(g): return [g] if g.geom_type=='LineString' else [h for h in getattr(g,'geoms',[]) if h.geom_type=='LineString']
    rw=[]
    for x in A:
        c=x['class']; g=x['g']
        if c=='runway':
            a,b=np.array(g.coords[0]),np.array(g.coords[-1])
            if a[0]>b[0]: a,b=b,a
            r=tag(x).get('ref','11/29').replace('L','').replace('R','').replace('C',''); s=shapely.LineString([a,b]); d=(b-a)/s.length; n=np.array([-d[1],d[0]]); P13.append(s.buffer(30 if not ZIEL else float(tag(x).get('width') or 45)/2+7.5,cap_style='square')); L=s.length
            # Kennung am Anfang: Kurs in Zehnergrad
            hd=lambda v:(round(math.degrees(math.atan2(v[0],-v[1]))/10)%36) or 36
            if r=='11/29' and ZIEL: e_=hd(d); r=f'{e_:02d}/{(e_+18-1)%36+1:02d}'
            ends=sorted(r.split('/'),key=lambda e:abs(((int(e)-hd(d)+18)%36)-18)); rw.append(dict(id=r,a=[round(float(v),2) for v in a],b=[round(float(v),2) for v in b],w=float(tag(x).get('width') or 45) if ZIEL else 45,na=ends[0],nb=ends[1],ya=round(float(dem(*a)[0]),2),yb=round(float(dem(*b)[0]),2)))
            for o in(-22,22): line(6,shapely.LineString([a+n*o,b+n*o]),.9)
            for k in np.arange(95,L-95,50): line(6,shapely.LineString([a+d*k,a+d*(k+30)]),.9)
            for p,v,name in((a,d,ends[0]),(b,-d,ends[1])):
                m=np.array([-v[1],v[0]])
                for i in range(6):
                    for sg in(-1,1): line(6,shapely.LineString([p+v*6+m*sg*(2.7+i*3.45),p+v*36+m*sg*(2.7+i*3.45)]),1.8)
                for sg in(-1,1):
                    line(6,shapely.LineString([p+v*400+m*sg*9,p+v*445+m*sg*9]),6)
                    for q,k in((150,3),(300,2),(600,2),(750,1),(900,1)):
                        for i in range(k): line(6,shapely.LineString([p+v*q+m*sg*(8+i*3.3),p+v*(q+22.5)+m*sg*(8+i*3.3)]),2.2)
                for i,ch in enumerate(name):       # Ziffern lesbar für anfliegende Flugzeuge
                    for st in seven(ch): line(6,shapely.LineString([p+v*(48+y*6.5)+m*((i-.5)*8.6-2.4+u*4.8) for u,y in st]),1.5)
        elif c=='stopway' and g.geom_type=='LineString': P13.append(g.buffer(22.5,cap_style='flat'))
        elif c in('taxiway','taxilane') and g.geom_type=='LineString':
            P13.append(g.buffer(12 if c=='taxiway' else 9,quad_segs=3)); line(5,g,.35)
        elif c in('apron','helipad') and g.geom_type in('Polygon','MultiPolygon'): P14.append(shapely.make_valid(g))
    tx=shapely.union_all([p for p in P13]); ap=shapely.union_all(P14)
    # Rollgraph
    nodes={};NX=[];E=[]
    def nd(p):
        k=(round(p[0],1),round(p[1],1))
        if k not in nodes: nodes[k]=len(NX); NX.append([round(p[0],1),round(p[1],1)])
        return nodes[k]
    lines=[(x['class'],x['g']) for x in A if x['class'] in('taxiway','taxilane','runway') and x['g'].geom_type=='LineString']
    for c,g in lines:
        k=[nd(p) for p in g.coords]
        for i,j in zip(k,k[1:]):
            if i!=j: E.append([i,j,dict(taxiway=0,taxilane=1,runway=2)[c]])
    from scipy.spatial import cKDTree
    # Offene Enden an die nächste Linie anschließen
    deg=collections.Counter(i for e in E for i in e[:2]); T=cKDTree(np.array(NX,float).reshape(-1,2))
    for i in [i for i in deg if deg[i]==1]:
        for j in T.query_ball_point(NX[i],16):
            if j!=i and not any({i,j}=={e[0],e[1]} for e in E): E.append([i,j,1]); break
    # Standplätze an den Piers: Nase zur Fassade
    zone=ap.union(tx).buffer(260); shapely.prepare(zone)
    near=[b for b in bld if (13200<b['g'].centroid.x<14900 and 9200<b['g'].centroid.y<10400 if not ZIEL else zone.contains(b['g'].centroid))]; TB=STRtree([b['g'] for b in near]); term=[b['g'] for b in near if re_(b['name']) or ZIEL and b['g'].area>2500]
    U=shapely.union_all([g.buffer(.4) for g in term]).buffer(-.4); allB=shapely.union_all([b['g'] for b in near]); pave=ap.union(tx); st=[]; shapely.prepare(allB)
    def frame(n,u,L,W,back=0): return shapely.Polygon([n+u*(-back)+np.array([-u[1],u[0]])*s for s in(-W/2,W/2)]+[n+u*L+np.array([-u[1],u[0]])*s for s in(W/2,-W/2)])
    for x in sorted([x for x in A if x['class']=='airport_gate'],key=lambda x:tag(x).get('ref','')):
        ref=tag(x).get('ref','').split('/')[-1]; p=x['g']
        best=None
        for q in polys(U):
            for r in [q.exterior]:
                s=r.project(p); 
                if r.distance(p)>45: continue
                for ds in np.arange(-34,35,4):
                    a=r.interpolate((s+ds-1)%r.length); b=r.interpolate((s+ds+1)%r.length); c_=r.interpolate((s+ds)%r.length); t=np.array([b.x-a.x,b.y-a.y]); l=np.hypot(*t)
                    if l<1.8: continue
                    t/=l; n=np.array([t[1],-t[0]])
                    if q.contains(shapely.Point(c_.x+n[0],c_.y+n[1])): n=-n
                    o=np.array([c_.x,c_.y])+n*13; f=frame(o,n,40,37)
                    if f.intersection(allB).area>1 or any(f.intersection(z['f']).area>25 for z in st) or f.intersection(pave).area<f.area*.8: continue
                    k=abs(ds)+r.distance(p)*.3
                    if best is None or k<best[0]: best=(k,o,n,f,np.array([c_.x,c_.y]))
        if best: _,o,n,f,c_=best; st.append(dict(f=f,ref=ref,x=round(float(o[0]),2),z=round(float(o[1]),2),yaw=round(math.atan2(-n[0],-n[1]),4),gx=round(float(c_[0]),2),gz=round(float(c_[1]),2),k='gate'))
    # Freie Positionen auf dem Vorfeld und der allgemeinen Luftfahrt
    def rows(g,L,W,kind,mx,yaw=None):
        n0=len(st)
        for q in polys(g):
            if q.area<L*W*2: continue
            qi=q.buffer(-1); shapely.prepare(qi)
            r=np.asarray(q.minimum_rotated_rectangle.exterior.coords); e=r[1]-r[0]; e2=r[2]-r[1]; u=(e if np.hypot(*e)>np.hypot(*e2) else e2); u=u/np.hypot(*u); v=np.array([-u[1],u[0]]); c=np.array(q.centroid.coords[0]); R=np.hypot(e[0]+e2[0],e[1]+e2[1])/2
            for i in np.arange(-R,R,W+3):
                for j in np.arange(-R,R,L*2+16):
                    if len(st)-n0>=mx: return
                    o=c+u*i+v*j; f=frame(o,-v,L,W)
                    if not qi.contains(f) or allF.intersects(f) or f.intersects(core): continue
                    if any(f.intersects(z['f']) for z in st): continue
                    st.append(dict(f=f,ref=kind[0]+str(len(st)-n0+1),x=round(float(o[0]),2),z=round(float(o[1]),2),yaw=round(math.atan2(v[0],v[1]),4),k=kind[1]))
    near2=near if ZIEL else [b for b in bld if 11500<b['g'].centroid.x<17500 and 8200<b['g'].centroid.y<13800]; allB=shapely.union_all([b['g'] for b in near2]); allF=allB.buffer(4); core=shapely.union_all([g.buffer(9) for c,g in lines]); shapely.prepare(allF); shapely.prepare(core)
    aps=sorted(P14,key=lambda g:g.centroid.x); ist=lambda g:any(math.hypot(g.centroid.x-x,g.centroid.y-y)<r for x,y,r in W.get('ga',[])) if ZIEL else g.centroid.x<13000; ga=[g for g in aps if ist(g)]; mid=[g for g in aps if not ist(g)]
    for g in ga: rows(g,12,13,('GA','ga'),9)
    for g in ga: rows(g,20,20,('J','jet'),4)
    for g in mid: rows(g,40,38,('V','gate'),7)
    for z in st: z['y']=round(float(dem(z['x'],z['z'])[0]),2); line(5,shapely.LineString([(z['x']-math.sin(z['yaw'])*k,z['z']-math.cos(z['yaw'])*k) for k in(-3,30 if z['k']=='gate' else 9)]),.3)
    hp=[x['g'].centroid for x in A if x['class']=='helipad']
    if ZIEL: # Pisten, die in mehreren Stücken eingetragen sind, zu einer verbinden
        i=0
        while i<len(rw):
            for j in range(i+1,len(rw)):
                A,B=rw[i],rw[j]
                for (e,ye,o,yo) in (('b','yb','a','ya'),('a','ya','b','yb')):
                    if math.dist(A[e],B[o])<3: A[e],A[ye]=B[e],B[ye]; rw.pop(j); break
                else: continue
                break
            else: i+=1
        rw.sort(key=lambda r:-math.dist(r['a'],r['b']))
    js=dict(runways=rw,nodes=NX,edges=E,stands=[{k:v for k,v in z.items() if k!='f'} for z in st],heli=[[round(p.x,2),round(p.y,2),round(float(dem(p.x,p.y)[0]),2)] for p in hp],aprons=[[[round(x,1),round(y,1)] for x,y in p.exterior.simplify(1).coords] for g in P14 for p in polys(g)])
    for r in rw:      # Parallele Pisten mit gleichem Namen: links und rechts aus der Lage
        for s in rw:
            if s is r or s['na']!=r['na'] or r['na'][-1] in 'LRC': continue
            dx,dz=r['b'][0]-r['a'][0],r['b'][1]-r['a'][1]; seite=dx*(s['a'][1]-r['a'][1])-dz*(s['a'][0]-r['a'][0]); na,nb=r['na'],r['nb']
            r['na'],r['nb'],s['na'],s['nb']=(na+'L',nb+'R',na+'R',nb+'L') if seite>0 else (na+'R',nb+'L',na+'L',nb+'R'); r['id']=r['na']+'/'+r['nb']; s['id']=s['na']+'/'+s['nb']
    print('Flughafen: Rollknoten',len(NX),'Stände',collections.Counter(z['k'] for z in st),[ (r['id'],r['na'],r['nb'],r['ya'],r['yb']) for r in rw],flush=True)
    return tx,ap,M,js
def re_(n): return n and any(k in n for k in('Pier','Terminal'))
