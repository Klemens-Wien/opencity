"""Schritt 3: Spielorte an echte Fassaden bzw. freie Grundstücke setzen -> src/game/places.json"""
from common import *
import pickle, json, gzip, sys
from shapely import STRtree
bld, lms = pickle.load(open(f'{GEO}/buildings.pkl','rb')); hang(bld)
R = json.loads(gzip.open(f'public/{ZIEL or "world"}/roads.bin').read())
if '-k' in sys.argv: print({k:str(v)[:70] for k,v in bld[0].items()}); 
tb = STRtree([b['g'] for b in bld]); LM=[shapely.Polygon(o) for l in lms for o in l['outline'] if len(o)>2]
E=[(shapely.LineString(np.array(e[6]).reshape(-1,2)),e) for e in R['edges'] if len(e[6])>=4]; te=STRtree([e[0] for e in E])
wat=load('water'); W=[w['g'] for w in wat if w['g'].geom_type in('Polygon','MultiPolygon')]; tw=STRtree(W)
def hz(x,z): return float(map_coordinates(HG,[[ (z-gz[0])/G ],[ (x-gx[0])/G ]],order=1)[0])
def road(x,z,mx=5,r=250):
    c=[]; p=shapely.Point(x,z)
    for i in te.query(p.buffer(r)):
        g,e=E[i]
        if e[2]>mx or g.length<18: continue
        c.append((g.distance(p)+ (6 if e[2]<=1 else 0),i))
    if not c: return None
    g,e=E[min(c)[1]]; s=min(max(g.project(p),7),g.length-7); a,b,q=g.interpolate(s-1),g.interpolate(s+1),g.interpolate(s); dx,dz=(b.x-a.x)/2,(b.y-a.y)/2; o=(e[4]/2-1.15)
    return [round(q.x-dz*o,2),round(q.y+dx*o,2),round(math.atan2(dx,dz),4)]
ZIELE='src/reise/orte.json'; ALT=[(v['x'],v['z']) for v in (json.load(open(ZIELE)).get(ZIEL,{}) if ZIEL else json.load(open('src/game/places.json'))).values()]
# In Reisezielen stehen die Wunschorte in Metern (reiseorte.json), in Wien in Grad
ort=lambda a,b:(a,b) if ZIEL else proj([[a,b]])[0]
def facade(lon,lat,w,d,r=140,minH=9,flat=None,zu=None):
    x0,z0=ort(lon,lat); P=shapely.Point(x0,z0); best=None
    for i in tb.query(P.buffer(r)):
        b=bld[i]; g=b['g']; g=g if g.geom_type=='Polygon' else max(polys(g),key=lambda q:q.area)
        if b['H']<minH or g.area<w*d*.8 : continue
        g=shapely.geometry.polygon.orient(g,1); c=list(g.exterior.coords)
        for a,q in zip(c,c[1:]):
            L=math.dist(a,q)
            if L<w+.6: continue
            ux,uz=(q[0]-a[0])/L,(q[1]-a[1])/L; nx,nz=uz,-ux; mx,mz=(a[0]+q[0])/2,(a[1]+q[1])/2
            if g.contains(shapely.Point(mx+nx*.4,mz+nz*.4)): nx,nz=-nx,-nz
            if any(math.dist((mx,mz),q)<15 for q in ALT): continue
            if zu and (nx*(zu[0]-mx)+nz*(zu[1]-mz))/(math.dist((mx,mz),zu) or 1)<.75: continue   # Blickrichtung, etwa aufs Meer
            f=shapely.Polygon([(mx+ux*s*w/2+nx*o,mz+uz*s*w/2+nz*o) for s,o in((-1,.6),(1,.6),(1,7),(-1,7))])
            if any(bld[k]['g'].intersects(f) for k in tb.query(f)) or any(l.intersects(f) for l in LM): continue
            if ZIEL and b['fuss']+b['H']-hz(mx+nx*2,mz+nz*2)<minH: continue      # bergseitig zu niedrig
            if flat:      # freier Blick: kein höheres Haus im Streifen davor
                v=shapely.Polygon([(mx+ux*s*14+nx*o,mz+uz*s*14+nz*o) for s,o in((-1,1),(1,1),(1,flat),(-1,flat))])
                if any(bld[k] is not b and bld[k]['H']>b['H']-2 and bld[k]['g'].intersects(v) for k in tb.query(v)): continue
            ins=shapely.Polygon([(mx+ux*s*w/2-nx*o,mz+uz*s*w/2-nz*o) for s,o in((-1,.05),(1,.05),(1,d),(-1,d))]); cov=ins.intersection(g).area/ins.area
            pd=min((E[k][0].distance(shapely.Point(mx+nx*5,mz+nz*5)) for k in te.query(shapely.Point(mx,mz).buffer(30)) if E[k][1][2] not in(9,)),default=99)
            sc=math.dist((mx,mz),(x0,z0))+(1-cov)*110+max(0,pd-12)*4
            if best is None or sc<best[0]: best=(sc,mx,mz,nx,nz,L,b['fuss']+b['H']-hz(mx+nx*2,mz+nz*2) if ZIEL else b['H'],cov)
    if not best: return None
    _,x,z,nx,nz,L,H,cov=best; o=dict(x=round(x,2),z=round(z,2),nx=round(nx,4),nz=round(nz,4),w=round(L,1),H=round(float(H),1),cov=round(cov,2),y=round(hz(x+nx*2,z+nz*2),2)); rr=road(x+nx*8,z+nz*8)
    if rr: o['car']=rr
    return o
