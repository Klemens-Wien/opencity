"""Tokio, Hongkong, Singapur: Das Höhenmodell misst in dichten Vierteln Dächer und Baumkronen. Abgezogen wird, was die Bebauung erklärt; dann ein tiefer Anteil der Umgebung (das Gefälle bleibt erhalten) und zuletzt ein sanfter Abgleich mit bekannten Höhenpunkten. Läuft vor flatten.py.
Aufruf: GEO=… ZIEL=… python tools/geo/stadtland.py"""
import numpy as np, math, os, json, shapely, shutil, pyarrow.parquet as pq
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, percentile_filter, median_filter, zoom
G=os.environ['GEO']; Z=os.environ['ZIEL']; W=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'reiseziele.json')))[Z]
if not os.path.exists(f'{G}/dem_roh.npz'): shutil.copy(f'{G}/dem.npz',f'{G}/dem_roh.npz')
d=dict(np.load(f'{G}/dem_roh.npz')); H0=d['H'].astype(float); n=2**int(d['Z']); mpp=40075016*math.cos(math.radians(W['lat0']))/n/256
# Bekannte Geländehöhen [Länge, Breite, Meter]
PUNKTE=dict(
 tokio=[(139.7005,35.6595,16),(139.696,35.671,33),(139.6993,35.6764,37),(139.7003,35.6905,37),(139.692,35.689,34),(139.730,35.686,32),(139.737,35.677,9),(139.745,35.676,26),(139.7314,35.6627,30),(139.7293,35.660,24),(139.740,35.6605,18),(139.7454,35.6586,18),(139.7486,35.6575,6),(139.758,35.666,3),(139.765,35.6717,4),(139.767,35.681,4),(139.7528,35.6852,20),(139.7500,35.6933,20),(139.773,35.6985,4),(139.773,35.715,18),(139.7967,35.7148,3),(139.8107,35.7101,2),(139.712,35.665,33),(139.722,35.672,31),(139.710,35.647,16),(139.722,35.651,9),(139.739,35.6285,4),(139.775,35.627,4),(139.78,35.55,6),(139.795,35.655,4),(139.7027,35.670,27),(139.765,35.6995,17),(139.7435,35.694,26),(139.7565,35.6905,5),(139.786,35.683,3),(139.7155,35.690,33),(139.8,35.69,2),(139.729,35.619,5),(139.745,35.645,4)],
 hongkong=[(114.1588,22.282,5),(114.165,22.2785,6),(114.1535,22.2835,14),(114.1505,22.2815,52),(114.1515,22.2785,118),(114.1496,22.2712,392),(114.172,22.2955,5),(114.1715,22.305,6),(114.170,22.319,7),(114.184,22.280,4),(114.173,22.2775,4),(114.182,22.270,6),(114.197,22.2370,4),(114.215,22.286,5),(114.2085,22.316,5),(114.160,22.304,6),(113.93,22.311,7),(113.915,22.296,7),(113.943,22.290,8),(114.1365,22.286,6),(114.205,22.325,7),(114.155,22.248,5)],
 singapur=[(103.8545,1.2868,3),(103.851,1.2835,3),(103.859,1.2835,3),(103.832,1.304,14),(103.839,1.3005,9),(103.8245,1.3065,18),(103.8465,1.2945,46),(103.844,1.283,5),(103.847,1.2805,12),(103.845,1.276,5),(103.828,1.2494,6),(103.819,1.2715,92),(103.99,1.357,7),(104.0,1.35,6),(103.92,1.302,3),(103.863,1.2815,3),(103.8585,1.3015,3),(103.874,1.304,3),(103.815,1.313,24),(103.853,1.307,5),(103.82,1.265,4),(103.985,1.33,6),(103.95,1.33,8)])[Z]
