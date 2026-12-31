import { CARGLSL } from './glass'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { roh } from '../core/assets'
import { NOISE, lit, std, U } from '../render/materials'
import { bodyGeometry, bodyMaterial, bodyU, DENTS, DENT_GLSL, paintKit, offenBox, profile, skinX, type BodyU, type Kit } from './body'
import { withDetails } from './detail'
import { baueInnen, FILL, FL, INT, material, NARBE } from './innen'
import { caliperGeometry, wheelGeometry, wheelMaterial } from './wheel'
import type { CarModel, Deform } from './data'
interface HPart { part: string; mat: string; pos: Int16Array; nor: Int8Array; uv?: Float32Array; idx: Uint16Array | Uint32Array }
let hero: { piv: Record<string, number[]>; parts: HPart[] } | null = null, heroP: Promise<void> | null = null
export function loadHero() {
  return heroP ??= (async () => {
    const b = await roh('cars/hero.bin'), dv = new DataView(b), n = dv.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const al = () => { o = (o + 3) & ~3 }
    hero = { piv: h.pivots, parts: h.parts.map((e: any) => { const pos = new Int16Array(b, o, e.v * 3); o += e.v * 6; al(); const nor = new Int8Array(b, o, e.v * 4); o += e.v * 4; let uv; if (e.uv) { uv = new Float32Array(b, o, e.v * 2); o += e.v * 8 } const idx = e.v > 65535 ? new Uint32Array(b, o, e.i) : new Uint16Array(b, o, e.i); o += idx.byteLength; al(); return { part: e.part, mat: h.mats[e.mat], pos, nor, uv, idx } }) }
  })()
}
const sat = (v: number) => Math.min(1, Math.max(0, v))
const deform = (d: Deform) => (x: number, y: number, z: number): [number, number, number] => {
  const Z = z + d.hood * sat((z - .75) / .3) - d.tail * sat((-z - .5) / .38); let X = x * d.sx, Y = y; if (Math.abs(x) > .6) X += Math.sign(x) * d.hip * Math.exp(-(((z + 1.314) / .55) ** 2)) * sat((Math.abs(x) - .6) / .3)
  if (y > .5) Y = .5 + (y - .5) * d.sy; Y += d.roof * sat((y - .78) / .3) - d.wedge * sat((z - .9) / 1.4) * sat((y - .32) / .25); return [X, Y, Z]
}
const kits = new Map<string, Kit>(), geos = new Map<string, THREE.BufferGeometry>()
const DECO: Record<string, string> = { taxi: 'taxi', polizei: 'polizei', rettung: 'rettung', feuerwehr: 'feuer', heer: 'heer', bus: 'bus' }
export const kitOf = (m: CarModel, S = 1024, deco: any = DECO[m.id] ?? null) => { const k = m.id + S; let v = kits.get(k); if (!v) kits.set(k, v = paintKit(m, S, deco)); return v }
/** Stufen: 0 voll, 1 fern, 2 mittlere Karosserie ohne Anbauteile, 3 Anbauteile sparsam (Verkehr) */
/** Dachhaut offener Wagen entfernen, damit Licht in den Innenraum fällt; die genaue Kante schneidet der Shader */
const oeffne = (g: THREE.BufferGeometry, m: CarModel) => { if (!m.body.offen) return g; const [a, b, y] = offenBox(m.body), P = g.getAttribute('position'), I = g.index!.array, o: number[] = [], weg = (i: number) => P.getZ(i) < a && P.getZ(i) > b && P.getY(i) > y; for (let i = 0; i < I.length; i += 3) if (!(weg(I[i]) && weg(I[i + 1]) && weg(I[i + 2]))) o.push(I[i], I[i + 1], I[i + 2]); g.setIndex(o); return g }
export const geoOf = (m: CarModel, lod: number) => { const k = m.id + lod; let g = geos.get(k); if (!g) geos.set(k, g = oeffne(lod === 1 ? bodyGeometry(m.body, 1) : lod === 2 ? bodyGeometry(m.body, 0) : withDetails(bodyGeometry(m.body, 0), m, lod === 3), m)); return g }
export const wheelOf = (d: number, R: number, w: number, lod: number) => { const k = 'w' + d + '_' + R.toFixed(2) + w + lod; let g = geos.get(k); if (!g) geos.set(k, g = wheelGeometry(d, R, w, lod)); return g }
/** Material mit Verformung für Hero-Modell und Anbauteile */
const HWS = new THREE.Vector4(1.02, .80, .1, 1.05)
function dm(p: THREE.MeshPhysicalMaterialParameters & { paint?: boolean }, u: BodyU, off: THREE.Vector3, em = '') {
  const paint = p.paint, gl = !!p.transparent, ob = (p as any).ob as keyof typeof FL | undefined; delete (p as any).ob; if (gl) p.premultipliedAlpha = true; delete p.paint; const m = new THREE.MeshPhysicalMaterial(p)
  return lit(m, s => {
    Object.assign(s.uniforms, U, u, { uOff: { value: off }, uWs: { value: HWS } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec3 uOff; varying float vDm; varying vec3 vPo,vNl,vWq; uniform vec4 uDent[${DENTS}];\n#define DN(i) uDent[i]\n${DENT_GLSL(DENTS)}`).replace('#include <begin_vertex>', 'vDm=0.; vPo=position+uOff; vNl=normal; vWq=(modelMatrix*vec4(position,1.)).xyz; vec3 transformed=dent(position+uOff,vDm)-uOff;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vDm; varying vec3 vPo,vNl,vWq; vec3 drp; uniform vec4 uLight; ${em.includes('uAmb') ? 'uniform vec3 uAmb;' : ''} uniform float uNight,uDirt${gl || paint ? ',uWet;' + NOISE + CARGLSL : ';'}
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(vDm>.02){ vec3 fn=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))); if(dot(fn,normal)<0.) fn=-fn; normal=normalize(mix(normal,fn,min(.8,vDm))); }')
    if (gl || paint) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 No=normalize(vNl); float cD=length(vWq-cameraPosition); vec2 wip=${gl ? 'cD<45.?wipe(vPo,No):vec2(0.)' : 'vec2(0.)'}; drp=drops(vPo,No,wip.x,cD); ${gl ? 'diffuseColor=vec4(.012,.018,.017,.26); if(wip.y>.5) diffuseColor=vec4(.012,.012,.013,1.); diffuseColor.rgb+=drp.z*.012; diffuseColor.a=min(1.,diffuseColor.a+drp.z*.045);' : ''} float sn=smoothstep(.2,.85,uSnow)*smoothstep(.45,.88,No.y)*(1.-wip.x); diffuseColor=mix(diffuseColor,vec4(.8,.84,.9,1.),sn); }`)
      .replace('#include <normal_fragment_maps>', `if(drp.z>.02) { vec3 lx=dFdx(vPo),ly=dFdy(vPo),vx=-dFdx(vViewPosition),vy=-dFdy(vViewPosition); vec3 l=abs(vNl.y)>.55?vec3(drp.x,0.,drp.y):abs(vNl.x)>.6?vec3(0.,drp.y,drp.x):vec3(drp.xy,0.); float a=dot(lx,lx),b=dot(lx,ly),c=dot(ly,ly),dt2=max(1e-20,a*c-b*b); float e=dot(l,lx),f=dot(l,ly); normal=normalize(normal+((c*e-b*f)*vx+(a*f-b*e)*vy)/dt2*.75); }\n#include <normal_fragment_maps>`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${gl ? '\nmaterial.specularColor=vec3(.075); material.specularF90=1.;' : ''}`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
{ vec3 rW=normalize((vec4(reflect(-geometryViewDir,geometryNormal),0.)*viewMatrix).xyz); radiance=cityRefl(rW,vWq,radiance,material.roughness);
#ifdef USE_CLEARCOAT
rW=normalize((vec4(reflect(-geometryViewDir,geometryClearcoatNormal),0.)*viewMatrix).xyz); clearcoatRadiance=cityRefl(rW,vWq,clearcoatRadiance,.04);
#endif
}
#endif`)
    if (gl) s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '').replace('#include <opaque_fragment>', 'outgoingLight=totalDiffuse*diffuseColor.a+totalSpecular;\n#include <opaque_fragment>')
    if (paint) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat scr=smoothstep(.52,.6,nn(vPo.zy*vec2(3.,42.)+vPo.x*9.))*vDm+smoothstep(.6,.75,nn(vPo.zy*9.))*smoothstep(.3,.9,vDm); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16),min(.85,scr)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.13,.1),uDirt*smoothstep(.8,.15,vPo.y)*.7);')
    if (em) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance=(${em})*(1.-smoothstep(.35,.7,vDm));`)
    if (ob) s.fragmentShader = s.fragmentShader.replace('void main() {', `float iHo=0.; ${NARBE}\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 P=vPo; float f=1.,h=0.; ${FL[ob]} diffuseColor.rgb*=f; iHo=h; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=iB(normal,-vViewPosition,iHo);')
  }, 'dm' + (ob ?? '') + (paint ? 'p' : '') + (gl ? 'g' : '') + em.length + em.slice(0, 12))
}
const BL = '(vPo.x>0.?floor(uLight.z):fract(uLight.z)*2.)'
export interface Dash { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; g: CanvasRenderingContext2D }
/** Vollständig ausmodelliertes Fahrzeug (Spieler, Händler, Garage) */
export class CarView {
  group = new THREE.Group(); tilt = new THREE.Group(); u: BodyU = bodyU(); wheels: { steer: THREE.Group; spin: THREE.Object3D; x: number; z: number; y: number }[] = []; R: number; doors: { g: THREE.Group; s: number; sci: boolean }[] = []; steer: THREE.Object3D | null = null; eye = new THREE.Vector3(); /** Augenhöhe der Fondplätze, rechts zuerst */ fond: THREE.Vector3[] = []; paint: THREE.MeshPhysicalMaterial; dash: Dash; zf = 0; zb = 0; L: number; W: number; H: number; mats: THREE.Material[] = []; open = [0, 0]; want = [0, 0]; spin = 0; beams: THREE.SpotLight[] = []; private dt = 0
  constructor(public m: CarModel, public color: number, beams = false) {
    const p = m.body; this.L = p.L; this.W = p.W; this.H = p.H; this.R = p.R; this.group.add(this.tilt); const c = document.createElement('canvas'); c.width = m.hero ? 512 : 1024; c.height = 256; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = !m.hero; this.dash = { canvas: c, tex, g: c.getContext('2d')! }
    this.paint = null as any; if (m.hero && hero) this.hero(m.hero); else this.param(); this.drawDash(0, 0, 'P', 0, 0); this.group.traverse(o => { if ((o as THREE.Mesh).isMesh) { const M = (o as THREE.Mesh).material as THREE.Material; o.castShadow = !M.transparent; o.receiveShadow = true } })
    if (beams) for (const s of [-1, 1]) { const l = new THREE.SpotLight(0xfff0d8, 0, 60, .5, .7, 1.5); l.position.set(s * p.W * .34, .66, this.L / 2 - .1); l.target.position.set(s * p.W * .4, -.9, this.L / 2 + 14); this.tilt.add(l, l.target); this.beams.push(l) }
  }
  setPaint(c: number) { this.color = c; this.paint.color.setHex(c) }
  private wheel(x: number, z: number, R: number, mk: () => THREE.Object3D, cal: THREE.Object3D | null) { const st = new THREE.Group(), sp = mk(), y = R; st.position.set(x, y, z); if (x < 0) { st.scale.x = -1 } st.add(sp); if (cal) st.add(cal); this.group.add(st); this.wheels.push({ steer: st, spin: sp, x, z, y }) }
  private param() {
    const m = this.m, p = m.body, q = profile(p), k = kitOf(m), g = geoOf(m, 0), I = INT[m.interior]; this.zf = q.zf; this.zb = q.zb; this.u.uInt.value.setHex(I.him)
    const uB = this.u, uL = { ...uB, uPart: { value: 1 } }, uR = { ...uB, uPart: { value: 2 } }, M = [uB, uL, uR].map(u => bodyMaterial(k, 'hero', u) as THREE.MeshPhysicalMaterial), G = [uB, uL, uR].map(u => bodyMaterial(k, 'glas', u)); this.paint = M[0]; this.paint.color.setHex(this.color); M[1].color = M[2].color = this.paint.color; this.mats.push(...M, ...G)
    this.tilt.add(new THREE.Mesh(g, M[0]), new THREE.Mesh(g, G[0])); const zero = new THREE.Vector3(), bk = material(0x15171a, .8); this.mats.push(bk)
    const T: { s: number; g: THREE.Object3D; z0: number; z1: number; y0: number }[] = []
    for (const s of [1, -1]) {
      const d = new THREE.Group(), hx = s * q.w(k.door.y) * .93; d.position.set(hx, 0, k.door.y); const me = new THREE.Group(); me.position.set(-hx, 0, -k.door.y); d.add(me); const i = s > 0 ? 1 : 2; me.add(new THREE.Mesh(g, M[i]), new THREE.Mesh(g, G[i])); T.push({ s, g: me, z0: k.door.x, z1: k.door.y, y0: k.door.z })
      this.tilt.add(d); this.doors.push({ g: d, s, sci: false })
    }
    const inn = baueInnen({ tilt: this.tilt, m, q, tex: this.dash.tex, eye: this.eye, tueren: T, rows: m.cls === 'Transporter' ? 1 : p.doors === 2 ? 1 : 2 }); this.steer = inn.steer; this.fond = inn.fond; this.mats.push(...inn.mats)
    // Radkästen, Unterboden
    const well = new THREE.CylinderGeometry(p.R * 1.2, p.R * 1.2, .3, 24, 1, true, -.4, Math.PI + .8).rotateZ(Math.PI / 2), wm = std({ color: 0x060607, roughness: 1, side: THREE.DoubleSide }); this.mats.push(wm); for (const z of [q.zf, q.zb]) for (const s of [-1, 1]) { const g = well.clone(), a = g.getAttribute('position'); for (let i = 0; i < a.count; i++) a.setXYZ(i, s * (a.getX(i) > 0 ? skinX(p, q, z + a.getZ(i), a.getY(i) + p.R) - .004 : p.W / 2 - .36), a.getY(i) + p.R, a.getZ(i) + z); this.tilt.add(new THREE.Mesh(g, wm)); /* Außenkante folgt dem Blech */ const c = new THREE.Mesh(new THREE.CircleGeometry(p.R * 1.2, 24, -.4, Math.PI + .8), wm); c.rotation.y = Math.PI / 2; c.position.set(s * (p.W / 2 - .345), p.R, z); this.tilt.add(c) }
    if (p.offen) { // Abdeckung hinter den Sitzen mit Höckern und Überrollbügeln
      const [, z1, y0] = offenBox(p), z0 = p.zc - (p.zc - p.zr0) * .5 - .62 - .56, sx = p.W * .205, nx = 24, nz = 9, P: number[] = [], Ix: number[] = []; for (let j = 0; j <= nz; j++) { const t = Math.min(1, j / (nz - 1)), z = z1 - .02 + (z0 - z1) * t, X = skinX(p, q, z, y0 - .012) + .002; for (let i = 0; i <= nx; i++) { const x = -X + 2 * X * i / nx, b = Math.exp(-(((Math.abs(x) - sx) / .15) ** 2)) * t * t * (3 - 2 * t); P.push(x, j === nz ? y0 - .3 : y0 - .012 + (q.top(z1) - y0) * (1 - t) * (1 - (x / X) ** 4) + .13 * b, z) } } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; Ix.push(a, b, a + 1, b, b + 1, a + 1) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(Ix); g.computeVertexNormals(); const dk = dm({ color: 0xffffff, clearcoat: 1, clearcoatRoughness: .03, paint: true, roughness: .34, metalness: .45, side: 2 }, uB, zero) as THREE.MeshPhysicalMaterial; dk.color = this.paint.color; this.mats.push(dk); this.tilt.add(new THREE.Mesh(g, dk))
      const al = std({ color: 0xb9bcc0, metalness: 1, roughness: .22 }); this.mats.push(al); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.TorusGeometry(.13, .017, 10, 24, Math.PI), al); o.position.set(s * sx, y0 + .02, z0 + .035); this.tilt.add(o) } }
    if (p.wing === 'gt') { // großer Heckflügel auf Schwanenhälsen
      const cb = material(0x17181b, .38, 'carbon'), wl = dm({ color: 0xffffff, clearcoat: 1, paint: true, roughness: .3, metalness: .3 }, uB, zero) as THREE.MeshPhysicalMaterial; wl.color = this.paint.color; this.mats.push(cb, wl); const y = p.ht + .31, z = -q.f + .2, F = new THREE.Shape(); F.moveTo(.15, 0); F.quadraticCurveTo(.13, .035, .02, .034); F.quadraticCurveTo(-.1, .03, -.17, .062); F.quadraticCurveTo(-.09, .004, .02, -.012); F.quadraticCurveTo(.12, -.02, .15, 0); const w = p.W * .9, g = new THREE.ExtrudeGeometry(F, { depth: w, bevelEnabled: false, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(w / 2, 0, 0); const f = new THREE.Mesh(g, cb); f.position.set(0, y, z); this.tilt.add(f)
      for (const s of [-1, 1]) { const e = new THREE.Mesh(new RoundedBoxGeometry(.016, .17, .4, 2, .007), wl); e.position.set(s * w / 2, y - .015, z - .01); this.tilt.add(e); const H = new THREE.CatmullRomCurve3([new THREE.Vector3(s * p.W * .2, q.top(-q.f + .36) - .03, -q.f + .36), new THREE.Vector3(s * p.W * .2, y - .02, z + .22), new THREE.Vector3(s * p.W * .2, y + .055, z + .12), new THREE.Vector3(s * p.W * .2, y + .028, z + .02)]), h = new THREE.Mesh(new THREE.TubeGeometry(H, 16, .017, 8), bk); this.tilt.add(h) } }
    else if (p.wing === true) { const f = new THREE.Mesh(new RoundedBoxGeometry(p.W * .74, .025, .24, 2, .01), dm({ color: 0xffffff, clearcoat: 1, paint: true, roughness: .3, metalness: .3 }, uB, zero)); (f.material as THREE.MeshPhysicalMaterial).color = this.paint.color; f.position.set(0, p.ht + .2, -q.f + .24); f.rotation.x = .12; this.tilt.add(f); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.03, .2, .12), bk); o.position.set(s * p.W * .26, p.ht + .1, -q.f + .28); this.tilt.add(o) } }
    const wd = m.kw > 300 ? .29 : .23, wg = wheelOf(m.rim, p.R, wd, 0), wmat = wheelMaterial(), cm = std({ color: m.kw > 350 ? 0xb01218 : 0x3a3c3f, roughness: .4 }); this.mats.push(wmat, cm); for (const z of [q.zf, q.zb]) for (const s of [1, -1]) this.wheel(s * (p.W / 2 - wd / 2 - .015), z, p.R, () => new THREE.Mesh(wg, wmat), new THREE.Mesh(caliperGeometry(p.R, wd), cm))
  }
  private hero(d: Deform) {
    const f = deform(d), H = hero!, u = this.u, Mt = new Map<string, THREE.Material>(), z0 = new THREE.Vector3(), I = INT[this.m.interior], F = f(.9755, .3838, 1.4857), B = f(.9825, .3838, -1.314); this.zf = F[2]; this.zb = B[2]; this.R = .3838; this.eye.set(0, .5 + .42 * d.sy + d.roof * .5, .46); this.W = 2.04 * d.sx; this.L = 4.36 + d.hood + d.tail
    const col = (n: string, off: THREE.Vector3, k: string): THREE.Material => { const key = n + k; let m = Mt.get(key); if (m) return m; const D = (q: any, em = '') => dm(q, u, off, em)
      switch (n) {
        case 'paint1': m = D({ clearcoat: 1, clearcoatRoughness: .03, metalness: .45, roughness: .36, paint: true, side: 2 }); if (this.paint) (m as THREE.MeshPhysicalMaterial).color = this.paint.color; else { this.paint = m as THREE.MeshPhysicalMaterial; this.paint.color.setHex(this.color) } break
        case 'paint2': m = D({ color: d.paint2 ?? 0x101112, clearcoat: .6, roughness: .35, metalness: .3, paint: true, side: 2 }); break
        case 'glass': m = D({ color: 0x0c1012, roughness: .02, transparent: true, opacity: .34, depthWrite: false, side: 2 }); break
        case 'mirror': m = D({ color: 0xffffff, metalness: 1, roughness: .02 }); break; case 'metal': m = D({ color: 0x9a9da0, metalness: 1, roughness: .3 }); break
        case 'int1': m = D({ color: 0x1d1f22, roughness: .6, side: 2, ob: 'leder' }, FILL); break; case 'int2': m = D({ color: I.b, roughness: .7, ob: 'carbon' }, FILL); break; case 'int3': m = D({ color: new THREE.Color(d.int ?? I.a).lerp(new THREE.Color(0x1a1a1c), .55), roughness: .5, side: 2, ob: 'raute' }, FILL); break
        case 'head': m = D({ color: 0x151719, roughness: .1 }, 'vec3(.95,.97,1.)*(uLight.x*7.+.6)'); break; case 'brake': m = D({ color: 0x3a0306, roughness: .2 }, 'vec3(1.,.02,.012)*(uLight.x*1.2+uLight.y*5.+.05)'); break; case 'signal': m = D({ color: 0x3a1c05, roughness: .2 }, `vec3(1.,.36,.02)*${BL}*5.`); break
        case 'dash': m = lit(new THREE.MeshBasicMaterial({ map: this.dash.tex })); break; case 'rim1': m = std({ color: d.rim ?? 0x202224, metalness: .9, roughness: .25 }); break; case 'rim2': m = std({ color: 0xc0c3c6, metalness: 1, roughness: .12 }); break; case 'tire': m = std({ color: 0x0c0c0d, roughness: .85 }); break; case 'disc': m = std({ color: 0x55585a, metalness: 1, roughness: .35 }); break; case 'caliper': m = std({ color: d.int ?? 0xb01218, roughness: .35 }); break
        default: m = D({ color: n === 'mech' ? 0x0c0d0e : 0x101113, roughness: .65, side: 2 }, FILL)
      } Mt.set(key, m!); this.mats.push(m!); return m! }
    const geo = (h: HPart, w: boolean, off: number[]) => { const n = h.pos.length / 3, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = h.pos[i * 3] / 1e4, y = h.pos[i * 3 + 1] / 1e4, z = h.pos[i * 3 + 2] / 1e4, r = w ? [x, y, z] : f(x, y, z); P[i * 3] = r[0] - off[0]; P[i * 3 + 1] = r[1] - off[1]; P[i * 3 + 2] = r[2] - off[2] } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(h.nor, 4, true)); if (h.uv) g.setAttribute('uv', new THREE.BufferAttribute(h.uv, 2)); g.setIndex(new THREE.BufferAttribute(h.idx, 1)); return g }
    const mk = (part: string, pv: number[] | null, dir = 1) => { const G = new THREE.Group(), o = pv ? f(pv[0], pv[1], pv[2]) : [0, 0, 0], off = new THREE.Vector3(...(o as [number, number, number])); G.position.copy(off); for (const h of H.parts) if (h.part === part) { const me = new THREE.Mesh(geo(h, false, o as number[]), col(h.mat, pv ? off : z0, part)); if (h.mat === 'glass') me.renderOrder = 3; G.add(me) } void dir; this.tilt.add(G); return G }
    mk('body', null); mk('hood', null); this.doors.push({ g: mk('doorL', H.piv.BodyDoorLColor1), s: 1, sci: true }, { g: mk('doorR', H.piv.BodyDoorRColor1), s: -1, sci: true }); const sp = mk('steer', H.piv.InteriorSteeringCylinder), inner = new THREE.Group(); while (sp.children.length) inner.add(sp.children[0]); sp.add(inner); this.steer = inner; inner.userData.raw = true
    if (d.wing) { const wg = new THREE.Mesh(new RoundedBoxGeometry(1.55, .03, .28, 2, .012), col('paint2', z0, 'w')); wg.position.set(0, 1.08 * d.sy, -1.86 - d.tail); wg.rotation.x = .16; this.tilt.add(wg); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.025, .26, .16), col('black', z0, 'w')); o.position.set(s * .5, .97 * d.sy, -1.8 - d.tail); this.tilt.add(o) } }
    const wp = H.parts.filter(h => h.part === 'wheel').map(h => ({ h, g: geo(h, true, [0, 0, 0]) })); for (const [q, z] of [[F, F[2]], [B, B[2]]] as [number[], number][]) for (const s of [1, -1]) { const cal = wp.find(e => e.h.mat === 'caliper')!; this.wheel(s * q[0], z, this.R, () => { const G = new THREE.Group(); for (const e of wp) if (e.h.mat !== 'caliper') G.add(new THREE.Mesh(e.g, col(e.h.mat, z0, 'wheel'))); return G }, new THREE.Mesh(cal.g, col('caliper', z0, 'wheel'))) }
  }
  private info = 0
  /** Fahrdaten auf das Kombiinstrument zeichnen, daneben (außer im Supersportwagen) die Mittelanzeige mit Karte, Klima und Musik */
  drawDash(kmh: number, rpm: number, gear: string, fuel: number, mode = 0) {
    const g = this.dash.g, F = '"Instrument Sans Variable", Arial, sans-serif', ak = ['#d9b46a', '#e0572e', '#5fb8e8'][mode % 3], rot = rpm > this.m.redline * .9; const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#0b0f15'); bg.addColorStop(1, '#040507'); g.fillStyle = bg; g.fillRect(0, 0, 512, 256)
    const uhr = (x: number, r: number, f: number, c: string, n: number, bis: number) => { g.lineCap = 'butt'; for (let i = 0; i <= n * 2; i++) { const a = 2.3 + 4.82 * i / n / 2, h = i % 2 === 0; g.strokeStyle = i / n / 2 <= f ? '#fff' : '#66707c'; g.lineWidth = h ? 3 : 1.5; g.beginPath(); g.moveTo(x + Math.cos(a) * r, 138 + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r - (h ? 12 : 7)), 138 + Math.sin(a) * (r - (h ? 12 : 7))); g.stroke(); if (h && i % 4 === 0) { g.fillStyle = '#9aa5b1'; g.font = '600 13px ' + F; g.textAlign = 'center'; g.fillText(String(Math.round(bis * i / n / 2)), x + Math.cos(a) * (r - 25), 143 + Math.sin(a) * (r - 25)) } } g.lineWidth = 6; g.strokeStyle = '#1b222b'; g.beginPath(); g.arc(x, 138, r + 7, 2.3, 7.12); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, 138, r + 7, 2.3, 2.3 + 4.82 * Math.min(1, f)); g.stroke() }
    const vb = Math.ceil(Math.max(240, this.m.vmax) / 40) * 40; uhr(126, 98, kmh / vb, '#e9eef4', 8, vb); uhr(386, 98, rpm / this.m.redline, rot ? '#ff3020' : ak, 8, this.m.ev ? 100 : this.m.redline / 1000)
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 58px ' + F; g.fillText(String(Math.round(kmh)), 126, 156); g.font = '17px ' + F; g.fillStyle = '#8a95a2'; g.fillText('km/h', 126, 180); g.fillText(this.m.ev ? '% Leistung' : 'U/min ×1000', 386, 180); g.fillStyle = '#fff'; g.font = '700 60px ' + F; g.fillText(gear, 386, 156)
    g.fillStyle = '#1c232c'; g.fillRect(216, 222, 80, 7); g.fillStyle = fuel < .15 ? '#ff5030' : '#6fc28a'; g.fillRect(216, 222, 80 * fuel, 7); g.fillStyle = '#cdb27a'; g.font = '600 17px Georgia, serif'; g.fillText(this.m.brand, 256, 30)
    if (!this.m.hero) { // Fahrspur in der Mitte
      g.strokeStyle = '#5a6672'; g.lineWidth = 3; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(256 + q * 34, 196); g.lineTo(256 + q * 9, 92); g.stroke() } g.fillStyle = ak; g.beginPath(); g.roundRect(243, 160, 26, 32, 7); g.fill(); if (this.info-- <= 0) { this.info = 40; this.mitte(ak, F) } }
    this.dash.tex.needsUpdate = true
  }
  private mitte(ak: string, F: string) {
    const g = this.dash.g; g.save(); g.translate(512, 0); g.beginPath(); g.rect(0, 0, 512, 256); g.clip(); g.fillStyle = '#0a0e13'; g.fillRect(0, 0, 512, 256)
    // Karte
    g.save(); g.beginPath(); g.roundRect(14, 40, 300, 204, 14); g.clip(); g.fillStyle = '#1a222b'; g.fillRect(14, 40, 300, 204); g.fillStyle = '#1f3a2c'; g.beginPath(); g.ellipse(246, 78, 64, 34, .4, 0, 7); g.fill(); g.strokeStyle = '#2f5f7d'; g.lineWidth = 15; g.beginPath(); g.moveTo(10, 78); g.bezierCurveTo(90, 60, 130, 150, 330, 160); g.stroke(); g.strokeStyle = '#3d4a57'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(14 + i * 44, 40); g.lineTo(-10 + i * 48, 250); g.stroke() } for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(14, 62 + i * 44); g.lineTo(320, 48 + i * 50); g.stroke() } g.strokeStyle = ak; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(152, 244); g.lineTo(150, 176); g.lineTo(196, 170); g.lineTo(200, 96); g.lineTo(268, 90); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(151, 178); g.lineTo(163, 206); g.lineTo(151, 199); g.lineTo(139, 206); g.closePath(); g.fill(); g.restore()
    // Kopfzeile, Klima, Musik
    const h = U.uHour ? Number(U.uHour.value) : 12; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '600 19px ' + F; g.fillText(`${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`, 20, 27); g.textAlign = 'right'; g.fillStyle = '#9aa5b1'; g.font = '500 16px ' + F; g.fillText('Wien', 494, 26)
    const feld = (y: number, H: number) => { g.fillStyle = '#161d25'; g.beginPath(); g.roundRect(326, y, 172, H, 14); g.fill() }; feld(40, 96); feld(146, 98); g.textAlign = 'left'; g.fillStyle = ak; g.beginPath(); g.roundRect(340, 54, 48, 48, 8); g.fill(); g.fillStyle = '#0a0e13'; g.beginPath(); g.arc(364, 78, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '600 15px ' + F; g.fillText('Radio', 398, 74); g.fillStyle = '#9aa5b1'; g.font = '500 13px ' + F; g.fillText('Walzer Wien', 398, 94); g.fillStyle = '#2c3742'; g.fillRect(340, 116, 144, 5); g.fillStyle = '#fff'; g.fillRect(340, 116, 88, 5)
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '600 26px ' + F; g.fillText('21,5°', 372, 196); g.fillText('21,5°', 454, 196); g.strokeStyle = '#2c3742'; g.lineWidth = 2; g.beginPath(); g.moveTo(412, 166); g.lineTo(412, 226); g.stroke(); g.fillStyle = '#9aa5b1'; g.font = '500 13px ' + F; g.fillText('Klima', 372, 222); g.fillText('Klima', 454, 222); g.restore()
  }
  dents(list: number[][]) { this.u.uDent.value.forEach((v, i) => { const d = list[i]; d ? v.set(d[0], d[1], d[2], d[3]) : v.set(0, 0, 0, 0) }) }
  /** steer rad, spin rad/s·dt akkumuliert, comp Federwege */
  update(dt: number, s: { steer: number; omega: number[]; comp: number[]; light: number; brake: number; indL: boolean; indR: boolean }) {
    this.wheels.forEach((w, i) => { const sg = w.x < 0 ? -1 : 1; w.steer.position.y = w.y + s.comp[i]; w.steer.rotation.y = i < 2 ? s.steer : 0; w.spin.rotation.x = (w.spin.rotation.x + s.omega[i] * dt) % (Math.PI * 2); void sg }); if (this.steer) this.steer.rotation.z = this.steer.userData.raw ? 0 : -s.steer * 5.5 * -1; if (this.steer?.userData.raw) this.steer.rotation.y = s.steer * -3
    const bl = (performance.now() % 760) < 400 ? 1 : 0; this.u.uLight.value.set(s.light, s.brake, (s.indL ? bl : 0) + (s.indR ? bl * .5 : 0), 0); for (const b of this.beams) b.intensity = s.light * U.uNight.value * 260
    for (let i = 0; i < 2; i++) { const d = this.want[i] - this.open[i]; if (Math.abs(d) > 1e-3) { this.open[i] += Math.sign(d) * Math.min(Math.abs(d), dt * 2.1); const D = this.doors[i], e = this.open[i], q = e * e * (3 - 2 * e); if (D.sci) D.g.rotation.set(-q * .95, 0, D.s * q * .3); else D.g.rotation.y = -D.s * q * 1.12; (i ? this.u.uOpenR : this.u.uOpenL).value = e } } this.dt = dt
  }
  dispose() { this.group.removeFromParent(); for (const m of this.mats) m.dispose(); this.dash.tex.dispose() }
}
