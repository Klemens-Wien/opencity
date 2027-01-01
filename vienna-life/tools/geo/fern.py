"""Echtes Gelände rund um ein Reiseziel bis etwa 48 km: public/<ziel>/fern.bin = u16 n, f32 x0,z0,schritt, i16 Höhe in Spielmetern*4"""
import os,sys,json,math,io,struct,numpy as np,requests,concurrent.futures as cf
from PIL import Image
from scipy.ndimage import map_coordinates
z=sys.argv[1]; W=json.load(open('tools/geo/reiseziele.json'))[z]; m=json.load(open(f'public/{z}/meta.json')); Z=10; n=2**Z
STEP=400 if z!='riviera' else 420; R=48000; cx=(m['cx0']+m['cx1'])*128; cz=(m['cz0']+m['cz1'])*128; N=2*R//STEP+1; x0=cx-R; z0=cz-R
def t(lon,lat): return (lon+180)/360*n,(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
gx,gz=np.meshgrid(x0+np.arange(N)*STEP,z0+np.arange(N)*STEP); lon=m['lon0']+gx/m['kx']; lat=m['lat0']-gz/m['ky']; a,b=t(lon,lat)
X=range(int(a.min()),int(a.max())+2); Y=range(int(b.min()),int(b.max())+2); H=np.zeros((len(Y)*256,len(X)*256),np.float32)
def g(q):
    r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{q[0]}/{q[1]}.png'); r.raise_for_status(); p=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(np.float32); return q,p[...,0]*256+p[...,1]+p[...,2]/256-32768
with cf.ThreadPoolExecutor(12) as e:
    for (x,y),h in e.map(g,[(x,y) for x in X for y in Y]): H[(y-Y[0])*256:(y-Y[0]+1)*256,(x-X[0])*256:(x-X[0]+1)*256]=h
h=map_coordinates(H,[(b-Y[0])*256-.5,(a-X[0])*256-.5],order=1)
sea='meer' in W; 
if sea: h=np.where(h<=.5,-30,h)
h=h+m['off']
open(f'public/{z}/fern.bin','wb').write(struct.pack('<Hhfff',N,1 if sea else 0,x0,z0,STEP)+np.clip(np.round(h*4),-32768,32767).astype('<i2').tobytes()); print(z,N,h.min(),h.max(),os.path.getsize(f'public/{z}/fern.bin'))
