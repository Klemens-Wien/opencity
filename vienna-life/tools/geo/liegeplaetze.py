"""Liegeplätze an Kaimauern: sucht in einem Abtastraster (Spiel -> scan_*.bin) Rechtecke aus Wasser mit begehbarem Ufer dahinter.
   SCAN=<ordner> python liegeplaetze.py riviera hercule font nizza  ->  src/reise/hafen.json"""
import sys,os,json,math,numpy as np
from scipy import ndimage as nd
S=os.environ['SCAN']; welt=sys.argv[1]; out={}
KL=[('giga',74,15),('mega',46,10.5),('sport',20,6.2),('klein',11,4.2)]
MAX=dict(hercule=dict(giga=4,mega=16,sport=44,klein=60),font=dict(giga=0,mega=3,sport=26,klein=40),nizza=dict(giga=2,mega=9,sport=34,klein=46),
    dharbour=dict(giga=5,mega=14,sport=30,klein=20),dmarina=dict(giga=0,mega=9,sport=44,klein=50))
for n in sys.argv[2:]:
    m=json.load(open(f'{S}/scan_{n}.json')); W,H=m['W'],m['H']; b=open(f'{S}/scan_{n}.bin','rb').read()
    s=np.frombuffer(b,np.uint8,W*H).reshape(H,W); t=np.frombuffer(b,np.float32,W*H,W*H).reshape(H,W)
    wet=(s==7); deep=nd.binary_erosion(wet,iterations=4,border_value=1); lab,_=nd.label(deep); c=np.bincount(lab.ravel()); c[0]=0; offen=lab==c.argmax()
    frei=wet.copy(); walk=np.isin(s,[0,1,2,3,4,5,6,9,10,13,15]); belegt=np.zeros_like(wet); nah=nd.distance_transform_edt(wet)*2; res=[]; cnt={k:0 for k,_,_ in KL}
    g=nd.gaussian_filter(wet.astype(float),3); gz,gx=np.gradient(g)
    ufer=np.argwhere(walk&nd.binary_dilation(wet)); rng=np.random.RandomState(4); rng.shuffle(ufer)
    def at(a,x,z): i=int((x-m['x0'])/2); j=int((z-m['z0'])/2); return a[j,i] if 0<=i<W and 0<=j<H else False
    for k,L,B in KL:
        for j,i in ufer:
            if cnt[k]>=MAX[n][k]: break
            x=m['x0']+i*2; z=m['z0']+j*2; d=math.hypot(gx[j,i],gz[j,i])
            if d<.02: continue
            nx,nz=gx[j,i]/d,gz[j,i]/d; e=next((q*.5 for q in range(20) if at(wet,x+nx*q*.5,z+nz*q*.5)),None)
            if e is None: continue
            sx,sz=x+nx*(e-.8),z+nz*(e-.8); ok=True
            for q in(1,2.5,4.5):                                   # Ufer dahinter begehbar und eben
                for w in(-1.2,0,1.2):
                    if not at(walk,sx-nx*q+nz*w,sz-nz*q-nx*w): ok=False
            if not ok: continue
            hq=float(at(t,sx-nx*1.5,sz-nz*1.5)); hw=float(at(t,sx+nx*(4+L/2),sz+nz*(4+L/2)))
            if not -.6<hq-hw<(1.9 if L>30 else 1.3): continue
            P=[(sx+nx*a+nz*w,sz+nz*a-nx*w) for a in np.arange(3.2,L+6,1.5) for w in np.linspace(-B/2-1,B/2+1,max(3,int(B)))]
            if not all(at(wet,*p) and not at(belegt,*p) for p in P): continue
            f=L+14
            if not any(at(offen,sx+nx*(f+q)+nz*w,sz+nz*(f+q)-nx*w) for q in(0,6) for w in(-6,0,6)): continue
            for p in P: belegt[int((p[1]-m['z0'])/2),int((p[0]-m['x0'])/2)]=True
            belegt|=False; cnt[k]+=1; res.append([k,round(sx,1),round(sz,1),round(math.atan2(nx,nz),3),round(hq-(hw-1.1),2)])
    out[n]=res; print(n,cnt)
p='src/reise/hafen.json'; J=json.load(open(p)) if os.path.exists(p) else {}; J[welt]=out; json.dump(J,open(p,'w'),separators=(',',':'))