def plot(lon,lat,w,d,r=500,slope=1.6,mx=6,near=45):
    x0,z0=ort(lon,lat); best=None
    for i in te.query(shapely.Point(x0,z0).buffer(r)):
        g,e=E[i]
        if e[2]>mx or e[2]==0 and mx>0 or g.length<24: continue
        for s in np.arange(12,g.length-11,9):
            q=g.interpolate(s); a=g.interpolate(s-1); b=g.interpolate(s+1); dx,dz=(b.x-a.x)/2,(b.y-a.y)/2; l=math.hypot(dx,dz) or 1; dx/=l; dz/=l
            for sd in(-1,1):
                nx,nz=dz*sd,-dx*sd; off=e[4]/2+2.6; cx,cz=q.x+nx*off,q.y+nz*off          # Vorderkante zur Straße; Normale zeigt vom Grundstück zur Straße = -n
                f=shapely.Polygon([(cx+dx*u*w/2+nx*v,cz+dz*u*w/2+nz*v) for u,v in((-1,0),(1,0),(1,d),(-1,d))])
                if not(CX0*CH+190<cx<CX1*CH-190 and CZ0*CH+190<cz<CZ1*CH-190): continue
                if any(bld[k]['g'].intersects(f) for k in tb.query(f)) or any(E[k][0].distance(f)<E[k][1][4]/2+.6 for k in te.query(f.buffer(8))) or any(W[k].intersects(f) for k in tw.query(f)): continue
                if any(math.dist((cx,cz),q)<d+30 for q in ALT): continue
                hs=[hz(cx+dx*u*w/2+nx*v,cz+dz*u*w/2+nz*v) for u in(-1,0,1) for v in(0,d/2,d)]; sl=max(hs)-min(hs)
                if sl>slope*3: continue
                sc=math.dist((cx,cz),(x0,z0))*.12+sl*28
                if best is None or sc<best[0]: best=(sc,cx,cz,-nx,-nz,sl,max(hs))
    if not best: return None
    _,x,z,nx,nz,sl,y=best; o=dict(x=round(x,2),z=round(z,2),nx=round(nx,4),nz=round(nz,4),w=w,d=d,slope=round(sl,2),y=round(hz(x,z),2),yt=round(y,2)); o['car']=road(x+nx*6,z+nz*6); return o
F=dict( # name: lon,lat,Breite,Tiefe
 start=(16.3572,48.1880,6.4,8,140,12), altbau=(16.3497,48.2010,9,12,160,14), graben=(16.3690,48.2090,13,14,120,16), modern=(16.3885,48.2262,9,10,260,14), penthouse=(16.3752,48.2118,17,17,220,18),
 premium=(16.3560,48.2290,21,15,420,8), nero=(16.3790,48.2180,20,15,420,8), rosso=(16.3712,48.2018,18,14,260,12), palais=(16.3752,48.2003,18,15,260,12), markt=(16.3480,48.1765,18,14,500,6),
 cafe=(16.3676,48.2090,11,10,120,12), boutique=(16.3713,48.2052,11,10,120,12), depot=(16.3830,48.2300,14,12,500,5), werkstatt=(16.3270,48.2120,14,11,400,5), buero=(16.3630,48.2142,11,10,160,12), makler=(16.3762,48.2092,9,9,140,12), bank=(16.3640,48.2126,12,10,160,12), restaurant=(16.3745,48.2098,10,10,140,12), galerie=(16.3785,48.2070,10,10,200,12), hotel=(16.3700,48.2030,14,12,260,14),
 club=(16.3778,48.2128,15,14,320,10), supermarkt=(16.3880,48.2175,16,13,300,8), polizei=(16.3668,48.2160,13,11,260,10), spital=(16.3490,48.2185,18,13,350,9), bank2=(16.3535,48.1985,11,10,200,10), bank3=(16.3885,48.2065,11,10,260,9), moebel=(16.3480,48.1972,16,14,220,10), hbf=(16.3765,48.1862,22,18,320,8), westbf=(16.3385,48.1965,20,16,260,8),
 couture=(16.3686,48.2088,13,11,200,12), lederhaus=(16.3706,48.2066,11,10,200,12), juwel=(16.3697,48.2080,10,9,220,12), duft=(16.3719,48.2045,10,9,240,12), schneider=(16.3668,48.2085,11,10,240,12), grandhotel=(16.3745,48.2017,24,18,330,16),
 ph_ring=(16.3735,48.2008,20.4,18,420,17), ph_sky=(16.4133,48.2320,20.4,18,700,100), ph_loft=(16.3790,48.2150,20.4,18,700,18,70), ph_garten=(16.2990,48.1870,20.4,17,700,12), hq1=(16.3480,48.2020,14.5,14,320,12), hq2=(16.3700,48.2010,16,15,420,15), hq3=(16.4125,48.2325,18,16,800,40), zentrale=(16.3800,48.1862,22,17,700,24),
 auktion=(16.3668,48.2068,16,15,420,14), moto=(16.3560,48.1950,16,13,700,10),
 geruest1=(16.3560,48.1990,18,8,300,12), geruest2=(16.3850,48.2110,18,8,300,12), geruest3=(16.3720,48.1900,18,8,300,12))
