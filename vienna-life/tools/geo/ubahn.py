"""Schritt 4: U-Bahn-Netz aus OSM-Gleisen -> public/world/ubahn.json; mit ZIEL=dubai die Metro von Dubai
Trasse je Linie (Punkte alle 7,5 m mit Höhe und Bauart), Stationen mit Lage, Bauform und freien Plätzen für Abgänge."""
import os, sys, heapq
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'chunks.py')).read()
AUS = 'public/' + (os.environ.get('ZIEL') or 'world')
sys.argv = sys.argv[:1] + [AUS]
exec(SRC.split('# ---------- Möbel und Markierungen')[0])      # Straßen, Gebäude, Wasser und Projektion wiederverwenden
from scipy.ndimage import gaussian_filter1d
ST = 7.5; HL = 58
LINES = {
 'U1': dict(c='#e20a17', out0=['Oberlaa','Neulaa','Alaudagasse','Altes Landgut','Troststraße'], out1=['Kagraner Platz','Rennbahnweg','Aderklaaer Straße','Großfeldsiedlung','Leopoldau'],
   s=['Reumannplatz','Keplerplatz','Südtiroler Platz – Hauptbahnhof','Taubstummengasse','Karlsplatz','Stephansplatz','Schwedenplatz','Nestroyplatz','Praterstern','Vorgartenstraße','Donauinsel','Kaisermühlen-VIC','Alte Donau','Kagran']),
 'U2': dict(c='#935e98', out0=[], out1=['Stadlau','Hardeggasse','Donauspital','Aspernstraße','Hausfeldstraße','Aspern Nord','Seestadt'],
   s=['Karlsplatz','Museumsquartier','Volkstheater','Rathaus','Schottentor','Schottenring','Taborstraße','Praterstern','Messe-Prater','Krieau','Stadion','Donaumarina','Donaustadtbrücke']),
 'U3': dict(c='#e2661a', out0=[], out1=['Simmering'],
   s=['Ottakring','Kendlerstraße','Hütteldorfer Straße','Johnstraße','Schweglerstraße','Westbahnhof','Zieglergasse','Neubaugasse','Volkstheater','Herrengasse','Stephansplatz','Stubentor','Landstraße','Rochusgasse','Kardinal-Nagl-Platz','Schlachthausgasse','Erdberg','Gasometer','Zippererstraße','Enkplatz']),
 'U4': dict(c='#11a050', out0=[], out1=[],
   s=['Hütteldorf','Ober St. Veit','Unter St. Veit','Braunschweiggasse','Hietzing','Schönbrunn','Meidling Hauptstraße','Längenfeldgasse','Margaretengürtel','Pilgramgasse','Kettenbrückengasse','Karlsplatz','Stadtpark','Landstraße','Schwedenplatz','Schottenring','Roßauer Lände','Friedensbrücke','Spittelau','Heiligenstadt']),
 'U6': dict(c='#a4703c', out0=['Siebenhirten','Perfektastraße','Erlaaer Straße','Alterlaa','Am Schöpfwerk','Tscherttegasse'], out1=[],
   s=['Bahnhof Meidling','Niederhofstraße','Längenfeldgasse','Gumpendorfer Straße','Westbahnhof','Burggasse-Stadthalle','Thaliastraße','Josefstädter Straße','Alser Straße','Michelbeuern-AKH','Währinger Straße-Volksoper','Nußdorfer Straße','Spittelau','Jägerstraße','Dresdner Straße','Handelskai','Neue Donau','Floridsdorf'])}