px=lambda lo,la:(((lo+180)/360*n-d['x0'])*256,((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n-d['y0'])*256)
def maske(rows,val,mode='F'):
    im=Image.new(mode,H0.shape[::-1]); dr=ImageDraw.Draw(im)
    for r in rows:
        g=shapely.from_wkb(r['geometry'])
        for p in getattr(g,'geoms',[g]):
            if p.geom_type=='Polygon': dr.polygon([px(x,y) for x,y in p.exterior.coords],fill=val(r)); [dr.polygon([px(x,y) for x,y in q.coords],fill=0) for q in p.interiors]
    return np.array(im)
nass=maske([r for r in pq.read_table(f'{G}/water.parquet',columns=['class','geometry']).to_pylist() if r['class'] not in('bay','cape','waterfall','swimming_pool')],lambda r:1)>0
H=np.clip(H0,-4,960); m=median_filter(H,7); H=np.where(np.abs(H-m)>45,m,H)                   # Ausreißer
land=(~nass).astype(float); gl=lambda A,s,M=land: gaussian_filter(A*M,s/mpp)/(gaussian_filter(M,s/mpp)+1e-4)
H=np.where(nass,gl(np.maximum(H,0),60),H)
typ=dict(tokio=2.6,hongkong=9,singapur=3)[Z]                                                  # Geschoße, wo die Karte keine nennt
D=maske(pq.read_table(f'{G}/building.parquet',columns=['height','num_floors','geometry']).to_pylist(),lambda r:min(float(r['height'] or (r['num_floors'] or typ)*3.2),130.))
dicht=np.clip(gaussian_filter((D>0).astype(float),70/mpp)*5,0 if Z=='hongkong' else .88,1); D=gaussian_filter(np.minimum(D,70),26/mpp); B=H-.62*D
# tiefer Anteil rund 190 m, auf geneigtem Grund
c=4; h,w=(H.shape[0]//c*c,H.shape[1]//c*c); T=gl(B,230); R=(B-T)[:h,:w].reshape(h//c,c,w//c,c).transpose(0,2,1,3).reshape(h//c,w//c,-1); R=np.percentile(R,35,axis=2); R=percentile_filter(R,28,max(3,int(190/mpp/c)|1)); R=zoom(gaussian_filter(R,1.3),c,order=1); R=np.pad(R,((0,H.shape[0]-h),(0,H.shape[1]-w)),mode='edge')
S=np.minimum(T+R,H+1); wild=gaussian_filter(H,1); K=S*dicht+wild*(1-dicht)
# Abgleich mit den bekannten Punkten: weiche, örtlich begrenzte Korrektur
def korr(K,sig):
    num=np.zeros(K.shape); den=np.full(K.shape,.12); yy,xx=np.mgrid[:K.shape[0],:K.shape[1]]
    for lo,la,v in PUNKTE:
        a,b=px(lo,la); i,j=int(b),int(a); e=v-K[max(0,i-2):i+3,max(0,j-2):j+3].mean(); g=np.exp(-((xx-a)**2+(yy-b)**2)*(mpp/sig)**2/2); num+=e*g; den+=g
    return num/den
k1=korr(K,900 if Z!='hongkong' else 420); K=K+k1*np.clip(dicht*1.3+.1,0,1); k2=korr(K,240); K=K+k2
K=np.maximum(gaussian_filter(K,(7 if Z!='hongkong' else 4)/mpp),1.7); ufer=gaussian_filter(land,1)
for lo,la,v in PUNKTE: a,b=px(lo,la); print((lo,la),'soll',v,'roh',round(H0[int(b),int(a)],1),'neu',round(K[int(b),int(a)],1))
d['H']=K.astype(np.float64); np.savez(f'{G}/dem.npz',**d); print(Z,'Korrektur',np.percentile(k1,[1,50,99]).round(1),'Land',np.percentile((K-H0)[land>0],[5,50,95]).round(1))
gy,gx=np.gradient(K); Image.fromarray(np.clip(160-gx*18-gy*18,0,255).astype(np.uint8)).resize((K.shape[1]//2,K.shape[0]//2)).save(f'{G}/../../dem_{Z}.png')