Pl=dict(villa1=(16.3360,48.2560,42,40,1100), villa2=(16.3120,48.2360,42,40,1400), villa3=(16.3010,48.1790,42,40,1300), villa4=(16.2650,48.1750,42,40,1500), baustelle=(16.3830,48.1840,30,26,900), tank1=(16.3560,48.1830,26,16,900), tank2=(16.4000,48.2350,26,16,1100), tank3=(16.3300,48.2150,26,16,1200), tank4=(16.3900,48.2010,26,16,1200), heuriger=(16.3420,48.2580,24,20,900), rast=(16.4300,48.2150,40,26,2500), haus1=(16.2990,48.1860,22,24,1500), haus2=(16.4300,48.2500,22,24,1500), naschmarkt=(16.3630,48.1985,12,26,260),
 kristall=(16.3800,48.1850,48,40,1500), arena=(16.3950,48.2050,46,38,1600), heli1=(16.3950,48.2330,46,42,1500), heli2=(16.2900,48.1950,46,42,1800), bau2=(16.3900,48.2270,40,34,1100), bau3=(16.3930,48.1930,40,34,1300), bau4=(16.4400,48.2280,40,34,1600), resort=(16.4130,48.2280,56,62,1700))
if ZIEL:
    D=json.load(open('tools/geo/reiseorte.json'))[ZIEL]; F={k:v for k,v in D['fassaden'].items()}; Pl=D['plaetze']
    alle=json.load(open(ZIELE)); out=alle.get(ZIEL,{}) if '-a' not in sys.argv else {}
    if '-a' in sys.argv: ALT=[]
else: out=json.load(open('src/game/places.json')) if '-a' not in sys.argv else {}   # bestehende Orte bleiben, -a rechnet alle neu
# Strandclubs liegen zwischen Uferweg und Wasser: Mitte der Landseite und Richtung zur Straße sind festgelegt
def ufer(x,z,nx,nz,w=46,d=40):
    hs=[hz(x-nz*u*w/2-nx*v,z+nx*u*w/2-nz*v) for u in(-1,0,1) for v in(0,d/2,d)]; c=road(x+nx*6,z+nz*6)
    return dict(x=x,z=z,nx=nx,nz=nz,w=w,d=d,slope=round(max(hs)-min(hs),2),y=round(hz(x,z),2),yt=round(max(hs),2),car=c)
UFER=dict(dubai=(-5966.8,2785.9,.6354,.7722), riviera=(1352.7,-1439.2,-.0101,-.9999,46,42), **{'':(4352.8,-1321.5,.9256,-.3784)})
if (ZIEL or '') in UFER and not out.get('strand'): out['strand']=ufer(*UFER[ZIEL or '']); print('strand',out['strand'])
import multiprocessing as mp
def job(k): return k,(facade(*F[k]) if k in F else plot(*Pl[k]))
if ZIEL:   # der Reihe nach, damit sich keine zwei Orte dieselbe Fassade teilen
    for k in [k for k in [*F,*Pl] if not out.get(k)]:
        v=job(k)[1]; print(k,v and {q:v[q] for q in v if q in('x','z','nx','nz','w','H','cov','slope','y','yt')})
        if v: out[k]=v; ALT.append((v['x'],v['z']))
    alle[ZIEL]=out; json.dump(alle,open(ZIELE,'w'),indent=0); sys.exit()
with mp.Pool(4) as p:
    for k,v in p.imap_unordered(job,[k for k in [*F,*Pl] if not out.get(k)]): out[k]=v; print(k,v)
# Von Hand ergänzte Orte (Flughafen, Attraktionen, Wahrzeichen) bleiben erhalten
json.dump(out,open('src/game/places.json','w'),indent=0)
