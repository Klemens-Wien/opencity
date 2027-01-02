import * as THREE from 'three'
import type { CSM } from 'three/examples/jsm/csm/CSM.js'
import { WELT, DAHEIM, KARTEN, WINTER } from '../reise/ziel'
import { CH, CX0, CX1, CZ0, CZ1, MEER } from '../world/format'
/** Von allen Weltmaterialien geteilte Uniforms. */
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uPud: { value: 0 }, uSnow: { value: 0 }, uFrost: { value: 0 }, uDry: { value: 0 }, uHour: { value: 12 }, uGlow: { value: new THREE.Color(1, .70, .42) },
  tMask: { value: null as THREE.Texture | null }, uFogSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  /** Wind: Richtung x/z, Stärke 0..1, aufsummierte Phase */
  uWind: { value: new THREE.Vector4(1, 0, .2, 0) }, /** Laub, Herbst, Blüte, Frische */ uFlora: { value: new THREE.Vector4(1, 0, 0, 0) },
  uFS: { value: new THREE.Color(0, 0, 0) }, uFD: { value: new THREE.Vector3(0, 1, 0) }, uFH: { value: new THREE.Vector2(900, 165) }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color(1, 1, 1) },
  /** Letztes Bild (Farbe, Tiefe) für Spiegelungen auf Wasser und nassem Boden */
  tPrev: { value: null as THREE.Texture | null }, uPVP: { value: new THREE.Matrix4() }, uSSR: { value: 0 }, tFlow: { value: null as THREE.Texture | null },
  /** Ausschnitt für begehbare Innenräume: Lage (x,y,z), Drehung, Quader */
  uCp: { value: new THREE.Vector4(0, 0, 0, 0) }, uCr: { value: new THREE.Vector2(1, 0) }, uC0: { value: new THREE.Vector3() }, uC1: { value: new THREE.Vector3() },
  /** Dasselbe für bis zu zwei Schaufenster, durch die man von der Straße in den Raum sieht */
  uSp: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uSr: { value: [new THREE.Vector2(1, 0), new THREE.Vector2(1, 0)] }, uS0: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uS1: { value: [new THREE.Vector3(), new THREE.Vector3()] }
}
export const NOISE = /* glsl */`
float h21(vec2 p){p=mod(p,1021.);p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`
export const CLIP = 'uniform vec4 uCp; uniform vec2 uCr; uniform vec3 uC0,uC1; uniform vec4 uSp[2]; uniform vec2 uSr[2]; uniform vec3 uS0[2],uS1[2]; bool cutBox(vec4 p,vec2 r,vec3 a,vec3 b){ vec3 d=vWP-p.xyz; vec3 l=vec3(d.x*r.x-d.z*r.y,d.y,d.x*r.y+d.z*r.x); return all(greaterThan(l,a))&&all(lessThan(l,b)); }', CUT = 'if(uCp.w>.5&&cutBox(uCp,uCr,uC0,uC1)) discard; if(uSp[0].w>.5&&cutBox(uSp[0],uSr[0],uS0[0],uS1[0])) discard; if(uSp[1].w>.5&&cutBox(uSp[1],uSr[1],uS0[1],uS1[1])) discard;'
/** Spiegelung im Bild: verfolgt den Strahl im letzten Bild, liefert Farbe und Deckung */
export const SSR = /* glsl */`
uniform highp sampler2D tPrev; uniform mat4 uPVP; uniform float uSSR;
vec4 ssr(vec3 P,vec3 R,float blur){ if(uSSR<.5||R.y<-.2) return vec4(0.); float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float t=.10+.22*j,st=.30+.05*j,pt=0.; bool hit=false; vec3 p; vec4 c; vec2 uv; int N=int(uSSR);
 for(int i=0;i<28;i++){ if(i>=N) break; pt=t; t+=st; st*=1.25; p=P+R*t; c=uPVP*vec4(p,1.); if(c.w<.15) return vec4(0.); uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) return vec4(0.); float z=textureLod(tPrev,uv,0.).a,e=c.w-z; if(e>0.&&e<st*1.6+.25){ hit=true; break; } }
 if(!hit) return vec4(0.); float a=pt,b=t; for(int i=0;i<5;i++){ float m=(a+b)*.5; c=uPVP*vec4(P+R*m,1.); uv=c.xy/c.w*.5+.5; if(c.w>textureLod(tPrev,uv,0.).a) b=m; else a=m; }
 vec2 q=smoothstep(vec2(0.),vec2(.09),uv)*smoothstep(vec2(0.),vec2(.05,.03),1.-uv); return vec4(min(textureLod(tPrev,uv,clamp(blur*(1.+log2(1.+b)),0.,5.)).rgb,vec3(12.)),q.x*q.y*smoothstep(-.2,-.02,R.y)); }`
