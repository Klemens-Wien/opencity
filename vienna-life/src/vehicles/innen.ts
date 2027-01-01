import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { lit, std, U } from '../render/materials'
import { profile, section, skinX, tuerNaht } from './body'
import type { CarModel } from './data'
/** Innenausstattung: Armaturenbrett, Lenkrad, Sitze, Türverkleidungen, Dachkonsole und die Lounge der Stretchlimousine.
 *  Alle Teile eines Materials landen in einer Geometrie. Leder, Steppung, Holz und Carbon entstehen im Shader aus der Lage im Wagen. */
type V3 = THREE.Vector3; const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), PI = Math.PI
export const INT = [
  { a: 0x2b2e33, b: 0x1d1f23, w: 0x3b4046, st: 0x6f7780, amb: 0xbfd4ff, art: 'stoff', zier: 'glatt', him: 0x8f9296 }, { a: 0xb9a383, b: 0x2a211c, w: 0x44291a, st: 0xe8dcc4, amb: 0xffc27a, art: 'raute', zier: 'holz', him: 0xb8ac98 }, { a: 0x1a1b1e, b: 0x141517, w: 0x2a2c2f, st: 0xc01a22, amb: 0xff3a24, art: 'pfeife', zier: 'carbon', him: 0x2a2b2e }, { a: 0x6b4029, b: 0x1d1512, w: 0x4a2c1a, st: 0xe0bb80, amb: 0xffb45e, art: 'raute', zier: 'holz', him: 0xa89880 }, { a: 0xe6dccb, b: 0x231a16, w: 0x3a2015, st: 0xc9a25a, amb: 0xffc98a, art: 'raute', zier: 'holz', him: 0x14151f },
  { a: 0x274a86, b: 0x12151c, w: 0x2a2c2f, st: 0xdfe6ee, amb: 0x9fc4ff, art: 'raute', zier: 'carbon', him: 0x1a2336 }, { a: 0x9a5a30, b: 0x19130f, w: 0x2a1a10, st: 0xf0d8b0, amb: 0xffc890, art: 'raute', zier: 'carbon', him: 0x2a1d14 }
] as const
/** Streulicht im Fahrgastraum: Scheiben lassen Himmelslicht herein, das die Schattenkarte nicht kennt */
export const FILL = 'diffuseColor.rgb*uAmb*.42'
export type Oberfl = 'glatt' | 'leder' | 'raute' | 'pfeife' | 'stoff' | 'holz' | 'carbon' | 'teppich'
export const NARBE = `float iH(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float iN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(iH(i),iH(i+vec3(1,0,0)),f.x),mix(iH(i+vec3(0,1,0)),iH(i+vec3(1,1,0)),f.x),f.y),mix(mix(iH(i+vec3(0,0,1)),iH(i+vec3(1,0,1)),f.x),mix(iH(i+vec3(0,1,1)),iH(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec2 iK(vec3 P){ vec3 n=abs(cross(dFdx(P),dFdy(P))); return n.x>max(n.y,n.z)*1.2?vec2(P.z,P.y):vec2(P.x,P.y-P.z); }
vec3 iB(vec3 n,vec3 v,float h){ vec3 a=dFdx(v),b=dFdy(v),r=cross(b,n),q=cross(n,a); float d=dot(a,r); return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*q)); }`
/** Höhe h und Farbfaktor f einer Oberfläche an der Stelle P */
export const FL: Record<Oberfl, string> = {
  glatt: '', leder: 'float w=length(fwidth(P)),k=clamp(1.-w*170.,0.,1.),n=iN(P*430.); f=1.-.16*k*n; h=n*.0004*k;',
  raute: 'float w=length(fwidth(P)),k=clamp(1.-w*34.,0.,1.); vec2 u=iK(P)*10.5; float s=min(.5-abs(fract(u.x+u.y)-.5),.5-abs(fract(u.x-u.y)-.5)),p=smoothstep(0.,.36,s); f=mix(.9,.56+.46*p,k)*(1.-.12*iN(P*430.)*clamp(1.-w*170.,0.,1.)); h=p*.012*k;',
  pfeife: 'float w=length(fwidth(P)),k=clamp(1.-w*46.,0.,1.),s=.5-abs(fract(iK(P).y*17.)-.5),p=smoothstep(0.,.3,s); f=mix(.9,.5+.52*p,k); h=p*.008*k;',
  stoff: 'float w=length(fwidth(P)),k=clamp(1.-w*150.,0.,1.); vec2 u=vec2(P.x,P.y-P.z)*620.; f=1.-.34*k*(.5+.5*sin(u.x)*sin(u.y))+.1*(iN(P*70.)-.5); h=k*.0005*sin(u.x)*sin(u.y);',
  holz: 'float n=iN(vec3(P.x*3.2,P.y*46.,P.z*11.)),q=iN(vec3(P.x*9.,P.y*190.,P.z*60.)); f=.52+.66*n+.22*(q-.5); f*=.9+.2*iN(P*vec3(2.,9.,4.));',
  carbon: 'float w=length(fwidth(P)),k=clamp(1.-w*70.,0.,1.); vec2 u=vec2(P.x+P.z*.7,P.y-P.z)*210.,i=floor(u); float t=mod(i.x+i.y*1.,4.),s=t<2.?fract(u.y):fract(u.x); f=mix(.9,(t<2.?1.35:.55)*(.75+.5*s),k);',
  teppich: 'float w=length(fwidth(P)),k=clamp(1.-w*120.,0.,1.); f=.86+.28*k*(iN(P*260.)-.3); h=k*iN(P*260.)*.002;'
}
export const material = (c: number, r: number, art: Oberfl = 'glatt', o: THREE.MeshStandardMaterialParameters = {}) => lit(new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o }), s => {
  Object.assign(s.uniforms, U); const e = FL[art]; if (e) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIp=position;')
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uAmb;${e ? 'varying vec3 vIp; float iHo;' + NARBE : ''}`).replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=${FILL};`)
  if (e) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 P=vIp; float f=1.,h=0.; ${e} diffuseColor.rgb*=f; iHo=h; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=iB(normal,-vViewPosition,iHo);')
}, 'innen' + art)
const leuchte = (c: number, tag: number, nacht: number) => { const m = std({ color: 0x050505, emissive: c, emissiveIntensity: tag, roughness: .4 }); m.onBeforeRender = () => { m.emissiveIntensity = tag + (nacht - tag) * U.uNight.value }; return m }
/** Sammelt Teile je Material */
class Bau {
  G = new Map<THREE.Material, THREE.BufferGeometry[]>(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler()
  put(m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(this.m.compose(V(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), V(1, 1, 1))); let l = this.G.get(m); if (!l) this.G.set(m, l = []); l.push(g); return this }
  /** Gerundeter Quader */
  b(m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = .03, rx = 0, ry = 0, rz = 0) { const k = Math.min(w, h, d), n = r > .02 && k > .05 ? 2 : 1; return this.put(m, k < .014 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, n, Math.min(r, k / 2.1)), x, y, z, rx, ry, rz) }
  /** Zylinder, Achse entlang y */
  c(m: THREE.Material, r: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, r1 = r, n = 18) { return this.put(m, new THREE.CylinderGeometry(r1, r, h, n), x, y, z, rx, ry, rz) }
  t(m: THREE.Material, R: number, r: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, a = PI * 2, n = 24) { return this.put(m, new THREE.TorusGeometry(R, r, 7, n, a), x, y, z, rx, ry, rz) }
  /** Leiste zwischen zwei Punkten */
  s(m: THREE.Material, A: V3, B: V3, w: number, t: number) { const d = B.clone().sub(A), g = new THREE.BoxGeometry(t, d.length(), w); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const c = A.clone().add(B).multiplyScalar(.5); return this.put(m, g, c.x, c.y, c.z) }
  /** Naht aus kurzen Stichen */
  naht(m: THREE.Material, A: V3, B: V3) { const n = Math.max(2, Math.round(A.distanceTo(B) / .013)), d = B.clone().sub(A), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.clone().normalize()); for (let i = 0; i < n; i++) { const c = A.clone().addScaledVector(d, (i + .5) / n); this.put(m, new THREE.BoxGeometry(.0075, .0018, .0018).applyQuaternion(q), c.x, c.y, c.z) } return this }
  /** Fläche aus Reihen von Punkten */
  loft(m: THREE.Material, R: V3[][]) { const P: number[] = [], I: number[] = [], n = R[0].length; for (const r of R) for (const p of r) P.push(p.x, p.y, p.z); for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j; I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.put(m, g) }
  dreh(m: THREE.Material, P: [number, number][], x: number, y: number, z: number, n = 18) { return this.put(m, new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[0], p[1])), n), x, y, z) }
  fertig(ziel: THREE.Object3D) { for (const [m, l] of this.G) { const o = new THREE.Mesh(mergeGeometries(l)!, m); if (m.transparent) o.renderOrder = 2; ziel.add(o) } this.G.clear() }
}
export interface Innen { steer: THREE.Object3D; fond: V3[]; mats: THREE.Material[] }
/** tuer: Gruppe der Vordertür je Seite, in Wagenkoordinaten */
export function baueInnen(o: { tilt: THREE.Object3D; m: CarModel; q: ReturnType<typeof profile>; tex: THREE.Texture; eye: V3; tueren: { s: number; g: THREE.Object3D; z0: number; z1: number; y0: number }[]; rows: number }): Innen {
  const { m, q, tilt, rows } = o, p = m.body, I = INT[m.interior], B = new Bau(), W = p.W, lux = I.zier === 'holz', sport = I.zier === 'carbon', lounge = !!p.mitte
  const gl = lux ? .16 : .38, bk = material(0x15171a, .55), a = material(I.a, .52, I.art === 'stoff' ? 'stoff' : 'leder'), aq = material(I.a, .5, I.art), b = material(I.b, .66, 'leder'), w = material(I.w, gl, I.zier, { envMapIntensity: 1.2 }), al = std({ color: 0xb4b7ba, roughness: .24, metalness: 1 }), st = material(I.st, .7), tep = material(lounge ? 0xcbbca4 : lux ? 0x4a4038 : 0x1b1c1f, 1, 'teppich'), him = material(I.him, .95, 'stoff'), amb = leuchte(I.amb, .35, lounge ? 2.2 : 1.5), led = leuchte(0xdfe8f2, .9, .9), spg = std({ color: 0xdfe3e6, metalness: 1, roughness: .03 }), gurt = material(0x18191b, .8)
  const mats: THREE.Material[] = [bk, a, aq, b, w, al, st, tep, him, amb, led, spg, gurt]
  const wandM = std({ color: 0x08090a, roughness: .95, side: THREE.DoubleSide }); mats.push(wandM)
  const fl = p.gc + .1, belt = p.doors === 2 && !p.box ? Math.min(p.b0, q.belt(p.zc) - .035) : p.b0, sx = W * .205, seatY = Math.max(fl + .05, Math.min(fl + .2, p.H - 1.02)), zs = p.zc - (p.zc - p.zr0) * .5 - .62 - (p.box && p.doors === 2 ? -.28 : 0), zd = p.zc - .2, hw = W * .5 - .125; o.eye.set(sx, Math.min(p.H - .17, seatY + .74), zs - .02)
  const zB = tuerNaht(p, q)[0], hinten = q.zb + .15
  B.b(tep, W * .8, .04, zd + .3 - Math.min(zs - .6, rows === 2 ? hinten : zs - .6), 0, fl, (zd + .3 + Math.min(zs - .6, rows === 2 ? hinten : zs - .6)) / 2, .01)
  // --- Sitz: Kissen, Wangen, Steppung, Kopfstütze, Rückseite ---
  const sitz = (x: number, z: number, wd: number, vorn: boolean, breit = 1) => {
    const R = -.24, co = Math.cos(R), si = Math.sin(R), L = (u: number, v: number): [number, number] => [seatY + .06 + v * co - u * si, z - .235 + v * si + u * co] // v entlang der Lehne, u nach vorn
    B.b(bk, wd * .84, .1, .46, x, seatY - .09, z, .02); B.b(a, wd, .13, .54 * breit, x, seatY + .01, z, .05, -.12); B.b(aq, wd * .6, .05, .47 * breit, x, seatY + .062, z + .015, .02, -.12)
    for (const s of [-1, 1]) { B.b(b, .1, .13, .5 * breit, x + s * wd * .43, seatY + .055, z + .005, .05, -.12, 0, s * -.24); const [y1, z1] = L(.035, .3); B.b(b, .1, .5, .14, x + s * wd * .425, y1, z1, .05, R, s * -.42); const [y2, z2] = L(.02, .52); B.b(a, .15, .12, .11, x + s * wd * .3, y2, z2, .05, R, s * -.15) }
    { const [y1, z1] = L(-.05, .3), [y2, z2] = L(0, .3), [y3, z3] = L(.036, .3); B.b(b, wd * .92, .64, .07, x, y1, z1, .035, R).b(a, wd * .86, .6, .09, x, y2, z2, .045, R).b(aq, wd * .54, .5, .05, x, y3, z3, .02, R) }
    for (const s of [-1, 1]) { const [y1, z1] = L(.066, .08), [y2, z2] = L(.066, .52); B.naht(st, V(x + s * wd * .275, y1, z1), V(x + s * wd * .275, y2, z2)); const [y3, z3] = L(-.01, .62); B.c(al, .006, .1, x + s * .06, y3, z3, R) }
    { const [y1, z1] = L(-.01, .705), [y2, z2] = L(.03, .705); B.b(b, .27, .17, .07, x, y1, z1, .035, R).b(a, .24, .145, .045, x, y2, z2, .022, R) }
    if (vorn) { // Rückseite mit Holz oder Carbon, Netz und Bildschirm
      const [y1, z1] = L(-.088, .3); B.b(w, wd * .66, .42, .012, x, y1, z1, .006, R); const [y2, z2] = L(-.1, .16); B.b(b, wd * .56, .17, .02, x, y2, z2, .01, R); const [y3, z3] = L(-.112, .235); B.b(al, wd * .56, .008, .006, x, y3, z3, .002, R); if (lux) { const [y4, z4] = L(-.098, .44); B.b(bk, .27, .17, .018, x, y4, z4, .008, R); schirm(.5, 1, .25, .125, x, y4 + .004, z4 - .0105, R, PI) }
      B.b(gurt, .03, .16, .03, x - Math.sign(x) * wd * .53, seatY + .05, z - .16, .01, .2).b(led, .012, .004, .02, x - Math.sign(x) * wd * .53, seatY + .132, z - .145, .001) }
  }
  const schirm = (u0: number, u1: number, wd: number, h: number, x: number, y: number, z: number, rx: number, ry = PI) => { const g = new THREE.PlaneGeometry(wd, h), uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0)); const k = new THREE.Mesh(g, sm); k.rotation.set(rx, ry, 0, 'YXZ'); k.position.set(x, y, z); tilt.add(k) }, sm = lit(new THREE.MeshBasicMaterial({ map: o.tex, toneMapped: true })); mats.push(sm)
  for (const s of [-1, 1]) sitz(s * sx, zs, .5, true)
  // --- Armaturenbrett: gewölbte Haube, Zierband, Kniepolster ---
  const bogen = (x: number) => -.1 * Math.abs(x / hw) ** 3, band = (P: [number, number][], n: number) => { const c = new THREE.CatmullRomCurve3(P.map(k => V(0, k[1], k[0])), false, 'catmullrom', .35).getPoints(n), R: V3[][] = []; for (let i = 0; i <= 22; i++) { const x = hw - i / 22 * hw * 2; R.push(c.map(k => { const z = zd + k.z + bogen(x), m = Math.max(.3, skinX(p, q, z, belt + k.y) - .03); return V(Math.max(-m, Math.min(m, x)), belt + k.y, z) })) } return R }
  B.loft(b, band([[.24, -.06], [.05, -.012], [-.12, .004], [-.2, -.004], [-.228, -.03], [-.215, -.058], [-.19, -.066]], 26)); B.loft(w, band([[-.19, -.066], [-.198, -.07], [-.2, -.1], [-.198, -.128], [-.19, -.132]], 10)); B.loft(lux ? a : b, band([[-.19, -.132], [-.212, -.142], [-.214, -.165], [-.18, -.23], [-.1, -.35], [.1, -.4]], 20))
  { const R = 22; for (let i = 0; i < R; i++) { const x0 = hw - i / R * hw * 2, x1 = hw - (i + 1) / R * hw * 2; B.s(al, V(x0, belt - .067, zd - .203 + bogen(x0)), V(x1, belt - .067, zd - .203 + bogen(x1)), .004, .004); B.s(amb, V(x0, belt - .134, zd - .205 + bogen(x0)), V(x1, belt - .134, zd - .205 + bogen(x1)), .006, .006); if (i % 2 === 0 || lux) B.naht(st, V(x0, belt + .001, zd - .185 + bogen(x0)), V((x0 + x1) / 2, belt + .001, zd - .185 + bogen((x0 + x1) / 2))) } }
  // Spritzwand: schließt den Vorderwagen zum Innenraum hin ab
  if (p.kot) { const z = p.zc + .02, Q = section(p, q, z).slice(1).map(([x, y]) => [Math.max(0, x - .005), y - .005] as [number, number]), F = new THREE.Shape(); Q.forEach(([x, y], i) => i ? F.lineTo(x, y) : F.moveTo(x, y)); for (const [x, y] of [...Q].reverse().slice(1)) F.lineTo(-x, y); const g = new THREE.Mesh(new THREE.ShapeGeometry(F), wandM); g.position.z = z; tilt.add(g) }
  // Lüftungsdüsen
  const duese = (x: number) => { const z = zd - .206 + bogen(x), y = belt - .099, ry = Math.sign(x) * (Math.abs(x) > .3 ? .3 : 0) * -1; if (sport || lounge) { B.t(al, .032, .005, x, y, z - .012, 0, ry).c(bk, .031, .02, x, y, z - .002, PI / 2, ry).c(al, .008, .02, x, y, z - .01, PI / 2, ry); for (let i = 0; i < 4; i++) B.b(al, .056, .003, .006, x, y, z - .014, .001, 0, ry, i * PI / 4) } else { B.b(al, .16, .05, .012, x, y, z - .004, .006, 0, ry).b(bk, .15, .04, .016, x, y, z - .006, .004, 0, ry); for (let i = -1; i <= 1; i++) B.b(b, .146, .0035, .02, x, y + i * .012, z - .012, .001, .35, ry); B.b(al, .012, .014, .012, x, y, z - .022, .003, 0, ry) } }
  for (const x of [-hw * .86, hw * .86]) duese(x); for (const x of sport || lounge ? [-.085, 0, .085] : [-.088, .088]) duese(x)
  // Anzeigen: durchgehendes Glas oder Instrumentenhaube mit Tablet
  if (m.interior === 0) { B.b(b, .34, .035, .13, sx, belt + .1, zd - .16, .017, .1); for (const s of [-1, 1]) B.b(b, .025, .13, .12, sx + s * .165, belt + .045, zd - .155, .012); B.b(bk, .32, .13, .02, sx, belt + .04, zd - .175, .008, .2); schirm(0, .5, .3, .118, sx, belt + .043, zd - .1885, .2); B.b(bk, .27, .165, .016, 0, belt + .055, zd - .232, .007, .14).b(al, .275, .17, .01, 0, belt + .055, zd - .228, .005, .14); schirm(.5, 1, .252, .146, 0, belt + .057, zd - .2415, .14) }
  else { const x1 = sx + .2, x0 = -.2, l = x1 - x0, c = (x0 + x1) / 2; B.b(al, l + .012, .147, .01, c, belt + .046, zd - .228, .005, .16).b(bk, l, .136, .016, c, belt + .046, zd - .233, .006, .16).b(bk, .3, .05, .05, sx, belt - .02, zd - .19, .01).b(bk, .2, .05, .05, 0, belt - .02, zd - .19, .01); schirm(0, .5, .33, .118, sx, belt + .05, zd - .2425, .16); schirm(.5, 1, .3, .118, -.03, belt + .05, zd - .2425, .16); if (lux) { B.b(bk, .34, .125, .014, -sx, belt + .04, zd - .235, .006, .16).b(al, .35, .132, .008, -sx, belt + .04, zd - .23, .004, .16); schirm(.5, 1, .32, .108, -sx, belt + .043, zd - .2435, .16) } }
  B.b(bk, .13, .004, .012, -sx, belt - .04, zd - .225 + bogen(sx), .001); /* Handschuhfach */ B.b(bk, .34, .003, .003, -sx, belt - .19, zd - .205 + bogen(sx), .001).b(al, .05, .012, .01, -sx, belt - .175, zd - .212 + bogen(sx), .003)
  // --- Mittelkonsole ---
  const cT = Math.min(fl + .37, belt - .2), zv = zd - .12, zh = zs - .3
  B.b(lux ? a : b, .25, cT - fl, zv - zh, 0, (fl + cT) / 2, (zv + zh) / 2, .03); B.b(bk, .3, .062, .02, 0, belt - .178, zd - .212, .008, -.35); for (const s of [-1, 1]) B.c(al, .02, .022, s * .115, belt - .18, zd - .228, PI / 2 - .35).c(bk, .014, .026, s * .115, belt - .18, zd - .2285, PI / 2 - .35); for (let i = -3; i <= 3; i++) B.b(led, i % 2 ? .012 : .018, .0035, .002, i * .024, belt - .166, zd - .2185, .001, -.35).b(al, .017, .008, .004, i * .024, belt - .188, zd - .213, .001, -.35)
  B.b(w, .215, .014, zv - zs - .14, 0, cT + .004, (zv + zs + .14) / 2, .006); for (const s of [-1, 1]) B.b(al, .004, .012, zv - zs - .14, s * .109, cT + .006, (zv + zs + .14) / 2, .002).b(amb, .003, .004, zv - zh - .1, s * .127, cT - .03, (zv + zh) / 2, .001)
  { const zt = zs + .4; for (const s of [-1, 1]) B.t(al, .036, .004, s * .043, cT + .012, zt, PI / 2).c(bk, .034, .006, s * .043, cT + .01, zt) } B.b(bk, .07, .012, .1, 0, cT + .014, zs + .27, .004).b(lux ? al : b, .04, .06, .055, 0, cT + .045, zs + .285, .018, -.25).b(al, .043, .008, .05, 0, cT + .072, zs + .293, .003, -.25); B.c(al, .029, .014, .035, cT + .017, zs + .175).c(bk, .021, .02, .035, cT + .018, zs + .175); for (let i = 0; i < 3; i++) B.b(bk, .034, .008, .017, -.045, cT + .014, zs + .15 + i * .024, .003).b(led, .012, .001, .003, -.045, cT + .0185, zs + .15 + i * .024, .0005)
  B.b(a, .215, .075, .36, 0, cT + .03, zs - .08, .034).b(bk, .003, .004, .34, 0, cT + .0675, zs - .08, .001); for (const s of [-1, 1]) B.naht(st, V(s * .012, cT + .0685, zs - .24), V(s * .012, cT + .0685, zs + .08)); B.b(w, .2, .2, .012, 0, cT - .11, zh - .003, .005).b(bk, .13, .035, .012, 0, cT - .05, zh - .008, .004).b(led, .05, .004, .003, 0, cT - .085, zh - .01, .001)
  // Pedale, Fußstütze, Matten
  for (let i = 0; i < 2; i++) B.b(al, i ? .05 : .085, i ? .13 : .065, .014, sx - .1 + i * .17 * -1 + .08, fl + (i ? .13 : .15), zd + .04, .006, -.5); for (const s of [-1, 1]) B.b(tep, .4, .016, .44, s * sx, fl + .026, zd - .3, .006).b(st, .41, .006, .45, s * sx, fl + .022, zd - .3, .003)
  // --- Lenkrad ---
  const sw = new THREE.Group(), sp = new THREE.Group(), L = new Bau(); sp.position.set(sx, belt - .085, zd - .42); sp.rotation.x = .38; sp.add(sw)
  L.t(b, .18, .0165, 0, 0, 0, 0, 0, 0, PI * 2, 44); for (const s of [0, 1]) L.t(b, .18, .0205, 0, 0, 0, 0, 0, s * PI - .28, .8, 10); L.t(st, .1665, .0016, 0, 0, -.009, 0, 0, 0, PI * 2, 60); if (lux || sport) L.t(w, .1805, .0175, 0, 0, 0, 0, 0, 1.05, 1.04, 14)
  L.b(b, .155, .115, .05, 0, -.004, .006, .024); L.b(al, .1, .004, .004, 0, .03, -.02, .001); L.c(al, .02, .008, 0, -.006, -.02, PI / 2).c(bk, .015, .01, 0, -.006, -.0205, PI / 2)
  for (const s of [-1, 1]) { L.b(al, .11, .034, .012, s * .115, -.006, .004, .005).b(bk, .062, .042, .014, s * .108, -.004, -.004, .006); for (const [u, v] of [[-.014, .009], [.014, .009], [0, -.01]]) L.b(led, .009, .003, .002, s * .108 + u, v - .004, -.0115, .0005); L.b(al, .022, .125, .01, s * .038, -.108, .006, .004, 0, 0, s * .28); if (!m.ev && m.kw > 140) L.b(al, .03, .1, .006, s * .13, .035, .034, .003, 0, 0, s * -.2); const h = new THREE.CapsuleGeometry(.008, .13, 3, 8).rotateZ(PI / 2); B.put(bk, h, sx + s * .12, belt - .07, zd - .345, .2) }
  B.c(bk, .035, .2, sx, belt - .1, zd - .32, PI / 2 - .38); L.fertig(sw); tilt.add(sp)
  // --- Dach: Innenspiegel, Sonnenblenden, Leseleuchten, Haltegriffe ---
  { const yo = (z: number) => q.top(z) - .05, z0 = p.zr0 - (p.offen ? -.03 : .03); if (!p.box || p.doors === 4) { B.b(bk, .25, .066, .022, 0, yo(z0) - .075, z0 + .02, .011, .1).b(spg, .235, .053, .004, 0, yo(z0) - .076, z0 + .0075, .001, .1).c(bk, .009, .07, 0, yo(z0) - .03, z0 + .035, -.3) }
    if (!p.offen) { for (const s of [-1, 1]) B.b(him, .33, .014, .15, s * sx, yo(z0 - .02) - .012, z0 - .04, .007, .06).b(bk, .1, .003, .05, s * sx, yo(z0 - .02) - .0205, z0 - .04, .001, .06)
    B.b(him, .17, .026, .24, 0, yo(z0 - .22) - .008, z0 - .2, .012); for (const s of [-1, 1]) B.b(led, .035, .004, .05, s * .045, yo(z0 - .22) - .022, z0 - .24, .002).b(bk, .02, .004, .012, s * .045, yo(z0 - .22) - .022, z0 - .15, .001)
    for (const s of [-1, 1]) for (const z of rows === 2 ? [zs, zs - (q.zf - q.zb) * .315] : [zs]) { const y = yo(z) - .11, x = skinX(p, q, z, y) - .055; B.b(b, .016, .02, .17, s * x, y, z + .05, .008); for (const u of [-1, 1]) B.b(b, .035, .016, .02, s * (x + .014), y + .005, z + .05 + u * .075, .006) } } }
  // Gurte an der B-Säule
  if (!p.offen) for (const s of [-1, 1]) { const y1 = Math.max(belt + .12, q.top(zB) - .2), x1 = skinX(p, q, zB, y1) - .055, x0 = W / 2 - .15; B.s(gurt, V(s * x0, seatY, zB + .02), V(s * x1, y1, zB - .01), .045, .003).b(bk, .02, .05, .06, s * x1, y1, zB - .01, .008).b(b, .05, belt - fl, .16, s * (W / 2 - .115), (belt + fl) / 2, zB - .02, .02) }
  // --- Türverkleidungen ---
  const tuer = (T: Bau, s: number, z0: number, z1: number, yb: number) => { const d = z1 - z0, c = (z0 + z1) / 2, by = q.belt(c) - .012, X = W / 2 - .1, F = X - .027; if (d < .3) return
    T.b(b, .05, by - yb, d, s * X, (by + yb) / 2, c, .02).b(b, .09, .07, d, s * (X - .008), by - .02, c, .034).b(w, .014, .056, d * .88, s * F, by - .108, c, .004).b(al, .012, .005, d * .88, s * (F - .003), by - .078, c, .002).b(amb, .01, .005, d * .88, s * (F - .003), by - .14, c, .002).b(aq, .03, Math.max(.05, by - yb - .37), d * .8, s * (F + .006), by - .15 - Math.max(.05, by - yb - .37) / 2, c, .012)
    T.b(a, .1, .06, d * .56, s * (F - .03), by - .27, z0 + d * .42, .028).b(bk, .055, .008, .15, s * (F - .035), by - .239, z0 + d * .6, .003); for (let i = 0; i < 4; i++) T.b(al, .014, .008, .024, s * (F - .024 - (i % 2) * .024), by - .234, z0 + d * .6 - .035 + Math.floor(i / 2) * .036, .003); T.naht(st, V(s * (F - .076), by - .25, z0 + d * .18), V(s * (F - .076), by - .25, z0 + d * .66)); T.b(al, .014, .022, .11, s * (F - .012), by - .108, z0 + d * .74, .006)
    const zl = z1 - Math.min(.16, d * .2), yl = yb + .12; T.t(al, .074, .005, s * (F - .001), yl, zl, 0, PI / 2).c(bk, .072, .008, s * F, yl, zl, 0, 0, PI / 2); for (const r of [.018, .036, .054]) T.t(al, r, .0015, s * (F - .005), yl, zl, 0, PI / 2, 0, PI * 2, 18); T.b(b, .06, .1, d * .46, s * (F - .012), yb + .075, z0 + d * .36, .02) }
  for (const t of o.tueren) { const T = new Bau(); tuer(T, t.s, t.z0 + .05, Math.min(t.z1 - .05, p.box ? 99 : p.zc - .07), t.y0 + .02); T.fertig(t.g) }
  // --- Fond ---
  const fond: V3[] = [], ey = Math.min(p.H - .19, seatY + .75)
  if (lounge) lounge_()
  else if (rows === 2) { const z = zs - (q.zf - q.zb) * .315, rx = Math.min(sx * .98, W / 2 - .62); for (const s of [-1, 1]) { sitz(s * rx, z, .48, false); fond.push(V(s * rx, ey, z - .02)); const z1 = zB - .06, z0 = Math.max(q.zb + p.R * .75, z - .3); tuer(B, s, z0, z1, q.bot(0) + .12) } fond.reverse(); fond.sort((u, v) => u.x - v.x)
    const f = Math.max(.1, rx * 2 - .46); B.b(a, f, .13, .5, 0, seatY + .01, z, .04, -.12).b(b, f, .6, .09, 0, seatY + .33, z - .29, .035, -.24); if (lux) { B.b(a, .2, .07, .36, 0, seatY + .17, z + .02, .03).b(w, .13, .008, .16, 0, seatY + .206, z + .09, .003).b(bk, .09, .004, .05, 0, seatY + .211, z + .09, .001).t(al, .03, .003, 0, seatY + .208, z - .06, PI / 2) }
    if (!p.box) B.b(b, W * .66, .03, .42, 0, belt + .015, z - .66, .012).c(al, .06, .008, -.34, belt + .033, z - .66).c(al, .06, .008, .34, belt + .033, z - .66).c(bk, .054, .01, -.34, belt + .034, z - .66).c(bk, .054, .01, .34, belt + .034, z - .66) }
  else B.b(b, W * .74, .5, .08, 0, seatY + .3, zs - .62, .03).b(tep, W * .72, .03, .3, 0, belt - .06, zs - .74, .01)
  /** Lounge der Stretchlimousine: zwei Fauteuils, Seitenbank, Bar, Trennwand mit Bildschirm, Sternenhimmel */
  function lounge_() {
    const z = q.zb + p.R * 1.2 + .1, zp = zs - .74, rx = .4, glas = lit(new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .1, roughness: .02, metalness: 0 })), wein = std({ color: 0xe9b04a, roughness: .08, transparent: true, opacity: .75 }), nacht = material(0x0b0d18, .95, 'stoff', { side: THREE.DoubleSide }), rose = material(0x8f1226, .7), gruen = material(0x2a4a26, .8), flasche = std({ color: 0x12301c, roughness: .08, metalness: .1 }); mats.push(glas, wein, nacht, rose, gruen, flasche)
    for (const s of [-1, 1]) { sitz(s * rx, z, .62, false, 1.12); fond.push(V(s * rx, ey, z)); const [zN, zM] = [zB, tuerNaht(p, q)[1]!]; tuer(B, s, q.zb + p.R * .9, zM - .05, q.bot(0) + .12); tuer(B, s, zM + .05, zN - .1, q.bot(0) + .12); B.b(a, .5, .13, .36, s * rx, seatY - .1, z + .78, .05).b(aq, .4, .03, .28, s * rx, seatY - .035, z + .78, .012) } fond.sort((u, v) => u.x - v.x)
    B.b(tep, W * .82, .02, zp - z + .5, 0, fl + .03, (zp + z) / 2, .008)
    // Mittelkonsole zwischen den Fauteuils: Kelche, Rosen, Bedienfeld
    B.b(w, .17, .3, .62, 0, seatY - .02, z + .06, .02).b(a, .17, .05, .3, 0, seatY + .15, z - .1, .022).b(al, .172, .006, .624, 0, seatY + .11, z + .06, .002).b(bk, .11, .006, .08, 0, seatY + .133, z + .1, .002); for (let i = 0; i < 4; i++) B.b(led, .012, .002, .003, -.033 + i * .022, seatY + .137, z + .1, .001)
    const kelch = (x: number, y: number, Z: number) => B.dreh(glas, [[.026, 0], [.026, .003], [.004, .008], [.004, .07], [.021, .1], [.024, .17], [.02, .2]], x, y, Z).c(wein, .021, .055, x, y + .13, Z, 0, 0, 0, .023, 14); for (const s of [-1, 1]) { B.t(al, .03, .003, s * .042, seatY + .133, z + .24, PI / 2); kelch(s * .042, seatY + .125, z + .24) }
    // Trennwand mit Glas, Bildschirm und beleuchteter Bar
    const yT = belt + .02, hB = W * .82; B.b(w, hB, yT - fl, .05, 0, (yT + fl) / 2, zp, .015).b(al, hB, .008, .056, 0, yT, zp, .003).b(b, hB * .92, .045, .05, 0, q.top(zp) - .09, zp, .02); B.b(glas, hB * .86, q.top(zp) - .12 - yT, .008, 0, (q.top(zp) - .1 + yT) / 2, zp, .003); for (const s of [-1, 0, 1]) B.b(al, .012, q.top(zp) - .12 - yT, .016, s * hB * .43, (q.top(zp) - .1 + yT) / 2, zp, .004)
    B.b(bk, .78, .3, .02, 0, belt - .19, zp - .035, .008).b(al, .8, .32, .012, 0, belt - .19, zp - .03, .006); schirm(.5, 1, .74, .27, 0, belt - .19, zp - .0465, 0)
    // Seitenbank links, Anrichte mit Bar rechts
    const L0 = z + .94, L1 = zp - .1, lz = L1 - L0, lc = (L0 + L1) / 2; if (lz > .35) {
      B.b(bk, .36, .2, lz, W / 2 - .34, fl + .12, lc, .02).b(a, .4, .13, lz, W / 2 - .34, seatY - .01, lc, .05).b(aq, .3, .04, lz * .94, W / 2 - .35, seatY + .045, lc, .015).b(a, .1, .3, lz, W / 2 - .17, seatY + .2, lc, .045).b(amb, .006, .008, lz, W / 2 - .53, fl + .1, lc, .002)
      const X = -(W / 2 - .29), yb = seatY + .14; B.b(w, .3, yb - fl, lz, X, (yb + fl) / 2, lc, .02).b(al, .305, .006, lz + .004, X, yb, lc, .002).b(bk, .29, .012, lz * .96, X, yb + .006, lc, .004).b(amb, .006, .008, lz, X + .152, fl + .06, lc, .002).b(amb, .006, .006, lz * .96, X - .12, yb + .02, lc, .002); for (let i = 0; i < 3; i++) B.b(al, .006, .008, lz * .22, X + .153, yb - .1, L0 + lz * (.2 + i * .3), .002).b(bk, .004, yb - fl - .06, .004, X + .151, (yb + fl) / 2, L0 + lz * (.35 + i * .3), .001)
      B.dreh(al, [[0, 0], [.055, 0], [.075, .15], [.08, .155], [.07, .15], [.05, .02], [0, .02]], X, yb + .012, L0 + .2, 24).dreh(flasche, [[0, 0], [.036, 0], [.036, .13], [.014, .19], [.013, .25], [0, .25]], X + .01, yb + .06, L0 + .2).c(std({ color: 0xd8b25c, metalness: 1, roughness: .3 }), .0155, .06, X + .01, yb + .285, L0 + .2)
      for (let i = 0; i < 4; i++) kelch(X - .05 + (i % 2) * .09, yb + .012, L0 + .4 + Math.floor(i / 2) * .09); for (const [i, c] of [0, 1].entries()) { const Z = L0 + lz - .14 - c * .15; B.dreh(glas, [[0, 0], [.045, 0], [.048, .02], [.045, .1], [.016, .13], [.018, .16]], X, yb + .012, Z).dreh(wein, [[0, 0], [.041, .004], [.043, .02], [.042, .07], [0, .07]], X, yb + .014, Z).c(glas, .014, .035, X, yb + .19, Z, 0, 0, 0, .02); void i }
      B.dreh(al, [[0, 0], [.028, 0], [.03, .05], [.02, .09]], X - .04, yb + .012, L0 + lz * .62); for (let i = 0; i < 7; i++) { const u = i * .9, r = i ? .028 : 0; B.put(rose, new THREE.SphereGeometry(.021, 9, 7), X - .04 + Math.cos(u) * r, yb + .165 + (i ? 0 : .014), L0 + lz * .62 + Math.sin(u) * r).c(gruen, .003, .1, X - .04 + Math.cos(u) * r * .6, yb + .11, L0 + lz * .62 + Math.sin(u) * r * .6) }
    }
    // Sternenhimmel
    const zA = zp + .06, zE = Math.max(p.zr1 - .05, z - .5), R: V3[][] = []; for (let i = 0; i <= 18; i++) { const Z = zA + (zE - zA) * i / 18, y = q.top(Z) - .05, hx = skinX(p, q, Z, y - .06) - .06; R.push(Array.from({ length: 13 }, (_, j) => { const t = j / 6 - 1; return V(hx * t, y - .07 * t ** 4, Z) })) } B.loft(nacht, R); let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, stern = leuchte(0xfff1d6, 1.4, 3.2); mats.push(stern); for (let i = 0; i < 150; i++) { const Z = zA + (zE - zA) * (.04 + rnd() * .92), t = rnd() * 1.7 - .85, y = q.top(Z) - .053, hx = skinX(p, q, Z, y - .06) - .06, g = .0018 + rnd() * .0026; B.b(stern, g, g * .6, g, hx * t, y - .07 * t ** 4 - .001, Z, .0005) }
    for (const s of [-1, 1]) B.b(amb, .008, .008, zA - zE - .1, s * (skinX(p, q, (zA + zE) / 2, q.top((zA + zE) / 2) - .14) - .07), q.top((zA + zE) / 2) - .135, (zA + zE) / 2, .003)
  }
  B.fertig(tilt); return { steer: sw, fond, mats }
}
