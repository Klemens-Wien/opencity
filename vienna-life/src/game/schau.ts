import type * as THREE from 'three'
import type { Game } from './game'
import { Site } from '../interior/build'
import { PLACES, SITES, siteDef } from '../interior/sites'
import { VORBAU, type Vorbau } from '../interior/luxus'
import { U } from '../render/materials'
/** Vorbauten an echten Fassaden (Portale, Markisen, Gerüste) und Schaufenster, durch die man in den echten Raum sieht */
export class Schau {
  vor = new Map<string, Site>(); /** gerade einsehbare Räume */ offen: (Site | null)[] = [null, null]; private tick = 0; private L: Vorbau[]; private D = SITES.filter(d => d.schau)
  constructor(private g: Game) { this.L = VORBAU }
  has(s: Site | null | undefined) { return !!s && this.offen.includes(s) }
  /** Raum, der sich gerade ohne Überblendung betreten lässt */
  frei(id: string) { return this.offen.some(s => s?.id === id) }
  update(dt: number) {
    const g = this.g, c = g.cam.position; for (const s of g.plots) if (s.nah) { const B = s.bounds, [x, z] = s.toLocal(c.x, c.z), d = Math.max(B[0] - x, x - B[1], B[2] - z, z - B[3], 0), k = g.set.quality === 'niedrig' ? .55 : 1; s.nah.visible = d < 55 * k; s.nah.castShadow = d < 8 * k }
    for (const s of [...this.vor.values(), ...g.plots, ...this.offen]) if (s?.ticks.length && s.group.visible && Math.hypot(s.x - c.x, s.z - c.z) < 420) for (const f of s.ticks) f(g.t, dt)
    if ((this.tick -= dt) > 0) return; this.tick = .2; const q = g.set.quality, unten = g.tr.under || !!g.site && !g.site.outdoor, weit = q === 'niedrig' ? 260 : 420
    let neu = false; for (const v of [...this.L].sort((a, b) => Math.hypot(PLACES[a.place].x - c.x, PLACES[a.place].z - c.z) - Math.hypot(PLACES[b.place].x - c.x, PLACES[b.place].z - c.z))) { const p = PLACES[v.place], d = Math.hypot(p.x - c.x, p.z - c.z), s = this.vor.get(v.id); if (d < weit && !s && !neu) { const n = new Site('v_' + v.id, p.x, p.y, p.z, Math.atan2(-p.nx, -p.nz)); v.build(n, p); n.finish(); g.scene.add(n.group); this.vor.set(v.id, n); neu = true; if (v.wand) { const W: number[] = []; for (const [x0, z0, x1, z1, h] of v.wand) { const a = n.toWorld(x0, z0), b = n.toWorld(x1, z0), e = n.toWorld(x1, z1), f = n.toWorld(x0, z1); for (const [m, o] of [[a, b], [b, e], [e, f], [f, a]]) W.push(m[0], m[1], o[0], o[1], p.y - 1, p.y + h) } g.world.ground.addWalls(this.key(v), new Float32Array(W)) } } else if (d > weit + 60 && s) { s.group.removeFromParent(); s.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() }); this.vor.delete(v.id); g.world.ground.dropWalls(this.key(v)) } }
    // Kleinteile an Ausstellungswagen sieht man aus der Ferne nicht
    for (const [s, V] of g.show) for (const v of V) { const K = v?.group.userData.klein as THREE.Object3D[] | undefined; if (!K?.length) continue; const [x, z] = s.toWorld(v.group.position.x, v.group.position.z), on = Math.hypot(x - c.x, z - c.z) < (q === 'niedrig' ? 12 : q === 'mittel' ? 18 : 30); if (K[0].visible !== on) for (const o of K) o.visible = on }
    for (const s of this.vor.values()) s.group.visible = !g.tr.under; this.nacht()
    // Welche Räume liegen offen vor der Kamera?
    const R = q === 'niedrig' ? 42 : q === 'mittel' ? 62 : q === 'hoch' ? 85 : 110, N = q === 'niedrig' ? 1 : 2, W = unten || g.world.alt > 45 && !!g.ride ? [] : this.D.map(D => { const p = PLACES[D.place], dx = c.x - p.x, dz = c.z - p.z; return { D, d: Math.hypot(dx, dz), v: dx * p.nx + dz * p.nz } }).filter(o => o.v > .15 && o.d < R + (this.frei(o.D.id) ? 8 : 0)).sort((a, b) => a.d - b.d).slice(0, N).map(o => o.D.id)
    for (let i = 0; i < 2; i++) { const s = this.offen[i]; if (s && !W.includes(s.id)) this.zu(i) } for (const id of W) if (!this.frei(id)) { const i = this.offen.indexOf(null); if (i >= 0) { this.auf(i, id); break } }
    if (neu) this.pruefe(); for (const s of this.offen) if (s) { if (!s.group.parent) g.scene.add(s.group); if (!g.npcs.has(s)) void g.populate(s) }
  }
  /** Autotreffen: Wagen und Gäste sind nur nachts da */
  private nacht() { const g = this.g, n = g.sky.hour >= 19.5 || g.sky.hour < 5; for (const s of g.plots) { if (!s.cars.some(c => c.nacht)) continue; const V = g.show.get(s); s.cars.forEach((c, i) => { if (!c.nacht || !V?.[i]) return; V[i].group.visible = n; const b = s.coll.find((k: any) => k.key === 'c' + i); if (b) b.y1 = n ? 1.3 : -9 }); for (const q of g.npcs.get(s) ?? []) if (q.d.nacht) q.a.group.visible = n } }
  private key(v: Vorbau) { return -7000 - this.L.indexOf(v) }
  private auf(i: number, id: string) { const g = this.g, s = g.site0(id), c = s.clip; this.offen[i] = s; if (!s.group.parent) g.scene.add(s.group); (U.uSp.value[i]).set(s.x, s.y, s.z, 1); U.uSr.value[i].set(s.c, s.s); U.uS0.value[i].set(c[0], c[4], c[2]); U.uS1.value[i].set(c[1], c[5], c[3]); this.blende(id, false) }
  private zu(i: number) { const g = this.g, s = this.offen[i]!; this.offen[i] = null; U.uSp.value[i].w = 0; if (g.site !== s) { s.group.removeFromParent(); g.dropNpcs(s) } this.blende(s.id, true) }
  /** Geschlossen sieht man eine getönte Glasfront, offen den Raum */
  private blende(id: string, on: boolean) { const D = siteDef(id); for (const v of this.L) if (v.place === D.place) { const b = this.vor.get(v.id)?.group.getObjectByName('blende'); if (b) b.visible = on } }
  /** Neu gebaute Vorbauten kennen den Zustand noch nicht */
  pruefe() { for (const s of this.offen) if (s) this.blende(s.id, false) }
}
