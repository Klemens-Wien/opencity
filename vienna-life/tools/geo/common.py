"""Gemeinsame Projektion, Gitter und Hilfen des Wien-Weltcompilers."""
import math, os, numpy as np, shapely, pyarrow.parquet as pq
from scipy.ndimage import gaussian_filter, map_coordinates
GEO = os.environ.get('GEO', '.')
LON0, LAT0 = 16.3725, 48.2085               # Stephansplatz = (0,0)
KX = 111320 * math.cos(math.radians(LAT0)); KY = 111200.0
CH = 256; RG = 8                             # Chunk 256 m, Region 8x8 Chunks
CX0, CX1, CZ0, CZ1 = -55, 72, -35, 56        # Chunk-Bereich [min, max)
Q = 50                                       # 2 cm Quantisierung
def proj(a):
    a = np.asarray(a, float); return np.column_stack([(a[:, 0] - LON0) * KX, -(a[:, 1] - LAT0) * KY])
def load(name, cols=None):
    t = pq.read_table(f'{GEO}/{name}.parquet', columns=cols)
    g = shapely.transform(shapely.from_wkb(np.array(t['geometry'].to_pylist(), object)), proj)
    r = t.drop(['geometry']).to_pylist()
    for x, y in zip(r, g): x['g'] = y
    return r
_d = np.load(f'{GEO}/dem.npz'); _H = gaussian_filter(_d['H'], 1.2); _n = 2 ** int(_d['Z'])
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
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [p for h in g.geoms for p in polys(h)]
    return []
