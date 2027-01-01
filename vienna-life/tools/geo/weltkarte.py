import json,shapely,sys
from shapely.geometry import shape,box
D=json.load(open(sys.argv[1]+'/package/countries-50m.json')); sx,sy=D['transform']['scale']; tx,ty=D['transform']['translate']; A=[]
for a in D['arcs']:
    x=y=0; p=[]
    for dx,dy in a: x+=dx; y+=dy; p.append((x*sx+tx,y*sy+ty))
    A.append(p)
ring=lambda r:[q for i,k in enumerate(r) for q in (A[k] if k>=0 else A[~k][::-1])[1 if i else 0:]]
B=box(-26,12,72,66); out=[]
for g in D['objects']['countries']['geometries']:
    if g['type'] not in('Polygon','MultiPolygon'): continue
    P=[g['arcs']] if g['type']=='Polygon' else g['arcs']; M=shapely.MultiPolygon([shapely.Polygon(ring(q[0]),[ring(h) for h in q[1:]]).buffer(0) for q in P if len(ring(q[0]))>3] and [x for q in P if len(ring(q[0]))>3 for x in (lambda b:[b] if b.geom_type=='Polygon' else list(b.geoms))(shapely.Polygon(ring(q[0])).buffer(0))]).buffer(0).intersection(B).simplify(.045)
    for p in ([M] if M.geom_type=='Polygon' else list(getattr(M,'geoms',[]))):
        if p.geom_type=='Polygon' and p.area>.03: out.append([v for x,y in p.exterior.coords for v in(round(x*50),round(y*50))])
json.dump(out,open(sys.argv[2],'w'),separators=(',',':')); print(len(out),sum(map(len,out))//2)
