"""Atlas: 4 Spalten a 512 px, zeilenweise.
Erzeugt alle PBR-Texturen (Fassaden, Boden, Dach, Innenraum) prozedural. Keine Fremd-Assets.
Fassaden-Layer: 1 Achse x 1 Geschoß.  a: RGB Grundfarbe, A Tönungsmaske (1 = Gebäudefarbe).  n: RG Normale, B Glas, A AO."""
import numpy as np, sys, json
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
N=512; OUT=sys.argv[1]
def noise(beta=2., seed=0, n=N, lo=0):
    r=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(f,f)); k[0,0]=1
    a=np.where(k>lo,k**(-beta/2),0); z=np.fft.ifft2(a*np.exp(2j*np.pi*r.random((n,n)))).real; z-=z.mean(); return z/z.std()
S=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
W=np.array([.93,.91,.86]); WOOD=np.array([.23,.13,.07]); DARK=np.array([.09,.10,.11])
class L:
    def __init__(s,w,h,seed=0,rough=.0015):
        s.w,s.h=w,h; x=(np.arange(N)+.5)/N; s.X,s.Y=np.meshgrid(x*w,(1-x)*h)
        s.H=noise(1.6,seed)*rough*.55+noise(3,seed+1)*.0006; s.C=np.ones((N,N,3))*.95; s.T=np.ones((N,N)); s.G=np.zeros((N,N))
        s.C*=(1+.018*noise(2.2,seed+2)+.01*noise(.8,seed+3))[...,None]
    def box(s,x0,x1,y0,y1,b=.012): return np.minimum(S(x0-b,x0+b,s.X)*(1-S(x1-b,x1+b,s.X)), S(y0-b,y0+b,s.Y)*(1-S(y1-b,y1+b,s.Y)))
    def up(s,m,h,col=None,t=None):
        s.H=np.maximum(s.H, m*h-(m<.02)*9); s.paint(m,col,t)
    def paint(s,m,col=None,t=None):
        if col is not None: s.C=s.C*(1-m[...,None])+np.asarray(col)*m[...,None]
        if t is not None: s.T=s.T*(1-m)+t*m
    def set(s,m,h): s.H=s.H*(1-m)+h*m
    def trim(s,m,h): s.up(m,h,W*(1+.02*noise(2,77))[...,None],.22)
    def band(s,y0,y1,h,steps=3):
        for i in range(steps):
            f=i/steps; s.trim(s.box(-9,99,y0+(y1-y0)*f*.6,y1,.01),h*(i+1)/steps)
    def grooves(s,ys,d=.03,w=.022,x0=-9,x1=99):
        for y in ys: m=np.exp(-((s.Y-y)/w)**2)*s.box(x0,x1,-9,99); s.H-=m*d
    def rust(s,rows,bw,d=.035,y0=0,y1=None,offs=True):
        y1=y1 or s.h; rh=(y1-y0)/rows; r=np.floor((s.Y-y0)/rh); fy=(s.Y-y0)-r*rh; o=(r%2)*bw/2 if offs else 0
        fx=np.mod(s.X+o,bw); e=np.minimum(np.minimum(fx,bw-fx),np.minimum(fy,rh-fy)); m=(s.Y>=y0)&(s.Y<y1)
        s.H=np.where(m,s.H+S(0,.035,e)*d,s.H); v=np.mod(np.sin(r*12.9+np.floor((s.X+o)/bw)*78.2)*43758.5,1); s.C*=np.where(m,.97+.05*v,1)[...,None]
    def open(s,cx,y0,w,h,arch=0): 
        x=np.abs(s.X-cx); m=(1-S(w/2-.008,w/2+.008,x))*S(y0-.008,y0+.008,s.Y)
        if arch==0: return m*(1-S(y0+h-.008,y0+h+.008,s.Y))
        yc=y0+h-arch*w/2
        if arch<=1: d=np.hypot(x/(w/2),np.maximum(s.Y-yc,0)/(arch*w/2)); return m*(1-S(.985,1.015,d))
        R=w*arch/1.6; d=np.hypot(x+R-w/2,np.maximum(s.Y-yc,0))/R; return m*(1-S(.985,1.015,d))
    def win(s,cx,y0,w,h,arch=0,rec=.22,fc=W,ft=.12,mull=1,trans=.7,fw=.065,bars=0,glass=1):
        o=s.open(cx,y0,w,h,arch); s.set(o,-rec); s.paint(o,fc,ft)
        i=s.open(cx,y0+fw,w-2*fw,h-2*fw,arch); s.set(i,-rec-.05)
        for k in range(mull): 
            x=cx-w/2+w*(k+1)/(mull+1); b=s.box(x-.035,x+.035,y0,y0+h,.006)*o; s.set(b,-rec); i=i*(1-b)
        for t in ([trans] if np.isscalar(trans) else trans):
            if t: b=s.box(cx-w/2,cx+w/2,y0+h*t-.035,y0+h*t+.035,.006)*o; s.set(b,-rec+.01); i=i*(1-b)
        for k in range(bars): 
            y=y0+h*(k+1)/(bars+1); b=s.box(cx-w/2,cx+w/2,y-.014,y+.014,.004)*o; s.set(b,-rec-.02); i=i*(1-b)
        s.G=np.maximum(s.G*(1-o),i*glass); s.paint(i,[.06,.07,.08],0); return o
    def frame(s,cx,y0,w,h,fw=.16,d=.06,arch=0):
        a=s.open(cx,y0-.02,w+2*fw,h+fw+.02,arch); i=s.open(cx,y0,w,h,arch); m=np.clip(a-i,0,1); s.trim(m,d*.6)
        a2=s.open(cx,y0,w+fw*.9,h+fw*.45,arch); s.trim(np.clip(a2-i,0,1),d)
    def sill(s,cx,y,w,h=.1,d=.13): s.trim(s.box(cx-w/2,cx+w/2,y-h,y),d*.7); s.trim(s.box(cx-w/2-.04,cx+w/2+.04,y-h*.4,y),d)
    def hood(s,cx,y,w,d=.2): 
        for i in range(3): s.trim(s.box(cx-w/2-i*.05,cx+w/2+i*.05,y+i*.055,y+.17,.008),d*(i+1)/3)
    def tri(s,cx,y,w,hh,d=.2):
        s.hood(cx,y,w,d); k=np.abs(s.X-cx)/(w/2+.1); e=y+.17+hh*(1-k); m=S(y+.16,y+.18,s.Y)*(1-S(-.01,.01,s.Y-e)); s.trim(m,d*.35)
        m2=np.exp(-((s.Y-e+.045)/.045)**2)*(k<1)*(s.Y>y+.12); s.trim(np.clip(m2*1.6,0,1),d)
    def seg(s,cx,y,w,hh,d=.2):
        s.hood(cx,y,w,d); k=(s.X-cx)/(w/2+.1); e=y+.17+hh*np.sqrt(np.clip(1-k*k,0,1)); s.trim(S(y+.16,y+.18,s.Y)*(1-S(-.01,.01,s.Y-e)),d*.35)
        s.trim(np.clip(1.6*np.exp(-((s.Y-e+.045)/.05)**2)*(np.abs(k)<1)*(s.Y>y+.12),0,1),d)
    def pil(s,x,y0,y1,w=.28,d=.09,flute=True):
        m=s.box(x-w/2,x+w/2,y0,y1); s.trim(m,d)
        if flute:
            for k in(-1,0,1): s.H-=np.exp(-((s.X-x-k*w*.25)/.018)**2)*s.box(-9,99,y0+.2,y1-.35)*.02
        s.trim(s.box(x-w/2-.05,x+w/2+.05,y1-.22,y1),d*1.5); s.trim(s.box(x-w/2-.04,x+w/2+.04,y0,y0+.16),d*1.4)
    def orn(s,cx,cy,r,seed,d=.05):   # stuckartiges Blattornament
        dx,dy=s.X-cx,s.Y-cy; R=np.hypot(dx,dy)/r; a=np.arctan2(dy,np.abs(dx)); p=np.cos(a*6+R*5)*.5+.5
        s.trim(np.clip((1-S(.8,1,R))*(.35+.65*p),0,1),d)
    def balus(s,y0,y1,d=.12):
        s.trim(s.box(-9,99,y1-.09,y1),d); s.trim(s.box(-9,99,y0,y0+.08),d); n=round(s.w/.225); q=np.mod(s.X,s.w/n)-s.w/n/2; t=(s.Y-y0)/(y1-y0)
        r=.045+.035*np.sin(np.clip(t,0,1)*np.pi*2.2+.4); m=(1-S(r-.01,r+.01,np.abs(q)))*s.box(-9,99,y0,y1); s.set(s.box(-9,99,y0+.08,y1-.09)*(1-m),-.05); s.trim(m,d*.8)
    def out(s):
        gx=(np.roll(s.H,-1,1)-np.roll(s.H,1,1))/(2*s.w/N); gy=(np.roll(s.H,1,0)-np.roll(s.H,-1,0))/(2*s.h/N); gx=np.clip(gx,-2.2,2.2); gy=np.clip(gy,-2.2,2.2); l=np.sqrt(gx*gx+gy*gy+1)
        ao=np.ones((N,N)); 
        for r,k in((3,3.),(9,2.2),(26,1.5)): ao*=np.clip(1-k*np.clip(gf(s.H,r,mode='wrap')-s.H,0,1),.25,1)
        drip=1-.10*np.clip(gf(np.roll(gf((s.H>.08).astype(float),1),14,0),[20,1.5],mode='wrap')*3,0,1)*(s.G<.5)
        a=np.dstack([np.clip(s.C*drip[...,None],0,1),s.T]); n=np.dstack([-gx/l*.5+.5,-gy/l*.5+.5,s.G,np.clip(ao,0,1)]); return a,n
