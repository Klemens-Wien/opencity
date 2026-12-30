import * as THREE from 'three'
import type { Game } from './game'
import type { Tasks } from './jobs'
import { Fahrt } from '../fun/spass'
import * as S from './state'
import { LIMIT, type Edge } from '../world/graph'
import { byId, euro } from '../vehicles/data'
import { Actor, randomLook } from '../people/people'
import { uniform } from '../people/uniform'
import { LOOK, type Look } from '../people/look'
import type { Car } from './car'
import { PLACES, SITES, siteDef } from '../interior/sites'
/** Selbst fahrende Wagen: Taxi und Chauffeur folgen dem echten Straßennetz bis an jeden Punkt der Karte. */
const DS = 2, clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, glatt = (u: number) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u) }
export interface Ziel { x: number; z: number; name: string }
export interface Weg { /** Mittellinie, je 2 m */ x: Float64Array; z: Float64Array; /** Seitlicher Versatz: Fahrspur und Bordstein */ spur: Float32Array; bord: Float32Array; vmax: Float32Array; n: number; /** Einstieg und Ausstieg */ s0: number; s1: number; halt: { s: number; n: number; a: number }[]; len: number }
/** Baut aus der Route einen glatten Fahrweg mit Tempoprofil, Anfahrt vor dem Einstieg und Auslauf nach dem Ausstieg */
export function fahrweg(g: Pick<Game, 'graph'>, ax: number, az: number, bx: number, bz: number): Weg | null {
  const G = g.graph, R = G.route(ax, az, bx, bz); if (!R || R.pts.length < 2 || R.len < 30) return null; const P: [number, number][] = [...R.pts], kante = (x: number, z: number): Edge | null => { const q = G.nearest(x, z, e => e.c <= 8, 12); return q ? G.edges[q.e] : null }
  // Verlängerung nach vorn und hinten entlang derselben Straße
  const weiter = (a: [number, number], b: [number, number], L: number): [number, number][] => { const n = G.nearest(a[0], a[1], e => e.c <= 8, 12), o: [number, number][] = []; if (!n) return o; const e = G.edges[n.e], q = G.at(e, n.s), dir = q.dx * (a[0] - b[0]) + q.dz * (a[1] - b[1]) >= 0 ? 1 : -1; for (let d = 6; d <= L; d += 6) { const s = n.s + dir * d; if (s < 2 || s > e.len - 2) break; const k = G.at(e, s); o.push([k.x, k.z]) } return o }
  const vor = weiter(P[0], P[1], 60), nach = weiter(P[P.length - 1], P[P.length - 2], 72); let s0 = 0; { let p = P[0]; for (const q of vor) { s0 += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q } } const A = [...vor.reverse(), ...P, ...nach], C = [0]; for (let i = 1; i < A.length; i++) C.push(C[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const len = C[C.length - 1], n = Math.floor(len / DS) + 1; let s1 = s0 + R.len
  const x = new Float64Array(n), z = new Float64Array(n), spur = new Float32Array(n), bord = new Float32Array(n), vmax = new Float32Array(n); let j = 0, kj = -1, o = 0, b = 0, v = 9
  for (let i = 0; i < n; i++) { const s = i * DS; while (j < A.length - 2 && C[j + 1] < s) j++; const l = C[j + 1] - C[j] || 1, t = (s - C[j]) / l; x[i] = A[j][0] + (A[j + 1][0] - A[j][0]) * t; z[i] = A[j][1] + (A[j + 1][1] - A[j][1]) * t; if (kj !== j) { kj = j; const e = kante((A[j][0] + A[j + 1][0]) / 2, (A[j][1] + A[j + 1][1]) / 2); if (e) { const m = e.one ? Math.max(1, Math.floor(e.w / 3.3)) : 1; o = e.one ? m < 2 ? 0 : (m - .5) * e.w / m - e.w / 2 : e.c >= 5 ? Math.min(1.35, e.w / 4) : e.w / 4; b = Math.max(o, e.w / 2 - 1.15); v = clamp(LIMIT[e.c] / 3.6 * (e.c < 2 ? .95 : 1.08), 5, 33) } } spur[i] = o; bord[i] = b; vmax[i] = v }
  const weich = (a: Float64Array | Float32Array, r: number) => { const c = a.slice(); for (let i = 1; i < n - 1; i++) { const k = Math.min(r, i, n - 1 - i); let q = 0; for (let u = -k; u <= k; u++) q += c[i + u]; a[i] = q / (2 * k + 1) } }; for (let k = 0; k < 2; k++) { weich(x, 3); weich(z, 3); weich(spur, 5); weich(bord, 5) }
  // Tempo: Kurven langsamer, rechtzeitig bremsen
  for (let i = 3; i < n - 3; i++) { const a = Math.atan2(x[i] - x[i - 3], z[i] - z[i - 3]), c = Math.atan2(x[i + 3] - x[i], z[i + 3] - z[i]), k = Math.abs(Math.atan2(Math.sin(c - a), Math.cos(c - a))) / (3 * DS); vmax[i] = Math.min(vmax[i], Math.max(3.4, Math.sqrt(2.9 / Math.max(k, 1e-4)))) } for (let i = n - 2; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[i + 1] ** 2 + 2 * 2.6 * DS))
  const halt: Weg['halt'] = [], S0 = new Map<string, number>(), key = (u: number, w: number) => Math.round(u) + ',' + Math.round(w); for (const q of G.signals) S0.set(key(G.nodes[q][0], G.nodes[q][1]), q); for (let i = 1; i < A.length; i++) { const q = S0.get(key(A[i][0], A[i][1])); if (q === undefined || C[i] < s0 + 14 || C[i] > s1 - 12 || halt.length && C[i] - halt[halt.length - 1].s < 45) continue; halt.push({ s: C[i] - 8, n: q, a: Math.atan2(A[i][1] - A[i - 1][1], A[i][0] - A[i - 1][0]) }) }
  s1 = Math.min(s1, len); return { x, z, spur, bord, vmax, n, s0, s1, halt, len }
}
const EU = new THREE.Euler(), OR = new THREE.Vector3()
/** Ein Wagen auf einem Fahrweg: hält Abstand, beachtet Ampeln, überholt nach langem Stehen, hält am Bordstein */
export class Autopilot {
  s = 0; v = 0; ziel: number; steht = 0; private aus = 0; private y: number; private yaw: number; private pi = 0; private frei = 0; private rot = 0; private hi = 0; private gruss = 0; fahrer: Actor | null = null; weg0 = false
  constructor(private g: Game, public car: Car, public w: Weg, look?: Look) { this.ziel = w.s0; const [x, z, yaw] = this.lage(0); this.y = g.street(x, z, g.world.ground.terrain(x, z) + 1).y; this.yaw = yaw; car.phys.on = true; this.setz(0); if (look) void Actor.create(look, false).then(a => { if (this.weg0) { a.dispose(); return } this.fahrer = a; const e = car.view.eye; a.play('sit_chair_idle_neutral_01', 0); a.update(.01); for (const b of [25, 29]) a.bones[b].scale.setScalar(.01); a.group.position.set(e.x, e.y - 1.19 * a.look.size, e.z - .08); car.view.tilt.add(a.group) }) }
  /** Punkt der Mittellinie plus Versatz */
  private roh(s: number): [number, number, number, number] { const W = this.w, u = clamp(s / DS, 0, W.n - 1.001), i = Math.floor(u), t = u - i, x = W.x[i] + (W.x[i + 1] - W.x[i]) * t, z = W.z[i] + (W.z[i + 1] - W.z[i]) * t, a = Math.max(0, i - 1), b = Math.min(W.n - 1, i + 2), dx = W.x[b] - W.x[a], dz = W.z[b] - W.z[a], l = Math.hypot(dx, dz) || 1; const k = Math.max(1 - glatt(Math.abs(s - W.s0) / 20), 1 - glatt(Math.abs(s - this.w.s1) / 24)), o = (W.spur[i] + (W.bord[i] - W.spur[i]) * k) - this.aus; return [x - dz / l * o, z + dx / l * o, dx / l, dz / l] }
  lage(s: number): [number, number, number] { const a = this.roh(s - 1.3), b = this.roh(s + 1.3), m = this.roh(s); return [m[0], m[1], Math.atan2(b[0] - a[0], b[1] - a[1])] }
  private setz(dt: number) {
    const g = this.g, c = this.car, p = c.phys, [x, z, yaw] = this.lage(this.s), f = c.view.zf, r = c.view.zb, h = (d: number) => g.street(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, this.y + .7).y, yf = h(f), yr = h(r), k = dt ? Math.min(1, dt * 14) : 1; const pi = Math.atan2(yf - yr, f - r); this.pi += (clamp(pi, -.3, .3) - this.pi) * (dt ? Math.min(1, dt * 7) : 1); this.y += ((yf * -r + yr * f) / (f - r) - this.y) * k; const dy = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw = yaw
    p.place(x, this.y, z, yaw); p.q.setFromEuler(EU.set(-this.pi, yaw, 0, 'YXZ')); p.origin(OR); p.pos.x += x - OR.x; p.pos.y += this.y - OR.y; p.pos.z += z - OR.z; p.v.set(Math.sin(yaw) * this.v, 0, Math.cos(yaw) * this.v); p.omega = [0, 0, 0, 0].fill(this.v / p.R); p.steer = clamp(dy / Math.max(.05, this.v * Math.max(dt, .001)) * (f - r), -.55, .55) * (dt ? 1 : 0); p.kmh = this.v * 3.6; p.rpm = 900 + (this.v * 210) % 1900 + this.v * 24; p.gear = clamp(1 + Math.floor(this.v / 7), 1, 6); p.distance += this.v * dt; c.light = g.dark() || g.sky.cur.rain > .3 ? 1 : 0; c.sync(dt)
  }
  /** Fährt weiter; true, solange der Wagen am Ziel steht */
  update(dt: number) {
    const g = this.g, W = this.w, c = this.car, rest = this.ziel - this.s; let v = Math.min(W.vmax[clamp(Math.ceil(this.s / DS), 0, W.n - 1)], Math.sqrt(Math.max(0, 2 * 2.3 * (rest - .15)))); this.frei -= dt; const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), hl = c.view.L / 2
    if (this.frei < 0) { const weit = 7 + this.v * 1.9; let platz = 99; for (const a of g.traffic.agents) { const dx = a.x - c.x, dz = a.z - c.z, al = dx * fx + dz * fz; if (al < .5 || al > weit + 5) continue; const la = -dx * fz + dz * fx; if (Math.abs(la) < 1.75) platz = Math.min(platz, al - hl - (a.t === 13 ? 9 : 2.5) - 1.6) } for (const p of g.crowd.peds) { const dx = p.x - c.x, dz = p.z - c.z, al = dx * fx + dz * fz; if (al < .5 || al > weit) continue; if (Math.abs(-dx * fz + dz * fx) < c.view.W / 2 + .45) platz = Math.min(platz, al - hl - 1.4) } if (platz < 60) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 3 * platz))) }
    while (this.hi < W.halt.length && W.halt[this.hi].s < this.s - 1) { this.hi++; this.rot = 0 } const H = W.halt[this.hi]; if (H && H.s - this.s < 45 && H.s >= this.s - 1) { const ph = g.graph.phase(H.n, H.a, g.t); if (ph !== 1 && this.rot < 9 && !(ph === 2 && H.s - this.s < this.v * 1.1)) { v = Math.min(v, Math.sqrt(Math.max(0, 2 * 3 * (H.s - this.s)))); if (this.v < .3 && H.s - this.s < 3) this.rot += dt } }
    const da = rest < .35; if (da) v = 0; this.v += clamp(v - this.v, -dt * 6, dt * (this.v < 9 ? 3.1 : 2)); if (this.v < .02) this.v = 0; this.s = Math.min(this.s + this.v * dt, this.ziel); if (!da && this.v < .25 && this.rot <= 0) { this.steht += dt; if (this.steht > 2.6) { this.steht = 0; this.frei = 5 } } else if (this.v > 1) this.steht = 0
    const au = this.frei > .8 && !da && Math.abs(this.s - W.s1) > 30 ? 2.6 : 0; this.aus += clamp(au - this.aus, -dt * 1.5, dt * 1.7); c.brake = v < this.v - .4 || da ? 1 : 0; c.ind = Math.abs(rest) < 26 && this.ziel === W.s1 || Math.abs(this.s - W.s0) < 12 && !da ? this.s < W.s0 + 2 && this.ziel > W.s0 ? 1 : 2 : au ? 1 : 0; if (this.v > 0 || da) this.setz(dt); else c.sync(dt)
    if (this.fahrer) { this.fahrer.update(dt); void this.gruss } return da && this.v < .1
  }
  springe(s: number) { this.s = clamp(s, 0, this.w.len); this.v = 9; this.aus = 0; this.frei = 0; this.hi = 0; const [x, z] = this.lage(this.s); this.y = this.g.street(x, z, this.g.world.ground.terrain(x, z) + 1).y; this.setz(0) }
  /** Nächster freier Platz am Bordstein vor dem gewünschten Halt */
  parke() { const g = this.g, W = this.w; for (const d of [0, -7, -14, 7, 14, -21, 21, -28]) { const s = clamp(W.s1 + d, W.s0 + 20, W.len - 2), i = clamp(Math.round(s / DS), 1, W.n - 2), dx = W.x[i + 1] - W.x[i - 1], dz = W.z[i + 1] - W.z[i - 1], l = Math.hypot(dx, dz) || 1, x = W.x[i] - dz / l * W.bord[i], z = W.z[i] + dx / l * W.bord[i]; let frei = true; g.traffic.boxes(x, z, 2.6, () => { frei = false }); for (const c of g.cars.values()) if (c !== this.car && Math.hypot(c.x - x, c.z - z) < 5) frei = false; if (frei) { W.s1 = s; break } } }
  ende() { this.weg0 = true; this.fahrer?.dispose(); this.fahrer = null; const c = this.car; c.ind = 0; c.brake = 0; c.light = 0; c.phys.v.set(0, 0, 0); c.phys.on = false; c.sync(0) }
}
export type Art = 'taxi' | 'chauffeur'
/** Mitfahren: Blick wie beim eigenen Auto, Taxameter, Vorspulen, jederzeit aussteigen */
export class Mitfahrt extends Fahrt {
  private s0: number; private auge: THREE.Vector3; private bis = 0; halt = false; private sagt = 6
  constructor(g: Game, public A: Autopilot, public ziel: Ziel, public art: Art, private aus: (m: Mitfahrt) => void) {
    super(g, [0, 0, 0], ziel.name); this.tc = 'f'; this.s0 = A.s; this.pad = [['Vor-<br>spulen', 'springen'], ['Kamera', 'kamera'], ['Aus-<br>steigen', 'aktion', 'g']]; A.ziel = A.w.s1; const e = A.car.view.eye; this.auge = e.clone(); e.x = -e.x; e.z += .27; e.y += .07; g.rig.enter(); this.tuer()
    this.bis = A.w.s1 - A.s
  }
  private tuer() { const [x, z] = this.A.car.doorPos(-1, .9), g = this.g, q = { x, z }; g.world.ground.pushCircle(q, .35, this.A.car.y + .2); this.out = [q.x, q.z, this.A.car.y] }
  get preis() { return this.art === 'taxi' ? S.taxiPreis(this.A.s - this.s0) : 0 }
  prompt(): Game['near'] { return this.halt ? null : { label: 'Anhalten und aussteigen', key: 'aktion', cb: () => this.halten() } }
  halten() { const A = this.A; if (A.w.s1 - A.s < 18) return; this.halt = true; A.w.s1 = Math.min(A.w.s1, A.s + Math.max(14, A.v * A.v / 4 + 9)); A.ziel = A.w.s1; this.ziel = { ...this.ziel, name: 'Zwischenhalt' } }
  keys() { const I = this.g.input; if (I.once('kamera')) this.g.ui.toast('Kamera: ' + this.g.rig.next(true)); if (I.once('springen')) this.vor(); I.once('fahrzeug') }
  /** Den größten Teil der Strecke überspringen */
  vor() { const g = this.g, A = this.A, L = A.w.s1 - 85; if (L - A.s < 60) { g.ui.toast('Wir sind gleich da.'); return } const m = L - A.s; g.fade(async () => { const [x, z] = A.lage(L); await g.fill(x, z, () => {}); if (g.ride !== this) return; g.sky.hour = (g.sky.hour + m / 26000) % 24; g.traffic.agents.length = 0; g.crowd.peds.length = 0; g.warm = true; A.parke(); A.ziel = A.w.s1; A.springe(L); g.rig.cut() }) }
  walk(dt: number) {
    const g = this.g, A = this.A, c = A.car; if (this.ended) return; if (g.busy) dt = 0; g.rig.carInput(g.input.look(dt), dt); const da = A.update(dt); const c0 = g.cam.position; void c0; g.rig.inCar(c, dt, (g as any).ray, g.input.held('schauZurück'), (x, z) => g.gy(x, z, c.y + 2).y); OR.set(c.x, c.y, c.z); this.where(OR, c.yaw, A.v); this.tuer(); g.snd.engine(true, { id: c.m.id, cyl: c.m.cyl, ev: !!c.m.ev, rpm: c.phys.rpm, red: c.m.redline, load: .3, inside: g.rig.car === 3 || g.rig.car === 4, kw: c.m.kw }); c.view.drawDash(c.phys.kmh, c.phys.rpm, c.phys.gearName, c.phys.fuel, 0)
    if ((this.sagt -= dt) < 0 && !da) { this.sagt = 24 + Math.random() * 20; const L = this.art === 'taxi' ? ['Zum ersten Mal in Wien?', 'Um die Zeit geht’s eh noch.', 'Da vorne hab ich einmal einen Opernstar gefahren.', 'Sagen S’, wenn ich schneller fahren soll.'] : ['Die Temperatur angenehm so?', 'Ich habe den Wagen heute früh poliert.', 'Soll ich später wieder vorfahren?']; if (this.A.w.s1 - A.s > 200) g.ui.bubble(this.art === 'taxi' ? 'Taxilenker' : 'Chauffeur', L[Math.floor(Math.random() * L.length)]) } if (da) this.end()
  }
  end() { if (this.ended) return; this.ended = true; const g = this.g, c = this.A.car; c.view.want[1] = 1; g.snd.door(false); this.tuer(); g.fade(() => { this.stop(); const [x, z, y] = this.out; g.p.x = x; g.p.z = z; g.p.y = g.gy(x, z, y + 1).y; g.p.vy = 0; g.p.air = false; const d = Math.hypot(this.ziel.x - x, this.ziel.z - z); g.p.yaw = d > 1 ? Math.atan2(this.ziel.x - x, this.ziel.z - z) : c.yaw; g.rig.leave(g.p.yaw); setTimeout(() => { c.view.want[1] = 0; g.snd.door(true) }, 700); this.aus(this) }) }
  stop() { if (this.done) return; super.stop(); this.A.car.view.eye.copy(this.auge); this.g.snd.engine(false) }
  hud(x: CanvasRenderingContext2D) { const A = this.A, r = Math.max(0, A.w.s1 - A.s), F = '"Instrument Sans Variable", sans-serif'; x.clearRect(0, 0, 460, 380); x.fillStyle = 'rgba(42,11,19,.86)'; x.beginPath(); x.roundRect(30, 96, 410, 244, 26); x.fill(); x.textAlign = 'left'; x.fillStyle = '#f4c95d'; x.font = '600 25px ' + F; let t = this.ziel.name; while (x.measureText(t).width > 350 && t.length > 4) t = t.slice(0, -2); x.fillText(t + (t !== this.ziel.name ? '…' : ''), 58, 142); x.fillStyle = '#fff'; x.font = '700 54px ' + F; x.fillText(r > 950 ? (r / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(r / 10) * 10 + ' m', 58, 204); x.font = '500 24px ' + F; x.fillText(this.art === 'taxi' ? `Taxameter: ${euro(this.preis)}` : 'Dein Chauffeur, gratis', 58, 244); x.fillText(`${Math.round(A.v * 3.6)} km/h`, 58, 278); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(58, 298, 350, 12); x.fillStyle = '#f4c95d'; x.fillRect(58, 298, 350 * clamp(1 - r / Math.max(1, this.bis), 0, 1), 12) }
}
export interface Angebot { len: number; preis: number; min: number; pts: [number, number][] }
/** Bestellung, Anfahrt, Einstieg und Verabschiedung */
export function setupFahrt(T: Tasks) {
  const g = T.g, ui = T.ui, gone: { A: Autopilot; t: number; own: boolean }[] = []; let kommt: { A: Autopilot; ziel: Ziel; art: Art; t: number; m: ReturnType<Game['mark']> | null; x: number; z: number } | null = null, ruft = false
  const wegA = (A: Autopilot, own: boolean) => { A.ende(); if (own) A.car.store(); else if (g.cars.has(A.car.own.uid)) g.dropCar(A.car) }, ab = () => { if (!kommt) return; if (kommt.m) g.unmark(kommt.m); kommt = null }
  /** Wagen, den der Chauffeur nimmt: gewählter Dienstwagen, sonst der wertvollste */
  const wagen = () => { const L = T.st.cars.filter(c => c !== g.car?.own); return L.find(c => c.uid === T.st.wagen) ?? [...L].sort((a, b) => byId(b.id).price - byId(a.id).price)[0] ?? (g.car && T.st.cars.includes(g.car.own) ? g.car.own : null) }
  const start = () => { const a = g.pos(), s = g.site; if (s && !s.outdoor) { const p = PLACES[siteDef(s.id).tor ?? siteDef(s.id).place]; return { x: p.x + p.nx * 2, z: p.z + p.nz * 2 } } if (g.tr.under) { const e = [...g.tr.ents].sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[0]; if (e) return { x: e.x, z: e.z } } return { x: a.x, z: a.z } }
  /** Strecke, Preis und Fahrzeit zu einem Punkt */
  const angebot = (z: { x: number; z: number }): Angebot | null => { const a = start(), r = g.graph.route(a.x, a.z, z.x, z.z); return r ? { len: r.len, preis: S.taxiPreis(r.len), min: Math.max(1, Math.round(r.len / 1000 * 2.1)), pts: r.pts } : null }
  const nein = (t: string) => { ui.toast(t, 'warn'); g.snd.no(); return false }
  async function rufe(ziel: Ziel, art: Art = 'taxi'): Promise<boolean> {
    if (T.st.wanted > 0) return nein('Nicht, solange die Polizei dich sucht.'); if (g.ride || g.tr.ride) return nein('Steig zuerst aus.'); if (g.busy || ruft) return false; if (g.car && g.car.v.length() > 2) return nein('Halte zuerst an.'); if (kommt) { const k = kommt; ab(); gone.push({ A: k.A, t: 0, own: k.art === 'chauffeur' }); k.A.ziel = k.A.w.len - 1 } const o = angebot(ziel); if (o && o.len < 60) return nein('Das ist gleich um die Ecke, ein paar Schritte zu Fuß.')
    if (art === 'taxi' && S.money(T.st) < (o?.preis ?? 20)) return nein('Dafür reicht dein Geld nicht.'); const own = art === 'chauffeur' ? wagen() : null; if (art === 'chauffeur' && !own) return nein('Dein Chauffeur braucht ein Auto von dir.'); ruft = true
    try {
      const a = start(), W = fahrweg(g, a.x, a.z, ziel.x, ziel.z); if (!W) { const d = Math.hypot(a.x - ziel.x, a.z - ziel.z); g.travel(ziel.x, ziel.z, ziel.name, art === 'taxi' ? S.taxiPreis(d) : 0); return true }
      // Erst nach draußen
      if (g.site && !g.site.outdoor) { ui.toast(art === 'taxi' ? 'Das Taxi kommt. Du gehst schon hinaus.' : 'Dein Wagen fährt vor. Du gehst schon hinaus.'); g.exit(); await wartet(() => !g.busy && !g.site) } else if (g.tr.under) { g.fade(async () => { await g.fill(a.x, a.z, () => {}); g.tr.setUnder(false); g.p.x = a.x; g.p.z = a.z; g.p.y = g.gy(a.x, a.z, g.world.ground.terrain(a.x, a.z) + 1).y; g.rig.snap(); g.warm = true }); await wartet(() => !g.busy) }
      if (g.car) g.getOut(true); const [x, z, yaw] = (() => { const i = 1; return [W.x[i], W.z[i], 0] as [number, number, number] })(); let c: Car
      if (own) { const alt = g.cars.get(own.uid); if (alt) alt.store(); own.garage = null; if (own.fuel < .15) own.fuel = .5; c = g.spawnCar(own, x, g.street(x, z, g.world.ground.terrain(x, z) + 1).y, z, yaw); g.refreshGarage() } else c = g.tempCar('taxi', 0xf2efe6, [x, z, yaw]); const pf = S.pers(T.st, 'chauffeur'), look: Look = pf ? { ...LOOK, avatar: pf.av, on: [0, 0, 0, 0], hat: 1 } : own ? uniform('boss') : randomLook(Math.random), A = new Autopilot(g, c, W, look); const [px, pz] = A.lage(W.s0), m = g.mark(px, pz, 2.6, art === 'taxi' ? 'Dein Taxi' : 'Dein Wagen', '#f4c95d'); kommt = { A, ziel, art, t: 0, m, x: px, z: pz }; ui.toast(art === 'taxi' ? `Taxi nach ${ziel.name} bestellt, etwa ${euro(o?.preis ?? 0)}` : `${pf?.n ?? 'Dein Chauffeur'} fährt vor. Ziel: ${ziel.name}`, 'gut'); return true
    } finally { ruft = false }
  }
  const wartet = (f: () => boolean) => new Promise<void>(ok => { const t0 = performance.now(), i = setInterval(() => { if (f() || performance.now() - t0 > 20000) { clearInterval(i); ok() } }, 60) })
  /** Einsteigen, sobald der Wagen steht */
  const ein = () => { const k = kommt; if (!k || g.busy || g.car || g.ride || ui.modal) return; g.fade(() => { if (kommt !== k) return; ab(); const { A, ziel, art } = k; if (g.site && !g.site.outdoor) return; g.site = null; A.parke(); const M = new Mitfahrt(g, A, ziel, art, m => { const c = A.car, d = Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z), p = m.preis; g.clearWay(true); if (art === 'taxi') { S.pay(T.st, Math.min(p, S.money(T.st)), 'Taxi: ' + ziel.name); g.snd.cash(); ui.place(m.halt ? 'Ausgestiegen' : ziel.name, 'Taxi ' + euro(p)); A.ziel = A.w.len - 1; gone.push({ A, t: 0, own: false }) } else { wegA(A, true); c.own.garage = null; ui.place(m.halt ? 'Ausgestiegen' : ziel.name, 'Dein Wagen wartet am Straßenrand') } if (!m.halt && d > 9) { g.setWay(ziel.x, ziel.z, ziel.name); if (d > 45) ui.toast('Näher kommt kein Auto hin. Den Rest zeigt dir die Route.') } g.save() }); g.ride = M; g.setWay(ziel.x, ziel.z, ziel.name, true); g.snd.door(true); ui.bubble(art === 'taxi' ? 'Taxilenker' : S.pers(T.st, 'chauffeur')?.n ?? 'Chauffeur', art === 'taxi' ? `Grüß Sie! ${ziel.name}, gern.` : `Guten Tag! ${ziel.name}, sehr wohl.`, 5); ui.toast(g.input.touch ? '„Vorspulen“ überspringt die Fahrt.' : 'Leertaste: Fahrt überspringen. V: Kamera.') }) }
  g.parts.push({ update: dt => {
    if (kommt) { const k = kommt, da = k.A.update(dt); if (T.st.wanted > 0 || Math.hypot(g.pos().x - k.x, g.pos().z - k.z) > 160) { ab(); ui.toast('Die Fahrt wurde abgesagt.', 'warn'); k.A.ziel = k.A.w.len - 1; gone.push({ A: k.A, t: 0, own: k.art === 'chauffeur' }) } else if (da) { if (k.m) { g.unmark(k.m); k.m = null } k.t += dt; const d = Math.hypot(g.p.x - k.A.car.x, g.p.z - k.A.car.z); if (d < 26 && k.t > .5 || d < 5 || d < 95 && k.t > 2) ein() } }
    for (const q of [...gone]) { q.t += dt; const da = q.A.update(dt), c = q.A.car, d = Math.hypot(c.x - g.pos().x, c.z - g.pos().z); if (q.own ? da : d > 90 || q.t > 14 && (d > 38 || q.t > 40)) { gone.splice(gone.indexOf(q), 1); wegA(q.A, q.own) } }
  } })
  g.offers.push(put => { if (kommt) { const c = kommt.A.car; if (kommt.A.v < .2) { const [x, z] = c.doorPos(-1, .6); put(x, z, 4, 'Einsteigen', ein) } } })
  /** Eigenes Auto holen lassen, ohne wegzufahren */
  const hole = (o: S.OwnedCar) => { if (g.site && !g.site.outdoor || g.tr.under) { ui.toast('Geh zuerst nach draußen.', 'warn'); return false } if (!g.valet(o)) { ui.toast('Hier ist kein Platz am Straßenrand.', 'warn'); return false } g.refreshGarage(); ui.toast('Dein Wagen steht am Straßenrand.', 'gut'); return true }
  g.onReset.push(() => { kommt = null; gone.length = 0 }); void SITES
  return { rufe, angebot, wagen, hole, einsteigen: ein, get kommt() { return kommt } }
}
export type FahrtApi = ReturnType<typeof setupFahrt>
