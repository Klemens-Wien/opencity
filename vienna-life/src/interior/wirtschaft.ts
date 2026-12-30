import * as THREE from 'three'
import { counter, door, monitor, shell, type SiteDef } from './sites'
import { sign } from './oeff'
import type { Site } from './build'
import { AUSHANG } from './aushang'
const PI = Math.PI, col = (c: number, r = .7) => ({ l: 1, c, r, s: 1.2 }) as any
const schirm = (s: Site, x: number, y: number, z: number, ry: number, w: number, h: number, mal: (c: CanvasRenderingContext2D, W: number, H: number) => void, takt = 0) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d')!; mal(g, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: 0xd8d8d8 })); m.position.set(x + Math.sin(ry) * .06, y + h / 2, z + Math.cos(ry) * .06); m.rotation.y = ry; s.extras.push(m); s.box('schwarz', x, y - .05, z, w + .14, h + .1, .08, { ry })
  if (takt) { let l = performance.now(); m.onBeforeRender = () => { const n = performance.now(); if (n - l < takt) return; l = n; mal(g, c.width, c.height); t.needsUpdate = true } }
}
const tafel = (von: number, zahl: number) => (g: CanvasRenderingContext2D, W: number, H: number) => { const L = AUSHANG.kurse().slice(von, von + zahl), h = H / (zahl + .4); g.fillStyle = '#0b1220'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; L.forEach((k, i) => { const y = h * (i + .7); g.fillStyle = i % 2 ? '#111c30' : '#0b1220'; g.fillRect(0, y - h / 2, W, h); g.font = `600 ${h * .5}px sans-serif`; g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.fillText(k.n, 28, y); g.textAlign = 'right'; g.fillText(k.p.toFixed(2).replace('.', ','), W * .74, y); g.fillStyle = k.h >= 0 ? '#8ff09a' : '#ff9a86'; g.fillText(`${k.h >= 0 ? '▲' : '▼'} ${Math.abs(k.h * 100).toFixed(1).replace('.', ',')} %`, W - 28, y) }) }
export const boersensaal = (s: Site, D: SiteDef) => {
  const { w, d, h } = D, a = -w / 2, b = w / 2; s.amb = .5; shell(s, w, d, h, 'creme', 'marmor', [[a + 4.6, 3, 1, h - 2, 'gross'], [b - 4.6, 3, 1, h - 2, 'gross']], true); door(s, 0)
  // Säulengang mit Galerie
  for (const u of [-1, 1]) { for (let i = 0; i < 6; i++) { const x = u * (w / 2 - 3.2), z = 3 + i * (d - 6) / 5; s.lathe('marmor', x, 0, z, [[.46, 0], [.46, .18], [.36, .3], [.32, h - 1.5], [.46, h - 1.25], [.46, h - 1.1]]).block(x - .4, x + .4, z - .4, z + .4) } s.box('creme', u * (w / 2 - 3.2), h - 1.1, d / 2, .8, .7, d - .4).box('gold', u * (w / 2 - 3.63), h - .5, d / 2, .05, .06, d - .4) }
  for (const u of [-1, 1]) { const x = u * (w / 2 - .13); s.box('nuss', x, 0, d / 2, .06, 1.25, d - .3).box('gold', x, 1.25, d / 2, .08, .05, d - .3); for (let i = 0; i < 5; i++) { const z = 3 + (i + .5) * (d - 6) / 5; s.box('nuss', x, 2.2, z, .08, 3.4, 3.2).box(i % 2 ? 'bord' : 'samt', x - u * .05, 2.35, z, .02, 3.1, 2.9); for (let k = 0; k < 4; k++) s.box('gold', x - u * .06, 3, z + u * (k - 1.5) * .42, .02, .35 + k * .38, .22) } }
  // Runder Handelsplatz
  s.cyl('nero', 0, 0, d * .5, 4.3, .02, 4.3, 48).cyl('nuss', 0, 0, d * .5, 1.6, 1.08, 1.6, 40).cyl('marmor', 0, 1.08, d * .5, 1.72, .05, 1.72, 40).block(-1.7, 1.7, d * .5 - 1.7, d * .5 + 1.7); for (let i = 0; i < 4; i++) { const t = i * PI / 2 + PI / 4; monitor(s, Math.sin(t) * 1.1, 1.13, d * .5 + Math.cos(t) * 1.1, t) } s.cyl('gold', 0, 1.13, d * .5, .05, 1.5, .05, 12)
  for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2 + .3; s.npc.push({ x: Math.sin(t) * 2.7, z: d * .5 + Math.cos(t) * 2.7, yaw: t + PI, role: i % 2 ? 'kollege' : 'seller', clip: ['cell_phone_textmessage', 'gestic_talk_neutral_01', 'gestic_listen_neutral_01', 'gestic_talk_relaxed_01'][i % 4] }) }
  // Kurstafeln und Schalter
  schirm(s, -w * .165, 3.1, d - .2, PI, w * .31, 4.1, tafel(0, 19), 1500); schirm(s, w * .165, 3.1, d - .2, PI, w * .31, 4.1, tafel(19, 19), 1500); counter(s, 0, d - 2.8, 8, .8, 'nuss', 'nero', 1.12); for (const x of [-2.4, 0, 2.4]) { monitor(s, x, 1.12, d - 2.65, PI); s.npc.push({ x: x + .5, z: d - 1.7, yaw: PI, role: 'bank' }) } s.use(0, d - 3.9, 'Aktien handeln', 'boerse', undefined, 3)
  s.lathe('gold', b - 5.4, 1.5, d - 2.4, [[.34, 0], [.3, .08], [.2, .34], [.1, .46], [0, .48]]).box('nuss', b - 5.4, 0, d - 2.4, .5, 1.3, .5, { solid: true }).cyl('gold', b - 5.4, 1.3, d - 2.4, .04, .7, .04, 10); s.use(b - 5.4, d - 3.4, 'Börsenglocke', 'boerse', undefined, 1.4)
  for (const u of [-1, 1]) for (const z of [5, d - 6]) s.sofa(u * (w / 2 - 1), z, -u * PI / 2, 2, 'leder').plant(u * (w / 2 - .8), z + 2.2, 1.8); sign(s, 0, h - 1.6, d - .17, PI, 'BÖRSENSAAL', 5.4, '#2a1a10', '#f4c95d')
  s.pendant(0, d * .5, h, 2.6, 'luster', 60).lamp(0, h - .8, 5, 40, 0xffeed8).lamp(0, h - .8, d - 4, 44, 0xffeed8).lamp(a + 2, h - 1.4, d / 2, 26, 0xffeed8).lamp(b - 2, h - 1.4, d / 2, 26, 0xffeed8)
}