FL=[]; NAMES=[]
def F(name,l): NAMES.append(name); FL.append(l.out())
def rich_g():
    l=L(2.7,4.6,1); l.rust(9,.9,.045,0,4.25); l.frame(1.35,1.15,1.15,2.35,.2,.09,1); l.win(1.35,1.15,1.15,2.35,1,trans=.62); l.sill(1.35,1.15,1.5); l.trim(l.box(1.24,1.46,3.45,3.95),.13); l.band(4.25,4.6,.2); l.trim(l.box(-9,99,0,.5),.07); return l
def rich_p(k):
    l=L(2.7,4,3+k); l.balus(.0,.78,.1); l.pil(.72,.78,3.05,.2,.08); l.pil(1.98,.78,3.05,.2,.08); l.frame(1.35,.82,1.02,2.15,.1,.06); l.win(1.35,.82,1.02,2.15)
    (l.tri if k==0 else l.seg)(1.35,3.05,1.62,.42,.24); l.orn(1.35,3.33,.15,1,.12); l.band(3.86,4,.1,2); return l
def rich_u():
    l=L(2.7,4,6); l.frame(1.35,.85,1.05,2.05,.17,.08); l.win(1.35,.85,1.05,2.05); l.hood(1.35,3.12,1.5,.2); l.orn(1.35,3.02,.16,2,.1); l.sill(1.35,.85,1.5,.14); l.trim(l.box(.75,1.95,.28,.66),.04); l.set(l.box(.82,1.88,.34,.6),.015); return l
