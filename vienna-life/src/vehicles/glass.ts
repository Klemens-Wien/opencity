/** Umgebungsspiegelung der Häuserzeile: Lack und Scheiben zeigen Fassaden und Straße statt nur Himmel. gate = Deckung */
export const CITY = /* glsl */`
vec3 cityRefl(vec3 r,vec3 P,vec3 sky,float rough){ float az=atan(r.x,r.z),el=r.y/max(.06,length(r.xz)); vec2 b=floor(P.xz/37.); float s=h21(b)*40.; float hz=.18+.62*vn(vec2(az*2.6+s,s))+.10*step(.5,vn(vec2(az*9.+s,2.))); float sf=.02+rough*.5;
 vec3 wall=mix(vec3(.46,.42,.35),vec3(.36,.36,.36),vn(vec2(az*2.6+s,9.)))*(uAmb*.50+uSunC*.22*max(0.,.3+.7*dot(-r.xz,uSunDir.xz))); float wx=smoothstep(.30,.36,fract(az*13.))*smoothstep(.98,.92,fract(az*13.))*smoothstep(.35,.42,fract(el*11.)); wall*=1.-.6*wx*(1.-rough); wall+=uGlow*uNight*(.05+.5*wx*step(.62,h21(floor(vec2(az*13.,el*11.))+b)));
 vec3 gr=uAmb*vec3(.105,.105,.11)*(1.-.4*uWet)+uGlow*uNight*.05; vec3 c=mix(wall,sky,smoothstep(hz-sf,hz+sf,el)); return mix(gr,c,smoothstep(-sf*1.2,sf*.6,el)); }`
