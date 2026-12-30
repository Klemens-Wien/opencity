import type { Site, MK } from './build'
import { shell, counter, col, type SiteDef } from './sites'
const PI = Math.PI
/** Ausbaustufe des eigenen Clubs (0 bis 2), vom Spiel gesetzt */
export const club = { level: () => 0 }
const glow = (c: number, e = 3) => ({ l: 5, c, e, r: 1, s: 3 })
/** Nachtclub: Tanzfläche mit Lichtboden, DJ-Pult, Bar und Sitznischen */
export const nachtclub = (s: Site, D: SiteDef) => {
  const { w, d, h } = D, a = -w / 2, b = w / 2, lv = club.level(), N = [0xff2f7a, 0x2fb6ff, 0x9a4dff, 0x26e0a8], dance: MK = 'nero'; s.amb = .34; shell(s, w, d, h, 'anthrazit', 'epoxy', [], false, 'schwarz')
  s.marks.in = { x: a + 2.2, z: 2, yaw: .2 }; s.box('schwarz', a + 1.6, 0, .14, 2, 2.4, .08).box('chrom', a + 1.6, 1, .2, .04, .7, .05).box(glow(0xff2f7a), a + 1.6, 2.45, .16, 2.2, .06, .06); s.use(a + 1.6, .6, 'Hinausgehen', 'exit', undefined, 1.4)
  // Garderobe
  counter(s, a + 1.6, 4.3, 2.4, .5, 'nuss', 'nero', 1.05); s.box('nuss', a + 1.6, 0, 5.4, 3, h, .12, { solid: true }); for (let i = 0; i < 9; i++) s.box({ l: 6, c: [0x2d3a4a, 0x6b2430, 0x4a4a42, 0xb09a78][i % 4], r: .95, s: .6 }, a + .7 + i * .2, .8, 5.2, .1, .8, .25, { r: .02 }); s.npc.push({ x: a + 1.6, z: 4.85, yaw: PI, role: 'bank' })
  // Tanzfläche: Lichtfelder
  const cx = 1.4, cz = 6.4, n = 6; s.box('schwarz', cx, 0, cz, 6.6, .05, 6.6); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s.box((i + j) % 2 ? dance : glow(N[(i * 2 + j * 3) % (lv ? 4 : 2)], .55 + ((i * 7 + j * 5) % 3) * .3), cx + (i - 2.5) * 1.06, .05, cz + (j - 2.5) * 1.06, 1, .012, 1)
  for (const x of [cx - 3.6, cx + 3.6]) { s.cyl('metall', x, 0, cz - 3.4, .05, h, .05, 8).cyl('metall', x, 0, cz + 3.4, .05, h, .05, 8) } s.box('metall', cx, h - .35, cz - 3.4, 7.2, .08, .08).box('metall', cx, h - .35, cz + 3.4, 7.2, .08, .08).box('metall', cx - 3.6, h - .35, cz, .08, .08, 6.8).box('metall', cx + 3.6, h - .35, cz, .08, .08, 6.8)
  for (let i = 0; i < 6; i++) for (const q of [-1, 1]) s.cyl('schwarz', cx - 3 + i * 1.2, h - .62, cz + q * 3.4, .09, .22, .07, 12).cyl(glow(N[i % 4], 6), cx - 3 + i * 1.2, h - .635, cz + q * 3.4, .075, .02, .075, 12); s.ball({ l: 5, c: 0xffffff, r: .05, m: 1, s: 3 }, cx, h - .8, cz, .38).cyl('chrom', cx, h - .45, cz, .01, .45, .01, 6)
  s.lamp(cx - 2, h - .8, cz - 1.6, 26, N[0], 9).lamp(cx + 2, h - .8, cz + 1.6, 26, N[1], 9).lamp(cx, h - 1, cz + 2.6, 18, N[2], 9)
  // DJ-Bühne mit Lichtwand
  const dz = d - 1.4; s.box('schwarz', cx, 0, dz, 6.4, .35, 2.6, { solid: true }); s.box('schwarz', cx, .35, dz - .5, 2.6, .85, .7).box(glow(N[0], 2.2), cx, .5, dz - .86, 2.3, .05, .02).box(glow(N[1], 2.2), cx, .9, dz - .86, 2.3, .05, .02).box('chrom', cx, 1.2, dz - .5, 2.7, .04, .8); for (const q of [-.7, .7]) s.cyl('schwarz', cx + q, 1.24, dz - .5, .24, .04, .24, 28).cyl('chrom', cx + q, 1.28, dz - .5, .19, .01, .19, 28); s.box('metall', cx, 1.24, dz - .5, .5, .06, .45)
  s.npc.push({ x: cx, z: dz + .25, y: .35, yaw: PI, role: 'dj', clip: 'idle_breathe_01' }); for (let i = 0; i < 16; i++) { const e = .4 + Math.abs(Math.sin(i * 1.7)) * 2.4; s.box(glow(N[i % 4], 1.6), cx - 3 + i * .4, .5, d - .16, .26, e, .05) } for (const x of [cx - 3.7, cx + 3.7]) { s.box('schwarz', x, 0, dz - .3, .9, 2.1, .8, { solid: true }); for (const y of [.42, 1.05, 1.62]) s.geo(coneR(y < 1.5 ? .28 : .14), 'anthrazit', x, y, dz - .71, 0, PI / 2) }
  // Bar
  const bx = b - 1.7, bz = 5.2; s.box('nuss', bx, 0, bz, .75, 1.06, 6, { solid: true }).box('nero', bx, 1.06, bz, .9, .05, 6.1, { r: .01 }).box(glow(N[1], 2.4), bx - .39, .16, bz, .02, .04, 5.9).box(glow(N[0], 2.4), bx - .4, .98, bz, .02, .03, 5.9); s.shelf(b - .3, bz, -PI / 2, 5.4, 2.4, 'nero', 'flasche').box(glow(0xffc070, 1.8), b - .13, .4, bz, .02, 2, 5.2); s.npc.push({ x: b - .95, z: bz - 1.2, yaw: -PI / 2, role: 'bar' }); if (lv) s.npc.push({ x: b - .95, z: bz + 1.6, yaw: -PI / 2, role: 'bar' })
  for (let i = 0; i < 5; i++) { const z = bz - 2.3 + i * 1.15; s.cyl('chrom', bx - .85, 0, z, .18, .02, .18, 16).cyl('chrom', bx - .85, 0, z, .03, .7, .03, 10).cyl('lederS', bx - .85, .7, z, .19, .08, .19, 18) } s.use(bx - 1.2, bz, 'An der Bar bestellen', 'clubbar', undefined, 2).lamp(bx - .4, 2.5, bz, 14, 0xffb070, 7)
  // Sitznischen und Lounge
  for (let i = 0; i < (lv ? 3 : 2); i++) { const z = 7 + i * 2.3; if (z > d - 1) break; s.sofa(a + .75, z, PI / 2, 1.8, i % 2 ? 'samt' : 'bord').round(a + 1.95, z, .36, 'nero', .45, 'gold').lamp(a + 1.6, 1.8, z, 5, [0xff80a0, 0x80c0ff, 0xb080ff][i], 4); s.ball(glow(0xffc890, 2.5), a + 1.95, .56, z, .055); if (i < 2) s.npc.push({ x: a + .8, z, yaw: PI / 2, role: 'gast', clip: 'sit_chair_idle_neutral_01' }) } s.use(a + 2.4, 8.2, 'Hinsetzen', 'sit', { x: a + .8, z: 8.6, yaw: PI / 2 }, 1.2)
  const P: [number, number][] = [[-2, -1.6], [-.6, -2.2], [1.3, -1.7], [2.3, .2], [-2.2, .9], [.5, 1.4], [-1, 2.3], [1.9, 2.2], [-.3, -.4], [2.6, -2.4], [-2.7, 2.4]]; P.slice(0, 7 + lv * 2).forEach(([x, z], i) => s.npc.push({ x: cx + x, z: cz + z, yaw: i * 1.9, role: 'tanz', clip: 'idle_breathe_01' }))
  s.use(cx, cz, 'Tanzen', 'dance', undefined, 1.8).use(cx, dz - 2, 'Musikwunsch an den DJ', 'dj', undefined, 1.3).use(a + 3.9, 6.4, 'Büro des Clubs', 'cluboffice', undefined, 1); s.box('nuss', a + 3.2, 0, 5.47, .9, 2.1, .04).picture(a + 2.2, 1.7, 5.48, 0, .9, .6, 0xc02a6a); void col
}
import * as THREE from 'three'
const coneR = (r: number) => new THREE.CylinderGeometry(r, r * .55, .05, 24)