def rich_t():
    l=L(2.7,4,8); l.frame(1.35,.6,1.0,1.6,.14,.06); l.win(1.35,.6,1.0,1.6); l.sill(1.35,.6,1.35); l.band(2.62,2.78,.08,2)
    for x in(.17,.85,1.85,2.53): l.trim(l.box(x-.11,x+.11,2.95,3.6),.2); l.trim(l.box(x-.09,x+.09,2.85,3.05),.12)
    l.orn(1.35,3.18,.27,3,.08); l.band(3.6,4,.32); return l
def plain_g():
    l=L(2.7,4.6,10); l.grooves(np.arange(.55,4.2,.45),.03); l.frame(1.35,1.2,1.1,2.2,.12,.05); l.win(1.35,1.2,1.1,2.2); l.sill(1.35,1.2,1.4); l.band(4.3,4.6,.14); l.trim(l.box(-9,99,0,.45),.05); return l
def plain_u():
    l=L(2.7,4,11); l.frame(1.35,.9,1.05,2.0,.15,.055); l.win(1.35,.9,1.05,2.0); l.hood(1.35,3.1,1.35,.13); l.sill(1.35,.9,1.35); l.band(3.88,4,.05,2); return l
def plain_t():
    l=L(2.7,4,12); l.frame(1.35,.8,1.05,1.75,.14,.05); l.win(1.35,.8,1.05,1.75); l.sill(1.35,.8,1.3)
    for i in range(12): x=(i+.5)*2.7/12; l.trim(l.box(x-.06,x+.06,3.35,3.55),.12)
    l.band(3.55,4,.28); return l
def bar_g():
    l=L(3,4.6,13); l.rust(8,1.0,.035,.5,4.2,False); l.frame(1.5,1.2,1.15,2.1,.16,.07,.35); l.win(1.5,1.2,1.15,2.1,.35)
    for x in np.arange(-.45,.5,.15): l.H=np.maximum(l.H,l.box(1.5+x-.012,1.5+x+.012,1.2,3.1,.004)*.02-(l.box(1.5+x-.012,1.5+x+.012,1.2,3.1,.004)<.1)*9)
    l.sill(1.5,1.2,1.5); l.band(4.2,4.6,.18); l.trim(l.box(-9,99,0,.5),.06); return l
def bar_p():
    l=L(3,4,14); l.pil(0,0,3.75,.36,.1); l.pil(3,0,3.75,.36,.1); l.frame(1.5,.7,1.15,2.3,.18,.09); l.win(1.5,.7,1.15,2.3,bars=0); l.seg(1.5,3.12,1.7,.36,.22); l.orn(1.5,3.4,.17,3,.12); l.trim(l.box(.85,2.15,.15,.58),.05); l.orn(1.5,.36,.2,5,.06); l.band(3.8,4,.1,2); return l
def bar_u():
    l=L(3,4,15); l.pil(0,0,3.75,.36,.1); l.pil(3,0,3.75,.36,.1); l.frame(1.5,.95,1.1,1.85,.17,.07,.3); l.win(1.5,.95,1.1,1.85,.3); l.orn(1.5,3.0,.24,4,.1); l.sill(1.5,.95,1.45,.12); l.trim(l.box(.9,2.1,.3,.7),.035); l.band(3.85,4,.08,2); return l
def bied_u():
    l=L(2.7,4,16); l.frame(1.35,.95,1.05,1.85,.11,.035); l.win(1.35,.95,1.05,1.85,rec=.1,fc=[.88,.87,.83]); l.sill(1.35,.95,1.25,.08,.09); l.band(3.9,4,.04,1); return l
