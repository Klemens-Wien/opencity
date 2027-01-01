"""Gemeinsame Projektion, Gitter und Hilfen des Wien-Weltcompilers."""
import math, os, numpy as np, shapely, pyarrow.parquet as pq
from scipy.ndimage import gaussian_filter, map_coordinates
import json as _json
GEO = os.environ.get('GEO', '.')
ZIEL = os.environ.get('ZIEL')                # Reiseziel aus reiseziele.json; ohne Angabe Wien
W = _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reiseziele.json')))[ZIEL] if ZIEL else {}
LON0, LAT0 = W.get('lon0', 16.3725), W.get('lat0', 48.2085)   # Wien: Stephansplatz = (0,0)
KX = 111320 * math.cos(math.radians(LAT0)); KY = 111200.0
CH = 256; RG = 8                             # Chunk 256 m, Region 8x8 Chunks
CX0, CX1, CZ0, CZ1 = -55, 72, -35, 56        # Chunk-Bereich [min, max)
if ZIEL:
    _b = W['bb']; CX0, CX1 = math.ceil((_b[0]-LON0)*KX/CH), math.floor((_b[2]-LON0)*KX/CH); CZ0, CZ1 = math.ceil((LAT0-_b[3])*KY/CH), math.floor((LAT0-_b[1])*KY/CH)
HS = W.get('hs', .01)                        # Höhenstufe in Metern; gespeichert werden Höhen über 100 m im Spiel
HY = W.get('hy', 50)                         # Teiler für Haus- und Brückenhöhen
OFF = W.get('off', 0)                        # Spielhöhe = Seehöhe + OFF, damit überall Werte ab 100 m herauskommen
Q = 50                                       # 2 cm Quantisierung
def proj(a):
    a = np.asarray(a, float); return np.column_stack([(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KY])
def load(name, cols=None):
    t = pq.read_table(f'{GEO}/{name}.parquet', columns=cols)
    g = shapely.transform(shapely.from_wkb(np.array(t['geometry'].to_pylist(), object)), proj)
    r = t.drop(['geometry']).to_pylist()
    for x, y in zip(r, g): x['g'] = y
    return r
_d = np.load(f'{GEO}/dem.npz'); _H = (gaussian_filter(_d['H'], 1.2) if not ZIEL else gaussian_filter(_d['H'], .8)) + OFF; _n = 2 ** int(_d['Z'])
def dem(x, z):
    x = np.atleast_1d(np.asarray(x, float)); z = np.atleast_1d(np.asarray(z, float))
    lon = LON0 + x / KX; lat = np.radians(LAT0 - z / KY)
    c = ((lon + 180) / 360 * _n - _d['x0']) * 256 - .5
    r = ((1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * _n - _d['y0']) * 256 - .5
    return map_coordinates(_H, [r, c], order=1, mode='nearest')
G = 8                                        # Höhenraster 8 m
gx = np.arange(CX0 * CH, CX1 * CH + 1, G); gz = np.arange(CZ0 * CH, CZ1 * CH + 1, G)
_X, _Z = np.meshgrid(gx, gz)
HG = gaussian_filter(dem(_X.ravel(), _Z.ravel()).reshape(_X.shape), 1.0)
SKI = f'public/{ZIEL}/ski.json' if ZIEL else ''
if SKI and os.path.exists(SKI):              # Pisten sind planiert: Quergefälle und Rauschen des Höhenmodells dort glätten
    from PIL import Image, ImageDraw
    _im = Image.new('L', HG.shape[::-1]); _dr = ImageDraw.Draw(_im)
    for _p in _json.load(open(SKI))['pisten']: _dr.line([((x-gx[0])/G, (z-gz[0])/G) for x, z in _p['p']], fill=255, width=max(3, round(_p['b']/G)))
    _m = np.clip(gaussian_filter(np.array(_im)/255., 1.6)*1.5, 0, 1); HG = HG*(1-_m) + gaussian_filter(HG, 2.6)*_m
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [p for h in g.geoms for p in polys(h)]
    return []
def hang(bld):
    """Häuser am Steilhang stehen mit dem Fuß am tiefsten Punkt. Ihre Höhe zählt dort ab der Mitte des Hangs, sonst versinken sie bergseitig im Boden."""
    if not ZIEL: return bld
    n=0
    for b in bld:
        c=np.asarray((b['g'] if b['g'].geom_type=='Polygon' else max(b['g'].geoms,key=lambda q:q.area)).exterior.coords)[:-1]; h=dem(c[:,0],c[:,1]); d=float(np.percentile(h,70)-h.min()); b['fuss']=float(h.min())
        if b.get('mn',0)>0: continue
        if d>2.2: d=min(d,18); b['H']+=d; b['F']+=int(round(d/3.3)); n+=1
    print('am Hang',n,'von',len(bld),flush=True); return bld
