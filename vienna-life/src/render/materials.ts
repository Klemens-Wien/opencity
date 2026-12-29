import * as THREE from 'three'
import type { CSM } from 'three/examples/jsm/csm/CSM.js'
/** Von allen Weltmaterialien geteilte Uniforms. */
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uHour: { value: 12 }, uGlow: { value: new THREE.Color(1, .70, .42) },
  tMask: { value: null as THREE.Texture | null }, uFogSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  /** Ausschnitt für begehbare Innenräume: Lage (x,y,z), Drehung, Quader */
  uCp: { value: new THREE.Vector4(0, 0, 0, 0) }, uCr: { value: new THREE.Vector2(1, 0) }, uC0: { value: new THREE.Vector3() }, uC1: { value: new THREE.Vector3() }
}
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`
const CLIP = 'uniform vec4 uCp; uniform vec2 uCr; uniform vec3 uC0,uC1;', CUT = 'if(uCp.w>.5){ vec3 cd=vWP-uCp.xyz; vec3 cl=vec3(cd.x*uCr.x-cd.z*uCr.y,cd.y,cd.x*uCr.y+cd.z*uCr.x); if(all(greaterThan(cl,uC0))&&all(lessThan(cl,uC1))) discard; }'
type Shader = THREE.WebGLProgramParametersWithUniforms
let csm: CSM | null = null
const all = new Set<THREE.Material>()
export const setCSM = (c: CSM | null) => { csm = c; all.forEach(attach) }
const own = new WeakMap<THREE.Material, (s: Shader) => void>()
function attach(m: THREE.Material) {
  const mine = own.get(m); m.onBeforeCompile = () => {}
  if (csm) csm.setupMaterial(m)
  const c = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => { c.call(m, s, r); mine?.(s) }
  m.needsUpdate = true
}
/** Registriert ein Material für Kaskadenschatten und optionale Shader-Erweiterung. */
export function lit<T extends THREE.Material>(m: T, patch?: (s: Shader) => void, key = ''): T {
  if (patch) own.set(m, patch); all.add(m); attach(m); m.customProgramCacheKey = () => key + (csm ? 'c' : ''); return m
}
// Ein einziger ungültiger oder stark negativer Pixel würde über den Bloom das ganze Bild schwärzen: hier für alle Materialien abfangen.
if (!THREE.ShaderChunk.opaque_fragment.includes('isnan(outgoingLight)')) THREE.ShaderChunk.opaque_fragment = 'if(any(isnan(outgoingLight))||any(isinf(outgoingLight))) outgoingLight=diffuseColor.rgb*.05; outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(400.));\n' + THREE.ShaderChunk.opaque_fragment
export const std = (p: THREE.MeshStandardMaterialParameters) => lit(new THREE.MeshStandardMaterial(p))
export const phys = (p: THREE.MeshPhysicalMaterialParameters) => lit(new THREE.MeshPhysicalMaterial(p))
const ROOM = /* glsl */`
// Innenraum-Parallaxe: Strahl gegen einen Raumquader hinter der Scheibe
vec3 room(vec2 uv,vec3 vT,float seed,float shop,float lightOn,out float lum){
  vec2 p=fract(uv); vec3 d=vec3(vT.xy/max(.12,-vT.z),1.); float dep=shop>.5?1.6:1.1;
  vec3 inv=1./(d+vec3(1e-4)); vec3 t=vec3(((d.x>0.?1.:0.)-p.x)*inv.x,((d.y>0.?.92:.04)-p.y)*inv.y,dep); float m=min(t.x,min(t.y,t.z)); vec3 h=vec3(p+d.xy*m,m/dep);
  vec3 wall=mix(vec3(.62,.55,.45),vec3(.5,.56,.6),h21(vec2(seed,3.)))*(.75+.25*h21(vec2(seed,9.)));
  vec3 c; if(m==t.y) c=d.y>0.?vec3(.8):vec3(.3,.19,.11); else if(m==t.z){ c=wall; vec2 q=h.xy; float pic=step(.3,q.x)*step(q.x,.62)*step(.42,q.y)*step(q.y,.75); c=mix(c,vec3(h21(vec2(seed,1.)),h21(vec2(seed,2.)),h21(vec2(seed,4.)))*.6,pic); if(shop>.5){ float s=step(.45,fract(q.y*5.))*step(.12,fract(q.x*4.+.1)); vec3 g=.25+.75*vec3(h21(floor(q*vec2(9.,5.))+seed),h21(floor(q*vec2(9.,5.))+seed+7.),h21(floor(q*vec2(9.,5.))+seed+3.)); c=mix(wall*.5,g,s*.8);} else if(q.y<.4&&q.x>.18&&q.x<.82) c=mix(vec3(.25,.16,.1),vec3(.35,.3,.32),h21(vec2(seed,6.))); }
  else c=wall*.82;
  lum=(1.-.55*h.z)*(.55+.45*h.y); return c;
}`
export function facadeMaterial(a: THREE.Texture, n: THREE.Texture, q: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
  return lit(m, s => {
    Object.assign(s.uniforms, U, { tA: { value: a }, tN: { value: n } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aD; attribute vec4 aC; varying vec2 vF; flat varying vec4 vD; varying vec3 vCol; varying vec3 vWN; varying vec3 vWP;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vF=uv; vD=aD; vCol=aC.rgb*aC.rgb; vWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray tA,tN; uniform float uNight,uWet,uHour,uTime; uniform vec3 uGlow; varying vec2 vF; flat varying vec4 vD; varying vec3 vCol; varying vec3 vWN; varying vec3 vWP; vec4 fN; vec3 fT,fB,fNg; float fGlass; vec3 fEm;${CLIP}${NOISE}${ROOM}`)
      .replace('#include <map_fragment>', `${CUT}
vec4 tx=texture(tA,vec3(vF,vD.x)); fN=texture(tN,vec3(vF,vD.x)); fNg=normalize(vWN); float fl=step(.985,abs(fNg.y));
fT=fl>.5?vec3(1,0,0):normalize(vec3(-fNg.z,0.,fNg.x)); fB=cross(fT,fNg); fGlass=vD.x>33.5?0.:smoothstep(.35,.65,fN.b); fEm=vec3(0.);
vec3 alb=mix(tx.rgb,tx.rgb*vCol,tx.a);
float dirt=fbm(vWP.xz*.35+vWP.y*.22+vD.y); alb*=mix(1.,.80+.30*dirt,step(vD.x,33.5)*.8); if(vD.x>20.5&&vD.x<23.5) alb=max(alb,vec3(.035,.03,.028));
vec3 V=normalize(vWP-cameraPosition); float dist=length(vWP-cameraPosition);
if(fGlass>.02 && vD.x<33.5){
  vec2 cell=floor(vF); float sd=h21(cell+vD.y*3.7+floor(vWP.xz*.02)); float shop=vD.z>1.5?1.:0.;
  float occ=h21(cell+vec2(vD.y,17.)); float late=smoothstep(22.5,25.,uHour<6.?uHour+24.:uHour); float on=shop>.5?1.:step(occ,mix(.46,.13,late)); on*=smoothstep(.12,.45,uNight);
  float lum; vec3 rm; vec3 vT=vec3(dot(V,fT),dot(V,fB),dot(V,fNg));
  if(dist<${q > 0 ? '170.' : '70.'}) rm=room(vF,vT,sd*91.,shop,on,lum); else {rm=mix(vec3(.42,.36,.3),vec3(.3,.33,.36),h21(vec2(sd,3.)))*(.7+.5*h21(floor(vF*vec2(5.,4.))+sd));lum=.55;}
  float cur=shop>.5?0.:step(.45,h21(cell+vD.y+5.)); vec2 p=fract(vF); float cs=cur*smoothstep(.0,.05,abs(p.x-.5)-.09-.12*h21(cell+2.)); vec3 cc=vec3(.86,.84,.78)*(.8+.2*sin(p.x*140.));
  rm=mix(rm,cc,cs*.85); vec3 warm=mix(vec3(1.,.72,.42),vec3(.9,.95,1.),step(.86,sd)); fEm=rm*lum*warm*on*(shop>.5?1.7:1.35)*fGlass;
  if(shop>.5) fEm+=rm*lum*(1.-uNight)*.5*fGlass; else fEm+=rm*(.018+.03*cs)*(1.-uNight)*fGlass;
  alb=mix(alb,vD.x>19.5&&vD.x<20.5?vec3(.30,.36,.40):mix(vec3(.17,.185,.19),vec3(.09,.10,.105),shop),fGlass);
}
float ao=vD.x>33.5?fN.b:fN.a; alb*=mix(1.,ao,.55); diffuseColor.rgb=alb;`)
      .replace('#include <normal_fragment_maps>', `
{ vec2 nn=fN.xy*2.-1.; nn*=mix(1.,.0,fGlass*.9); nn*=mix(1.15,.35,smoothstep(60.,400.,dist)); vec3 wn=normalize(fT*nn.x+fB*nn.y+fNg*sqrt(max(.05,1.-dot(nn,nn)))); if(fGlass>.5) wn=normalize(wn+.012*(vec3(h21(floor(vF)+vD.y),h21(floor(vF)+vD.y+3.),h21(floor(vF)+9.))-.5)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.92,.5,uWet*max(0.,fNg.y)),.05,fGlass); if(vD.x>34.5&&vD.x<37.5) roughnessFactor=mix(.75,.35,uWet);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=fGlass;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=fEm; { float hgt=max(0.,vWP.y-(vWP.y-vF.y*4.)); totalEmissiveRadiance+=diffuseColor.rgb*uGlow*uNight*(1.-fGlass)*.20*exp(-hgt/7.)*(vD.x<33.5?1.:.05); }`)
  }, 'fac' + q)
}
/** Kachelgröße je Bodenlayer in Metern */
const GS = [4, 3, 4, 5, 4, 4, 3, 8, 6, 4, 4, 4, 3]
export function groundMaterial(a: THREE.Texture, n: THREE.Texture) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 1 }), s => {
    Object.assign(s.uniforms, U, { tA: { value: a }, tN: { value: n } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aD; varying vec2 vF; flat varying vec4 vD; varying vec3 vWN; varying vec3 vWP;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vF=uv; vD=aD; vWN=normal; vWP=(modelMatrix*vec4(transformed,1.)).xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray tA,tN; uniform float uNight,uWet,uRain,uTime; uniform vec3 uGlow; varying vec2 vF; flat varying vec4 vD; varying vec3 vWN; varying vec3 vWP; vec4 fN,tx; vec3 fNg; float pud,fr;${CLIP}${NOISE}
const float GS[13]=float[13](${GS.map(v => v.toFixed(1)).join(',')});`)
      .replace('#include <map_fragment>', `${CUT}
int ly=int(vD.x+.5); float gs=GS[ly]; vec2 g=vF/gs; fNg=normalize(vWN); float dist=length(vWP-cameraPosition);
tx=texture(tA,vec3(g,vD.x)); fN=texture(tN,vec3(g,vD.x));
float org=(ly==0||(ly>=4&&ly!=7))?1.:0.; if(org>.5){ vec2 g2=mat2(.8,.6,-.6,.8)*g*.37+.31; vec4 t2=texture(tA,vec3(g2,vD.x)); vec4 n2=texture(tN,vec3(g2,vD.x)); tx=mix(tx,t2,.45); fN.zw=mix(fN.zw,n2.zw,.4);} 
float mac=fbm(vF*.045)+.5*fbm(vF*.31); vec3 alb=tx.rgb*(.62+.5*mac); if(ly==4||ly==5||ly==11) alb=mix(alb,alb*vec3(1.25,1.08,.72),smoothstep(.45,.8,fbm(vF*.021+4.)));
if(ly==0){ float pt=step(.63,vn(floor(vF*vec2(.09,.13))+7.))*step(.5,vn(vF*.07)); alb*=1.-.13*pt; float ck=smoothstep(.035,.0,abs(fbm(vF*.55)-.5))*smoothstep(.5,.7,fbm(vF*.05+9.)); alb*=1.-.35*ck; }
if(vD.y>.5) alb=vec3(.12,.13,.135);
pud=uWet*smoothstep(.52-.12*uWet,.62,fbm(vF*.17+3.)+.10*(1.-fN.a))*step(float(ly),3.5)*step(.9,fNg.y); fr=mix(tx.a,mix(.42,.05,pud),uWet*(org>.5&&ly!=0?.35:.92)); alb*=mix(1.,mix(.58,.42,pud),uWet*(org>.5&&ly!=0?.4:1.)); diffuseColor.rgb=alb*mix(1.,fN.b,.6);`)
      .replace('#include <normal_fragment_maps>', `
{ vec2 nn=(fN.xy*2.-1.)*(1.-pud)*mix(1.1,.2,smoothstep(20.,160.,dist)); if(uRain>.05&&fNg.y>.8&&dist<40.){ vec2 q=vF*2.2; vec2 c=floor(q); float ph=fract(uTime*1.7+h21(c)); vec2 o=fract(q)-.3-.4*vec2(h21(c+1.),h21(c+2.)); float r=length(o); nn+=normalize(o+1e-4)*sin((r-ph*.45)*60.)*smoothstep(.06,.0,abs(r-ph*.45))*(1.-ph)*.5*uRain*(.3+pud); }
vec3 t=abs(fNg.y)>.7?normalize(vec3(1.,-fNg.x/fNg.y,0.)):normalize(vec3(-fNg.z,0.,fNg.x)); vec3 b=abs(fNg.y)>.7?cross(t,fNg):vec3(0,1,0); normal=normalize((viewMatrix*vec4(normalize(t*nn.x+b*nn.y+fNg*sqrt(max(.05,1.-dot(nn,nn)))),0.)).xyz); }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=vD.y>.5?.45:fr;`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=vD.y>.5?.6:0.;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=diffuseColor.rgb*uGlow*uNight*(float(ly)<3.5?.13:.02);`)
  }, 'gnd')
}
/** Fernterrain mit Rasterkarte; nahe Chunks werden über eine Maske ausgespart. */
export function farMaterial(map: THREE.Texture) {
  return lit(new THREE.MeshStandardMaterial({ roughness: .95, map }), s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D tMask; uniform float uNight,uTime; uniform vec3 uGlow; varying vec3 vWP;${NOISE}\nfloat wat;`)
      .replace('#include <map_fragment>', `if(texture2D(tMask,vMapUv).r>.5) discard;\n#include <map_fragment>\nwat=smoothstep(1.35,1.6,diffuseColor.b/max(.001,diffuseColor.r)); diffuseColor.rgb*=.75+.5*fbm(vWP.xz*.06); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.045,.045),wat);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.12,wat);')
      .replace('#include <emissivemap_fragment>', `{ float r=smoothstep(.09,.05,abs(diffuseColor.r-diffuseColor.b))*step(.05,diffuseColor.r); totalEmissiveRadiance+=uGlow*uNight*r*.035*(1.-wat); }`)
  }, 'far')
}
export function waterMaterial() {
  return lit(new THREE.MeshStandardMaterial({ color: 0x1d3a36, roughness: .07, metalness: .0 }), s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uRain; varying vec3 vWP;${NOISE}\nfloat wv(vec2 p){return fbm(p*.35+vec2(uTime*.12,uTime*.31))+.4*fbm(p*1.3-vec2(uTime*.4,uTime*.13));}`)
      .replace('#include <normal_fragment_maps>', `{ float e=.18,d=length(vWP-cameraPosition),k=.42/(1.+d*.012); float a=wv(vWP.xz),b=wv(vWP.xz+vec2(e,0)),c=wv(vWP.xz+vec2(0,e)); normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)/e*k,1.,(a-c)/e*k)),0.)).xyz); }`)
  }, 'wat')
}

/** Klares Poolwasser mit Kaustik */
export const poolMaterial = () => lit(new THREE.MeshStandardMaterial({ color: 0x3fb4c4, roughness: .04, transparent: true, opacity: .88 }), s => {
  Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime,uNight; varying vec3 vWP;${NOISE}`).replace('#include <map_fragment>', 'vec2 pq=vWP.xz*2.2; float ca=pow(1.-abs(sin(fbm(pq+uTime*.25)*9.+uTime*.6)),5.); vec2 ti=step(.04,fract(vWP.xz*3.)); diffuseColor.rgb*=(.7+.3*ti.x*ti.y)+ca*.5;')
    .replace('#include <normal_fragment_maps>', '{ float e=.1; vec2 o=vWP.xz*1.6+uTime*.22; float a=fbm(o),b=fbm(o+vec2(e,0)),c=fbm(o+vec2(0,e)); normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)/e*.12,1.,(a-c)/e*.12)),0.)).xyz); }').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.12,.75,.85)*uNight*(.5+ca*.6);')
}, 'pool')