def jug_u():
    l=L(2.8,4,17); l.win(1.4,.85,1.25,2.2,.18,fc=[.16,.26,.2],mull=2,trans=.72); l.frame(1.4,.85,1.25,2.2,.09,.03,.18)
    for i in range(5): l.trim(l.box(-9,99,3.3+i*.1,3.34+i*.1,.006),.025)
    for x in(.2,2.6): 
        d=np.hypot(l.X-x,l.Y-3.5); m=1-S(.15,.165,d); l.up(m,.07,[.78,.58,.2],0); 
        for k in(-.06,0,.06): l.up(l.box(x+k-.012,x+k+.012,2.3,3.35,.005),.05,[.78,.58,.2],0)
    t=(np.mod(l.X,.2)<.19)&(np.mod(l.Y,.2)<.19)&(l.Y<.62); l.paint((l.Y<.62)*1.,[.17,.33,.27],.15); l.H+=np.where(l.Y<.62,t*.006,0); return l
def jug_g():
    l=L(2.8,4.6,18); l.grooves(np.arange(.6,4.2,.3),.012,.012); l.win(1.4,1,1.5,2.5,.5,fc=[.14,.22,.18],mull=2,trans=.62); l.frame(1.4,1,1.5,2.5,.14,.05,.5); l.band(4.3,4.6,.1); return l
def post_u():
    l=L(2.7,3.1,20,.002); l.frame(1.35,.9,1.5,1.45,.06,.02); l.win(1.35,.9,1.5,1.45,rec=.13,mull=1,trans=0,fc=[.9,.9,.88],fw=.06); l.sill(1.35,.9,1.6,.05,.07); return l
def gem_u():
    l=L(3.2,3.1,21,.003); l.win(1.0,.9,1.35,1.45,rec=.15,mull=1,trans=0,fc=[.9,.9,.88]); l.win(2.45,1.1,.7,1.25,rec=.15,mull=0,trans=0,fc=[.9,.9,.88]); l.sill(1,.9,1.45,.05,.06); l.grooves([.02],.012,.01); return l
def mod_u(k):
    l=L(3.4,3.05,22+k,.0008); g=[.2,.21,.22]; l.win(1.7,.12,2.5,2.45,rec=.12,mull=2,trans=0,fc=g,fw=.05,ft=0)
    if k: 
        l.trim(l.box(-9,99,0,.16),.12); r=l.box(-9,99,.16,1.1,.006); 
        for x in np.arange(.05,3.4,.11): l.up(l.box(x-.008,x+.008,.1,1.12,.003),.1,g,0); 
        l.up(l.box(-9,99,1.08,1.13,.004),.12,g,0)
    else: l.grooves([.01],.01,.01)
    return l
def off_u():
    l=L(3,3.6,25,.0006); l.paint(np.ones((N,N)),[.80,.79,.76],.55); l.grooves([.02,.9],.012,.008); l.win(1.5,.92,2.94,2.3,rec=.16,mull=1,trans=0,fc=[.17,.18,.19],ft=0,fw=.05); return l
def cur_u():
    l=L(3,3.7,26,.0002); l.H*=0; l.paint(np.ones((N,N)),[.12,.13,.14],0); l.win(1.5,.0,3,3.7,rec=.0,mull=1,trans=[.24],fc=[.34,.35,.37],ft=0,fw=.03); return l
def off_g():
    l=L(3,4.6,27,.0005); l.paint(np.ones((N,N)),[.55,.54,.52],.3); l.win(1.5,.1,2.8,3.4,rec=.2,mull=1,trans=[.72],fc=[.13,.14,.15],ft=0,fw=.06); return l
def shop(k):
    l=L([3,3,3][k],4.6,30+k,.0008); 
    fc=[[.10,.085,.07],[.12,.13,.14],[.30,.18,.09]][k]; l.paint(l.box(-9,99,-9,3.95),fc,0)
    if k==0:
        for x in(.14,2.86): l.up(l.box(x-.13,x+.13,0,3.35),.09,fc,0); l.set(l.box(x-.08,x+.08,.65,3.1),.06)
        l.win(1.5,.55,2.36,2.65,rec=.06,mull=0,trans=[.8],fc=fc,ft=0,fw=.06); l.up(l.box(.28,2.72,.05,.5),.05,fc,0); l.set(l.box(.42,2.58,.14,.42),.02)
        l.up(l.box(-9,99,3.3,3.9),.12,fc,0); l.up(l.box(-9,99,3.85,3.97),.2,fc,0)
    elif k==1: l.win(1.5,.06,2.96,3.3,rec=.1,mull=0,trans=0,fc=fc,ft=0,fw=.04); l.up(l.box(-9,99,3.35,3.92),.07,[.06,.06,.065],0)
    else:
        l.win(1.05,.7,1.75,2.5,.25,rec=.1,mull=1,trans=[.74],fc=fc,ft=0,fw=.07); l.win(2.5,.05,.85,3.15,.25,rec=.12,mull=0,trans=[.76],fc=fc,ft=0,fw=.1); l.up(l.box(.15,1.95,.08,.62),.05,fc,0); l.up(l.box(-9,99,3.3,3.9),.1,[.09,.16,.12],0)
    l.band(4.1,4.6,.16); return l