export const CARGLSL = /* glsl */`
uniform vec4 uWs; uniform float uRain,uTime; uniform vec3 uAmb,uSunC,uSunDir,uGlow; uniform float uSnow;${CITY}
// Wischer: zwei Drehpunkte, gleichsinnig. x = Reinheit (1 = frisch gewischt), y = Wischerarm
vec2 wipe(vec3 p,vec3 n){ if(uRain<.02||n.z<.12||n.y<.05||p.z>uWs.x+.1) return vec2(0.); float d=length(vec2(p.z-uWs.x,p.y-uWs.y)); if(p.y<uWs.y-.12) return vec2(0.); float T=mix(3.4,1.15,smoothstep(.1,.7,uRain)),sw=min(T,1.25); vec2 o=vec2(0.);
 for(int i=0;i<2;i++){ float px=i==0?.36:-.24; float R=i==0?.60:.52; vec2 q=vec2(px*uWs.w+(-p.x),d+.05); q.x=p.x-px*uWs.w; float r=length(q),a=atan(q.y,q.x)/3.14159; float u=clamp((a-.04)/.60,0.,1.); float in1=step(.10,r)*step(r,R*uWs.w)*step(.03,a)*step(a,.65); float t=mod(uTime,T); float ph=t<sw?.5-.5*cos(6.2832*t/sw):0.; float t1=acos(1.-2.*u)/6.2832*sw; float age=min(mod(t-t1+T,T),mod(t-(sw-t1)+T,T)); o.x=max(o.x,in1*(1.-smoothstep(.0,T*.95,age))); float aa=.04+.60*ph; float da=(a-aa)*3.14159*r; o.y=max(o.y,step(abs(da),r>.16?.010:.006)*step(r,R*uWs.w)*step(.0,r)); }
 return o; }
// Tropfen: kleine Linsen auf flachen, Rinnsale auf steilen Flächen; liefert Normalenneigung und Deckung
vec3 drops(vec3 p,vec3 n,float clean,float dist){ float amt=max(uWet*.55,uRain)*(1.-uSnow); if(amt<.03||dist>26.) return vec3(0.); vec2 q=abs(n.y)>.55?p.xz:abs(n.x)>.6?p.zy:p.xy; vec3 o=vec3(0.); float fade=1.-smoothstep(12.,26.,dist);
 for(int i=0;i<2;i++){ float sc=i==0?34.:62.; vec2 g=q*sc+float(i)*7.3,c=floor(g); float h=h21(c+3.); vec2 k=fract(g)-.5-.42*(vec2(h21(c),h21(c+9.))-.5); float R=.14+.26*h; float r=length(k)/R; float on=step(1.-amt*(.8-.35*float(i)),h21(c+floor(uTime*.12+h*9.)))*step(clean*1.15,h21(c+17.)+.02); if(r<1.) o+=vec3(k/R*r,1.)*on*(1.-.35*r); }
 if(abs(n.y)<.75){ float cx=floor(q.x*15.); float h=h21(vec2(cx,4.)); float y=q.y*1.6+uTime*(.12+.5*h)*step(.05,uRain); float hd=fract(y+h*7.); float x=fract(q.x*15.)-.5-.28*sin(q.y*17.+h*30.); float w=.13*smoothstep(.0,.12,hd)*(1.-hd)*step(1.-amt*.7,h); float m=1.-smoothstep(w*.5,w+.01,abs(x)); o+=vec3(x/max(w,.02)*.6,0.,.8)*m*step(clean,.55); }
 return o*fade; }
// Innenraum hinter der Scheibe für Verkehrsfahrzeuge: Strahl gegen Sitze, Armaturenbrett, Lenkrad und Fahrer
float bx(vec3 o,vec3 i,vec3 c,vec3 h){ vec3 a=(c-h-o)*i,b=(c+h-o)*i; vec3 lo=min(a,b),hi=max(a,b); float n=max(max(lo.x,lo.y),lo.z),f=min(min(hi.x,hi.y),hi.z); return n<f&&f>0.?max(n,0.):1e3; }
float el(vec3 o,vec3 d,vec3 c,vec3 h){ vec3 q=(o-c)/h,e=d/h; float a=dot(e,e),b=dot(q,e),k=b*b-a*(dot(q,q)-1.); if(k<0.) return 1e3; float t=(-b-sqrt(k))/a; return t>0.?t:1e3; }
vec3 cabin(vec3 o,vec3 d,vec4 dim,vec2 rf,float drv,float sd){ vec3 i=1./(d+vec3(1.3e-4)); float sx=dim.y*.21,sz=(rf.x+rf.y)*.5+.12,by=uWs.y-.16; float t=1e3; vec3 c=vec3(0.),n=vec3(0.,1.,0.); vec3 lea=mix(vec3(.030,.030,.033),mix(vec3(.16,.12,.085),vec3(.10,.10,.105),step(.5,h21(vec2(sd,2.)))),step(.55,h21(vec2(sd,1.))));
#define HB(C,H,K) { float e=bx(o,i,C,H); if(e<t){ t=e; c=K; } }
#define HE(C,H,K) { float e=el(o,d,C,H); if(e<t){ t=e; c=K; } }
 for(int s=0;s<2;s++){ float x=s==0?sx:-sx; HE(vec3(x,by-.02,sz-.32),vec3(.27,.50,.12),lea) HE(vec3(x,by+.50,sz-.36),vec3(.15,.11,.06),lea*.9) HB(vec3(x,by-.36,sz),vec3(.24,.10,.28),lea) }
 HB(vec3(0.,by-.05,rf.y+.42),vec3(dim.y*.40,.40,.12),lea) HB(vec3(0.,by-.10,uWs.x-.25),vec3(dim.y*.42,.13,.24),vec3(.022)) HB(vec3(0.,by-.60,0.),vec3(dim.y*.5,.06,2.2),vec3(.018))
 if(drv>.5){ vec3 sk=mix(vec3(.42,.27,.19),vec3(.16,.09,.06),step(.8,h21(vec2(sd,7.)))); vec3 cl=.35*vec3(h21(vec2(sd,3.)),h21(vec2(sd,4.)),h21(vec2(sd,5.)))+.02; HE(vec3(sx,by+.0,sz-.12),vec3(.24,.38,.15),cl) for(int s=0;s<2;s++){ float e=s==0?1.:-1.; HB(vec3(sx+e*.12,by-.30,sz+.2),vec3(.065,.06,.24),cl*.4+.01) HE(vec3(sx+e*.205,by+.09,sz-.06),vec3(.07,.15,.08),cl) HE(vec3(sx+e*.19,by+.02,mix(sz,uWs.x-.52,.5)),vec3(.045,.055,.24),cl) HE(vec3(sx+e*.165,by+.13,uWs.x-.55),vec3(.035,.045,.035),sk) }
  HE(vec3(sx,by+.36,sz-.12),vec3(.052,.10,.055),sk*.8) vec3 hr=vec3(.080,.118,.098),hc=vec3(sx,by+.485,sz-.09); float hk=h21(vec2(sd,8.)),lang=step(.5,h21(vec2(sd,9.))); vec3 ha=hk<.35?vec3(.018,.013,.010):hk<.65?vec3(.075,.040,.020):hk<.85?vec3(.23,.15,.07):vec3(.24,.23,.22);
  if(lang>.5) HE(hc+vec3(0.,-.035,-.075),vec3(.098,.165,.085),ha) HE(hc+vec3(0.,-.012,.094),vec3(.013,.024,.020),sk*1.05)
  float th=el(o,d,hc,hr); if(th<t){ t=th; vec3 q=(o+d*th-hc)/hr; float ax=abs(q.x); c=sk*(.72+.22*q.z+.16*q.y); if(q.y>.50-.10*q.x*q.x+.05*sin(q.x*9.+sd)||q.z<-.05-.25*q.y||(ax>.86&&q.y>.05)) c=ha*(.8+.4*h21(floor(q.xy*vec2(24.,5.)))); else if(q.z>0.){ float ex=ax-.38,ey=q.y-.06; if(abs(ex)<.17&&abs(ey)<.075-.9*ex*ex) c=length(vec2(ex*.9,ey*1.4))<.075?vec3(.02,.015,.012):vec3(.42,.40,.38); if(abs(ex)<.21&&abs(ey-.17+.5*ex*ex)<.035) c=mix(ha,sk,.25); if(abs(q.x)<.30&&abs(q.y+.46-.25*q.x*q.x)<.045) c=sk*vec3(.95,.55,.52); if(ax>.45&&q.y<-.1&&q.y>-.35) c*=vec3(1.05,.93,.92); } } }
 // Lenkrad als Ring
 { vec3 wc=vec3(sx,by+.10,uWs.x-.52),wn=normalize(vec3(0.,.42,-.9)); float k=dot(wc-o,wn)/dot(d,wn); if(k>0.&&k<t){ float r=length(o+d*k-wc); if(abs(r-.18)<.016||r<.05){ t=k; c=vec3(.015); } } }
 vec3 h=o+d*min(t,4.); float side=dim.y*.5; if(t>=1e3||abs(h.x)>side+.05){ return uAmb*mix(vec3(.13,.13,.135),vec3(.40,.44,.48),smoothstep(-.05,.35,d.y))+uGlow*uNight*.06; }
 float sun=max(0.,dot(normalize(vec3(sign(h.x)*.4,1.,.2)),vec3(0.,1.,0.))); return c*(uAmb*(.30+.55*smoothstep(by-.5,by+.4,h.y))+uSunC*.10*sun)+c*uGlow*uNight*.12; }
`
