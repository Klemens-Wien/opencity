import * as THREE from 'three'
import type { Game } from '../game/game'
import type { Flow } from '../game/flow'
import { Actor } from '../people/people'
import { LOOK, type Look } from '../people/look'
import { uniform } from '../people/uniform'
/** Figuren der Geschichte. Alle Personen und Firmen sind frei erfunden. */
export type Rolle = 'mira' | 'arndt' | 'sedlak' | 'juri' | 'thalhammer' | 'lena' | 'pavel'
const L = (avatar: string, top: string, leg: string, o: Partial<Look> = {}): Look => ({ ...LOOK, avatar, top, leg, shoe: '#1a1512', on: [.88, .9, 1, 0], size: 1, ...o })
export const CAST: Record<Rolle, { n: string; wer: string; look: () => Look }> = {
  mira: { n: 'Mira Hollub', wer: 'Journalistin beim „Stadtblatt“', look: () => L('Female_Adult_07', '#7a2c34', '#23262e') },
  arndt: { n: 'Viktor Arndt', wer: 'Chef der Nordlicht Holding', look: () => ({ ...LOOK, avatar: 'Business_Male_05', on: [0, 0, 0, 0], size: 1.03 }) },
  sedlak: { n: 'Chefinspektorin Sedlak', wer: 'Landeskriminalamt', look: () => ({ ...LOOK, avatar: 'Business_Female_03', on: [0, 0, 0, 0], size: 1 }) },
  juri: { n: 'Juri Banek', wer: 'genannt „der Uhrmacher“', look: () => L('Male_Adult_13', '#3b3a30', '#2a241e', { glasses: 1 }) },
  thalhammer: { n: 'Oberst Thalhammer', wer: 'Bundesheer', look: () => ({ ...uniform('heerbarett', () => .55), size: 1.03 }) },
  lena: { n: 'Lena', wer: 'Schrauberin', look: () => L('Female_Adult_13', '#28445c', '#1c1f26') },
  pavel: { n: 'Pavel', wer: 'Fotograf', look: () => L('Male_Adult_05', '#c9a15a', '#2d3a4a', { hat: 1 }) }
}
export class Figur { constructor(public a: Actor, public x: number, public y: number, public z: number, public yaw: number, public name: string) { a.group.position.set(x, y, z); a.group.rotation.y = yaw } weg() { this.a.dispose() } }
/** Szenen mit eigener Kamera, Untertiteln und Balken. Überspringen ist immer möglich. */
export class Regie {
  F = new Set<Figur>(); private box: HTMLElement; on = false; private skip = false; private weiter = false; private cut = 0
  constructor(public g: Game) {
    const b = this.box = document.createElement('div'); b.id = 'sz'; b.innerHTML = '<i></i><i></i><div class="un"><b></b><p></p><small></small></div><button class="btn sm">Überspringen</button>'; document.getElementById('hud')!.parentElement!.append(b); b.querySelector('button')!.onclick = e => { e.stopPropagation(); this.skip = true }; b.onclick = () => { this.weiter = true }
    window.addEventListener('keydown', (e: KeyboardEvent) => { if (!this.on) return; if (e.code === 'Escape' || e.code === 'Backspace') { this.skip = true; e.preventDefault(); e.stopImmediatePropagation() } else if (['Space', 'Enter', 'KeyE'].includes(e.code)) { this.weiter = true; e.preventDefault(); e.stopImmediatePropagation() } }, true); g.late.push(dt => { for (const f of this.F) f.a.update(dt) })
  }
  async figur(f: Flow | null, r: Rolle, x: number, z: number, yaw?: number) { const g = this.g, y = g.site && !g.site.outdoor ? g.p.y : g.street(x, z, g.world.ground.terrain(x, z) + 1).y, q = new Figur(await Actor.create(CAST[r].look(), false), x, y, z, yaw ?? Math.atan2(g.p.x - x, g.p.z - z), CAST[r].n); q.a.play('idle_breathe_01', 0); g.scene.add(q.a.group); this.F.add(q); f?.onEnd(() => this.raus(q)); return q }
  raus(q: Figur) { if (this.F.delete(q)) q.weg() }
  /** Gespräch: Zeilen als [Sprecher, Text]; „Du“ ist die Spielfigur */
  async szene(q: Figur, T: [string, string][]) {
    const g = this.g, p = g.p; this.on = true; this.skip = false; g.ui.modal = true; g.input.unlock(); document.body.classList.add('szene'); const d = Math.hypot(q.x - p.x, q.z - p.z) || 1; if (d > 2.2 || d < 1) { const k = 1.55 / d; let n = { x: q.x + (p.x - q.x) * k, z: q.z + (p.z - q.z) * k }; if (!(g.site && !g.site.outdoor)) g.world.ground.pushCircle(n, .3, p.y + .2); p.x = n.x; p.z = n.z } const yaw = Math.atan2(q.x - p.x, q.z - p.z); p.yaw = yaw; q.yaw = q.a.group.rotation.y = yaw + Math.PI; g.me.group.position.set(p.x, p.y, p.z); g.me.group.rotation.y = yaw
    try { for (const [who, t] of T) { if (this.skip) break; const du = who === 'Du', A = du ? g.me : q.a, B = du ? q.a : g.me; A.play('gestic_talk_relaxed_01'); B.play('gestic_listen_neutral_01'); this.shot(du ? { x: p.x, y: p.y, z: p.z } : q, du ? q : p); this.box.classList.add('on'); this.box.querySelector('b')!.textContent = du ? g.st.name || 'Du' : who; this.box.querySelector('p')!.textContent = t; this.box.querySelector('small')!.textContent = g.input.touch ? 'Tippen: weiter' : 'Leertaste: weiter'; this.weiter = false; const end = performance.now() + 1500 + t.length * 52; while (!this.weiter && !this.skip && performance.now() < end) await new Promise(r => setTimeout(r, 40)); q.a.play('idle_breathe_01'); g.me.play('idle_breathe_01') } } finally { this.box.classList.remove('on'); this.on = false; g.fixCam = null; g.rig.base = g.set.fov; g.ui.modal = false; g.input.flush(); document.body.classList.remove('szene'); g.rig.yaw = yaw; g.rig.snap() }
  }
  private shot(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, fx = dx / d, fz = dz / d, s = this.cut++ % 3 === 2 ? -1 : 1, r = this.cut % 3 === 0 ? 2.5 : 1.75, w = .62 * s, X = a.x + (fx * Math.cos(w) - fz * Math.sin(w)) * r, Z = a.z + (fz * Math.cos(w) + fx * Math.sin(w)) * r; const g = this.g, k = g.site && !g.site.outdoor ? 1 : Math.max(.45, g.world.ground.ray(a.x, a.z, X, Z, a.y + 1.4)); g.fixCam = [a.x + (X - a.x) * k, a.y + 1.62, a.z + (Z - a.z) * k, a.x, a.y + 1.52, a.z, 38] }
  /** Kamerafahrt über einen Ort */
  async flug(from: THREE.Vector3, to: THREE.Vector3, look: THREE.Vector3, sec: number, text?: [string, string]) { const g = this.g; this.on = true; this.skip = false; g.ui.modal = true; document.body.classList.add('szene'); this.box.classList.add('on'); this.box.querySelector('b')!.textContent = text?.[0] ?? ''; this.box.querySelector('p')!.textContent = text?.[1] ?? ''; this.box.querySelector('small')!.textContent = ''; const t0 = performance.now(); try { for (;;) { const k = Math.min(1, (performance.now() - t0) / 1000 / sec), e = k * k * (3 - 2 * k), v = from.clone().lerp(to, e); g.fixCam = [v.x, v.y, v.z, look.x, look.y, look.z, 46]; if (k >= 1 || this.skip) break; await new Promise(r => requestAnimationFrame(r)) } } finally { this.box.classList.remove('on'); this.on = false; g.fixCam = null; g.rig.base = g.set.fov; g.ui.modal = false; g.input.flush(); document.body.classList.remove('szene') } }
}
