import * as THREE from 'three'
/** Gesicht und Oberfläche der Menschen: Lider, Kiefer, Mundwinkel, Brauen und Augen bewegen sich im Vertexshader,
 *  Haut, Lippen, Augen, Haare und Stoff glänzen unterschiedlich und zeigen aus der Nähe Poren und Gewebe. */
export interface Gesicht { tex: THREE.DataTexture; eye: THREE.Vector4[] }
export function gesicht(b: ArrayBuffer, o: number, h: { eye: number[][]; v: number }): Gesicht {
  const q = new Int16Array(b, o, h.v * 16), H = Math.ceil(h.v / 256), d = new Float32Array(1024 * H * 4); for (let i = 0; i < q.length; i++) d[i] = q[i] / (i % 16 === 3 || i % 16 === 7 ? 1000 : 5e4)
  const tex = new THREE.DataTexture(d, 1024, H, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; return { tex, eye: h.eye.map(e => new THREE.Vector4(...(e as [number, number, number, number]))) }
}
/** f = Lidschluss, Kiefer, Lächeln, Brauen; b = Blick seitlich, Blick nach oben (rad) */
export const GESICHT_V = /* glsl */`
uniform highp sampler2D tG; uniform vec4 uE[2]; varying vec2 vG;
vec3 gesicht(vec3 p,vec4 f,vec2 b){ ivec2 i=ivec2((gl_VertexID%256)*4,gl_VertexID/256); vec4 a=texelFetch(tG,i,0),j=texelFetch(tG,i+ivec2(1,0),0); vG=vec2(step(.5,a.w),j.w);
 if(a.w>.5){ vec3 c=a.w>1.5?uE[1].xyz:uE[0].xyz,d=p-c; float cx=cos(b.x),sx=sin(b.x),cy=cos(-b.y),sy=sin(-b.y); d=vec3(d.x,d.y*cy-d.z*sy,d.y*sy+d.z*cy); d=vec3(d.x*cx+d.z*sx,d.y,d.z*cx-d.x*sx); return c+d; }
 return p+a.xyz*clamp(f.x-b.y*.5*step(f.x,.6),-.12,1.)+j.xyz*f.y+texelFetch(tG,i+ivec2(2,0),0).xyz*f.z+texelFetch(tG,i+ivec2(3,0),0).xyz*f.w; }`
const VARY = 'varying vec2 vG; float hK=0.,hS=0.;\n'
const MASKE = /* glsl */`{ vec3 q=diffuseColor.rgb; float w=smoothstep(1.,1.5,q.r/max(q.b,.004)); hK=(ZONE>2.5?smoothstep(.015,.11,q.r)*mix(.35,1.,w):smoothstep(.1,.24,q.r)*smoothstep(1.35,1.9,q.r/max(q.b,.004))*smoothstep(1.12,1.35,q.r/max(q.g,.004)))*(1.-vG.x); if(vG.x>.5) diffuseColor.rgb*=.92; diffuseColor.rgb*=mix(vec3(1.),vec3(1.04,.95,.95),vG.y*hK*.5); }`
const RAUH = /* glsl */`
#ifdef USE_NORMALMAP
{ hS=max(0.,texture2D(normalMap,vNormalMapUv).a-.09); float rS=clamp(.95-hS*.75,.36,.95),rH=clamp(.66-hS*.42,.34,.7); roughnessFactor=mix(rS,rH,hK); roughnessFactor=mix(roughnessFactor,.36,vG.y*.7); roughnessFactor=mix(roughnessFactor,.09,step(.5,vG.x)); }
#endif`
/** Feinstruktur nur dort, wo ein Bildpunkt kleiner als etwa ein Millimeter ist */
const FEIN = /* glsl */`{ vec3 q=vRp; float w=length(fwidth(q)),k=(1.-smoothstep(.0005,.0016,w))*(1.-vG.x); if(k>.01){ float hp=(un(q*1100.)*.6+un(q*2300.)*.4)*.00009,hw=(sin(q.x*2600.+q.z*2600.)*sin(q.y*2600.)*.5+un(q*420.)*.9)*.00016; vec3 P=-vViewPosition,sx=dFdx(P),sy=dFdy(P),r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); vec2 d=mix(ZONE>2.5?vec2(0.):vec2(dFdx(hw),dFdy(hw)),vec2(dFdx(hp),dFdy(hp)),hK)*k; normal=normalize(abs(dt)*normal-sign(dt)*(d.x*r1+d.y*r2)); } }`
const LICHT = /* glsl */`{ float nv=saturate(dot(normal,normalize(vViewPosition))),r=pow(1.-nv,3.);
#if NUM_DIR_LIGHTS > 0
 float nl=dot(normal,directionalLights[0].direction); reflectedLight.directDiffuse*=mix(vec3(1.),vec3(1.2,.97,.9),hK*(1.-smoothstep(.0,.6,nl)));
#endif
 reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(1.07,.985,.95),hK)*(1.+r*mix(.45,.3,hK)); if(vG.x>.5) reflectedLight.indirectDiffuse*=.88; }`
/** In den Fragmentshader einsetzen; zone ist der Ausdruck für die Körperzone */
export const haut = (f: string, zone: string, fein: boolean, faerben: string) => { const Z = (t: string) => t.replace(/ZONE/g, zone); return f.replace('#include <common>', '#include <common>\n' + VARY).replace('#include <map_fragment>', '#include <map_fragment>\n' + Z(MASKE) + faerben).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + RAUH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (fein ? Z(FEIN) : '')).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LICHT) }
/** Mimik einer Einzelfigur: blinzelt, schaut, spricht und lächelt von selbst */
export class Mimik {
  f = new THREE.Vector4(); b = new THREE.Vector2(); /** Dauerhaftes Lächeln 0..1 */ laune = .12; /** Wie lange noch gesprochen wird */ rede = 0; /** Überraschung */ staunen = 0; /** Sekunden ohne Blinzeln, etwa fürs Foto */ wach = 0; /** Blickziel in Weltkoordinaten */ ziel: THREE.Vector3 | null = null; kopf = new THREE.Vector2()
  private lid = 1 + Math.random() * 4; private lt = -1; private t = Math.random() * 99; private sak = new THREE.Vector2(); private st = 0; private lach = 0
  update(dt: number, g: THREE.Object3D, h: number, ruhig: boolean) {
    this.t += dt; const f = this.f, k = (n: number) => Math.min(1, dt * n); if (this.wach > 0) { this.wach -= dt; this.lt = -1; this.lid = .6 } if ((this.lid -= dt) < 0) { this.lid = Math.random() < .14 ? .28 : 1.8 + Math.random() * 4.2; this.lt = 0 } let l = 0; if (this.lt >= 0) { this.lt += dt; l = this.lt < .07 ? this.lt / .07 : this.lt < .1 ? 1 : 1 - (this.lt - .1) / .12; if (l <= 0) { l = 0; this.lt = -1 } }
    this.lach += (this.laune - this.lach) * k(3); f.x = Math.max(l, this.lach * .1); const s = this.rede > 0; if (s) this.rede -= dt; const silbe = s ? Math.max(0, Math.sin(this.t * 13.1) * .6 + Math.sin(this.t * 7.3 + 1) * .5) * (.55 + .45 * Math.sin(this.t * 2.3)) : 0; f.y += (silbe * .75 - f.y) * k(s ? 24 : 10); f.z = this.lach + (s ? Math.sin(this.t * 5.1) * .12 : 0); f.w += ((s ? .28 + .35 * Math.sin(this.t * 1.9) : 0) + this.staunen - f.w) * k(6); this.staunen *= Math.exp(-dt * 1.2)
    if ((this.st -= dt) < 0) { this.st = .5 + Math.random() * 1.9; const w = this.ziel ? .035 : .16; this.sak.set((Math.random() - .5) * 2 * w, (Math.random() - .5) * w) } let x = 0, y = 0; if (this.ziel) { const q = V.copy(this.ziel); g.worldToLocal(q); x = Math.atan2(q.x, q.z); y = Math.atan2(q.y - h * .93, Math.hypot(q.x, q.z)); if (Math.abs(x) > 1.75) x = y = 0 }
    const c = THREE.MathUtils.clamp, kx = ruhig ? c(x, -1.05, 1.05) * .78 : 0, ky = ruhig ? c(y, -.5, .5) * .7 : 0; this.kopf.x += (kx - this.kopf.x) * k(4.5); this.kopf.y += (ky - this.kopf.y) * k(4.5); this.b.x += (c(x - this.kopf.x + this.sak.x, -.42, .42) - this.b.x) * k(26); this.b.y += (c(y - this.kopf.y + this.sak.y, -.28, .28) - this.b.y) * k(26)
  }
}
const V = new THREE.Vector3()