def door(k):
    l=L(3,4.6,35+k)
    if k==0:
        l.rust(9,1.0,.04,0,4.2); l.frame(1.5,0,1.7,3.5,.24,.12,1); o=l.open(1.5,0,1.7,3.5,1); l.set(o,-.3); l.paint(o,WOOD,0)
        for sx in(-1,1):
            for y0,y1 in((.2,.95),(1.15,2.35)): m=l.box(1.5+sx*.42-.27,1.5+sx*.42+.27,y0,y1); l.set(m,-.26); l.set(l.box(1.5+sx*.42-.2,1.5+sx*.42+.2,y0+.07,y1-.07),-.285)
        l.H-=np.exp(-((l.X-1.5)/.01)**2)*l.box(-9,99,0,2.6)*.03; g=l.open(1.5,2.65,1.5,.75,1); l.set(g,-.33); l.G=np.maximum(l.G,g*(np.abs(np.mod(np.arctan2(l.Y-2.65,l.X-1.5)*4/np.pi+.5,1)-.5)>.06)); l.paint(g,[.06,.07,.08],0); l.trim(l.box(1.36,1.64,3.4,3.95),.16)
    else: l.win(1.5,0,1.5,2.5,rec=.12,mull=1,trans=0,fc=[.3,.31,.32],ft=0,fw=.08); l.up(l.box(.5,2.5,2.65,2.78),.3,[.5,.5,.5],0)
    l.band(4.25,4.6,.15); return l
def house_u():
    l=L(3.2,3,40,.002); l.win(1.6,.85,1.25,1.4,rec=.12,mull=1,trans=0); l.sill(1.6,.85,1.45,.05,.07)
    for sx in(-1,1):
        x=1.6+sx*.95; m=l.box(x-.29,x+.29,.83,2.27); l.up(m,.04,[.16,.27,.2],0); l.H+=m*.01*np.sin(l.Y*2*np.pi/.07)
    return l
def ind(k):
    l=L(3,4.2,41+k,.0003); l.H+=.022*S(-.4,.4,np.sin(l.X*2*np.pi/.25)); l.paint(np.ones((N,N)),[.72,.74,.76],.6)
    if k: l.win(1.5,2.4,2.9,1.1,rec=.03,mull=2,trans=0,fc=[.4,.42,.44],ft=0)
    return l
def shed():
    l=L(2,2.6,43,.001); f=np.mod(l.X,.16); l.H+=S(0,.012,np.minimum(f,.16-f))*.015; g=noise(2,3); v=np.mod(np.sin(np.floor(l.X/.16)*91.7)*4375.5,1); l.C=np.array([.42,.31,.21])*(.8+.3*v+.08*np.sin(g*3+l.X*60))[...,None]; l.T[:]=.25; return l
def ash(k):
    l=L(3,4,44+k,.003); l.rust(8,1.0,.012,0,4); l.paint(np.ones((N,N)),np.array([.78,.73,.64])*(1+.07*noise(2,5))[...,None],.35)
    if k: 
        o=l.open(1.5,.3,1.5,3.4,1.75); l.trim(np.clip(l.open(1.5,.2,1.9,3.75,1.75)-o,0,1),.12); l.paint(np.clip(l.open(1.5,.2,1.9,3.75,1.75)-o,0,1),[.74,.69,.6],0); l.win(1.5,.3,1.5,3.4,1.75,rec=.4,mull=2,trans=0,fc=[.7,.65,.56],ft=0,fw=.06)
    return l
def blind():
    l=L(3,4,47,.004); l.C*=(1-.05*np.clip(noise(2.6,9),0,2))[...,None]; return l
def green():
    l=L(3,3,48,.0002); l.win(1.5,0,3,3,rec=0,mull=3,trans=[.5],fc=[.75,.78,.76],ft=0,fw=.03); return l
for n,l in [('rich_g',rich_g()),('rich_p0',rich_p(0)),('rich_p1',rich_p(1)),('rich_u',rich_u()),('rich_t',rich_t()),('plain_g',plain_g()),('plain_u',plain_u()),('plain_t',plain_t()),('bar_g',bar_g()),('bar_p',bar_p()),('bar_u',bar_u()),('bied_u',bied_u()),('jug_g',jug_g()),('jug_u',jug_u()),('post_u',post_u()),('gem_u',gem_u()),('mod_u0',mod_u(0)),('mod_u1',mod_u(1)),('off_g',off_g()),('off_u',off_u()),('cur_u',cur_u()),('shop0',shop(0)),('shop1',shop(1)),('shop2',shop(2)),('door0',door(0)),('door1',door(1)),('house_u',house_u()),('ind0',ind(0)),('ind1',ind(1)),('shed',shed()),('ash',ash(0)),('lancet',ash(1)),('blind',blind()),('green',green())]: F(n,l)
def save(name,arrs,q=88):
    arrs=arrs+[np.ones_like(arrs[0])]*(-len(arrs)%4); im=np.concatenate([np.concatenate(arrs[i:i+4],1) for i in range(0,len(arrs),4)],0); im=(np.clip(im,0,1)*255+.5).astype('uint8')
    # RGB und A getrennt: verhindert Farbverlust bei A=0
    Image.fromarray(im[...,:3]).save(f'{OUT}/{name}.webp',quality=q,method=4); Image.fromarray(im[...,3]).convert('RGB').save(f'{OUT}/{name}_a.webp',quality=q,method=4)
