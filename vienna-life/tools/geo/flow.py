"""Strömungskarte der Gewässer: RG = Richtung, B = Uferabstand (0..40 m), A nicht benutzt.
Potentialströmung (Laplace) auf den Wasserflächen der fertigen Welt; Zufluss an den Kartenrändern Nord/West, Abfluss Süd/Ost.
Aufruf: python tools/geo/flow.py public/world"""
import sys,json,gzip,struct,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import cg
D=sys.argv[1]; M=json.load(open(D+'/meta.json')); CH=256; X0,X1,Z0,Z1=M['cx0'],M['cx1'],M['cz0'],M['cz1']; G=8; W,H=(X1-X0)*CH//G,(Z1-Z0)*CH//G
def loese(m,inn,out):
    """Laplace auf der Maske m, 1 am Zufluss, 0 am Abfluss. Meere werden auf einem viermal gröberen Netz gelöst."""
    H,W=m.shape
    if m.sum()>300000:
        q=4; h,w_=-(-H//q),-(-W//q); g=lambda a:np.pad(a,((0,h*q-H),(0,w_*q-W))).reshape(h,q,w_,q).any((1,3)); mm=g(m); P=np.zeros((h,w_)); P[mm]=loese(mm,g(inn),g(out)); num=nd.zoom(np.where(mm,P,0),q,order=1,grid_mode=True,mode='nearest'); den=nd.zoom(mm.astype(float),q,order=1,grid_mode=True,mode='nearest'); return (num/np.maximum(den,1e-3))[:H,:W][m]
    idx=-np.ones(m.shape,int); idx[m]=np.arange(m.sum()); N=m.sum(); I=[];J=[];A=[]; deg=np.zeros(N)
    for dy,dx in((0,1),(1,0)):
        a=idx[:H-dy,:W-dx]; c=idx[dy:,dx:]; k=(a>=0)&(c>=0); p,q=a[k],c[k]; I+=[p,q];J+=[q,p];A+=[-np.ones(len(p))]*2; np.add.at(deg,p,1); np.add.at(deg,q,1)
    fx=np.zeros(N,bool); fx[idx[inn]]=1; fx[idx[out]]=1; val=np.zeros(N); val[idx[inn]]=1
    I=np.concatenate(I);J=np.concatenate(J);A=np.concatenate(A); L_=sp.csr_matrix((A,(I,J)),(N,N))+sp.diags(deg+1e-9); f=~fx; b_=-(L_[f][:,fx]@val[fx]); x,info=cg(L_[f][:,f],b_,rtol=1e-6,maxiter=6000,M=sp.diags(1/(deg[f]+1e-9))); val[f]=x
    print("cg",N,info); return val
im=Image.new('L',(W,H)); dr=ImageDraw.Draw(im)
for k,L in M['regions'].items():
    b=open(f'{D}/r_{k}.bin','rb').read(); b=gzip.decompress(b) if b[:2]==b'\x1f\x8b' else b; o0=0
    for cx,cz,n in L:
        o=o0; o0+=n; u8=lambda o:b[o]; u16=lambda o:struct.unpack_from('<H',b,o)[0]
        nb=u16(o); o+=2
        for _ in range(nb):
            o+=16; nr=b[o]; o+=1
            for _ in range(nr): c=u16(o); o+=2+c*5
            nf=b[o]; o+=1
            for _ in range(nf): c=b[o]&127; o+=1+c*5
        ng=u16(o); o+=2
        for _ in range(ng):
            l,nr=b[o],b[o+1]; o+=2
            for i in range(nr):
                c=u16(o); o+=2; P=np.frombuffer(b,'<i2',c*2,o).reshape(-1,2)/50; o+=c*4
                if l==7: dr.polygon([((cx-X0)*CH/G+x/G,(cz-Z0)*CH/G+z/G) for x,z in P],fill=0 if i else 1)
w=np.array(im)>0; w=w|nd.binary_closing(w,iterations=1); dist=nd.distance_transform_edt(w)*G
lab,n=nd.label(w); sz=nd.sum(w,lab,range(1,n+1)); print('Wasser',w.sum()*G*G/1e6,'km2, Flächen',n)
F=np.zeros((H,W,2))
for i in np.argsort(-sz)[:40]:
    m=lab==i+1
    if sz[i]<150: break
    inn=np.zeros_like(m); out=np.zeros_like(m); inn[:2]=m[:2]; inn[:,:2]|=m[:,:2]; out[-3:]=m[-3:]; out[:,-3:]|=m[:,-3:]
    if not inn.any() or not out.any():
        # stehendes oder am Rand nur einmal angeschnittenes Gewässer: längste Achse nach Südost, sonst ruhig
        if not (inn.any() or out.any()): continue
        yy,xx=np.nonzero(m); s=xx+yy; q=m&False; q[yy[s>=s.max()-1],xx[s>=s.max()-1]]=True; r=m&False; r[yy[s<=s.min()+1],xx[s<=s.min()+1]]=True; inn=inn if inn.any() else r; out=out if out.any() else q
    val=loese(m,inn,out)
    P=np.zeros((H,W)); P[m]=val; P2=np.where(m,P,np.nan)
    for ax in(0,1):
        a=np.roll(P2,1,ax);c=np.roll(P2,-1,ax); d=np.where(np.isfinite(a)&np.isfinite(c),(a-c)/2,np.where(np.isfinite(a),a-P2,np.where(np.isfinite(c),P2-c,0))); F[...,1-ax][m]=np.nan_to_num(d)[m]
    sp_=np.hypot(F[...,0],F[...,1])[m]; print('Fläche',i,int(sz[i]),'v',np.percentile(sp_,[10,50,90]).round(6)); ref=np.percentile(sp_,60)+1e-12; F[m]/=ref
# Breite Ströme: Betrag auf 0..1 stauchen
v=np.hypot(F[...,0],F[...,1]); k=np.where(v>0,np.tanh(v*.9)/np.maximum(v,1e-9),0); F*=k[...,None]
for c in(0,1): num=nd.gaussian_filter(F[...,c]*w,2); den=nd.gaussian_filter(w.astype(float),2); F[...,c]=np.where(den>.02,num/np.maximum(den,.02),0)
o=np.zeros((H,W,3),np.uint8); o[...,0]=np.clip(F[...,0]*127+128,0,255); o[...,1]=np.clip(F[...,1]*127+128,0,255); o[...,2]=np.clip(nd.gaussian_filter(dist,.7)*255/60,0,255)
Image.fromarray(o).save(D+'/flow.webp',lossless=True,quality=100,method=6); print(W,H)