if ZIEL=='dubai': LINES = {
 'M1': dict(c='#d8232a', out0=['Dubai Investment Park','The Gardens','Ibn Battuta'], out1=[],
   s=['Jebel Ali','Jumeirah Lakes Towers','Dubai Marina','Nakheel','Dubai Internet City','Al Barsha','Mall of the Emirates','Umm Al Sheif','Al Safa','Business Bay','Burj Khalifa / Dubai Mall','Financial Centre','Emirates Towers','World Trade Centre','Al Jafiliya','Al Karama','BurJuman','Union','Al Rigga','Deira City Centre','Al Garhoud','Airport Terminal 1','Airport Terminal 3','Umm Ramool','Rashidiya']),
 'M2': dict(c='#3f9c35', out0=[], out1=['Al Nahda','Al Qusais'],
   s=['Creek','Al Jadaf','Dubai Healthcare City','Oud Metha','BurJuman','Al Fahidi','Al Ghubaiba','Al Ras','Baniyas Square','Union','Salah Al Din','Abu Baker Al Siddique'])}
# Viele Stationen tragen dort Sponsornamen; im Spiel stehen die Namen der Gegend
GEGEND = {'National Paints':'Jebel Ali','DMCC':'Jumeirah Lakes Towers','Sobha Realty':'Dubai Marina','Al Fardan Exchange':'Nakheel','InsuranceMarket':'Al Barsha','Equiti':'Umm Al Sheif','Garmin':'Al Safa','max':'Al Jafiliya','ADCB':'Al Karama','Bur Juman':'BurJuman','Sharaf DG':'Al Fahidi','Emirates':'Umm Ramool','Centrepoint':'Rashidiya'}
stn = collections.defaultdict(list)
for x in inf:
    if x['class']=='subway_station' and ZIEL: n=dict((x['names'] or {}).get('common') or []).get('en'); n and stn[GEGEND.get(n,n)].append(((x['g'].centroid.x,x['g'].centroid.y),''))
    elif x['class']=='subway_station': stn[x['names']['primary']].append(((x['g'].x,x['g'].y), str(dict(x['source_tags']))))
# Gleisgraph
adjs=collections.defaultdict(list); NO={}; PT_=[]; FL=[]
def nd(p,f):
    k=(round(p[0],1),round(p[1],1))
    if k not in NO: NO[k]=len(PT_); PT_.append((p[0],p[1])); FL.append(f)
    return NO[k]
def flag(s,m):
    fl=s['rail_flags'] or []; hit=lambda v:any(v in f['values'] and rng(f)[0]<=m<=rng(f)[1] for f in fl)
    lv=next((l['value'] for l in s['level_rules'] or [] if rng(l)[0]<=m<=rng(l)[1]),0)
    return 'u' if hit('is_tunnel') or hit('is_covered') and lv<=0 or lv<0 else 'e' if hit('is_bridge') or lv>0 else 'g'
for s in seg:
    if s['subtype']!='rail' or s['class'] not in('subway','light_rail') or s['g'].geom_type!='LineString': continue
    p=np.asarray(shapely.segmentize(s['g'],6).coords); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; I=[nd(q,flag(s,m)) for q,m in zip(p,d/d[-1])]
    for a,b,l in zip(I,I[1:],np.diff(d)): adjs[a].append((b,l)); adjs[b].append((a,l))
PA=np.array(PT_); T=cKDTree(PA)
for a,b in T.query_pairs(11):            # Weichen und Lücken in den Rohdaten überbrücken
    l=math.dist(PA[a],PA[b])*2.5+14; adjs[a].append((b,l)); adjs[b].append((a,l))
print('Gleispunkte',len(PA))
def path(A,B):
    src={i:d for d,i in zip(*T.query(A,k=12)) if d<160}; dst={i:d for d,i in zip(*T.query(B,k=12)) if d<160}
    H=[(d*3,k) for k,d in src.items()]; heapq.heapify(H); D={k:d*3 for k,d in src.items()}; F={}; best=(1e18,None)
    while H:
        d,k=heapq.heappop(H)
        if d>D[k] or d>best[0]: continue
        if k in dst and d+dst[k]*3<best[0]: best=(d+dst[k]*3,k)
        for j,l in adjs[k]:
            if d+l<D.get(j,1e18): D[j]=d+l; F[j]=k; heapq.heappush(H,(d+l,j))
    k=best[1]
    if k is None: return None
    I=[k]
    while k in F: k=F[k]; I.append(k)
    I=I[::-1]; return PA[I],[FL[i] for i in I]
