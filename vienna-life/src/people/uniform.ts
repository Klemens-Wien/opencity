import * as THREE from 'three'
import { lit } from '../render/materials'
import { LOOK, type Look } from './look'
import { anziehen } from './brautkleid'
import { anzug } from './anzug'
import type { Actor } from './people'
/** Berufskleidung: Farben, Muster und Teile, die dem Körper folgen. Alle Abzeichen sind frei erfunden. */
export type Beruf = 'heer' | 'heerbarett' | 'feuer' | 'rettung' | 'polizei' | 'cobra' | 'wache' | 'bande' | 'boss' | 'bau'
const M = ['Male_Adult_03', 'Male_Adult_07', 'Male_Adult_17', 'Male_Adult_20'], F = ['Female_Adult_07', 'Female_Adult_13']
export function uniform(b: Beruf, r = Math.random): Look {
  const f = r() < .3, av = (f ? F : M)[Math.floor(r() * (f ? F.length : M.length))], L = (top: string, leg: string, shoe: string, uni: number, gear: string[], avatar = av): Look => ({ ...LOOK, avatar, top, leg, shoe, on: [.9, 1, 1, 0], size: .97 + r() * .07, uni, gear })
  switch (b) {
    case 'heer': return L('#4a5236', '#4a5236', '#16150f', 1, ['helm', 'weste', 'rucksack'])
    case 'heerbarett': return L('#4a5236', '#4a5236', '#16150f', 1, ['barett', 'gurt'])
    case 'feuer': return L('#2a2f3a', '#2a2f3a', '#101010', 2, ['fhelm', 'flasche'])
    case 'rettung': return L('#c4231c', '#c4231c', '#141414', 3, ['tasche'])
    case 'polizei': return { ...LOOK, avatar: 'Police_Male_01', on: [0, 0, 0, 0], size: .97 + r() * .06 }
    case 'cobra': return L('#15181d', '#15181d', '#0b0b0c', 0, ['helm2', 'weste2'])
    case 'wache': return L('#20242b', '#1a1c20', '#0e0e0f', 0, ['kappe', 'gurt'])
    case 'bau': return L(['#e87a1c', '#d6d322'][Math.floor(r() * 2)], ['#2b3548', '#3a3a36'][Math.floor(r() * 2)], '#4a3420', 3, ['bhelm'])
    case 'bande': return { ...L(['#3a2a24', '#23282e', '#4a4238', '#2d3a34'][Math.floor(r() * 4)], ['#1c1d20', '#2b3548'][Math.floor(r() * 2)], '#141416', 0, []), hat: r() < .6 ? 2 : 1 }
    case 'boss': return { ...LOOK, avatar: 'Business_Male_05', on: [0, 0, 0, 0], glasses: 2 }
  }
}
const mats = new Map<string, THREE.Material>(), mat = (c: number, r = .7, m = 0) => { const k = c + '_' + r + m; let q = mats.get(k); if (!q) mats.set(k, q = lit(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }))); return q }
const vest = new Map<string, THREE.BufferGeometry>()
/** Weste: Rumpfoberfläche des Modells, leicht nach außen versetzt. Sitzt dadurch genau und biegt sich mit. */
function vestGeo(a: Actor['a'], g: THREE.BufferGeometry) {
  let q = vest.get(a.name); if (q) return q; const l = a.lods[0], ok = (i: number) => { const x = Math.abs(l.pos[i * 3]), y = l.pos[i * 3 + 1] / a.h; return l.zone[i] === 2 && y > .575 && y < .825 && x < .2 && [1, 2, 3, 4, 6, 15].includes(l.j[i * 4]) && !(y > .8 && x < .07) }
  const ix: number[] = []; for (let t = 0; t < l.idx.length; t += 3) if (ok(l.idx[t]) && ok(l.idx[t + 1]) && ok(l.idx[t + 2])) ix.push(l.idx[t], l.idx[t + 1], l.idx[t + 2]); q = g.clone(); const P = l.pos.slice(); for (let i = 0; i < P.length / 3; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] += l.nor[i * 4 + k] / 127 * .026; q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setIndex(ix); vest.set(a.name, q); return q
}
const store = new WeakMap<Actor, THREE.Object3D[]>(), schutz = new WeakMap<Actor, THREE.Object3D[]>()
/** Schutzweste über der eigenen Kleidung: unabhängig von Uniform und Outfit */
export function westeAn(A: Actor, an: boolean) {
  for (const o of schutz.get(A) ?? []) o.removeFromParent(); schutz.delete(A); if (!an) return; const a = A.a, l = a.lods[0], n = l.pos.length / 3, cy = a.h * .7; let cf = -9, cb = 9; for (let i = 0; i < n; i++) if (Math.abs(l.pos[i * 3 + 1] - cy) < .03 && Math.abs(l.pos[i * 3]) < .09) { cf = Math.max(cf, l.pos[i * 3 + 2]); cb = Math.min(cb, l.pos[i * 3 + 2]) }
  const m = new THREE.SkinnedMesh(vestGeo(a, A.mesh.geometry), mat(0x1d2229, .88)); m.bind(A.mesh.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; A.group.add(m); const G = new THREE.Group(), add = (x: number, y: number, z: number, c: THREE.Material, px: number, py: number, pz: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), c); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; G.add(o) }, p = mat(0x2b323b, .9), s = mat(0x4fd6ff, .4), k = A.a.female ? .9 : 1
  for (const x of [-.096, -.032, .032, .096]) add(.055 * k, .1, .032, p, x * k, cy - .11, cf + .03); add(.19 * k, .055, .014, p, 0, cy + .03, cf + .029); add(.075, .022, .006, s, 0, cy + .03, cf + .038); add(.2 * k, .22, .03, p, 0, cy - .01, cb - .034); add(.11, .03, .006, s, 0, cy + .05, cb - .051); G.applyMatrix4(new THREE.Matrix4().fromArray(a.inv, 3 * 16)); A.bones[3].add(G); schutz.set(A, [m, G])
}
export function gearUp(A: Actor, gear?: string[]) {
  for (const o of store.get(A) ?? []) o.removeFromParent(); store.delete(A); A.folgt = null; A.ablegen?.(); A.ablegen = null; if (!gear?.length) return; if (/^(braut|anzug):/.test(gear[0])) { const k = gear[0][0] === 'b' ? anziehen(A, gear[0]) : anzug(A, gear[0]); store.set(A, k.weg); A.folgt = k.lauf; A.ablegen = k.frei; return } const out: THREE.Object3D[] = [], a = A.a, l = a.lods[0], n = l.pos.length / 3; let top = 0, zf = -9, zb = 9, hx = 0; for (let i = 0; i < n; i++) if (l.j[i * 4] === 5) { const y = l.pos[i * 3 + 1]; top = Math.max(top, y); if (y > a.h - .17) { zf = Math.max(zf, l.pos[i * 3 + 2]); zb = Math.min(zb, l.pos[i * 3 + 2]); hx = Math.max(hx, Math.abs(l.pos[i * 3])) } } hx = Math.min(hx, .1); const cz = (zf + zb) / 2 - .008, R = Math.max(hx, .088) + .024
  let cf = -9, cb = 9; const cy = a.h * .7; for (let i = 0; i < n; i++) if (Math.abs(l.pos[i * 3 + 1] - cy) < .03 && Math.abs(l.pos[i * 3]) < .09) { cf = Math.max(cf, l.pos[i * 3 + 2]); cb = Math.min(cb, l.pos[i * 3 + 2]) }
  const on = (bone: number, f: (add: (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx?: number) => THREE.Mesh) => void) => { const G = new THREE.Group(); f((g, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; G.add(o); return o }); G.applyMatrix4(new THREE.Matrix4().fromArray(a.inv, bone * 16)); A.bones[bone].add(G); out.push(G) }, box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z), dome = (r: number, t: number) => new THREE.SphereGeometry(r, 26, 14, 0, Math.PI * 2, 0, t)
  const shell = (c: number) => { const m = new THREE.SkinnedMesh(vestGeo(a, A.mesh.geometry), mat(c, .92)); m.bind(A.mesh.skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; A.group.add(m); out.push(m) }
  for (const k of gear) {
    if (k === 'helm' || k === 'helm2') on(5, add => { const c = mat(k === 'helm' ? 0x3a4028 : 0x14171b, .82), d = add(dome(R, 1.72), c, 0, top - .092, cz - .004); d.scale.set(1.02, 1.12, 1.2); const e = add(new THREE.TorusGeometry(R * 1.01, .006, 6, 36), c, 0, top - .108, cz - .004, Math.PI / 2); e.scale.set(1.02, 1.19, 1); for (const s of [-1, 1]) add(box(.012, .075, .05), c, s * R * .98, top - .125, cz); if (k === 'helm2') { const v = add(new THREE.SphereGeometry(R * 1.05, 22, 8, Math.PI * .18, Math.PI * .64, 1.15, .42), mat(0x0b1016, .08, .6), 0, top - .092, cz + .012); v.scale.set(1.02, 1.12, 1.2) } })
    if (k === 'bhelm') on(5, add => { const c = mat([0xf2c230, 0xf4f4f0, 0xf2c230, 0xe2621a][Math.floor(a.h * 997) % 4], .35), d = add(dome(R * 1.03, 1.6), c, 0, top - .07, cz - .004); d.scale.set(1.04, 1.08, 1.2); add(box(.02, .016, R * 2.1), c, 0, top + .036, cz - .004); const b = add(new THREE.CylinderGeometry(R * 1.12, R * 1.16, .012, 32), c, 0, top - .07, cz + .008); b.scale.z = 1.26 })
    if (k === 'barett') on(5, add => { const c = mat(0x2c4a2a, .95), d = add(dome(R * 1.08, 1.55), c, -.014, top - .058, cz - .008); d.scale.set(1.1, .5, 1.16); d.rotation.z = .2; const r = add(new THREE.TorusGeometry(R * .95, .009, 6, 32), mat(0x15190f), 0, top - .066, cz - .004, Math.PI / 2); r.scale.set(1, 1.15, 1); add(box(.02, .026, .006), mat(0xc9a13b, .3, 1), .05, top - .038, cz + R * 1.02) })
    if (k === 'fhelm') on(5, add => { const c = mat(0xd8dc3a, .38), d = add(dome(R * 1.06, 1.78), c, 0, top - .088, cz - .006); d.scale.set(1.02, 1.12, 1.22); add(box(.022, .03, R * 2), c, 0, top + .024, cz - .01); const v = add(new THREE.SphereGeometry(R * 1.1, 22, 8, Math.PI * .16, Math.PI * .68, 1.12, .4), mat(0x5a4310, .1, .7), 0, top - .08, cz + .006); v.scale.set(1.02, 1.12, 1.2); add(box(R * 1.7, .1, .012), mat(0x1c2026, .9), 0, top - .2, cz - R * 1.05) })
    if (k === 'kappe') on(5, add => { const c = mat(0x14181f, .9), d = add(dome(R * .99, 1.55), c, 0, top - .066, cz); d.scale.set(1, .95, 1.14); const v = add(new THREE.CylinderGeometry(R * .95, R * .95, .008, 24, 1, false, -.95, 1.9), c, 0, top - .062, cz + R * .45, .12); v.scale.z = 1.5 })
    if (k === 'weste' || k === 'weste2') { const c = k === 'weste' ? 0x39402a : 0x15181d; shell(c); on(3, add => { const m = mat(k === 'weste' ? 0x424a30 : 0x1b1f25, .9); for (const x of [-.095, -.032, .032, .095]) add(box(.054, .1, .034), m, x, cy - .11, cf + .032); add(box(.09, .05, .012), mat(k === 'weste' ? 0x20251a : 0x0d0f12), .06, cy + .03, cf + .028); add(box(.05, .12, .034), mat(0x101214), -.12, cy + .06, cf + .008); add(box(.24, .3, .05), m, 0, cy - .02, cb - .045) }) }
    if (k === 'rucksack') on(3, add => { const m = mat(0x3c432c, .95); add(new THREE.CapsuleGeometry(.12, .2, 4, 14), m, 0, cy - .02, cb - .15).scale.set(1.15, 1, .8); add(box(.2, .13, .06), m, 0, cy - .1, cb - .25) })
    if (k === 'flasche') on(3, add => { for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(.058, .3, 4, 14), mat(0xd9b400, .4), s * .062, cy - .02, cb - .08); add(box(.26, .05, .03), mat(0x111315), 0, cy + .06, cb - .02); add(box(.26, .05, .03), mat(0x111315), 0, cy - .12, cb - .02) })
    if (k === 'tasche') on(3, add => { const m = mat(0xc4231c, .85); add(new THREE.CapsuleGeometry(.11, .17, 4, 12), m, 0, cy - .04, cb - .12).scale.set(1.25, 1, .7); const w = mat(0xe8eae6, .6); add(box(.11, .035, .01), w, 0, cy - .04, cb - .202); add(box(.035, .11, .01), w, 0, cy - .04, cb - .203) })
    if (k === 'gurt') on(0, add => { const b = add(new THREE.TorusGeometry(.145, .02, 8, 30), mat(0x14150f, .7), 0, a.h * .555, (cf + cb) / 2, Math.PI / 2); b.scale.set(1.08, .84, 1.4); add(box(.05, .11, .05), mat(0x14150f), -.165, a.h * .525, 0) })
  }
  store.set(A, out)
}
