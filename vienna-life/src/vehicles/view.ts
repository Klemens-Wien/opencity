import { CARGLSL } from './glass'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BASE } from '../core/assets'
import { NOISE, lit, std, U } from '../render/materials'
import { bodyGeometry, bodyMaterial, bodyU, caliperGeometry, DENTS, DENT_GLSL, paintKit, profile, wheelGeometry, type BodyU, type Kit } from './body'
import type { CarModel, Deform } from './data'
interface HPart { part: string; mat: string; pos: Int16Array; nor: Int8Array; uv?: Float32Array; idx: Uint16Array | Uint32Array }
let hero: { piv: Record<string, number[]>; parts: HPart[] } | null = null, heroP: Promise<void> | null = null
export function loadHero() {
  return heroP ??= (async () => {
    const b = await (await fetch(BASE + 'cars/hero.bin')).arrayBuffer(), dv = new DataView(b), n = dv.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); let o = 4 + n; const al = () => { o = (o + 3) & ~3 }
    hero = { piv: h.pivots, parts: h.parts.map((e: any) => { const pos = new Int16Array(b, o, e.v * 3); o += e.v * 6; al(); const nor = new Int8Array(b, o, e.v * 4); o += e.v * 4; let uv; if (e.uv) { uv = new Float32Array(b, o, e.v * 2); o += e.v * 8 } const idx = e.v > 65535 ? new Uint32Array(b, o, e.i) : new Uint16Array(b, o, e.i); o += idx.byteLength; al(); return { part: e.part, mat: h.mats[e.mat], pos, nor, uv, idx } }) }
  })()
}
const sat = (v: number) => Math.min(1, Math.max(0, v))
const deform = (d: Deform) => (x: number, y: number, z: number): [number, number, number] => {
  const Z = z + d.hood * sat((z - .75) / .3) - d.tail * sat((-z - .5) / .38); let X = x * d.sx, Y = y; if (Math.abs(x) > .6) X += Math.sign(x) * d.hip * Math.exp(-(((z + 1.314) / .55) ** 2)) * sat((Math.abs(x) - .6) / .3)
  if (y > .5) Y = .5 + (y - .5) * d.sy; Y += d.roof * sat((y - .78) / .3) - d.wedge * sat((z - .9) / 1.4) * sat((y - .32) / .25); return [X, Y, Z]
}
const kits = new Map<string, Kit>(), geos = new Map<string, THREE.BufferGeometry>()
export const kitOf = (m: CarModel, S = 1024, deco: any = null) => { const k = m.id + S; let v = kits.get(k); if (!v) kits.set(k, v = paintKit(m, S, deco)); return v }
export const geoOf = (m: CarModel, lod: number) => { const k = m.id + lod; let g = geos.get(k); if (!g) geos.set(k, g = bodyGeometry(m.body, lod)); return g }
export const wheelOf = (d: number, R: number, w: number, lod: number) => { const k = 'w' + d + '_' + R.toFixed(2) + w + lod; let g = geos.get(k); if (!g) geos.set(k, g = wheelGeometry(d, R, w, lod)); return g }
const INT = [{ a: 0x24262a, b: 0x3a3d42, w: 0x18191b, st: 0x55585c }, { a: 0xb9a383, b: 0x2a211c, w: 0x4a2c18, st: 0x8a7350 }, { a: 0x141517, b: 0x1b1c1f, w: 0x2a2c2f, st: 0xa01218 }, { a: 0x7a4322, b: 0x1d1512, w: 0x5a3520, st: 0xc9a06a }]
/** Material mit Verformung für Hero-Modell und Anbauteile */
const HWS = new THREE.Vector4(1.02, .80, .1, 1.05)
/** Streulicht im Fahrgastraum: Scheiben lassen Himmelslicht herein, das die Schattenkarte nicht kennt */
const FILL = 'diffuseColor.rgb*uAmb*.42'
const inner = (p: THREE.MeshStandardMaterialParameters) => lit(new THREE.MeshStandardMaterial(p), s => { Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmb;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=${FILL};`) }, 'inner')
function dm(p: THREE.MeshPhysicalMaterialParameters & { paint?: boolean }, u: BodyU, off: THREE.Vector3, em = '') {
  const paint = p.paint, gl = !!p.transparent; if (gl) p.premultipliedAlpha = true; delete p.paint; const m = new THREE.MeshPhysicalMaterial(p)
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
  }, 'dm' + (paint ? 'p' : '') + (gl ? 'g' : '') + em.length + em.slice(0, 12))
}
const BL = '(vPo.x>0.?floor(uLight.z):fract(uLight.z)*2.)'
export interface Dash { canvas: HTMLCanvasElement; tex: THREE.CanvasTexture; g: CanvasRenderingContext2D }
/** Vollständig ausmodelliertes Fahrzeug (Spieler, Händler, Garage) */
export class CarView {
  group = new THREE.Group(); tilt = new THREE.Group(); u: BodyU = bodyU(); wheels: { steer: THREE.Group; spin: THREE.Object3D; x: number; z: number; y: number }[] = []; R: number; doors: { g: THREE.Group; s: number; sci: boolean }[] = []; steer: THREE.Object3D | null = null; eye = new THREE.Vector3(); paint: THREE.MeshPhysicalMaterial; dash: Dash; zf = 0; zb = 0; L: number; W: number; H: number; mats: THREE.Material[] = []; open = [0, 0]; want = [0, 0]; spin = 0; beams: THREE.SpotLight[] = []; private dt = 0
  constructor(public m: CarModel, public color: number, beams = false) {
    const p = m.body; this.L = p.L; this.W = p.W; this.H = p.H; this.R = p.R; this.group.add(this.tilt); const c = document.createElement('canvas'); c.width = 512; c.height = 256; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = !m.hero; this.dash = { canvas: c, tex, g: c.getContext('2d')! }
    this.paint = null as any; if (m.hero && hero) this.hero(m.hero); else this.param(); this.drawDash(0, 0, 'P', 0, 0); this.group.traverse(o => { if ((o as THREE.Mesh).isMesh) { const M = (o as THREE.Mesh).material as THREE.Material; o.castShadow = !M.transparent; o.receiveShadow = true } })
    if (beams) for (const s of [-1, 1]) { const l = new THREE.SpotLight(0xfff0d8, 0, 60, .5, .7, 1.5); l.position.set(s * p.W * .34, .66, this.L / 2 - .1); l.target.position.set(s * p.W * .4, -.9, this.L / 2 + 14); this.tilt.add(l, l.target); this.beams.push(l) }
  }
  setPaint(c: number) { this.color = c; this.paint.color.setHex(c) }
  private wheel(x: number, z: number, R: number, mk: () => THREE.Object3D, cal: THREE.Object3D | null) { const st = new THREE.Group(), sp = mk(), y = R; st.position.set(x, y, z); if (x < 0) { st.scale.x = -1 } st.add(sp); if (cal) st.add(cal); this.group.add(st); this.wheels.push({ steer: st, spin: sp, x, z, y }) }
  private param() {
    const m = this.m, p = m.body, q = profile(p), k = kitOf(m), g = geoOf(m, 0), I = INT[m.interior]; this.zf = q.zf; this.zb = q.zb; this.u.uInt.value.setHex(m.interior === 1 || m.interior === 3 ? 0x8d8270 : 0x33353a)
    const uB = this.u, uL = { ...uB, uPart: { value: 1 } }, uR = { ...uB, uPart: { value: 2 } }, M = [uB, uL, uR].map(u => bodyMaterial(k, 'hero', u) as THREE.MeshPhysicalMaterial), G = [uB, uL, uR].map(u => bodyMaterial(k, 'glas', u)); this.paint = M[0]; this.paint.color.setHex(this.color); M[1].color = M[2].color = this.paint.color; this.mats.push(...M, ...G)
    this.tilt.add(new THREE.Mesh(g, M[0]), new THREE.Mesh(g, G[0])); const zero = new THREE.Vector3(), bk = inner({ color: 0x15171a, roughness: .8 }), a = inner({ color: I.a, roughness: .55 }), b = inner({ color: I.b, roughness: .7 }), w = inner({ color: I.w, roughness: m.interior === 1 || m.interior === 3 ? .22 : .5 }), al = std({ color: 0xa8abae, roughness: .3, metalness: 1 }); this.mats.push(bk, a, b, w, al)
    for (const s of [1, -1]) {
      const d = new THREE.Group(), hx = s * q.w(k.door.y) * .93; d.position.set(hx, 0, k.door.y); const me = new THREE.Group(); me.position.set(-hx, 0, -k.door.y); d.add(me); const i = s > 0 ? 1 : 2; me.add(new THREE.Mesh(g, M[i]), new THREE.Mesh(g, G[i])); const dl = k.door.y - k.door.x, by = q.belt(k.door.y - .3)
      const card = new THREE.Mesh(new RoundedBoxGeometry(.05, by - k.door.z - .1, dl - .1, 2, .02), b); card.position.set(s * (p.W / 2 - .1), (by + k.door.z) / 2, (k.door.x + k.door.y) / 2); const arm = new THREE.Mesh(new RoundedBoxGeometry(.09, .05, dl * .55, 2, .02), a); arm.position.set(s * (p.W / 2 - .15), by - .26, k.door.x + dl * .42); me.add(card, arm)
      const mir = new THREE.Mesh(new RoundedBoxGeometry(.2, .13, .1, 3, .045), dm({ color: 0xffffff, clearcoat: 1, roughness: .3, metalness: .3, paint: true }, uB, zero)); (mir.material as THREE.MeshPhysicalMaterial).color = this.paint.color; const mz = p.zc - (p.zc - p.zr0) * .34; mir.position.set(s * (q.w(mz) + .1), by + .1, mz); const gl = new THREE.Mesh(new THREE.PlaneGeometry(.165, .1), std({ color: 0x6e757b, metalness: 1, roughness: .04 })); gl.rotation.y = Math.PI; gl.position.set(mir.position.x, mir.position.y, mz - .052); const st = new THREE.Mesh(new THREE.BoxGeometry(.1, .025, .05), bk); st.position.set(s * (q.w(mz) + .0), by + .05, mz); me.add(mir, gl, st); this.mats.push(mir.material as THREE.Material, gl.material as THREE.Material); this.tilt.add(d); this.doors.push({ g: d, s, sci: false })
    }
    this.interior(p, q, a, b, w, bk, al, m.cls === 'Transporter' ? 1 : p.doors === 2 ? 1 : 2)
    // Radkästen, Unterboden
    const well = new THREE.CylinderGeometry(p.R * 1.15, p.R * 1.15, .3, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), wm = std({ color: 0x060607, roughness: 1, side: THREE.DoubleSide }); this.mats.push(wm); for (const z of [q.zf, q.zb]) for (const s of [-1, 1]) { const o = new THREE.Mesh(well, wm); o.rotation.x = -Math.PI / 2 * 0; o.position.set(s * (p.W / 2 - .22), p.R, z); this.tilt.add(o); const c = new THREE.Mesh(new THREE.CircleGeometry(p.R * 1.15, 20, 0, Math.PI), wm); c.rotation.y = Math.PI / 2; c.position.set(s * (p.W / 2 - .37), p.R, z); this.tilt.add(c) }
    if (p.wing) { const f = new THREE.Mesh(new RoundedBoxGeometry(p.W * .74, .025, .24, 2, .01), dm({ color: 0xffffff, clearcoat: 1, paint: true, roughness: .3, metalness: .3 }, uB, zero)); (f.material as THREE.MeshPhysicalMaterial).color = this.paint.color; f.position.set(0, p.ht + .2, -q.f + .24); f.rotation.x = .12; this.tilt.add(f); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.03, .2, .12), bk); o.position.set(s * p.W * .26, p.ht + .1, -q.f + .28); this.tilt.add(o) } }
    const wd = m.kw > 300 ? .29 : .23, wg = wheelOf(m.rim, p.R, wd, 0), wmat = std({ vertexColors: true, roughness: .38, metalness: .5 }), cm = std({ color: m.kw > 350 ? 0xb01218 : 0x3a3c3f, roughness: .4 }); this.mats.push(wmat, cm); for (const z of [q.zf, q.zb]) for (const s of [1, -1]) this.wheel(s * (p.W / 2 - wd / 2 - .015), z, p.R, () => new THREE.Mesh(wg, wmat), new THREE.Mesh(caliperGeometry(p.R, wd), cm))
  }
  private interior(p: CarModel['body'], q: ReturnType<typeof profile>, a: THREE.Material, b: THREE.Material, w: THREE.Material, bk: THREE.Material, al: THREE.Material, rows: number) {
    const G: Map<THREE.Material, THREE.BufferGeometry[]> = new Map(), put = (m: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(1, 1, 1))); let l = G.get(m); if (!l) G.set(m, l = []); l.push(g) }, rb = (x: number, y: number, z: number, r = .03) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.1, y / 2.1, z / 2.1))
    const fl = p.gc + .1, belt = p.b0, sx = p.W * .205, seatY = Math.min(fl + .2, p.H - 1.02), zs = p.zc - (p.zc - p.zr0) * .5 - .62 - (p.box && p.doors === 2 ? -.28 : 0); put(bk, new THREE.BoxGeometry(p.W * .8, .04, 2.6), 0, fl, p.zc - 1.25); this.eye.set(sx, Math.min(p.H - .17, seatY + .74), zs - .02)
    const seat = (x: number, z: number, wd: number) => { put(a, rb(wd, .14, .52, .05), x, seatY + .02, z, -.12); for (const s of [-1, 1]) put(b, rb(.08, .17, .5, .04), x + s * wd * .46, seatY + .05, z, -.12); put(a, rb(wd * .92, .62, .13, .06), x, seatY + .36, z - .3, -.24); for (const s of [-1, 1]) put(b, rb(.09, .5, .16, .04), x + s * wd * .45, seatY + .33, z - .27, -.24); put(b, rb(.26, .18, .09, .04), x, seatY + .77, z - .4, -.2) }
    for (const s of [-1, 1]) seat(s * sx, zs, .5); if (rows === 2) { const z = zs - (q.zf - q.zb) * .315; for (const s of [-1, 1]) seat(s * sx * .98, z, .56) } else put(b, rb(p.W * .72, .5, .1), 0, seatY + .3, zs - .62)
    const zd = p.zc - .2; put(b, rb(p.W * .78, .2, .46, .07), 0, belt - .11, zd - .06); put(w, rb(p.W * .74, .05, .05, .02), 0, belt - .15, zd - .3); put(b, rb(p.W * .74, .3, .3, .06), 0, belt - .33, zd); put(b, rb(.24, .34, 1.0, .05), 0, fl + .2, zs + .25); put(w, rb(.17, .02, .7, .01), 0, fl + .38, zs + .25); put(al, new THREE.CylinderGeometry(.022, .026, .08, 12), 0, fl + .43, zs + .35)
    put(bk, rb(.36, .19, .02, .01), 0, belt + .01, zd - .27, -.15); put(bk, rb(.36, .15, .06, .03), sx, belt + .0, zd - .22, -.2); for (let i = 0; i < 2; i++) put(bk, new THREE.BoxGeometry(.09, .13, .02), sx - .12 + i * .2, fl + .12, zd + .1, -.4)
    for (const [m, l] of G) { const o = new THREE.Mesh(mergeGeometries(l)!, m); this.tilt.add(o) }
    const sm = lit(new THREE.MeshBasicMaterial({ map: this.dash.tex, toneMapped: true })); this.mats.push(sm); const scr = new THREE.Mesh(new THREE.PlaneGeometry(.33, .13), sm); scr.rotation.set(.2, Math.PI, 0, 'YXZ'); scr.position.set(sx, belt + .005, zd - .256); const mid = new THREE.Mesh(new THREE.PlaneGeometry(.33, .165), sm); mid.rotation.set(.15, Math.PI, 0, 'YXZ'); mid.position.set(0, belt + .012, zd - .286); this.tilt.add(scr, mid)
    const sw = new THREE.Group(), sp = new THREE.Group(); sp.position.set(sx, belt - .09, zd - .42); sp.rotation.x = .38; sp.add(sw); const rim = new THREE.TorusGeometry(.18, .017, 10, 36), hub = rb(.13, .1, .04, .02), bar = rb(.33, .035, .02, .01), bar2 = rb(.035, .16, .02, .01).translate(0, -.085, 0); sw.add(new THREE.Mesh(rim, b), new THREE.Mesh(hub, bk), new THREE.Mesh(bar, al), new THREE.Mesh(bar2, al)); this.tilt.add(sp); this.steer = sw
  }
  private hero(d: Deform) {
    const f = deform(d), H = hero!, u = this.u, Mt = new Map<string, THREE.Material>(), z0 = new THREE.Vector3(), I = INT[this.m.interior], F = f(.9755, .3838, 1.4857), B = f(.9825, .3838, -1.314); this.zf = F[2]; this.zb = B[2]; this.R = .3838; this.eye.set(0, .5 + .42 * d.sy + d.roof * .5, .46); this.W = 2.04 * d.sx; this.L = 4.36 + d.hood + d.tail
    const col = (n: string, off: THREE.Vector3, k: string): THREE.Material => { const key = n + k; let m = Mt.get(key); if (m) return m; const D = (q: any, em = '') => dm(q, u, off, em)
      switch (n) {
        case 'paint1': m = D({ clearcoat: 1, clearcoatRoughness: .03, metalness: .45, roughness: .36, paint: true, side: 2 }); if (this.paint) (m as THREE.MeshPhysicalMaterial).color = this.paint.color; else { this.paint = m as THREE.MeshPhysicalMaterial; this.paint.color.setHex(this.color) } break
        case 'paint2': m = D({ color: d.paint2 ?? 0x101112, clearcoat: .6, roughness: .35, metalness: .3, paint: true, side: 2 }); break
        case 'glass': m = D({ color: 0x0c1012, roughness: .02, transparent: true, opacity: .34, depthWrite: false, side: 2 }); break
        case 'mirror': m = D({ color: 0xffffff, metalness: 1, roughness: .02 }); break; case 'metal': m = D({ color: 0x9a9da0, metalness: 1, roughness: .3 }); break
        case 'int1': m = D({ color: 0x1d1f22, roughness: .6, side: 2 }, FILL); break; case 'int2': m = D({ color: I.b, roughness: .7 }, FILL); break; case 'int3': m = D({ color: d.int ?? I.a, roughness: .5, side: 2 }, FILL); break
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
  /** Fahrdaten auf das Kombiinstrument zeichnen */
  drawDash(kmh: number, rpm: number, gear: string, fuel: number, mode = 0) {
    const g = this.dash.g; g.fillStyle = '#05070a'; g.fillRect(0, 0, 512, 256); const arc = (x: number, r: number, f: number, c: string) => { g.lineWidth = 13; g.strokeStyle = '#1c232c'; g.beginPath(); g.arc(x, 138, r, 2.3, 7.12); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, 138, r, 2.3, 2.3 + 4.82 * Math.min(1, f)); g.stroke() }
    arc(128, 92, kmh / Math.max(240, this.m.vmax), '#e9eef4'); arc(384, 92, rpm / this.m.redline, rpm > this.m.redline * .9 ? '#ff3020' : ['#d9b46a', '#e0572e', '#5fb8e8'][mode % 3]); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 62px Arial'; g.fillText(String(Math.round(kmh)), 128, 158); g.font = '20px Arial'; g.fillStyle = '#8a95a2'; g.fillText('km/h', 128, 190); g.fillText(this.m.ev ? '% Leistung' : 'U/min ×1000', 384, 190); g.fillStyle = '#fff'; g.font = '600 66px Arial'; g.fillText(gear, 384, 158); g.fillStyle = '#1c232c'; g.fillRect(216, 214, 80, 8); g.fillStyle = fuel < .15 ? '#ff5030' : '#6fc28a'; g.fillRect(216, 214, 80 * fuel, 8); g.fillStyle = '#cdb27a'; g.font = '18px Georgia'; g.fillText(this.m.brand, 256, 40); this.dash.tex.needsUpdate = true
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