def pick(n,L,prev):
    c=stn[n]; m=[p for p,t in c if f'({L})' in t] or [p for p,t in c]
    return m[0] if len(m)==1 or prev is None else min(m,key=lambda p:math.dist(p,prev))
ROAD=STRtree([r['poly'] for r in g_road]); RP=[r['poly'] for r in g_road]; TR=STRtree([r['g'].buffer(1.7) for r in trams]); TP=[r['g'].buffer(1.7) for r in trams]
BD=S['bld']; WA=S['water']
hitQ=lambda t,v,g:any(v[i].intersects(g) for i in t.query(g))
free=lambda g,b=True:not(hitQ(ROAD,RP,g) or hitQ(TR,TP,g) or hitQ(*WA,g) or b and hitQ(*BD,g))
out={}; used=[]; EB=8.2 if ZIEL else 6.4
if ZIEL: BR=[(r['g'].buffer(8),r['p3']) for r in allb]; BRT=STRtree([b[0] for b in BR])
for L,D in LINES.items():
    pts=[];fl=[];sp=[];prev=None
    for a in D['s']: prev=pick(a,L,prev); sp.append(prev)
    # Wegpunkte auf freier Strecke: so führt die Trasse ohne Haken durch die Umsteigeknoten
    mid=[]
    for A,B in zip(sp,sp[1:]): p,_=path(A,B); q=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; mid.append(tuple(p[int(np.searchsorted(q,q[-1]/2))]))
    for A,B in zip([sp[0],*mid],[*mid,sp[-1]]): p,f=path(A,B); pts+=list(map(tuple,p)); fl+=f
    # Verlängerung über die Endstationen hinaus, damit Züge wenden können
    P=[np.array(pts[0])];Fl=[fl[0]]
    for q,f in zip(pts[1:],fl[1:]):
        if math.dist(q,P[-1])>1: P.append(np.array(q));Fl.append(f)
    P=np.array(P)
    for e,A in((0,sp[0]),(-1,sp[-1])):
        i=(0,min(len(P)-1,12)) if e==0 else (-1,-min(len(P),13)); d=P[i[0]]-P[i[1]]; d/=np.hypot(*d); add=P[e]+d*np.arange(6,150,6)[:,None]
        if e==0: P=np.vstack([add[::-1],P]); Fl=[Fl[0]]*len(add)+Fl
        else: P=np.vstack([P,add]); Fl=Fl+[Fl[-1]]*len(add)
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; s=np.arange(0,d[-1],2.); X=gaussian_filter1d(np.interp(s,d,P[:,0]),7,mode='nearest'); Z=gaussian_filter1d(np.interp(s,d,P[:,1]),7,mode='nearest'); F=np.array([Fl[min(len(Fl)-1,int(np.searchsorted(d,v)))] for v in s])
    ss=[]; lo=0
    for A in sp: q=np.hypot(X-A[0],Z-A[1]); q[:lo]=1e9; i=int(np.argmin(q)); i=min(max(i,34),len(s)-35); ss.append(i); lo=i+80
    # Stationen begradigen
    X0,Z0=X.copy(),Z.copy(); W=np.zeros(len(s)); lin={}
    for i in ss:
        k=slice(max(0,i-29),i+30); c=np.array([X0[k].mean(),Z0[k].mean()]); u=np.array([X0[min(len(s)-1,i+29)]-X0[max(0,i-29)],Z0[min(len(s)-1,i+29)]-Z0[max(0,i-29)]]); u/=np.hypot(*u); lin[i]=(c,u); base=(X0[i]-c[0])*u[0]+(Z0[i]-c[1])*u[1]
        for j in range(max(0,i-62),min(len(s),i+63)):
            t=abs(j-i)*2; w=1 if t<=HL+2 else max(0,1-(t-HL-2)/62); w=w*w*(3-2*w); v=base+(j-i)*2; X[j]=X0[j]*(1-w)+(c[0]+u[0]*v)*w if w>=W[j] else X[j]; Z[j]=Z0[j]*(1-w)+(c[1]+u[1]*v)*w if w>=W[j] else Z[j]; W[j]=max(W[j],w)
    d=np.r_[0,np.cumsum(np.hypot(np.diff(X),np.diff(Z)))]; n=int(d[-1]//ST); sn=np.arange(n+1)*ST; x=np.interp(sn,d,X); z=np.interp(sn,d,Z); f=np.array([F[min(len(F)-1,int(np.searchsorted(d,v)))] for v in sn]); si=[d[i] for i in ss]; ter=dem(x,z)
    # Bauart je Station: oben oder unten
    kind=[]
    for v,name in zip(si,D['s']):
        k=f[np.abs(sn-v)<HL]; e=(k=='e').sum(); u=(k=='u').sum(); g=(k=='g').sum(); 
        far=f[np.abs(sn-v)<260]; kind.append('e' if e>u and e>=g*.4 or g>=max(e,u) and (far=='e').sum()>(far=='u').sum() else 'u')
    for v,k in zip(si,kind): f[np.abs(sn-v)<HL+14]=k
    # kurze Inselstücke glätten
    for _ in range(3):
        i=0
        while i<len(f):
            j=i
            while j<len(f) and f[j]==f[i]: j+=1
            if (j-i)*ST<70 and i>0 and j<len(f): f[i:j]=f[i-1]
            i=j
    # Ebenerdige Stücke, die Straßen oder Häuser kreuzen würden, liegen in Wirklichkeit im Einschnitt: unter die Oberfläche legen
    i=0
    while i<len(f):
        j=i
        while j<len(f) and f[j]==f[i]: j+=1
        if f[i]=='g' and j-i>1 and not free(shapely.LineString(np.column_stack([x[i:j],z[i:j]])).buffer(3)): f[i:j]='u'
        i=j
    # Höhenlinie: Stationen fest, dazwischen möglichst sanft
    tg=np.where(f=='u',ter-10.5,np.where(f=='e',ter+EB,ter+1.35)); w=np.ones(len(tg)); ys=[]
    for i in range(1,len(f)):
        if f[i]!=f[i-1]: w[max(0,i-22):i+22]=.02
    for v,k in zip(si,kind):
        a=np.abs(sn-v); h=float(ter[a<HL].max()+EB-.4) if k=='e' else float(ter[a<HL+12].min()-10.4); m=a<HL+5; tg[m]=h; w[m]=3e5; ys.append(h)
    if ZIEL:                                 # Über Straßenbrücken bleibt Platz
        for i in range(len(f)):
            if f[i]!='e': continue
            q=shapely.Point(x[i],z[i]).buffer(6); m=[float(BR[k][1][np.argmin(np.hypot(BR[k][1][:,0]-x[i],BR[k][1][:,1]-z[i])),2]) for k in BRT.query(q) if BR[k][0].intersects(q)]
            if m and max(m)+6.6>tg[i]: tg[max(0,i-1):i+2]=np.maximum(tg[max(0,i-1):i+2],max(m)+6.6); w[max(0,i-1):i+2]=np.maximum(w[max(0,i-1):i+2],900)
    from scipy.sparse import diags; from scipy.sparse.linalg import spsolve
    D2=diags([1,-2,1],[0,1,2],shape=(len(tg)-2,len(tg))); D1=diags([-1,1],[0,1],shape=(len(tg)-1,len(tg))); y=spsolve((diags(w)+3000*D2.T@D2+60*D1.T@D1).tocsc(),w*tg)
    g=np.abs(np.diff(y))/ST; code=[]
    for i in range(n):
        m=(x[i]+x[i+1])/2,(z[i]+z[i+1])/2; h=(y[i]+y[i+1])/2-float(dem(*m)[0]); q=shapely.LineString([(x[i],z[i]),(x[i+1],z[i+1])]).buffer(3.6,cap_style='flat')
        c='u' if h<.6 else 'g' if h<2.7 else None
        if c is None: c='r' if not free(q,False) else ('a' if L=='U6' and h<8.5 else 'm')
        code.append(c)
    print(L,round(n*ST),'m Steigung max',round(g.max()*100,1),'%',collections.Counter(code))
    ST_=[]
    for name,v,k,h in zip(D['s'],si,kind,ys):
        i=min(n-1,int(v/ST)); cx=np.interp(v,sn,x); cz=np.interp(v,sn,z); a=np.interp(v-30,sn,x),np.interp(v-30,sn,z); b=np.interp(v+30,sn,x),np.interp(v+30,sn,z); u=np.array([b[0]-a[0],b[1]-a[1]]); u/=np.hypot(*u); yaw=math.atan2(u[0],u[1]); t=float(dem(cx,cz)[0]); r=dict(n=name,s=round(v,1),x=round(cx,2),z=round(cz,2),yaw=round(yaw,4),y=round(h,2),t=round(t,2),k=k)
        if k=='u':
            ex=[]
            for q in range(2):
                best=None
                for R in np.arange(6,150,5):
                    if best and best[0]<R*.8: break
                    for A in np.arange(0,2*math.pi,max(.09,4/R)):
                        px,pz=cx+math.cos(A)*R,cz+math.sin(A)*R
                        if not(CX0*CH+30<px<CX1*CH-30 and CZ0*CH+30<pz<CZ1*CH-30): continue
                        if any(math.dist((px,pz),e)<26 for e in used): continue
                        for w in np.arange(0,2*math.pi,math.pi/8):
                            dx,dz=math.sin(w),math.cos(w); f_=lambda a,b,c:shapely.Polygon([(px+dx*v2+dz*u2,pz+dz*v2-dx*u2) for u2,v2 in((-c,a),(c,a),(c,b),(-c,b))])
                            if not free(f_(-3.2,8.4,1.9)): continue
                            hs=dem(np.array([px-dx*3,px+dx*8]),np.array([pz-dz*3,pz+dz*8])); sl=abs(hs[0]-hs[1])
                            sc=R*.8+sl*14+(0 if hitQ(*S['ped'],f_(-3,0,1)) or hitQ(*S['feet'],f_(-3,0,1)) else 9)
                            if best is None or sc<best[0]: best=(sc,px,pz,w,float(dem(px,pz)[0]))
                if best: used.append((best[1],best[2])); ex.append([round(best[1],2),round(best[2],2),round(best[3],4),round(best[4],2)])
            r['ex']=ex
            if not ex: print('  kein Abgang',L,name)
        else:
            best=None
            for q in range(-44,45,2):
                for sg in(1,-1):
                    f_=shapely.Polygon([(cx+u[0]*(q+v2*sg)+u[1]*u2,cz+u[1]*(q+v2*sg)-u[0]*u2) for u2,v2 in((-2.6,-3),(2.6,-3),(2.6,15),(-2.6,15))])
                    ok=free(f_,False); sc=abs(q+6*sg)+(0 if ok else 400)
                    if best is None or sc<best[0]: best=(sc,q,sg)
            r['up']=[best[1],best[2]]
            if best[0]>400: print('  Aufgang auf Fahrbahn',L,name)
        ST_.append(r)
    print('  ',' '.join(f"{q['n'][:9]}:{q['k']}{len(q.get('ex',[]))or''}" for q in ST_))
    out[L]=dict(c=D['c'],out0=D['out0'],out1=D['out1'],st=ST_,x=[round(float(v),2) for v in x],z=[round(float(v),2) for v in z],y=[round(float(v),2) for v in y],k=''.join(code))
ZU='src/reise/metro.json' if ZIEL else 'public/world/ubahn.json'      # Dubai reist im Programm mit, damit die Zahl der Spieldateien gleich bleibt
json.dump(out,open(ZU,'w'),ensure_ascii=False,separators=(',',':')); print(ZU,os.path.getsize(ZU))