/** Fügt die Spiegelung in das gerichtete Umgebungslicht ein; w = Weltposition, gate = Bedingung */
const REFL = (w: string, gate: string) => `#include <lights_fragment_maps>\n#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)\nif(${gate}){ vec3 rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz); vec4 sr=ssr(${w},rW,material.roughness*7.); radiance=mix(radiance,sr.rgb,sr.a); }\n#endif`
/** Schneeauflage auf nach oben gerichteten Flächen beliebiger Materialien */
/** Schnee im Hochgebirge etwas dunkler, sonst überstrahlt er in der Höhensonne */
const SCHNEE = WINTER ? ['.34,.385,.46', '.32,.365,.44'] : ['.80,.84,.90', '.72,.76,.82']
const SNOWCAP = `{ float sU=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz); float sK=smoothstep(.38,.74,sU)*smoothstep(.05,.55,uSnow); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${SCHNEE[0]}),sK); roughnessFactor=mix(roughnessFactor,.82,sK); metalnessFactor*=1.-sK; float wK=uWet*(1.-sK)*smoothstep(-.1,.5,sU+.35); diffuseColor.rgb*=1.-.22*wK; roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.32),wK*.7); }\n#include <lights_physical_fragment>`
type Shader = THREE.WebGLProgramParametersWithUniforms
let csm: CSM | null = null
const all = new Set<THREE.Material>()
export const setCSM = (c: CSM | null) => { csm = c; all.forEach(attach) }
const cap = new WeakSet<THREE.Material>()
const own = new WeakMap<THREE.Material, (s: Shader) => void>()
function attach(m: THREE.Material) {
  const mine = own.get(m); m.onBeforeCompile = () => {}
  if (csm) csm.setupMaterial(m)
  const c = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, U); c.call(m, s, r); mine?.(s); if (cap.has(m)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow' + (/uniform[^;]*\buWet\b/.test(s.fragmentShader) ? ';' : ',uWet;')).replace('#include <lights_physical_fragment>', SNOWCAP) }
  m.needsUpdate = true
}
/** Registriert ein Material für Kaskadenschatten und optionale Shader-Erweiterung. */
export function lit<T extends THREE.Material>(m: T, patch?: (s: Shader) => void, key = '', outdoor = false): T {
  if (outdoor) cap.add(m)
  if (patch) own.set(m, patch); all.add(m); attach(m); m.customProgramCacheKey = () => key + (csm ? 'c' : '') + (outdoor ? 's' : ''); return m
}
// Höhenabhängiger Dunst mit Sonnenstreuung statt gleichförmigem Nebel, für alle Materialien
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n#endif'
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogW=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif'
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; uniform vec3 uFS,uFD; uniform vec2 uFH; varying vec3 vFogW;\n#endif'
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ float fd=length(vFogW)+1e-3,fH=uFH.x>0.?uFH.x:1e5; float fq=vFogW.y/fH; float od=fogDensity*exp(-clamp((cameraPosition.y-uFH.y)/fH,-.6,8.))*fd*(abs(fq)>1e-3?(1.-exp(-clamp(fq,-6.,20.)))/fq:1.); float fs=max(dot(vFogW/fd,uFD),0.); vec3 fc=fogColor+uFS*(.42*pow(fs,10.)+.16*fs*fs); gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,1.-exp(-min(od,40.))); }
#endif`
// Ein einziger ungültiger oder stark negativer Pixel würde über den Bloom das ganze Bild schwärzen: hier für alle Materialien abfangen.
if (!THREE.ShaderChunk.opaque_fragment.includes('isnan(outgoingLight)')) THREE.ShaderChunk.opaque_fragment = 'if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=diffuseColor.rgb*.05; outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(400.));\n' + THREE.ShaderChunk.opaque_fragment
export const std = (p: THREE.MeshStandardMaterialParameters) => lit(new THREE.MeshStandardMaterial(p))
export const phys = (p: THREE.MeshPhysicalMaterialParameters) => lit(new THREE.MeshPhysicalMaterial(p))
const ROOM = /* glsl */`
// Auslage: Kleiderpuppen, Kartons oder Flaschen als flache Silhouetten in zwei Tiefen
vec4 ausl(vec2 q,float s){ if(q.x<.02||q.x>.98||q.y<.05||q.y>.9) return vec4(0.); float kd=h21(vec2(floor(s*.13),5.)); vec3 c=vec3(0.); float a=0.; q.y-=.05;
 if(kd<.42){ float n=2.; float i=floor(q.x*n); vec2 o=vec2(fract(q.x*n)-.5-.12*(h21(vec2(i,s))-.5),q.y); float w=o.y<.34?.045+.0*o.y:o.y<.46?.13-.25*(o.y-.34):o.y<.62?.085+.38*(o.y-.46):.0; a=step(abs(o.x),w)*step(o.y,.62); a=max(a,step(length((o-vec2(0.,.70))*vec2(1.,.8)),.052)); a=max(a,step(abs(o.x),.02)*step(o.y,.68)); vec3 g=mix(vec3(.55,.5,.44),vec3(h21(vec2(i,s+1.)),h21(vec2(i,s+2.)),h21(vec2(i,s+3.))),.6)*.8; c=o.y>.62?vec3(.72,.66,.6):o.y<.30?vec3(.12,.11,.12):g; c*=.6+.5*smoothstep(-.12,.1,o.x); }
 else if(kd<.74){ float n=5.; float i=floor(q.x*n); vec2 o=vec2(fract(q.x*n),q.y); float H=.10+.36*h21(vec2(i,s)); float r=floor(o.y/.11); a=step(.06,o.x)*step(o.x,.94)*step(o.y,H); c=vec3(h21(vec2(i,r+s)),h21(vec2(i,r+s+7.)),h21(vec2(i,r+s+3.)))*.55+.14; c*=.55+.45*step(.012,mod(o.y,.11))+.25*step(.3,o.x)*step(o.x,.7)*step(.03,mod(o.y,.11))*step(mod(o.y,.11),.08); }
 else { float n=11.; float i=floor(q.x*n); vec2 o=vec2(fract(q.x*n)-.5,mod(q.y,.24)); float w=o.y<.12?.3:o.y<.15?.3-(o.y-.12)*7.:.1; a=step(abs(o.x),w)*step(o.y,.19)*step(q.y,.48); a=max(a,step(.225,o.y)*step(q.y,.48)); c=mix(vec3(.05,.13,.05),vec3(.32,.14,.04),h21(vec2(i,s+floor(q.y/.24)))); c=mix(c,vec3(.75,.70,.58),step(.04,o.y)*step(o.y,.095)*step(abs(o.x),.3)); c+=.25*smoothstep(.09,.0,abs(o.x+.14)); if(o.y>.225) c=vec3(.3,.2,.12); }
 return vec4(c,a); }
// Innenraum-Parallaxe: Strahl gegen einen Raumquader hinter der Scheibe
vec3 room(vec2 uv,vec3 vT,float seed,float shop,float lightOn,out float lum){
  vec2 p=fract(uv); vec3 d=vec3(vT.xy/max(.12,-vT.z),1.); float dep=shop>.5?2.1:1.1;
  d=mix(vec3(-1.),vec3(1.),step(0.,d))*max(abs(d),vec3(1e-3)); vec3 inv=1./d; vec3 t=vec3(((d.x>0.?1.:0.)-p.x)*inv.x,((d.y>0.?.92:.04)-p.y)*inv.y,dep); float m=min(t.x,min(t.y,t.z)); vec3 h=vec3(p+d.xy*m,m/dep);
  vec3 wall=mix(vec3(.62,.55,.45),vec3(.5,.56,.6),h21(vec2(seed,3.)))*(.75+.25*h21(vec2(seed,9.)));
  vec3 c; if(m==t.y) c=d.y>0.?vec3(.8):vec3(.3,.19,.11); else if(m==t.z){ c=wall; vec2 q=h.xy; float pic=step(.3,q.x)*step(q.x,.62)*step(.42,q.y)*step(q.y,.75); vec3 bi=vec3(h21(vec2(seed,1.)),h21(vec2(seed,2.)),h21(vec2(seed,4.))); c=mix(c,mix(vec3(dot(bi,vec3(.33)))*vec3(1.,.93,.82),bi,.22)*.62,pic); if(shop>.5){ float s=step(.45,fract(q.y*5.))*step(.12,fract(q.x*4.+.1)); vec3 g=.25+.75*vec3(h21(floor(q*vec2(9.,5.))+seed),h21(floor(q*vec2(9.,5.))+seed+7.),h21(floor(q*vec2(9.,5.))+seed+3.)); c=mix(wall*.5,g,s*.8);} else if(q.y<.4&&q.x>.18&&q.x<.82) c=mix(vec3(.25,.16,.1),vec3(.35,.3,.32),h21(vec2(seed,6.))); }
  else c=wall*.82;
  lum=(1.-.55*h.z)*(.55+.45*h.y);
  if(shop>.5){ if(m==t.y&&d.y>0.) c=mix(vec3(.30),vec3(1.3),smoothstep(.09,.05,length(fract(h.xz*vec2(3.,4.))-.5))); if(m==t.x) c*=.5; else if(m==t.z) c*=.62; for(int i=1;i>=0;i--){ float z=i==0?.20:.95; vec4 e=z<m?ausl(p+d.xy*z,seed+float(i)*17.):vec4(0.); c=mix(c,e.rgb,e.a); lum=mix(lum,i==0?1.05:.8,e.a); } }
  return c;
}`
export function facadeMaterial(a: THREE.Texture, n: THREE.Texture, q: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
  return lit(m, s => {
    Object.assign(s.uniforms, U, { tA: { value: a }, tN: { value: n } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aD; attribute vec4 aC; varying vec2 vF; flat varying vec4 vD; varying vec3 vCol; varying vec3 vWN; varying vec3 vWP;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vF=uv; vD=aD; vCol=aC.rgb*aC.rgb; vWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray tA,tN; uniform float uNight,uWet,uHour,uTime; uniform vec3 uGlow,uSunC,uSunDir,uAmb; varying vec2 vF; flat varying vec4 vD; varying vec3 vCol; varying vec3 vWN; varying vec3 vWP; vec4 fN; vec3 fT,fB,fNg; float fGlass; vec3 fEm;${CLIP}${NOISE}${ROOM}`)
      .replace('#include <map_fragment>', `${CUT}
vec4 tx=texture(tA,vec3(vF,vD.x)); fN=texture(tN,vec3(vF,vD.x)); fNg=normalize(vWN); float fl=step(.985,abs(fNg.y));
fT=fl>.5?vec3(1,0,0):normalize(vec3(-fNg.z,0.,fNg.x)); fB=cross(fT,fNg);
// Aus der Ferne sind Fenster kleiner als ein Bildpunkt: dann zählt der Mittelwert, sonst flimmert die Fassade
float fw=max(length(dFdx(vF)),length(dFdy(vF))),ferne=smoothstep(.28,.9,fw); fGlass=vD.x>33.5?0.:mix(smoothstep(.35,.65,fN.b),fN.b*.8,ferne); fEm=vec3(0.);
vec3 alb=mix(tx.rgb,tx.rgb*vCol,tx.a);${WELT.id === 'riviera' || WELT.id === 'dubai' ? ' if(vD.x>13.5&&vD.x<19.5) alb=min(alb*1.75,vec3(.80,.77,.71)); if(vD.x>36.5) alb=min(alb*1.5,vec3(.62,.58,.52));' : ''}${['kitz', 'lech', 'aspen'].includes(WELT.id) ? `
// Blockbau: Obergeschoße aus Brettern, das Erdgeschoß gemauert
if(vD.x>25.5&&vD.x<26.5&&tx.a>.3&&vCol.r>vCol.b*1.3&&vCol.r<.42){ float hz=dot(tx.rgb,vec3(.33)); ${WELT.id === 'aspen' ? '' : 'if(vF.y<1.) alb=mix(alb,vec3(.80,.77,.70)*clamp(hz*1.5,.6,1.1),tx.a); else'} { float br=vF.y*17.,fb=fract(br),kl=mix(1.,smoothstep(0.,.10,fb)*.5+.5,1.-ferne); alb*=mix(1.,kl*(.84+.32*h21(vec2(floor(br),floor(vF.x*.37)+vD.y))*mix(1.,.9+.2*vn(vec2(vF.x*3.,br*9.)),1.-ferne)),tx.a); } }` : ''}
// Sichtziegel: Läuferverband mit hellen Fugen, jeder Stein ein wenig anders gebrannt
if(vD.w>.5&&vD.x<33.5&&fl<.5&&tx.a>.05){ vec2 zp=vec2(dot(vWP.xz,fT.xz)/.235,vWP.y/.078); float zr=floor(zp.y); zp.x+=.5*mod(zr,2.); vec2 zi=floor(zp),zf=fract(zp); float zw=max(fwidth(zp.y)*1.1,.001),nahz=1.-smoothstep(.55,1.5,zw); float fug=max(1.-smoothstep(.10,.10+zw,min(zf.y,1.-zf.y)*1.15),1.-smoothstep(.035,.035+zw*.34,min(zf.x,1.-zf.x))); float zb=h21(mod(zi,289.)+vD.y); vec3 zc=alb*mix(vec3(1.),mix(vec3(.62,.60,.64),vec3(1.22,1.14,1.02),zb),nahz)*.86; zc=mix(zc,mix(alb*.5+vec3(.16,.15,.135),vec3(.34,.32,.28),.35),fug*.62*nahz+.10*(1.-nahz)); alb=mix(alb,zc,smoothstep(.05,.6,tx.a)); }
if(vD.x>33.5&&vD.z>2.5){ int dl=int(vD.x+.5)-34; vec3 dm=dl==0?vec3(.169,.029,.012):dl==1?vec3(.027,.021,.019):dl==2?vec3(.09,.243,.175):dl==3?vec3(.151,.157,.166):vec3(.184,.179,.16); vec3 rt=tx.rgb/dm; alb=vCol*.8*clamp(mix(vec3(dot(rt,vec3(.4,.4,.2))),rt,.35),.25,2.2); } float dirt=fbm(vWP.xz*.35+vWP.y*.22+vD.y); alb*=mix(1.,.80+.30*dirt,step(vD.x,33.5)*.8); if(vD.x>20.5&&vD.x<23.5) alb=max(alb,vec3(.035,.03,.028));
vec3 V=normalize(vWP-cameraPosition); float dist=length(vWP-cameraPosition);
if(fGlass>.02 && vD.x<33.5){
  vec2 cell=floor(vF); float sd=h21(cell+vD.y*3.7+floor(vWP.xz*.02)); float shop=vD.z>1.5?1.:0.;
  float occ=h21(cell+vec2(vD.y,17.)); float late=smoothstep(22.5,25.,uHour<6.?uHour+24.:uHour); float voll=mix(.46,.13,late),on=shop>.5?1.:mix(step(occ,voll),voll*1.15,ferne); on*=smoothstep(.12,.45,uNight);
  float lum; vec3 rm; vec3 vT=vec3(dot(V,fT),dot(V,fB),dot(V,fNg));
  if(dist<${q > 0 ? '170.' : '70.'}) rm=room(vF,vT,sd*91.,shop,on,lum); else { vec2 pz=fract(vF); float mob=step(pz.y,.16+.24*h21(floor(vF*vec2(3.,1.))+sd)),fe2=smoothstep(.05,.2,fw); rm=mix(vec3(.42,.36,.3),vec3(.3,.33,.36),mix(h21(vec2(sd,3.)),.5,ferne)); rm*=mix((.62+.62*smoothstep(.1,.95,pz.y))*(1.-.55*mob),.85,fe2); lum=mix(.38+.34*h21(vec2(sd,8.)),.55,ferne); }
  float cur=shop>.5?0.:mix(step(.45,h21(cell+vD.y+5.)),.5,ferne); vec2 p=fract(vF); float cs=cur*smoothstep(.0,.05,abs(p.x-.5)-.09-.12*h21(cell+2.)); vec3 cc=vec3(.86,.84,.78)*(.8+.2*sin(p.x*140.));
  rm=mix(rm,cc,cs*.85); vec3 warm=mix(vec3(1.,.72,.42),vec3(.9,.95,1.),mix(step(.86,sd),.14,ferne)); fEm=rm*lum*warm*on*(shop>.5?1.7:1.35)*fGlass;
  if(shop>.5) fEm+=rm*lum*vec3(1.,.9,.76)*(1.-uNight)*(.10+.16*step(.35,sd))*fGlass; else fEm+=rm*(.018+.03*cs)*(1.-uNight)*fGlass;
  alb=mix(alb,vD.x>19.5&&vD.x<20.5?vec3(.05,.065,.075):mix(rm*(.10+.22*cs),rm*.14,shop),fGlass);
}
float ao=vD.x>33.5?fN.b:fN.a; alb*=mix(1.,ao,.72); if(vD.x<33.5){ alb*=1.-uWet*.16*(1.-fGlass)*smoothstep(.35,.7,fbm(vWP.xz*.9+vec2(vD.y,vWP.y*.12))+.25*step(vF.y,.12)); } diffuseColor.rgb=alb;`)
      .replace('#include <normal_fragment_maps>', `
{ vec2 nn=fN.xy*2.-1.; nn*=mix(1.,.0,fGlass*.9); nn*=mix(1.15,.35,smoothstep(60.,400.,dist)); vec3 wn=normalize(fT*nn.x+fB*nn.y+fNg*sqrt(max(.05,1.-dot(nn,nn)))); if(fGlass>.5) wn=normalize(wn+.012*(vec3(h21(floor(vF)+vD.y),h21(floor(vF)+vD.y+3.),h21(floor(vF)+9.))-.5)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.92,.5,uWet*max(0.,fNg.y)),.06,fGlass); if(vD.x>34.5&&vD.x<37.5) roughnessFactor=mix(.75,.35,uWet);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=0.;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=fEm; { float hgt=max(0.,vWP.y-(vWP.y-vF.y*4.)); totalEmissiveRadiance+=diffuseColor.rgb*uGlow*uNight*(1.-fGlass)*.20*exp(-hgt/7.)*(vD.x<33.5?1.:.05); }`)
      // Doppelverglasung spiegelt stärker als eine einzelne Fläche; gegenüber liegt meist eine Häuserzeile, erst darüber der Himmel
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vD.x>19.5&&vD.x<20.5?vec3(.26,.29,.31):vec3(.13,.135,.14),fGlass); material.specularF90=1.;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=1.-.93*fGlass;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
if(fGlass>.1){ vec3 rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz); float az=atan(rW.x,rW.z); float hz=(17.+13.*vn(vec2(az*7.+vD.y,floor(vD.y)))-min(vWP.y-(vWP.y-vF.y*4.),40.))/26.; float el=rW.y/max(.05,length(rW.xz)); float k=1.-smoothstep(hz-.015,hz+.015,el); float wx=mix(.14,step(.36,fract(az*46.))*step(.4,fract(el*9.+.2)),smoothstep(9.,32.,length(vViewPosition))); vec3 hs=mix(vec3(.55,.50,.42),vec3(.42,.41,.40),vn(vec2(az*7.,3.)))*(uAmb*.42+uSunC*.30*max(0.,.35+.65*dot(-rW.xz,uSunDir.xz)))*(1.-.62*wx); hs+=uGlow*uNight*.10*wx*step(.6,h21(floor(vec2(az*46.,el*9.+.2)))); radiance=mix(radiance,hs,k*fGlass*.92); }
#endif`)
  }, 'fac' + q, true)
}
/** Kachelgröße je Bodenlayer in Metern */
const GS = [4, 3, 4, 5, 4, 4, 3, 8, 6, 4, 4, 4, 3, 4, 5, 7, 6, 5]
/** Felsige Hänge in den Bergen, Sand und Wasserfarbe nach Ort */
const BERG = WINTER || WELT.id === 'riviera', WASSER = WELT.id === 'riviera' ? ['.060,.235,.235', '.006,.040,.085', '.008,.050,.095'] : WELT.id === 'dubai' ? ['.085,.300,.290', '.010,.085,.115', '.012,.095,.120'] : WINTER ? ['.10,.13,.12', '.016,.045,.055', '.020,.050,.055'] : WELT.id === 'hongkong' ? ['.055,.150,.130', '.008,.045,.055', '.012,.052,.062'] : WELT.id === 'zuerich' ? ['.050,.130,.118', '.014,.050,.058', '.018,.056,.062'] : WELT.id === 'newyork' ? ['.070,.100,.088', '.016,.042,.048', '.020,.048,.052'] : ['.105,.098,.058', '.020,.040,.036', '.030,.044,.032']
export function groundMaterial(a: THREE.Texture, n: THREE.Texture) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 1 }), s => {
    Object.assign(s.uniforms, U, { tA: { value: a }, tN: { value: n } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aD; varying vec2 vF; flat varying vec4 vD; varying vec3 vWN; varying vec3 vWP;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vF=uv; vD=aD; vWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray tA,tN; uniform float uNight,uWet,uRain,uTime,uPud,uSnow,uFrost,uDry; uniform vec4 uFlora,uWind; uniform vec3 uGlow; varying vec2 vF; flat varying vec4 vD; varying vec3 vWN; varying vec3 vWP; vec4 fN,tx; vec3 fNg; float pud,fr,sno,ps=0.; vec2 mN,pq=vec2(0.);${CLIP}${NOISE}${SSR}
const float GS[18]=float[18](${GS.map(v => v.toFixed(1)).join(',')});`)
      .replace('#include <map_fragment>', `${CUT}
int ly=int(vD.x+.5); float gs=GS[ly],lt=ly==13?0.:ly==14?3.:ly==15?6.:ly==17?9.:vD.x; vec2 g=vF/gs; fNg=normalize(vWN); float dist=length(vWP-cameraPosition),flt=step(.8,fNg.y); mN=vec2(0.);
tx=texture(tA,vec3(g,lt)); fN=texture(tN,vec3(g,lt)); bool gras=ly==4||ly==5||ly==10; bool str=ly<=1||(ly>=13&&ly<17);
float org=(ly==0||(ly>=4&&ly!=7))?1.:0.; if(org>.5){ vec2 g2=mat2(.8,.6,-.6,.8)*g*.37+.31; vec4 t2=texture(tA,vec3(g2,lt)); vec4 n2=texture(tN,vec3(g2,lt)); float ok=ly==5?.45*smoothstep(5.,26.,dist):.45; tx=mix(tx,t2,ok); fN.zw=mix(fN.zw,n2.zw,ok*.9);}
float m1=fbm(vF*.045),m2=fbm(vF*.31); vec3 alb=tx.rgb*(.62+.5*(m1+.5*m2));
if(ly==5){ // Waldboden: Laubstreu, feuchter Humus, Moospolster, im Frühling ein grüner Teppich
  float fe=fbm(vF*.11+1.),mo=fbm(vF*.19+9.)+.12*vn(vF*2.3)+.07*vn(vF*9.); alb=tx.rgb*(.70+.55*m1+.22*m2); alb=mix(alb,alb*vec3(.50,.46,.42),smoothstep(.50,.74,fe)*.75);
  vec3 ms=vec3(.050,.088,.016)*(.55+1.1*vn(vF*13.))*(.8+.5*vn(vF*41.)*(1.-smoothstep(4.,14.,dist))); alb=mix(alb,ms,smoothstep(.62,.76,mo)*.86); alb=mix(alb,vec3(.062,.112,.022)*(.6+.8*vn(vF*7.)),smoothstep(.34,.62,fbm(vF*.05+17.))*uFlora.w*.62); }
if(vD.w>8.5&&ly==6){ alb*=mix(vec3(.46,.44,.37),vec3(.26,.29,.20),smoothstep(.35,.7,fbm(vF*.9))); alb*=.55+.9*smoothstep(.15,.75,vn(vF*6.))*vn(vF*2.1+3.)+.3*vn(vF*19.); }
if(ly==0){ // Asphalt: Gesteinskörnung, Flickstellen mit Vergussnaht, Risse, Ölflecken
  float gl=dot(alb,vec3(.33)); alb=mix(alb,gl*vec3(.94,.98,1.06),.9)*.82; vec2 pc=vF*vec2(.105,.082)+.35*vn(vF*.05),pi=floor(pc),pf=fract(pc); float ph=h21(pi+3.),on=step(.80,ph); vec2 pe=min(pf-.12,.62+.25*h21(pi)-pf); float ed=min(pe.x,pe.y)*9.; float ins=on*smoothstep(.0,.03,ed); alb*=1.-.26*ins*(.6+.4*h21(pi+9.)); alb*=1.-.55*on*smoothstep(.07,.02,abs(ed));
  if(dist<70.){ float fw=max(fwidth(vF.x),fwidth(vF.y)); float gk=1.-smoothstep(.12,.45,fw*47.); float g2=1.-smoothstep(.12,.45,fw*92.); float a1=vn(vF*92.),a2=vn(vF*47.+3.); alb*=1.+(g2*(a1-.5)*.6+gk*(a2-.5)*.45); alb+=g2*.06*smoothstep(.8,.95,a1)*a2; mN+=(vec2(vn(vF*92.+vec2(.6,0.)),vn(vF*92.+vec2(0.,.6)))-a1)*.6*g2;
    vec2 wq=vF+.55*vec2(vn(vF*1.3),vn(vF*1.3+7.))+.16*vec2(vn(vF*6.1),vn(vF*6.1+3.))+.05*vec2(a2,a1); float cr=abs(vn(wq*.62)-.5); float ck=smoothstep(.0075,.001,cr)*smoothstep(.62,.76,vn(vF*.06+9.)); alb*=1.-.62*ck*(1.-smoothstep(25.,70.,dist)); }
  alb*=1.-.35*smoothstep(.70,.82,vn(vF*1.1+31.))*smoothstep(.45,.7,vn(vF*.13+2.)); }
else if(ly==1){ float gl=dot(alb,vec3(.33)); alb=mix(alb,vec3(gl),.45)*.92; alb*=.86+.28*h21(floor(vF*vec2(8.,8.))); }
else if(ly==2||ly==3){ float gl=dot(alb,vec3(.33)); alb=mix(alb,vec3(gl)*vec3(1.02,1.,.96),.5); float gum=smoothstep(.985,.99,vn(vF*9.))*(1.-smoothstep(8.,24.,dist)); alb*=1.-.3*gum; alb*=.90+.2*smoothstep(.3,.7,fbm(vF*.8)); }
else if(ly==13){ float gl=dot(alb,vec3(.33)); alb=mix(alb,gl*vec3(.97,.99,1.03),.9)*(.98+.16*smoothstep(.35,.7,fbm(vF*.02+3.))); alb*=1.-.30*smoothstep(.52,.75,fbm(vF*vec2(.05,.05)+11.))*smoothstep(.3,.7,vn(vF*.4)); vec2 sj=abs(fract(vF/vec2(9.))-.5); alb*=1.-.22*smoothstep(.494,.498,max(sj.x,sj.y))*(1.-smoothstep(60.,260.,dist)); }
else if(ly==14){ float gl=dot(alb,vec3(.33)); alb=vec3(gl)*vec3(1.10,1.08,1.03)*1.12; vec2 pj=vF/7.5; alb*=.9+.2*h21(floor(pj)); vec2 sj=abs(fract(pj)-.5); alb*=1.-.55*smoothstep(.490,.496,max(sj.x,sj.y))*(1.-smoothstep(90.,500.,dist)); alb*=1.-.35*smoothstep(.62,.80,fbm(vF*.09+5.)); }
if((gras&&ly!=5)||ly==11||ly==8){ // Pflanzenflächen folgen der Jahreszeit
  float gl=dot(alb,vec3(.3,.55,.15)); vec3 dryc=gl*vec3(1.55,1.22,.62); alb=mix(alb,vec3(gl)*vec3(.86,1.12,.42),.4); alb=mix(alb,dryc,clamp(uDry*.72+smoothstep(.5,.8,fbm(vF*.021+4.))*.35,0.,.9)); alb*=1.+.22*uFlora.w; alb*=.8+.42*smoothstep(.25,.75,vn(vF*.9))*(.6+.8*vn(vF*4.1)); if(ly==8) alb=mix(alb,gl*vec3(1.3,.95,.6),uDry*.6);
  if(ly==4&&uFlora.w>.02){ vec2 bq=vF*12.,bi=floor(bq),bo=fract(bq)-.5-.3*(vec2(h21(bi+2.),h21(bi+6.))-.5); float bd=length(bo),bw=fwidth(bq.x)+fwidth(bq.y),we=step(.5,h21(bi+4.)),br=.27*(.72+.28*abs(cos(atan(bo.y,bo.x)*4.5+h21(bi)*6.))); float fl=step(.90,h21(bi))*smoothstep(.55,.75,vn(vF*.12+5.))*(1.-smoothstep(br-.06-bw*.5,br+.02+bw*.5,bd)); alb=mix(alb,mix(vec3(.8,.60,.04),mix(vec3(.82,.60,.04),vec3(.84),smoothstep(.07,.11,bd)),we),fl*uFlora.w*(1.-smoothstep(9.,30.,dist))); } }
${DAHEIM ? '' : `{ float fk=ly==15?1.:${BERG ? '(gras||ly==6)?smoothstep(.80,.66,fNg.y):0.' : '0.'}; if(fk>.01){ vec3 w3=vWP; float sch=fbm(vec2(w3.y*.55+fbm(w3.xz*.05)*7.,w3.x*.05+w3.z*.06)),kl=fbm(w3.xz*.22+w3.y*.3),ri=smoothstep(.06,.0,abs(vn(w3.xz*.16+vec2(w3.y*.35,0.))-.5)); vec3 fe=mix(vec3(.20,.185,.165),vec3(.40,.375,.335),sch*.65+kl*.35)*(.75+.45*vn(w3.xz*1.7+w3.y)); fe*=1.-.45*ri; alb=mix(alb,fe,fk); } }`}
if(vD.y>.5) alb=vec3(.12,.13,.135);${WINTER ? ` if(ly==16){ float r1=abs(fbm(vWP.xz*.07+3.)-.5),r2=abs(vn(vWP.xz*.45+fbm(vWP.xz*.2)*3.)-.5); alb=mix(vec3(.10,.19,.23),vec3(.20,.32,.36),fbm(vWP.xz*.25)); alb=mix(alb,vec3(.62,.72,.76),smoothstep(.022,.0,r1)*.8+smoothstep(.03,.0,r2)*.35); tx.a=.10; }` : ''}
if(uFlora.y>.02&&vD.y<.5&&flt>.5&&dist<130.){ // Herbstlaub sammelt sich in Flecken und am Rand
  vec2 lq=vF*(str?7.:8.5)+vn(vF*2.)*1.5,li=floor(lq),lf=fract(lq)-.5; float lh=h21(li); float a=lh*6.28; lf=mat2(cos(a),-sin(a),sin(a),cos(a))*(lf-.2*vec2(h21(li+1.)-.5,h21(li+2.)-.5)); float shp=1.-smoothstep(.2,.3,abs(lf.y)*1.9+lf.x*lf.x*1.4+.04*sin(lf.x*40.)); float am=(str?.16:ly==2?.2:ly==3?.42:.62)*uFlora.y; float cv=step(1.-am*smoothstep(.28,.68,fbm(vF*.16+7.))*1.5,h21(li+5.)); vec3 lc=mix(mix(vec3(.40,.19,.04),vec3(.52,.36,.06),h21(li+7.)),vec3(.30,.08,.03),step(.78,h21(li+8.))); float lk=shp*cv*(1.-smoothstep(40.,130.,dist)); alb=mix(alb,lc*(.7+.5*h21(li+3.)),lk); alb=mix(alb,vec3(.24,.14,.05),am*.35*smoothstep(35.,120.,dist)*smoothstep(.3,.65,fbm(vF*.16+7.))); }
float low=fbm(vF*.17+3.)+.07*(1.-fN.a)*(1.-smoothstep(6.,30.,dist))+.10*vn(vF*.9); float hard=(org>.5&&ly!=0)?.0:1.; pud=uPud*smoothstep(.60-.20*uPud,.66-.15*uPud,low)*hard*flt*step(vD.y,.5); if(hard<.5) pud=uPud*.55*smoothstep(.62,.74,low)*flt*step(vD.y,.5);
sno=0.; if(uSnow>.01&&vD.y<.5){ float nz=fbm(vF*.55)+.35*vn(vF*3.1)-.15; float need=str?.62:ly==2?.34:ly==3?.30:.02; float cv=smoothstep(need,need+.34,uSnow*(1.12+.25*nz)-.35*(1.-nz)*(str?.55:.25)); ${WINTER ? 'if(str) cv*=smoothstep(.42,.72,nz)*.8; else if(ly==2||ly==3) cv*=.35+.65*smoothstep(.30,.60,nz); if(ly==16) cv=smoothstep(.34,.60,fbm(vWP.xz*.018)+.18*fbm(vWP.xz*.3)); if(ly==13||ly==14) cv*=.25*smoothstep(.4,.7,nz); if(ly==17) cv=1.;' : ''} sno=cv*smoothstep(${WINTER ? '.60,.80' : '.35,.7'},fNg.y${WINTER ? '+.16*(fbm(vWP.xz*.09)-.5)' : ''}); if(str) sno*=.86; ${WINTER ? 'if(ly==17) sno=.985;' : ''} }
float wt=uWet*(1.-sno*.8); fr=mix(tx.a,mix(ly==0?.40:.36,.035,pud),wt*(hard<.5?.35:.93)); alb*=mix(1.,mix(.50,.36,pud),wt*(hard<.5?.4:1.)); diffuseColor.rgb=alb*mix(1.,fN.b,.72);
if(uFrost>.02&&gras) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.57,.60),uFrost*.5*(1.-sno)*smoothstep(.3,.8,vn(vF*3.)));
if(sno>.001){ float tr=str?1.:(ly==2||ly==3)?.45:0.; vec3 sc=mix(vec3(${SCHNEE[0]}),vec3(.40,.385,.37),tr*(.35+.5*vn(vF*.7+3.))*(.6+.4*uWet)); sc*=.93+.1*vn(vF*5.); sc+=.5*step(.9965,h21(floor(vF*55.)))*(1.-smoothstep(3.,14.,dist))*(1.-tr); diffuseColor.rgb=mix(diffuseColor.rgb,sc,sno); fr=mix(fr,.86-.35*tr*uWet,sno); pud*=1.-sno; }${WINTER ? ` if(ly==17){ vec2 fl=normalize(fNg.xz+vec2(1e-4)); float qa=floor(atan(fl.y,fl.x)*3.8197+.5)/3.8197; pq=vec2(-sin(qa),cos(qa)); ps=dot(vWP.xz,pq); float bn=abs(fract(ps/5.4)-.5),bd=floor(ps/5.4); diffuseColor.rgb*=.955+.05*h21(vec2(bd,qa))-.07*smoothstep(.475,.497,bn)*(1.-smoothstep(120.,420.,dist)); diffuseColor.rgb*=vec3(.975,.99,1.01); fr=.74; }` : WELT.id === 'dubai' ? ` if(ly==9){ float ra=dot(vWP.xz,vec2(.8,.6))+.42*vn(vWP.xz*.55)+.10*vn(vWP.xz*2.3); float fa=max(fwidth(ra),1e-4); diffuseColor.rgb*=mix(vec3(1.),vec3(1.07,1.02,.95),smoothstep(.35,.7,fbm(vWP.xz*.013)))*(.93+.14*smoothstep(.97,.82,fNg.y)); diffuseColor.rgb*=1.+.10*cos(ra*46.)*(1.-smoothstep(.025,.07,fa))+.035*cos(ra*5.1)*(1.-smoothstep(.25,.8,fa)); fr=.93; }` : ''}
if(ly==3&&fNg.y<.5&&vF.y<.3){ float al=smoothstep(.26,.02,vF.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.055,.028),al*.75); fr=mix(fr,.25,al*.6); }`)
      .replace('#include <normal_fragment_maps>', `
{ vec2 nn=(fN.xy*2.-1.)*(1.-pud)*(1.-.8*sno)*mix(1.25,.2,smoothstep(20.,160.,dist))+mN*(1.-pud)*(1.-sno); if(sno>.02&&dist<60.){ float e=.12; float a0=fbm(vF*1.4); nn+=vec2(a0-fbm(vF*1.4+vec2(e,0.)),a0-fbm(vF*1.4+vec2(0.,e)))*1.9*sno*(ly==17?.35:1.); }${WINTER ? ` if(ly==17){ float kw=1.-smoothstep(.02,.05,fwidth(ps)); nn+=pq*cos(ps*78.)*.42*kw*(.55+.45*vn(vWP.xz*.21)); }` : WELT.id === 'dubai' ? ` if(ly==9){ vec2 wd=vec2(.8,.6); float ra=dot(vWP.xz,wd)+.42*vn(vWP.xz*.55)+.10*vn(vWP.xz*2.3),fa=max(fwidth(ra),1e-4),st=.35+.65*smoothstep(.3,.7,vn(vWP.xz*.09)); float k1=1.-smoothstep(.025,.07,fa),k2=1.-smoothstep(.25,.8,fa); float c1=sin(ra*46.),c2=sin(ra*5.1+2.*vn(vWP.xz*.3)); nn*=.45; nn+=wd*((c1*.30+.16*c1*abs(c1))*k1+c2*.11*k2)*st; }` : ''}
if(uRain>.04&&fNg.y>.8&&dist<38.){ for(int k=0;k<2;k++){ vec2 q=vF*(k==0?2.3:3.7)+float(k)*5.3; vec2 c=floor(q); float T=uTime*(1.5+.4*float(k))+h21(c); float ph=fract(T); vec2 o=fract(q)-.3-.4*vec2(h21(c+1.+floor(T)),h21(c+2.+floor(T))); float r=length(o); nn+=normalize(o+1e-4)*sin((r-ph*.42)*70.)*smoothstep(.07,.0,abs(r-ph*.42))*(1.-ph)*.42*step(h21(c+floor(T)),uRain*1.1)*(.06+.94*pud); } }
if(pud>.05) nn+=(vec2(vn(vF*3.+uTime*.7*uWind.xy),vn(vF*3.+9.-uTime*.6*uWind.yx))-.5)*.05*uWind.z*pud;
vec3 t=abs(fNg.y)>.7?normalize(vec3(1.,-fNg.x/fNg.y,0.)):normalize(vec3(-fNg.z,0.,fNg.x)); vec3 b=abs(fNg.y)>.7?cross(t,fNg):vec3(0,1,0); normal=normalize((viewMatrix*vec4(normalize(t*nn.x+b*nn.y+fNg*sqrt(max(.05,1.-dot(nn,nn)))),0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=vD.y>.5?.45:fr;`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=vD.y>.5?.6:0.;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*uGlow*uNight*(float(ly)<3.5?.10:.015);`)
      .replace('#include <lights_fragment_maps>', REFL('vWP', 'material.roughness<.34&&fNg.y>.7&&dist<120.'))
  }, 'gnd')
}
/** Fernterrain mit Rasterkarte; nahe Chunks werden über eine Maske ausgespart. */
export function farMaterial(map: THREE.Texture) {
  return lit(new THREE.MeshStandardMaterial({ roughness: .95, map }), s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWN; uniform sampler2D tMask; uniform float uNight,uTime,uSnow,uDry; uniform vec4 uFlora; uniform vec3 uGlow; varying vec3 vWP;${NOISE}\nfloat wat;`)
      .replace('#include <map_fragment>', `if(texture2D(tMask,vMapUv).r>.5) discard;\n#include <map_fragment>\nwat=smoothstep(1.35,1.6,diffuseColor.b/max(.001,diffuseColor.r));${MEER ? ' if(wat>.5&&vWP.y<122.) discard; if(wat>0.){ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.19,.165),wat); wat=0.; }' : ''} diffuseColor.rgb*=.75+.5*fbm(vWP.xz*.06); { float gr=smoothstep(1.02,1.25,diffuseColor.g/max(.001,diffuseColor.r)); float gl=dot(diffuseColor.rgb,vec3(.3,.5,.2)); diffuseColor.rgb=mix(diffuseColor.rgb,gl*vec3(.92,1.08,.60),gr*.6); diffuseColor.rgb=mix(diffuseColor.rgb,gl*mix(vec3(1.35,1.02,.62),vec3(1.7,.95,.35),uFlora.y),gr*max(uDry*.6,uFlora.y*.7)); diffuseColor.rgb*=.78; ${BERG ? 'float ny=normalize(vWN).y,fk=smoothstep(.80,.64,ny+.1*(vn(vWP.xz*.02)-.5))*(1.-wat); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.17,.155,.14),vec3(.36,.335,.30),fbm(vec2(vWP.y*.09,vWP.x*.01+vWP.z*.012))),fk);' : 'float fk=0.;'} ${WINTER ? 'float wd=smoothstep(.088,.062,gl); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.020,.032,.020),wd);' : ''} diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${SCHNEE[1]}),uSnow*(1.-wat)*(1.-fk*.8)*(${WINTER ? 'mix(.97,.10+.12*fbm(vWP.xz*.03),wd)' : '.55+.3*gr'})); } diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${DAHEIM ? '.03,.045,.038' : WINTER ? '.56,.64,.69' : WASSER[1]}),wat);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.12,wat);')
      .replace('#include <emissivemap_fragment>', `{ float r=smoothstep(.62,.12,abs(diffuseColor.r-diffuseColor.b)/max(.02,diffuseColor.r))*smoothstep(1.2,1.,diffuseColor.g/max(.02,diffuseColor.r)); totalEmissiveRadiance+=uGlow*uNight*(.25+.75*r)*(.004+.05*dot(diffuseColor.rgb,vec3(.33)))*(1.-wat)${WELT.id === 'dubai' ? '*.14' : ''}; }`)
  }, 'far')
}
/** Gelände bis zum Horizont: Farbe aus Höhe, Hangneigung und Schnee */
export function fernMaterial() {
  const off = KARTEN[WELT.id]?.off ?? 0
  return lit(new THREE.MeshStandardMaterial({ roughness: .97 }), s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vWN; uniform float uSnow;${NOISE}`).replace('#include <map_fragment>', `float hm=vWP.y-(${off.toFixed(1)}),ny=normalize(vWN).y,f1=fbm(vWP.xz*.0011),f2=fbm(vWP.xz*.006); float wald=smoothstep(.44,.56,f2+.25*f1)*(1.-smoothstep(1900.,2200.,hm+300.*(f1-.5))); vec3 c=mix(vec3(.105,.125,.045),vec3(.17,.155,.075),f1); c=mix(c,vec3(.030,.050,.022),wald); float fe=smoothstep(.90,.74,ny+.10*(f2-.5))+smoothstep(2100.,2600.,hm+500.*(f2-.5))*.7; c=mix(c,mix(vec3(.16,.15,.135),vec3(.34,.32,.29),f2),clamp(fe,0.,1.)); float sn=max(uSnow*smoothstep(${WINTER ? '900.,1400.' : '300.,900.'},hm),smoothstep(1900.,2450.,hm+500.*(f2-.5)))*smoothstep(.62,.84,ny+.18*(f2-.5)); c=mix(c,vec3(${SCHNEE[1]}),sn*(1.-wald*.86));${WELT.id === 'dubai' ? ' float du=fbm(vWP.xz*vec2(.0045,.0016)); c=mix(vec3(.40,.285,.165),vec3(.50,.355,.20),du); c=mix(c,vec3(.47,.41,.32),smoothstep(6.,1.,hm)*.75*f1*1.4); c=mix(c,vec3(.23,.17,.115),smoothstep(.93,.76,ny)+smoothstep(.62,.7,f2)*.16);' : ''} diffuseColor.rgb=c;`)
  }, 'fern')
}
const [WX, WZ, WW, WH] = [CX0 * CH, CZ0 * CH, (CX1 - CX0) * CH, (CZ1 - CZ0) * CH]
/** weit = das ganze Meer bis zum Horizont; nahe Chunks haben eigenes Wasser und bleiben ausgespart */
export function waterMaterial(weit = false) {
  return lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, metalness: .0 }), s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uTime,uRain,uNight,uSnow; uniform vec4 uWind; uniform sampler2D tFlow${weit ? ',tMask' : ''}; varying vec3 vWP; float foam,wd;${NOISE}${SSR}
// Wellenhöhe: Windwellen quer zum Wind, kleine Kräusel, Wirbel der Strömung
float wH(vec2 p,vec2 w,float k){ vec2 q=vec2(dot(p,w),dot(p,vec2(-w.y,w.x))*.45); float h=(vn(q*.55)+.55*vn(q*1.25+4.)+.3*vn(q*2.7+9.))*k; return h; }
vec2 grad(vec2 p,vec2 w,float k,float e){ float a=wH(p,w,k); return vec2(wH(p+vec2(e,0.),w,k)-a,wH(p+vec2(0.,e),w,k)-a)/e; }`)
      .replace('#include <map_fragment>', `vec2 kuv=(vWP.xz-vec2(${WX}.,${WZ}.))/vec2(${WW}.,${WH}.);${weit ? ' bool innen=kuv.x>0.&&kuv.y>0.&&kuv.x<1.&&kuv.y<1.; if(innen&&texture2D(tMask,kuv).r>.5) discard;' : ''} vec3 fl=texture2D(tFlow,kuv).rgb;${weit ? ' if(!innen) fl=vec3(.50196,.50196,1.);' : ''} vec2 fv=(fl.rg*255.-128.)/127.; float spd=length(fv); wd=fl.b*60.; float dist=length(vWP-cameraPosition);
float dp=1.-exp(-wd*.16); vec3 shal=vec3(${WASSER[0]}),deep=mix(vec3(${WASSER[1]}),vec3(${WASSER[2]}),smoothstep(.1,.5,spd)); float sed=fbm(vWP.xz*.018-fv*uTime*.05)*.6+.7; diffuseColor.rgb=mix(shal,deep*sed,dp);
// Schaumstreifen in der Strömung und ein schmaler Saum am Ufer
vec2 fd=spd>.02?fv/spd:vec2(1.,0.); vec2 q=vec2(dot(vWP.xz,fd)-uTime*spd*1.5,dot(vWP.xz,vec2(-fd.y,fd.x))); float st=vn(q*vec2(.11,.7))*vn(q*vec2(1.7,3.9)+7.)*(.6+.6*vn(q*vec2(6.,9.))); foam=smoothstep(.62,.86,st)*.14*smoothstep(.2,.7,spd)*(1.-smoothstep(30.,110.,dist)); foam+=smoothstep(3.2,.0,wd+1.6*vn(vWP.xz*1.7+uTime*.35))*.30*(.25+uWind.z+spd*.5); foam=min(foam,.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.58,.55),foam);`)
      .replace('#include <normal_fragment_maps>', `{ vec2 w=normalize(uWind.xy+1e-3); float amp=.10+.34*uWind.z; float far=1./(1.+dist*.0075); vec2 n=vec2(0.);
// Zwei Phasen überblenden, damit die Strömung endlos fließt, ohne das Muster zu verzerren
float T=uTime*.22; vec2 V=fv*4.6; float a=fract(T),b=fract(T+.5); float k=abs(1.-2.*a); vec2 p=vWP.xz; vec2 dr=w*uTime*(.35+1.1*uWind.z);
vec2 na=grad(p*1.15-V*(a-.5)+floor(T)*3.7,fd,1.,.16),nb=grad(p*1.15-V*(b-.5)+floor(T+.5)*5.1,fd,1.,.16); n+=mix(na,nb,k)*(.03+.085*spd);
n+=grad(p*.55-dr,w,1.,.2)*amp*.42; n+=grad(p*1.9-dr*1.7,vec2(w.x*.8-w.y*.6,w.y*.8+w.x*.6),1.,.12)*amp*.24*(1.-smoothstep(40.,160.,dist)); { vec2 g3=grad(p*.17-dr*.5,w,1.,.4); n+=g3*amp*.55; } n*=far;${weit ? ' n*=1.-.92*smoothstep(1200.,6000.,dist);' : ''}
if(uRain>.04&&dist<60.) for(int i=0;i<3;i++){ vec2 q=p*(1.5+.9*float(i))+float(i)*3.1,c=floor(q); float t0=uTime*(1.1+.3*float(i))+h21(c)*4.,ph=fract(t0),id=floor(t0); vec2 o=fract(q)-.25-.5*vec2(h21(c+id),h21(c+id+2.)); float r=length(o); n+=normalize(o+1e-4)*sin((r-ph*.5)*52.)*smoothstep(.12,.0,abs(r-ph*.5))*(1.-ph)*.34*step(h21(c+id+5.),uRain)*(1.-smoothstep(25.,60.,dist)); }
normal=normalize((viewMatrix*vec4(normalize(vec3(-n.x,1.,-n.y)),0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(.05+.17*smoothstep(30.,700.,dist)+${weit ? '.10*smoothstep(900.,6000.,dist)+' : ''}.05*uWind.z+foam*.8+.05*uRain,.03,1.);`)
      .replace('#include <lights_fragment_maps>', REFL('vWP', 'dist<420.'))
  }, weit ? 'watm' : 'wat')
}

/** Klares Poolwasser mit Kaustik */
export const poolMaterial = () => lit(new THREE.MeshStandardMaterial({ color: 0x3fb4c4, roughness: .04, transparent: true, opacity: .88 }), s => {
  Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uNight; varying vec3 vWP;${NOISE}`).replace('#include <map_fragment>', 'vec2 pq=vWP.xz*2.2; float ca=pow(1.-abs(sin(fbm(pq+uTime*.25)*9.+uTime*.6)),5.); vec2 ti=step(.04,fract(vWP.xz*3.)); diffuseColor.rgb*=(.7+.3*ti.x*ti.y)+ca*.5;')
    .replace('#include <normal_fragment_maps>', '{ float e=.1; vec2 o=vWP.xz*1.6+uTime*.22; float a=fbm(o),b=fbm(o+vec2(e,0)),c=fbm(o+vec2(0,e)); normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)/e*.12,1.,(a-c)/e*.12)),0.)).xyz); }').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.12,.75,.85)*uNight*(.5+ca*.6);')
}, 'pool')
