"""Wald und Gewässer: Bäche im Grünen sowie Quellen, Gipfel, Aussichten, Höhlen, Rastplätze aus Overture Maps -> public/world/wald.json
Aufruf: GEO=<Ordner mit Parquet-Dateien> python3 tools/geo/wald.py"""
import os, json, numpy as np, pyarrow.parquet as pq
from shapely import wkb
from shapely.geometry import LineString
G=os.environ['GEO']+'/'; m=json.load(open('public/world/meta.json')); W,Hh,g=m['hw'],m['hh'],m['grid']; X0,Z0=m['cx0']*256,m['cz0']*256; X1,Z1=m['cx1']*256,m['cz1']*256
HS=m.get('hs',.01)
import gzip; _b=open('public/world/height.bin','rb').read(); _b=gzip.decompress(_b) if _b[:2]==b'\x1f\x8b' else _b
d=np.frombuffer(_b,'<i2')
H=np.cumsum(np.cumsum(d.reshape(Hh,W).astype(np.int64),1),0).astype(np.uint16).astype(float)*HS+100
def h(x,z):
    u=np.clip((x-X0)/g,0,W-1.01); v=np.clip((z-Z0)/g,0,Hh-1.01); i,j=int(u),int(v); a,b=u-i,v-j; return (H[j,i]*(1-a)+H[j,i+1]*a)*(1-b)+(H[j+1,i]*(1-a)+H[j+1,i+1]*a)*b
P=lambda a,b:((a-m['lon0'])*m['kx'],(m['lat0']-b)*m['ky']); ok=lambda x,z,r=40: X0+r<x<X1-r and Z0+r<z<Z1-r
nm=lambda r:((r.get('names') or {}).get('primary') or '')
B=[]
for r in pq.read_table(G+'water.parquet',columns=['geometry','subtype','class','names']).to_pylist():
    if r['class'] not in ('stream',): continue
    L=wkb.loads(r['geometry']); 
    for l in (L.geoms if hasattr(L,'geoms') else [L]):
        if l.geom_type!='LineString': continue
        q=np.array([P(*c[:2]) for c in l.coords]); l=LineString(q)
        if l.length<25: continue
        n=int(l.length/5)+1; q=np.array([l.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,n+1)])
        # in die Talsohle rücken: seitlich bis 7 m zum tiefsten Punkt, danach glätten
        t=np.gradient(q,axis=0); t/=np.hypot(*t.T)[:,None]+1e-9; o=np.zeros(len(q))
        for i,(x,z) in enumerate(q): o[i]=min(np.arange(-7,7.1,1),key=lambda s:h(x-t[i,1]*s,z+t[i,0]*s)+abs(s)*.03)
        for _ in range(6): o=np.convolve(np.pad(o,1,mode='edge'),[.25,.5,.25],'valid')
        q=q+np.c_[-t[:,1],t[:,0]]*o[:,None]; q=q[[ok(x,z) for x,z in q]]
        if len(q)<5: continue
        if h(*q[0])<h(*q[-1]): q=q[::-1]
        l2=LineString(q).simplify(.7); B.append([nm(r),round(h(*q[0])),[round(v*2) for v in np.array(l2.coords).ravel()]])
O=[]
def add(t,r):
    p=wkb.loads(r['geometry']).representative_point(); x,z=P(p.x,p.y)
    if ok(x,z) and (t!='tafel' or x<-5500): O.append([t,nm(r),round(x,1),round(z,1)])
for f,M in (('water',{'spring':'quelle','waterfall':'fall'}),('land',{'peak':'gipfel','cave_entrance':'hoehle'}),('infrastructure',{'viewpoint':'blick','information':'tafel'})):
    for r in pq.read_table(G+f+'.parquet',columns=['geometry','class','names']).to_pylist():
        if r['class'] in M: add(M[r['class']],r)
for b in B:  # Differenzen sparen Platz
    q=b[2]; b[2]=q[:2]+[q[i]-q[i-2] for i in range(2,len(q))]
json.dump(dict(bach=B,ort=O),open('public/world/wald.json','w'),separators=(',',':'),ensure_ascii=False)
import collections; print(len(B),collections.Counter(o[0] for o in O),os.path.getsize('public/world/wald.json'),H.min(),H.max())