save('fac_a',[a for a,_ in FL]); save('fac_n',[n for _,n in FL],92)
# ---- kachelbare Flächenmaterialien: a: RGB + Rauheit, n: RG Normale, B AO, A Höhe(für Pfützen)
def mat(c,h,rough,size): # size in m
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*size/N); gy=(np.roll(h,1,0)-np.roll(h,-1,0))/(2*size/N); l=np.sqrt(gx*gx+gy*gy+1)
    ao=np.clip(1-4*np.clip(gf(h,4,mode='wrap')-h,0,1)/max(1e-6,h.std()*8),.3,1); hh=(h-h.min())/(np.ptp(h)+1e-9)
    c=np.asarray(c,float); c=np.broadcast_to(c,(N,N,3)) if c.ndim==1 else c; r=np.broadcast_to(np.asarray(rough,float),(N,N))
    return np.dstack([np.clip(c,0,1),r]),np.dstack([-gx/l*.5+.5,-gy/l*.5+.5,ao,hh])
def V(a,k): return np.asarray(a)*(1+k)[...,None]
u=(np.arange(N)+.5)/N; UX,UY=np.meshgrid(u,u)
def worley(n,seed,jit=.8,stag=0):
    r=np.random.default_rng(seed); gx,gy=np.meshgrid(np.arange(n),np.arange(n)); px=(gx+.5+(r.random((n,n))-.5)*jit); py=(gy+.5+(r.random((n,n))-.5)*jit)
    if stag: px+= (gy%2)*.5
    X,Y=UX*n,UY*n; d1=np.full((N,N),9.); d2=d1.copy(); id_=np.zeros((N,N),int)
    for dy in(-1,0,1):
        for dx in(-2,-1,0,1,2):
            cx=np.floor(X).astype(int)+dx; cy=np.floor(Y).astype(int)+dy; qx=px[cy%n,cx%n]+(cx-cx%n); qy=py[cy%n,cx%n]+(cy-cy%n); d=np.hypot(X-qx,Y-qy); m=d<d1
            d2=np.where(m,d1,np.minimum(d2,d)); id_=np.where(m,(cy%n)*n+cx%n,id_); d1=np.where(m,d,d1)
    return d1,d2,id_
rv=lambda i,s=1: np.mod(np.sin(i*12.9898*s+4.1)*43758.5453,1)
def bricks(nx,ny,gap,off=.5):
    X,Y=UX*nx,UY*ny; r=np.floor(Y); X2=X+np.mod(r,2)*off; fx,fy=np.mod(X2,1),np.mod(Y,1); e=np.minimum(np.minimum(fx,1-fx)/nx,np.minimum(fy,1-fy)/ny); i=np.mod(np.floor(X2),nx)+r*nx; return S(gap*.3,gap,e),i,e
