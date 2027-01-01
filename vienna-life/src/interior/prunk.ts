import * as THREE from 'three'
import type { MK, Mat, Site } from './build'
import type { SiteDef } from './sites'
import { PI, em, farbe, schrift } from './teile'
import { leuchten } from './licht'
import { feld, rahmen, type L } from './decke'
import { gemaelde, kordel, luster } from './hallen'
import { strauss } from './residenz'
/** Edle Zusatzausstattung für Autohäuser, Läden und Villen. Kommt nachträglich dazu, Wege und Plätze bleiben gleich. */
/** Champagnerkühler mit Gläsern */
export function sekt(s: Site, x: number, y: number, z: number) { s.lathe('chrom', x, y, z, [[0, 0], [.08, .01], [.11, .13], [.115, .2], [.09, .19], [0, .04]], 20).lathe({ l: 5, c: 0x1f3a24, r: .1, s: 6 }, x, y + .05, z, [[0, 0], [.036, 0], [.036, .16], [.013, .24], [.013, .29], [0, .29]], 12).cyl('gold', x, y + .28, z, .015, .065, .014, 10); for (let i = 0; i < 4; i++) s.lathe({ l: 5, c: 0xf0dca0, r: .03, s: 6 }, x + .24 + (i % 2) * .09, y, z - .06 + Math.floor(i / 2) * .11, [[.028, 0], [.005, .01], [.005, .09], [.022, .13], [.02, .23]], 10) }
interface Stil { holz: MK; feld: MK | Mat; kante: MK; licht: number; kristall: boolean; bord: MK; wort: string; satz: string; decke: MK | Mat }
const SAL: Record<string, Stil> = {
  nero: { holz: 'schwarz', feld: farbe(0x17181b, .5, 7), kante: 'gold', licht: 0xf2f6ff, kristall: false, bord: 'schwarz', wort: 'NERO PERFORMANCE', satz: 'Gebaut für die Nacht', decke: 'anthrazit' },
  rosso: { holz: 'nuss', feld: farbe(0x8e1018, .5, 7), kante: 'gold', licht: 0xfff2e0, kristall: false, bord: 'bord', wort: 'SALONE ROSSO', satz: 'Passione per la velocità', decke: 'lack' },
  palais: { holz: 'nuss', feld: farbe(0xe7d9be, .6, 7), kante: 'gold', licht: 0xffe0b4, kristall: true, bord: 'bord', wort: 'PALAIS AUTOMOBIL', satz: 'Seit jeher handgemacht', decke: 'creme' },
  premium: { holz: 'eiche', feld: farbe(0xd9dbdd, .6, 7), kante: 'gold', licht: 0xffffff, kristall: false, bord: 'anthrazit', wort: 'PREMIUM-ZENTRUM', satz: 'Donaukanal', decke: 'lack' },
}
/** Felge als Wandschmuck */
function felge(s: Site, x: number, y: number, z: number, u: number, k: MK, n: number) { const R = (g: THREE.BufferGeometry) => g.rotateY(PI / 2); s.geo(R(new THREE.TorusGeometry(.3, .035, 10, 40)), k, x, y, z).geo(R(new THREE.TorusGeometry(.36, .05, 10, 40)), 'schwarz', x - u * .01, y, z).geo(new THREE.CylinderGeometry(.06, .06, .05, 20).rotateZ(PI / 2), 'gold', x - u * .03, y, z); for (let i = 0; i < n; i++) s.geo(new THREE.BoxGeometry(.035, .27, .035).translate(0, .16, 0).rotateX(i / n * PI * 2), k, x - u * .02, y, z) }
/** Motor auf dem Sockel, unter Glas */
function motor(s: Site, x: number, z: number) {
  s.box('nero', x, 0, z, 1.25, .62, .95, { r: .02, solid: true }).box('gold', x, .62, z, 1.29, .025, .99); s.box('metall', x, .68, z, .8, .2, .34, { r: .03 }).box('schwarz', x, .645, z, .6, .06, .28); for (const u of [-1, 1]) { s.geo(new THREE.BoxGeometry(.82, .2, .17), 'metall', x, .96, z + u * .16, 0, u * .6).geo(new THREE.BoxGeometry(.8, .05, .19), farbe(0xa01820, .35), x, 1.06, z + u * .23, 0, u * .6); for (let i = 0; i < 6; i++) s.geo(new THREE.TorusGeometry(.1, .018, 8, 14, 2.4), 'chrom', x - .33 + i * .132, .88, z + u * .29, PI / 2, 0, .4).cyl('gold', x - .33 + i * .132, 1.08, z + u * .05, .03, .07, .038, 12) } s.geo(new THREE.CylinderGeometry(.11, .11, .04, 24).rotateZ(PI / 2), 'chrom', x + .43, .82, z).geo(new THREE.CylinderGeometry(.06, .06, .05, 20).rotateZ(PI / 2), 'schwarz', x + .43, 1, z + .12)
  s.glass(x, .645, z - .47, 1.24, .72, .008).glass(x, .645, z + .47, 1.24, .72, .008).glass(x - .62, .645, z, .008, .72, .94).glass(x + .62, .645, z, .008, .72, .94)
}
export const salonprunk = (k: string) => (s: Site, { w, d, h }: SiteDef) => {
  const S = SAL[k], a = -w / 2, b = w / 2, A: L[] = [], n = s.cars.length
  // Decke: ein Lichtfeld je Fahrzeug, umlaufende Voute
  const q = w / n; for (let i = 0; i < n; i++) { const x = a + (i + .5) * q, z = s.cars[i].z; feld(s, A, x - q / 2 + .12, x + q / 2 - .12, Math.max(.6, z - 4), Math.min(d - 2.6, z + 3.6), h, S.decke, .12, .5) } rahmen(A, a + .1, b - .1, .5, d - .1, h - .07, .04)
  // Rückwand: Lamellen in Edelholz, Gold dazwischen, Name in Gold
  const t = .3, N = Math.floor((w - .3) / t); for (let i = 0; i < N; i++) { const x = a + .15 + (i + .5) * (w - .3) / N; s.box(i % 7 === 3 ? S.kante : S.holz, x, .1, d - .07, i % 7 === 3 ? .04 : .2, h - .25, .06) } s.box(S.feld, 1.2, 1.5, d - .12, 6.4, 1.5, .06, { r: .01 }); for (const [x, y, W, H] of [[1.2, 1.48, 6.5, .03], [1.2, 3, 6.5, .03], [-2.03, 1.48, .03, 1.55], [4.43, 1.48, .03, 1.55]]) s.box('gold', x, y, d - .13, W, H, .09); schrift(s, S.wort, 1.2, 2.42, d - .18, .46, { ry: PI, font: 'serif', w: 700, col: '#e2bd6a', sp: .14, max: 5.8, tag: .9, nacht: 1.5 }); schrift(s, S.satz, 1.2, 1.86, d - .18, .2, { ry: PI, font: 'deko', col: k === 'palais' || k === 'premium' ? '#6a4a1c' : '#f0dcb0', max: 4, tag: .4, nacht: .9 }); A.push([1.2, 3.06, d - .14, 6.3, .02, .03])
  // Seitenwände: gepolsterte Felder mit Goldrahmen und Lichtkante, dazwischen Kunst und Felgen
  for (const u of [-1, 1]) { const X = u * (b - .05), zs = [1.9, 4.9, 7.9].filter(z => z < d - 4.6); zs.forEach((z, i) => { s.box(S.feld, X - u * .02, .5, z, .06, h - 1.3, 2.3, { r: .015 }); for (const e of [-1, 1]) s.box('gold', X - u * .04, .46, z + e * 1.17, .07, h - 1.22, .035); s.box('gold', X - u * .04, .46, z, .07, .035, 2.37).box('gold', X - u * .04, h - .8, z, .07, .035, 2.37); A.push([X - u * .03, .48 + (h - 1.26) / 2, z - 1.24, .03, h - 1.3, .025], [X - u * .03, .48 + (h - 1.26) / 2, z + 1.24, .03, h - 1.3, .025]); if (i === 1) gemaelde(s, X - u * .06, 1.55, z, -u * PI / 2, 1.5, 1, 20 + i + (u > 0 ? 5 : 0), k !== 'palais'); else for (const [j, e] of [[0, -.52], [1, .52]]) { felge(s, X - u * .12, 1.95, z + e, u, (['chrom', 'schwarz', 'gold', 'metall'] as MK[])[(i + j + (u > 0 ? 1 : 0)) % 4], [10, 7, 14, 5][(i + j * 2) % 4]) } }) }
  // Maßatelier: Lack- und Lederproben, großer Bildschirm
  const zw = d - 3.4; s.box('schwarz', b - .06, 1.1, zw, .06, 1.35, 2.4, { r: .01 }).box(em(0x16324a, .9), b - .094, 1.14, zw, .006, 1.27, 2.32); schrift(s, 'MASSATELIER', b - .1, 2.2, zw, .15, { ry: -PI / 2, font: 'serif', w: 700, col: '#e6c478', max: 2, sp: .16, tag: 1, nacht: 1.2 } as any); [0x101216, 0xe8e6e0, 0x8a1018, 0x12305e, 0x2f5a3a, 0xb8863a, 0x5a2a6a, 0x9aa0a8].forEach((c, i) => s.geo(new THREE.CylinderGeometry(.1, .1, .012, 28).rotateZ(PI / 2), { l: 5, c, r: .15, s: 3, e: .35 }, b - .1, 1.85 - Math.floor(i / 4) * .3, zw - .78 + (i % 4) * .52)); s.use(b - 1.5, zw - .9, 'Maßatelier: Farben und Modelle', 'dealer', k, 1.3)
  // Läufer, Samtkordel, Motor, Champagner, Blumen, Luster
  const c0 = s.cars[Math.floor(n / 2)], zk = Math.max(1.5, c0.z - 3.7); if (n % 2) kordel(s, -1.3, zk + .3, 1.3, zk + .3, S.bord); s.box(S.bord === 'schwarz' ? 'anthrazit' : S.bord, 1.2, .012, d - 3.4, 2, .01, 2.6).box('gold', .18, .012, d - 3.4, .03, .014, 2.6).box('gold', 2.22, .012, d - 3.4, .03, .014, 2.6); motor(s, a + .95, d - 4.9); sekt(s, 2, 1.06, d - 1.45); strauss(s, .1, 1.06, d - 1.35, .55); strauss(s, b - 2.4, .42, d - 2.1, .32)
  if (S.kristall) luster(s, 0, c0.z, h, h - .95, 1.05); leuchten(s, A, S.licht, 1.5, 2)
}
/** Läden: Deckenfelder mit Lichtvoute, Goldintarsien im Boden, Kristallluster */
export const ladenprunk = (o: { m?: MK | Mat; luster?: number; boden?: boolean; sekt?: [number, number, number] } = {}) => (s: Site, { w, d, h }: SiteDef) => {
  const A: L[] = [], nx = Math.max(1, Math.round(w / 5.2)), nz = Math.max(1, Math.round(d / 5)), W = (w - .5) / nx, Z = (d - .7) / nz; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + .25 + (i + .5) * W, z = .4 + (j + .5) * Z; feld(s, A, x - W / 2 + .1, x + W / 2 - .1, z - Z / 2 + .1, z + Z / 2 - .1, h, o.m ?? 'lack', .09, .34) }
  if (o.boden !== false) { for (const e of [.5, .62]) { for (const u of [-1, 1]) s.box('gold', u * (w / 2 - e), .003, d / 2, .018, .004, d - 2 * e); s.box('gold', 0, .003, e, w - 2 * e, .004, .018).box('gold', 0, .003, d - e, w - 2 * e, .004, .018) } s.box('gold', 0, .004, d / 2, 1.5, .004, 1.5, { ry: PI / 4 }).box('nero', 0, .005, d / 2, 1.44, .004, 1.44, { ry: PI / 4 }) }
  if (o.luster) luster(s, 0, d / 2, h, h - .75, o.luster); if (o.sekt) sekt(s, ...o.sekt); leuchten(s, A, 0xffe4bc, 1.1, 1.8)
}
