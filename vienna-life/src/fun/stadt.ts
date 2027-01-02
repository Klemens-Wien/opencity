import * as THREE from 'three'
import type { Tasks } from '../game/jobs'
import type { Game } from '../game/game'
import type { UI } from '../game/ui'
import * as S from '../game/state'
import { euro } from '../vehicles/data'
import { WELT } from '../reise/ziel'
import { CURB, Surf } from '../world/format'
import { RadFahrt } from './dubai'
import { Weltstadt, type Ebene } from './weltstadt'
import type { P2 } from './wahrzeichen'
/** London, New York, Paris, Zürich: Wahrzeichen, Aussichtsterrassen und das Riesenrad an der Themse */
export interface StadtStand { oben?: string[]; rad?: number }
export const STAEDTE = ['london', 'newyork', 'paris', 'zuerich']
const st0 = (s: S.State): StadtStand => s.stadt ??= {}
export class Stadt {
  W: Weltstadt | null = null; oben: Ebene | null = null
  constructor(private T: Tasks) { const g = this.g; if (!STAEDTE.includes(WELT.id)) return; this.W = new Weltstadt(g.world); g.scene.add(this.W.root); g.parts.push(this); g.offers.push(put => this.biete(put)); g.onReset.push(() => { this.oben = null }) }
  get g(): Game { return this.T.g }
  update(dt: number) { const g = this.g, W = this.W; if (!W) return; const c: THREE.Vector3 = g.cam.position; W.root.visible = !g.tr.under; W.lauf(dt, g.t, g.sky.night, c, g.sky.hour, g.ride instanceof RadFahrt ? 6 : 1); const e = this.oben; if (e && (Math.hypot(g.p.x - e.x, g.p.z - e.z) > 140 || g.p.y < e.y - 8)) this.oben = null }
  private biete(put: (x: number, z: number, r: number, label: string, cb: () => void, y?: number) => void) {
    const g = this.g, p = g.p, W = this.W; if (!W || g.ride || g.car || g.site) return; if (this.oben) { put(p.x, p.z, 3, 'Mit dem Lift hinunter', () => this.runter()); return } const hier = (c: P2, r: number, t: string, f: () => void) => { if (Math.hypot(p.x - c[0], p.z - c[1]) < r) put(p.x + Math.sin(p.yaw) * .5, p.z + Math.cos(p.yaw) * .5, 2, t, f) }
    const nah = W.ebenen.filter(e => Math.hypot(p.x - e.ab[0], p.z - e.ab[1]) < e.r); if (nah.length === 1) hier(nah[0].ab, nah[0].r, nah[0].n, () => void this.hinauf(nah[0], true)); else if (nah.length) hier(nah[0].ab, nah[0].r, nah[0].n.split(',')[0] + ': hinauf', () => void this.wahl(nah)); const E = W.einstieg; if (E) hier(E, 26, `London Eye: eine Runde, ${euro(36)}`, () => this.rad())
  }
  private async wahl(L: Ebene[]) { const i = await this.g.ui.ask(L[0].n.split(',')[0], 'Wie hoch möchtest du hinauf?', L.map(e => ({ t: `${e.n.split(', ')[1] ?? e.n}, ${euro(e.preis)}`, s: e.text })), { cancel: 'Nicht jetzt' }); if (i >= 0) await this.hinauf(L[i], false) }
  private async hinauf(e: Ebene, frag: boolean) { const g = this.g; if (frag && await g.ui.ask(e.n, e.text + '.', [`Hinauf, ${euro(e.preis)}`], { cancel: 'Nicht jetzt' }) !== 0) return; if (!S.pay(g.st, e.preis, e.n)) { g.ui.toast('Dafür reicht dein Geld nicht.', 'warn'); return } g.snd.cash(); const o = st0(g.st); o.oben ??= []; if (!o.oben.includes(e.id)) o.oben.push(e.id); g.fade(() => { this.setz(e.x, e.z, e.y, e.yaw); this.oben = e; g.ui.place(e.n, e.km + ' über der Stadt') }) }
  private setz(x: number, z: number, y: number, yaw: number) { const g = this.g, p = g.p; p.x = x; p.z = z; p.y = y; p.yaw = yaw; p.vy = 0; p.air = false; g.rig.yaw = yaw; g.rig.snap(); for (const f of g.followers) { f.x = x + .9; f.z = z + .4; f.y = y } }
  private runter() { const g = this.g, e = this.oben; if (!e) return; g.fade(() => { const o = this.frei(...e.ab); this.setz(o[0], o[1], g.gy(o[0], o[1], g.world.ground.terrain(o[0], o[1]) + .6).y || g.world.ground.terrain(o[0], o[1]) + CURB, e.yaw); this.oben = null }) }
  private frei(x: number, z: number): P2 { const G = this.g.world.ground; for (let r = 0; r < 90; r += 4) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; if (G.surface(X, Z) !== Surf.Water && !(G.top(X, Z) > G.terrain(X, Z) + 1)) { const q = { x: X, z: Z }; if (!G.pushCircle(q, .8, G.terrain(X, Z))) return [X, Z] } } return [x, z] }
  private rad() { const g = this.g; if (!S.pay(g.st, 36, 'London Eye')) { g.ui.toast('Dafür reicht dein Geld nicht.', 'warn'); return } g.snd.cash(); const o = st0(g.st); o.rad = (o.rad ?? 0) + 1; const a: [number, number, number] = [g.p.x, g.p.z, g.p.y]; g.fade(() => { g.ride = new RadFahrt(g, a, this.W!, 'London Eye', 135) }) }
  /** Handy: Sehenswürdigkeiten der Stadt mit Hinfahrt */
  seite(u: UI, B: HTMLElement) {
    const g = this.g, n = st0(g.st), W = this.W, L: [string, string, string, P2, boolean][] = []; if (!W) { B.innerHTML = '<h2>Sehenswert</h2><p class="lead">Die Seite zeigt Erlebnisse, sobald du in London, New York, Paris oder Zürich bist.</p>'; return } if (W.einstieg) L.push(['London Eye', 'Eine Runde im Riesenrad an der Themse, 135 Meter hoch.', euro(36), W.einstieg, !!n.rad]); for (const e of W.ebenen) L.push([e.n, e.text + '.', euro(e.preis), e.ab, !!n.oben?.includes(e.id)]); const weg = new Set(W.ebenen.map(e => e.n.split(',')[0])); for (const [t, x, z] of WELT.orte) if (![...weg].some(w => w.includes(t) || t.includes(w))) L.push([t, 'Sehenswürdigkeit zum Herumgehen und Fotografieren.', 'frei zugänglich', [x, z], false])
    B.innerHTML = `<h2>${WELT.name}</h2><p class="lead">Aussichtsterrassen und Sehenswürdigkeiten. Der Wagen bringt dich hin.</p><div class="grid">${L.map((q, i) => `<div class="it"><b class="t">${q[0]}</b><span>${q[1]}</span><span class="num">${q[2]}${q[4] ? ' · schon besucht' : ''}</span><div class="row"><button class="btn sm pri" data-f="${i}">Hinfahren</button><button class="btn sm" data-w="${i}">Route</button></div></div>`).join('')}</div>`
    u.on(B, d => { const q = L[+(d.f ?? d.w ?? -1)]; if (!q) return; if (d.w) { g.setWay(q[3][0], q[3][1], q[0]); u.close(); return } if (g.ride || g.car) { u.toast(g.ride ? 'Steig zuerst aus.' : 'Steig zuerst aus dem Auto.', 'warn'); return } u.close(); this.oben = null; g.travel(q[3][0], q[3][1], q[0], 35, () => { const f = this.frei(g.p.x, g.p.z); this.setz(f[0], f[1], g.gy(f[0], f[1], g.world.ground.terrain(f[0], f[1]) + .6).y, g.p.yaw) }) })
  }
}
