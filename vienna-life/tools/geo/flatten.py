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
        if oc or 'meer' in W and W['stil'] in('london','newyork','tokio','hongkong','singapur') and x['class'] in('river','canal','dock','basin','strait','tidal_channel','water') and np.median(H[m])<2.6 and g.area*111200**2*math.cos(math.radians(W['lat0']))>40000: meer|=m; continue      # Gezeitenflüsse liegen auf Meereshöhe
        if x['class'] in('river','canal','stream') : continue
        H[m]=np.median(H[m]); nS+=1
        from scipy.ndimage import binary_dilation
        rand=binary_dilation(m,iterations=1)&~m; H[rand]=np.maximum(H[rand],np.median(H[m])+.3)
    if 'meer' in W:
        H[:]=np.where(meer,0,np.maximum(H,.9)); H[meer]=0
    if W.get('glatt'):                                   # Das Höhenmodell sieht Dächer statt Straßen: Stadt kräftig glätten, Dünen dort formen, wo wirklich Wüste ist
        from scipy.ndimage import percentile_filter, distance_transform_edt, zoom
        k=4; hh=np.maximum(H,.9)[:H.shape[0]//k*k,:H.shape[1]//k*k].reshape(H.shape[0]//k,k,H.shape[1]//k,k).min((1,3)); hh=percentile_filter(hh,35,13); hh=gaussian_filter(hh,W['glatt']/k); S0=np.pad(zoom(hh,k,order=1),((0,H.shape[0]-hh.shape[0]*k),(0,H.shape[1]-hh.shape[1]*k)),mode='edge'); S0=np.clip(S0,1.6,None)
        ufer=distance_transform_edt(~meer)*mpp; S0=1.1+(S0-1.1)*np.clip((ufer-10)/160,0,1)
        im=Image.new('L',H.shape[::-1]); dr=ImageDraw.Draw(im)
        for na in('segment','building','land_use','water'):
            for x in pq.read_table(f'{G}/{na}.parquet',columns=['geometry','class']).to_pylist():
                if na=='land_use' and x['class'] in('construction','brownfield','greenfield','industrial','protected','military') or x['class'] in('track','path','ocean','unknown'): continue
                g=shapely.from_wkb(x['geometry'])
                for p in getattr(g,'geoms',[g]):
                    if p.geom_type=='Polygon': dr.polygon(f(p.exterior.coords),fill=1)
                    elif p.geom_type=='LineString': dr.line(f(p.coords),fill=1,width=2)
        pi=[shapely.from_wkb(x['geometry']) for x in pq.read_table(f'{G}/infrastructure.parquet',columns=['class','geometry']).to_pylist() if x['class'] in('runway','taxiway','apron')]
        if pi:                                           # Flughafengelände bleibt eben
            for p in (lambda q:getattr(q,'geoms',[q]))(shapely.union_all([g.buffer(.0035) for g in pi])): dr.polygon(f(p.exterior.coords),fill=1)
        frei=distance_transform_edt((np.array(im)==0)&~meer)*mpp; a=np.clip((frei-45)/260,0,1)**1.15
        yy,xx=np.mgrid[:H.shape[0],:H.shape[1]]*mpp; rs=np.random.default_rng(5); n_=lambda s: gaussian_filter(rs.standard_normal(H.shape),s/mpp); N=lambda s:(lambda q:q/q.std())(n_(s))
        w1=N(190); w2=N(75); u=(xx*.82+yy*.57)/165+w1*.42+w2*.10; r=u-np.floor(u); k1=np.where(r<.72,(r/.72)**1.35,((1-r)/.28)**.9); u2=(xx*.95-yy*.3)/62+w2*.3; r2=u2-np.floor(u2); k2=np.where(r2<.68,(r2/.68)**1.3,(1-r2)/.32)
        D=(k1*(.55+.45*np.clip(N(260)*.5+.6,0,1.4))*W['duenen']+k2*2.4+N(150)*1.2+1)*a; D=gaussian_filter(D,.6); H[:]=np.where(meer,0,S0+np.maximum(D,0)); np.save(f'{G}/wueste.npy',a.astype(np.float32)); print('Wüste',round((a>.5).sum()*mpp**2/1e6,1),'km2, höchste Düne',round(float(D.max()),1))
    d['H']=H; d['see']=1; np.savez(f'{G}/dem.npz',**d); print('Meer',round(meer.sum()*mpp**2/1e6,1),'km2, Seen',nS)
