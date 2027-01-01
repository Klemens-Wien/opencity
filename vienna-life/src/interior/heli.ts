import * as THREE from 'three'
import { type Site, type MK, type Mat } from './build'
import { balu } from './sites'
import { PI, em } from './teile'
import { leuchten, teil } from './licht'
import { U } from '../render/materials'
/** Hubschrauberlandeplätze auf Dächern und in Gärten */
const DUNKEL: Mat = { l: 8, c: 0x35383e, r: .82, s: 3 }, INNEN: Mat = { l: 8, c: 0x24503f, r: .8, s: 3 }
/** Landeplatz mit H, Goldring und Randfeuer. y = Oberkante des Untergrunds, yaw = Nase des Hubschraubers */
export function landeplatz(s: Site, x: number, z: number, y: number, r: number, yaw: number, o: { sockel?: MK | Mat; licht?: number; text?: string } = {}) {
  const Y = y + .1, L: [number, number, number, number, number, number, number?][] = []; s.cyl(o.sockel ?? 'anthrazit', x, y, z, r + .18, .07, r + .18, 64).cyl(DUNKEL, x, y + .04, z, r, .06, r, 64).cyl(INNEN, x, y + .05, z, r * .56, .055, r * .56, 56)
  for (const [q, w, k] of [[r - .5, .26, 'weiss'], [r - .16, .07, 'gold'], [r * .56, .1, 'weiss']] as [number, number, MK][]) s.lathe(k, x, Y, z, [[q, 0], [q, .008], [q + w, .008], [q + w, 0]], 72)
  const c = Math.cos(yaw), n = Math.sin(yaw), P = (u: number, v: number): [number, number] => [x + u * c + v * n, z - u * n + v * c]; for (const u of [-.95, .95]) { const [a, b] = P(u, 0); s.box('weiss', a, Y + .002, b, .46, .009, 3.5, { ry: yaw }) } s.box('weiss', x, Y + .002, z, 1.6, .009, .46, { ry: yaw })
  for (let i = 0; i < 20; i++) { const t = i * PI / 10; L.push([x + Math.cos(t) * (r + .02), Y + .03, z + Math.sin(t) * (r + .02), .15, .08, .15, t]) } leuchten(s, L, o.licht ?? 0x4affa0, .7, 3.4); if (o.text) { const [a, b] = P(0, -r * .74); s.extras.push(boden(o.text, a, Y + .016, b, yaw)) }
  s.floors.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y: Y }); s.masse.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y: Y }); s.marks.pad = { x, z, y: Y, yaw }
}
/** Schriftzug am Boden */
function boden(t: string, x: number, y: number, z: number, yaw: number) { const g = new THREE.PlaneGeometry(4.2, .7).rotateX(-PI / 2).rotateY(yaw + PI), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const q = c.getContext('2d')!; q.fillStyle = '#d9dcde'; q.font = '700 84px "Instrument Sans Variable", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, 384, 68, 740); const T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; m.material.map = T } m.position.set(x, y, z); m.onBeforeRender = () => { m.material.color.setScalar(1 - .72 * U.uNight.value) }; return m }
/** Steuerpult am Platz: fliegen, holen, kaufen */
export const pult = (s: Site, x: number, z: number, y: number, ry: number) => { const c = Math.cos(ry), n = Math.sin(ry); s.box('schwarz', x, y, z, .5, 1.05, .3, { r: .04, ry, solid: true }).box('gold', x, y + 1.05, z, .56, .03, .36, { ry }).box(em(0x4affa0, 1.1), x - n * .16, y + .62, z - c * .16, .36, .3, .01, { ry }).use(x - n * .8, z - c * .8, 'Helikopterplatz', 'heliheim', undefined, 1.7, y + 1) }
/** Gläserner Lift an der Hauswand: unten y0, oben y1; Ausstieg oben bei (ox, oz) */
export function glaslift(s: Site, x: number, z: number, y0: number, y1: number, unten: [number, number, number], oben: [number, number, number], metall: MK = 'chrom', wohin = 'Wieder unten') {
  const H = y1 + 2.7 - y0, q = .78; for (const u of [-1, 1]) for (const v of [-1, 1]) s.box(metall, x + u * q, y0, z + v * q, .07, H, .07); for (const u of [-1, 1]) { s.glass(x + u * q, y0, z, .02, H, q * 2).glass(x, y0, z + u * q, q * 2, H, .02) } s.box(metall, x, y0 + H, z, 1.78, .14, 1.78, { r: .03 }).box('licht', x, y0 + H - .03, z, 1, .03, 1); for (let y = y0 + 2.6; y < y0 + H - 1; y += 2.6) for (const u of [-1, 1]) s.box(metall, x + u * q, y, z, .05, .05, q * 2).box(metall, x, y, z + u * q, q * 2, .05, .05)
  s.box('marmor', x, y0, z, 1.44, .08, 1.44).box(metall, x, y0 + 2.35, z, 1.4, .1, 1.4).box(metall, x, y0 + .08, z, .06, 2.3, 1.3).block(x - .82, x + .82, z - .82, z + .82, y0, y0 + H)
  s.use(unten[0], unten[1], 'Glaslift zum Helikopterplatz', 'heben', { x: oben[0], z: oben[1], y: y1, yaw: oben[2], t: 'Helikopterplatz', s: 'Ganz oben, mit Blick über die Stadt' }, 1.5, y0 + 1).use(oben[0], oben[1], 'Glaslift nach unten', 'heben', { x: unten[0], z: unten[1], y: y0, yaw: unten[2], t: wohin, s: 'Willkommen zurück' }, 1.4, y1 + 1)
}
/** Begehbares Flachdach mit Glasgeländer */
export function dachflaeche(s: Site, x0: number, x1: number, z0: number, z1: number, y: number) { s.floors.push({ x0, x1, z0, z1, y }); balu(s, x0 + .1, z0 + .1, x1 - .1, z0 + .1, y); balu(s, x0 + .1, z1 - .1, x1 - .1, z1 - .1, y); balu(s, x0 + .1, z0 + .1, x0 + .1, z1 - .1, y); balu(s, x1 - .1, z0 + .1, x1 - .1, z1 - .1, y) }
/** Windsack an einem Mast */
export function windsack(s: Site, x: number, z: number, y: number, h: number) { s.cyl('chrom', x, y, z, .05, h, .035, 10); const W = teil(s, x, y + h - .25, z, t => { for (let i = 0; i < 5; i++) t.geo(new THREE.CylinderGeometry(.2 - i * .024, .224 - i * .024, .36, 14, 1, true).rotateX(PI / 2), { l: 6, c: i % 2 ? 0xf2f2ee : 0xe2621a, r: .9, s: .5 }, 0, 0, .25 + i * .36) }); s.ticks.push(t => { const v = U.uWind.value.z; W.rotation.set(.5 - Math.min(.45, v * .4) + Math.sin(t * 2.3) * .06, 1.2 + Math.sin(t * .4) * .25, 0) }) }
