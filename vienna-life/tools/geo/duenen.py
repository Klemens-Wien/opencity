"""Hohes Dünenfeld rund um das Wüstencamp: duenen.py <basis height.bin>  (nur offenes Wüstenland aus wueste.npy, Straßen und Häuser bleiben)"""
import sys,json,gzip,math,os,numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
G=os.environ['GEO']; CX,CZ=8500,14650; m=json.load(open('public/dubai/meta.json')); W=json.load(open('tools/geo/reiseziele.json'))['dubai']; hw,hh,g=m['hw'],m['hh'],m['grid']
h=np.cumsum(np.cumsum(np.frombuffer(gzip.decompress(open(sys.argv[1],'rb').read()),'<i2').reshape(hh,hw).astype(np.int64),0),1)&65535; H=h*m['hs']
X,Z=np.meshgrid(m['cx0']*m['chunk']+np.arange(hw)*g,m['cz0']*m['chunk']+np.arange(hh)*g); d=np.load(G+'/dem.npz'); w=np.load(G+'/wueste.npy'); n=2**int(d['Z'])
lon=m['lon0']+X/m['kx']; lat=np.radians(m['lat0']-Z/m['ky']); a=map_coordinates(w,[((1-np.arcsinh(np.tan(lat))/math.pi)/2*n-d['y0'])*256,((lon+180)/360*n-d['x0'])*256],order=1)
R=np.hypot(X-CX,Z-CZ); M=np.clip((2600-R)/900,0,1)*np.clip((R-42)/95,0,1); M=M*M*(3-2*M)*np.clip((a-.02)/.3,0,1); M=gaussian_filter(M,1.5)
rs=np.random.default_rng(11); N=lambda s:(lambda q:q/q.std())(gaussian_filter(rs.standard_normal(H.shape),s/g))
u=(X*.80+Z*.60)/235+N(240)*.40+N(85)*.07; r=u-np.floor(u); k=np.where(r<.74,(r/.74)**1.5,((1-r)/.26)**.85)
f=np.clip((80-R)/46,0,1); f=f*f*(3-2*f); H=H*(1-f)+H[R<40].mean()*f   # ebener Lagerplatz
D=gaussian_filter(k*(6+13*np.clip(N(310)*.5+.55,0,1.3)),.45)*M; h=np.clip((H+D)/m['hs'],0,65535).astype(int)
open('public/dubai/height.bin','wb').write(gzip.compress(np.diff(np.diff(h,axis=1,prepend=0),axis=0,prepend=0).astype('<i2').tobytes(),9)); i=(R<1200); print('höchste Düne',D.max().round(1),'Mittel',D[i].mean().round(1),'steilste',np.degrees(np.arctan(np.hypot(*np.gradient(H+D,g))[i].max())).round(0))
