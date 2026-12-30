"""Ebnet das Höhenmodell auf dem Flughafengelände: Pisten und Vorfelder sind in Wirklichkeit planiert, das Geländemodell rauscht dort."""
import numpy as np, math, os, shapely, pyarrow.parquet as pq
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
G=os.environ.get('GEO','.'); d=dict(np.load(f'{G}/dem.npz'))
if 'flat' not in d:
    H=d['H']; n=2**int(d['Z']); im=Image.new('L',H.shape[::-1]); dr=ImageDraw.Draw(im)
    f=lambda p:[(((x+180)/360*n-d['x0'])*256,((1-math.asinh(math.tan(math.radians(y)))/math.pi)/2*n-d['y0'])*256) for x,y in p]
    t=pq.read_table(f'{G}/infrastructure.parquet',columns=['class','geometry']).to_pylist()
    for x in t:
        g=x['class'] in('runway','taxiway','taxilane','stopway','apron') and shapely.from_wkb(x['geometry'])
        if not g: continue
        g=g.buffer(.0011) if g.geom_type=='LineString' else g.buffer(.0004)
        for p in getattr(g,'geoms',[g]): dr.polygon(f(p.exterior.coords),fill=255)
    m=np.clip(gaussian_filter(np.array(im)/255.,9)*1.6,0,1); w=gaussian_filter(m,26)+1e-6; d['H']=H*(1-m)+gaussian_filter(H*m,26)/w*m; d['flat']=1; np.savez(f'{G}/dem.npz',**d); print('geebnet',round((m>.5).sum()*(9.55/1.5)**2/1e6,1),'km2')
