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

# Reiseziele: Meer und Seen sind eben, Meeresboden aus dem Höhenmodell entfällt
ZIEL=os.environ.get('ZIEL')
if ZIEL and 'see' not in d:
    import json; W=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'reiseziele.json')))[ZIEL]
    d=dict(np.load(f'{G}/dem.npz')); H=d['H']; n=2**int(d['Z']); mpp=40075016*math.cos(math.radians(W['lat0']))/n/256
    f=lambda p:[(((x+180)/360*n-d['x0'])*256,((1-math.asinh(math.tan(math.radians(y)))/math.pi)/2*n-d['y0'])*256) for x,y in p]
    meer=np.zeros(H.shape,bool); nS=0
    for x in pq.read_table(f'{G}/water.parquet',columns=['subtype','class','geometry']).to_pylist():
        g=shapely.from_wkb(x['geometry'])
        if g.geom_type not in('Polygon','MultiPolygon') or x['class'] in('swimming_pool','cape','bay','waterfall'): continue
        oc=x['subtype']=='ocean'
        if not oc and g.area*111200**2*math.cos(math.radians(W['lat0']))<6000: continue
        im=Image.new('L',H.shape[::-1]); dr=ImageDraw.Draw(im)
        for p in getattr(g,'geoms',[g]):
            dr.polygon(f(p.exterior.coords),fill=1)
            for r in p.interiors: dr.polygon(f(r.coords),fill=0)
        m=np.array(im)>0
        if not m.any(): continue
        if oc: meer|=m; continue
        if x['class'] in('river','canal','stream') : continue
        H[m]=np.median(H[m]); nS+=1
        from scipy.ndimage import binary_dilation
        rand=binary_dilation(m,iterations=1)&~m; H[rand]=np.maximum(H[rand],np.median(H[m])+.3)
    if 'meer' in W:
        H[:]=np.where(meer,0,np.maximum(H,.9)); H[meer]=0
    d['H']=H; d['see']=1; np.savez(f'{G}/dem.npz',**d); print('Meer',round(meer.sum()*mpp**2/1e6,1),'km2, Seen',nS)
