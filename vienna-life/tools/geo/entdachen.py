"""Paris und Zürich: Das Höhenmodell sieht in dichten Vierteln Dächer statt Straßen und lässt Flüsse mit dem Ufer ansteigen. Abgezogen wird der Anteil, den die Bebauung erklärt; Flüsse bekommen einen ruhigen Spiegel."""
import numpy as np, math, os, json, shapely, shutil, pyarrow.parquet as pq
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, percentile_filter, zoom, distance_transform_edt
G=os.environ['GEO']; Z=os.environ['ZIEL']; W=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'reiseziele.json')))[Z]
if not os.path.exists(f'{G}/dem_roh.npz'): shutil.copy(f'{G}/dem.npz',f'{G}/dem_roh.npz')
d=dict(np.load(f'{G}/dem_roh.npz')); H0=d['H'].astype(float); n=2**int(d['Z']); mpp=40075016*math.cos(math.radians(W['lat0']))/n/256
f=lambda p:[(((x+180)/360*n-d['x0'])*256,((1-math.asinh(math.tan(math.radians(y)))/math.pi)/2*n-d['y0'])*256) for x,y in p]
def maske(rows,val=lambda r:1,mode='F'):
    im=Image.new(mode,H0.shape[::-1]); dr=ImageDraw.Draw(im)
    for r in rows:
        g=shapely.from_wkb(r['geometry'])
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon': continue
            dr.polygon(f(p.exterior.coords),fill=val(r))
            for q in p.interiors: dr.polygon(f(q.coords),fill=0)
    return np.array(im)
wat=[r for r in pq.read_table(f'{G}/water.parquet',columns=['subtype','class','geometry']).to_pylist() if r['class'] not in('bay','cape','waterfall','swimming_pool')]
fluss=maske([r for r in wat if r['subtype'] in('river','canal') or r['class'] in('river','canal','lake')])>0; nass=maske(wat)>0; land=(~nass).astype(float)
gl=lambda A,M,s: gaussian_filter(A*M,s/mpp)/(gaussian_filter(M,s/mpp)+1e-6)      # glätten, ohne über die Maske hinaus zu mischen
H=H0.copy()
if Z in('paris','zuerich'):
    D=maske(pq.read_table(f'{G}/building.parquet',columns=['height','num_floors','geometry']).to_pylist(),lambda r:min(float(r['height'] or (r['num_floors'] or 6)*3.1),30.)); D=gaussian_filter(D,22/mpp)
    hp=lambda A:gl(A,land,45)-gl(A,land,500); a,b=hp(H0),hp(D); m=(land>0)&(D>1); k=float((a[m]*b[m]).sum()/(b[m]**2).sum()); print('Dachanteil',round(k,2)); k=.95   # so weit liegt die dichte Stadt über bekannten Platzhöhen (Châtelet, Vendôme)
    B=H0-k*D; c=4; sh=(B.shape[0]//c,B.shape[1]//c); w=np.where(land>0,B,np.nan)[:sh[0]*c,:sh[1]*c].reshape(sh[0],c,sh[1],c).transpose(0,2,1,3).reshape(*sh,c*c); leer=np.isnan(w).all(2); w[leer]=0; lo=np.nanmedian(w,2)
    ix=distance_transform_edt(leer,return_distances=False,return_indices=True); lo=lo[tuple(ix)]                                     # Wasser bekommt fürs Filtern die Höhe des nächsten Ufers
    lo=percentile_filter(lo,30,7); q=zoom(gaussian_filter(lo,1.6),c,order=1); S0=np.pad(q,((0,H.shape[0]-q.shape[0]),(0,H.shape[1]-q.shape[1])),mode='edge')
    H=np.where(land>0,S0,H0)
# Der Lindenhof ist schmäler als das Filterfenster und kommt von Hand zurück
if Z=='zuerich':
    lon,lat=8.5409,47.37295; cx,cy=f([(lon,lat)])[0]; yy,xx=np.mgrid[:H.shape[0],:H.shape[1]]; rr=np.hypot(xx-cx,yy-cy)*mpp; H=H+np.where(land>0,10*(.5+.5*np.cos(np.pi*np.clip((rr-34)/75,0,1))),0)
# Flüsse: tiefes Drittel der Umgebung, entlang des Wassers weich
F=fluss.astype(float); v=np.where(fluss,H0,999.); c=3; t=v[:v.shape[0]//c*c,:v.shape[1]//c*c].reshape(v.shape[0]//c,c,v.shape[1]//c,c).min((1,3)); t=percentile_filter(t,8,15); t=np.minimum(t,999); ok=(t<900).astype(float); t=gaussian_filter(np.where(ok>0,t,0),5)/(gaussian_filter(ok,5)+1e-6); t=zoom(t,c,order=1); t=np.pad(t,((0,H.shape[0]-t.shape[0]),(0,H.shape[1]-t.shape[1])),mode='edge')
H=np.where(fluss,t,H)
ufer=distance_transform_edt(~fluss)*mpp; H=np.where((ufer>0)&(ufer<60)&(land>0),np.maximum(H,t+ (1.5 if Z=='zuerich' else 2.2)),H)          # Kai liegt immer über dem Wasser
d['H']=H.astype(d['H'].dtype); np.savez(f'{G}/dem.npz',**d); print(Z,'Änderung m: Land',np.percentile((H-H0)[land>0],[5,50,95]).round(1),'Fluss',np.percentile((H-H0)[fluss],[5,50,95]).round(1))