n1,n2,n3=noise(1.0,1),noise(2,2),noise(3,3)
G={}
G['asphalt']=mat(V([.115,.115,.12],.10*n1+.06*n2+.05*n3),n1*.0022+.0012*noise(.4,5),.86-.03*n2,4)
d1,d2,i=worley(22,4,.35,1); e=S(.03,.22,d2-d1); G['setts']=mat(V([.33,.32,.31],-.55*(1-e)+.22*(rv(i)-.5)+.06*n1),e*.022+rv(i,2)*.004+n1*.001,.72+.2*(1-e),3)
b,i,_=bricks(4,6,.004); G['slabs']=mat(V([.52,.50,.47],-.42*(1-b)+.13*(rv(i)-.5)+.05*n1+.035*n2),b*.005+n1*.0006,.62+.2*(1-b)+.03*n2,4)
b,i,_=bricks(4,4,.003,0); G['side']=mat(V([.33,.33,.325],-.25*(1-b)*.8+.06*(rv(i)-.5)+.07*n1+.06*n2),b*.003+n1*.0012,.85,5)
bl=noise(.7,8); G['grass']=mat(np.clip(V([.115,.175,.045],.30*bl+.12*n2),0,1)*(1+.12*np.dstack([n3,n3*.4,n3*0])),bl*.012+n2*.01,.95,4)
def laub(n=5200,seed=21):
    """Waldboden: dunkler Humus unter Schichten aus Buchen-, Eichen- und Hainbuchenblättern, kachelbar"""
    r=np.random.default_rng(seed); K=2; M=N*K; u=noise(1.1,9); C=np.repeat(np.repeat(V([.085,.060,.036],.45*u+.2*n2),K,0),K,1); H=np.repeat(np.repeat(u*.004,K,0),K,1)
    T=np.array([[.215,.125,.060],[.27,.165,.082],[.165,.092,.048],[.33,.215,.115],[.20,.135,.082],[.125,.078,.048],[.30,.155,.060]])
    for i in range(n):
        f=i/n; L=(.050+.045*r.random())*M/4; w=L*(.50+.18*r.random())*.5; q=int(L*.5)+2; cx,cy=r.integers(0,M,2); a=r.random()*6.283; y,x=np.mgrid[-q:q+1,-q:q+1]; X=(x*np.cos(a)+y*np.sin(a))/(L*.5); Y=(-x*np.sin(a)+y*np.cos(a))/w; eiche=r.random()<.28
        e=np.clip(1-X*X,0,1)**.72*(1+(.24*np.sin(X*15) if eiche else .03*np.sin(X*40))); m=np.abs(Y)<e
        if not m.any(): continue
        rib=np.exp(-(Y/.07)**2); ad=np.exp(-(np.mod(X*6+np.abs(Y)*2.2,1)-.5)**2/.02)*.5; c=T[r.integers(0,7)]*(.62+.6*f)*(.8+.4*r.random()); col=c*(1+.28*rib+.12*ad-.25*np.abs(Y)*r.random())[...,None]; iy=(cy+y)%M; ix=(cx+x)%M; k=m[...,None]
        sh=(np.abs(np.roll(Y,2,0))<e+.25)&~m; C[iy[sh],ix[sh]]*=.72; C[iy[m],ix[m]]=col[m]; h=H[iy[m],ix[m]].max()*.5+.002+f*.004; H[iy[m],ix[m]]=h+(.0035*r.random()*(Y*Y)+.0016*X*r.normal()-.0008*rib)[m]
    for i in range(150):  # Zweiglein
        L=r.integers(20,110); a=r.random()*6.283; cx,cy=r.integers(0,M,2); t=np.arange(L); k=(cx+(t*np.cos(a)+4*np.sin(t*.06+i))).astype(int)%M; j=(cy+(t*np.sin(a)+4*np.cos(t*.05+i))).astype(int)%M
        for d in (0,1,2): C[(j+d)%M,k]=np.array([.13,.10,.075])*(1.25-.35*d); H[(j+d)%M,k]+=.005
    f=lambda z:z.reshape(N,K,N,K,-1).mean((1,3)).squeeze(); return f(C),f(H)
_c,_h=laub(); G['forest']=mat(_c,_h,.93,4)
G['gravel']=(lambda d,id:mat(V([.55,.49,.39],.22*(rv(id)-.5)-.3*S(.25,.7,d)),(1-d)*.01,.93,3))(*[worley(60,6)[k] for k in(0,2)])
G['water']=mat([.03,.06,.06],n3*.02+n2*.01,.05,8)
G['field']=mat(V([.24,.18,.1],.2*n1+.25*np.sin(UX*2*np.pi*10)),np.sin(UX*2*np.pi*10)*.05+n1*.012,.96,6)
G['sand']=mat(V([.66,.57,.42],.07*n1+.05*n2),n1*.002+n2*.006,.95,4)
G['pitch']=mat(V([.10,.20,.055],.2*bl),bl*.008,.93,4)
G['vine']=mat(V([.17,.19,.06],.25*bl+.15*n2),bl*.012,.95,4)
d1,d2,i=worley(44,7); G['ballast']=mat(V([.29,.27,.25],.35*(rv(i)-.5)-.5*S(.3,.7,d1)),(1-d1)*.03,.93,3)
json.dump(dict(fac=NAMES,ground=list(G)),open(f'{OUT}/layers.json','w'))
for k in('asphalt','grass','forest','pitch','vine','field','water'): G[k][0][...,:3]=G[k][0][...,:3]**(1/1.65)
save('gnd_a',[a for a,_ in G.values()],90); save('gnd_n',[n for _,n in G.values()],92)
R={}
def tiles(c,nx,ny,var): 
    X,Y=UX*nx,UY*ny; r=np.floor(Y); X=X+np.mod(r,2)*.5; fx,fy=np.mod(X,1)-.5,np.mod(Y,1); i=np.mod(np.floor(X),nx)+r*nx
    lip=S(.0,.1,fy-.55*(np.abs(fx)*2)**2*.25); h=(fy)*.02*lip+.004*(1-(np.abs(fx)*2)**4); return mat(V(c,var*(rv(i)-.5)+.08*n2-.45*(1-lip)),h,.8,2.5)
