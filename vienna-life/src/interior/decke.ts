import * as THREE from 'three'
import type { MK, Mat, Site } from './build'
import { leuchten } from './licht'
/** Lichtdecken und Kristall: eigenes Modul, damit villen.ts und residenz.ts es ohne Kreisimport nutzen können */
export type L = [number, number, number, number, number, number]
export const rahmen = (A: L[], x0: number, x1: number, z0: number, z1: number, y: number, t = .05) => { A.push([(x0 + x1) / 2, y, z0, x1 - x0, .03, t], [(x0 + x1) / 2, y, z1, x1 - x0, .03, t], [x0, y, (z0 + z1) / 2, t, .03, z1 - z0], [x1, y, (z0 + z1) / 2, t, .03, z1 - z0]) }
/** Abgehängtes Deckenfeld: Rahmen, Goldkante und Lichtlinie */
export function feld(s: Site, A: L[], x0: number, x1: number, z0: number, z1: number, h: number, m: MK | Mat, tief = .1, breit = .42) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0; for (const u of [-1, 1]) { s.box(m, cx, h - tief, cz + u * (d / 2 - breit / 2), w, tief, breit).box(m, cx + u * (w / 2 - breit / 2), h - tief, cz, breit, tief, d - 2 * breit); s.box('gold', cx, h - tief - .006, cz + u * (d / 2 - breit - .012), w - 2 * breit, .02, .024).box('gold', cx + u * (w / 2 - breit - .012), h - tief - .006, cz, .024, .02, d - 2 * breit) } rahmen(A, x0 + breit + .05, x1 - breit - .05, z0 + breit + .05, z1 - breit - .05, h - .03, .05)
}
/** Kristallkaskade fürs Treppenhaus: Tropfen an feinen Drähten, als Spirale */
export function kaskade(s: Site, x: number, z: number, oben: number, lang: number, r: number, n = 54) {
  s.cyl('gold', x, oben - .06, z, r + .12, .06, r + .12, 48); for (let i = 0; i < n; i++) { const t = i * 2.4, q = r * Math.sqrt((i + .5) / n), l = lang * (.35 + .65 * ((i * 29 % n) / n)), X = x + Math.cos(t) * q, Z = z + Math.sin(t) * q; s.cyl('chrom', X, oben - .06 - l, Z, .0025, l, .0025, 4); i % 3 ? s.geo(new THREE.OctahedronGeometry(.05).scale(1, 1.8, 1), { l: 5, c: 0xf4f8ff, r: .02, s: 6, e: .25 }, X, oben - .12 - l, Z, t) : s.ball('licht', X, oben - .1 - l, Z, .035) }
}
/** Wohnräume in Villen und Penthäusern: Lichtfelder an der Decke, im Landhaus und Jugendstil mit Stuck und Gold */
export function wohnprunk(s: Site, hoehe: (r: { x0: number; x1: number; z0: number; z1: number; y?: number; name: string }) => number, m: MK | Mat, c = 0xffdcae) {
  const A: L[] = []; for (const r of s.raeume) { const w = r.x1 - r.x0, d = r.z1 - r.z0, h = hoehe(r as any); if (!h || w < 2.6 || d < 2.6 || w * d < 11) continue; const br = Math.min(.5, Math.min(w, d) * .13); feld(s, A, r.x0 + .12, r.x1 - .12, r.z0 + .12, r.z1 - .12, h, m, .085, br) } leuchten(s, A, c, .9, 1.7)
}
/** Wandfelder auf durchgehenden Wandstücken: Goldrahmen im Landhaus und Jugendstil, Steinplatten mit Goldfuge in den modernen Häusern.
 *  Fenster und Türen bleiben frei, weil nur Wandstücke zählen, die vom Boden bis über Kopfhöhe reichen. */
export function wandprunk(s: Site, wo: RegExp, modern: boolean, stein: MK | Mat, hoehe = 3.1) {
  const W = s.coll.slice(); for (const r of s.raeume) { if (!wo.test(r.name)) continue; const y = r.y ?? 0; for (const side of [0, 1, 2, 3]) { const quer = side > 1, p = [r.x0, r.x1, r.z0, r.z1][side], u = side % 2 ? -1 : 1, lo = (quer ? r.x0 : r.z0) + .16, hi = (quer ? r.x1 : r.z1) - .16
    for (const c of W) { if (c.y0 > y + .25 || c.y1 < y + 2.6) continue; const [d0, d1, a, b] = quer ? [c.z0, c.z1, c.x0, c.x1] : [c.x0, c.x1, c.z0, c.z1]; if (d1 - d0 > .4 || d0 > p + .12 || d1 < p - .12 || b - a < 1) continue; const q0 = Math.max(a + .1, lo), q1 = Math.min(b - .1, hi), l = q1 - q0; if (l < .9) continue; const F = u > 0 ? d1 : d0, n = Math.max(1, Math.round(l / (modern ? 1.5 : 1.25))), t = l / n, set = (m: MK | Mat, q: number, yy: number, bw: number, bh: number, tief: number) => quer ? s.box(m, q, y + yy, F + u * tief / 2, bw, bh, tief) : s.box(m, F + u * tief / 2, y + yy, q, tief, bh, bw)
      for (let i = 0; i < n; i++) { const m = q0 + (i + .5) * t; if (modern) { set(stein, m, .1, t - .012, hoehe - .2, .012); set('gold', q0 + i * t, .1, .012, hoehe - .2, .01) } else { const B = t - .24; for (const [y0, y1] of [[.22, .84], [1, hoehe - .32]]) { set('gold', m, y0, B, .022, .024); set('gold', m, y1, B, .022, .024); for (const e of [-1, 1]) set('gold', m + e * (B / 2 - .011), y0, .022, y1 - y0, .024); set(stein, m, y0 + .05, B - .1, y1 - y0 - .08, .01) } } } if (modern) set('gold', q1, .1, .012, hoehe - .2, .01) } } }
}