R['red']=tiles([.40,.155,.095],14,16,.45); R['dark']=tiles([.15,.13,.125],14,16,.4)
s=np.abs(np.mod(UX*5,1)-.5); R['copper']=mat(V([.33,.52,.45],.12*n2+.05*n1),np.exp(-(s/.02)**2)*.03,.6,3); R['tin']=mat(V([.36,.37,.38],.07*n2+.03*n1),np.exp(-(s/.02)**2)*.03,.42,3)
R['flat']=mat(V([.40,.39,.37],.16*noise(.6,3)+.08*n2),noise(.6,3)*.006,.95,4)
for k in('red','dark','tin','flat'): R[k][0][...,:3]=R[k][0][...,:3]**(1/1.18)
save('roof_a',[a for a,_ in R.values()],88); save('roof_n',[n for _,n in R.values()],90)
I={}
def herring():
    k=8; X,Y=UX*k*2,UY*k*2; a,b=np.floor(X).astype(int),np.floor(Y).astype(int); q=np.mod(a-b,4); hor=(q==0)|(q==1)
    ox=np.where(hor,a-q,a); oy=np.where(hor,b,b-(q-2)*-1-0); oy=np.where(q==2,b,np.where(q==3,b-1,b)); ln=np.where(hor,X-ox,Y-oy)/2; wd=np.where(hor,Y-np.floor(Y),X-np.floor(X)); e=np.minimum(np.minimum(ln,1-ln)*2,np.minimum(wd,1-wd)); i=np.mod(ox,k*2)*31+np.mod(oy,k*2)*7+hor
    gr=np.sin((wd*9+noise(2.4,11)*.8+rv(i)*20)*2.2)*.5+.5; m=S(.01,.05,e); return mat(V([.50,.31,.165],.28*(rv(i)-.5)+.12*(gr-.5)-.6*(1-m)),m*.002,.36+.1*gr,2)
I['parkett']=herring()
f=np.mod(UX*8,1); pi=np.floor(UX*8); gr=np.sin((UX*70+noise(2.6,12)*1.5+rv(pi)*30)); m=S(.0,.03,np.minimum(f,1-f)); I['oak']=mat(V([.62,.46,.30],.14*(rv(pi)-.5)+.07*gr-.5*(1-m)),m*.0015+gr*.0002,.42,1.6)
def marble(c,v,s,th): 
    t=noise(3.4,s); ve=np.exp(-(np.abs(noise(3.3,s+1)+.35*t)/th)**1.0); vf=np.exp(-(np.abs(noise(3.1,s+5)+.2*t)/(th*.4))); return mat(np.asarray(c)*(1+.03*t)[...,None]*(1-ve*.75)[...,None]+np.asarray(v)*(ve*.75)[...,None]+(np.asarray(v)-.0)*(vf*.15)[...,None],t*0,.12,3)
I['marmor']=marble([.90,.885,.86],[.50,.48,.46],20,.10); I['nero']=marble([.035,.034,.036],[.55,.46,.33],30,.05)
b,i,_=bricks(4,4,.003,0); I['fliese']=mat(V([.86,.87,.87],-.35*(1-b)+.02*(rv(i)-.5)),b*.003,.18+.5*(1-b),1.6)
I['putz']=mat(V([.90,.88,.84],.012*n1+.012*n2),n1*.0004,.9,3)
w=np.sin(UX*np.pi*2*128)*np.sin(UY*np.pi*2*128); I['stoff']=mat(V([.80,.79,.77],.10*w+.05*n1),w*.002,.95,.5)
d1,d2,i=worley(48,9); I['leder']=mat(V([.80,.79,.78],-.18*(1-S(0,.25,d2-d1))+.03*n2),S(0,.3,d2-d1)*.0014,.45,.5)
I['beton']=mat(V([.50,.495,.485],.06*n2+.05*n3+.03*n1),n1*.0008,.78,4)
I['teppich']=mat(V([.80,.79,.77],.22*noise(.4,13)+.05*n2),noise(.4,13)*.004,.98,1)
save('int_a',[a for a,_ in I.values()],90); save('int_n',[n for _,n in I.values()],92)
json.dump(dict(fac=NAMES,ground=list(G),roof=list(R),interior=list(I)),open(f'{OUT}/layers.json','w'))
if len(sys.argv)>2:
    sh=Image.new('RGB',(256*9,256*7)); k=0
    for src in(FL,list(G.values()),list(R.values()),list(I.values())):
        for a,n in src:
            c=a[...,:3].copy(); 
            if src is FL: c=c*(1-a[...,3:]) + c*np.array([.93,.83,.62])*a[...,3:]; li=np.clip(.35*n[...,3]+.9*np.clip((n[...,0]*2-1)*-.45+(n[...,1]*2-1)*.55+.72*np.sqrt(np.clip(1-(n[...,0]*2-1)**2-(n[...,1]*2-1)**2,0,1)),0,1)*n[...,3],0,1.3)
            else: li=1.
            c=np.clip(c*(li[...,None] if src is FL else 1),0,1); sh.paste(Image.fromarray((c*255).astype('uint8')).resize((254,254),3),(k%9*256,k//9*256)); k+=1
    sh.save(sys.argv[2])
