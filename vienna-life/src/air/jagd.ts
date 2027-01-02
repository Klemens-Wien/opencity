import * as THREE from 'three'
import type { Game } from '../game/game'
import type { Tasks } from '../game/jobs'
import type { Police } from '../game/police'
import * as S from '../game/state'
import { euro } from '../vehicles/data'
import { WELT } from '../reise/ziel'
import { craft } from './data'
import { Kampfjet, rakete, JET } from './kampfjet'
import { FRIST, ausweichen, neu, schritt, urteil, type Ende } from './luftraum'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), kl = THREE.MathUtils.clamp, HEER = ({ wien: 'Bundesheer', engadin: 'Schweizer Luftwaffe', riviera: 'Französische Luftwaffe', dubai: 'Luftwaffe der Emirate', zuerich: 'Schweizer Luftwaffe', paris: 'Französische Luftwaffe', london: 'Britische Luftwaffe', newyork: 'US-Luftwaffe', hongkong: 'Luftraumüberwachung Hongkong', aspen: 'US-Luftwaffe', kitz: 'Bundesheer', lech: 'Bundesheer' } as Record<string, string>)[WELT.id] ?? 'Luftwaffe'
interface Maschine { J: Kampfjet; p: THREE.Vector3; v: THREE.Vector3; roll: number; pitch: number; yaw: number; nah: number }
interface Flug { o: THREE.Group; p: THREE.Vector3; v: THREE.Vector3; t: number; weg: boolean }
interface Licht { o: THREE.Mesh; v: THREE.Vector3; t: number; s: number }
const FUNK: Record<string, string[]> = {
  kontakt: ['Achtung, hier spricht die Luftraumüberwachung. Folgen Sie uns zur Landung. Sofort.', 'Unbekannte Maschine, Sie sind abgefangen. Drehen Sie zum Flughafen ab und landen Sie.'],
  warnung: ['Letzte Warnung! Drehen Sie sofort ab und landen Sie!', 'Das sind Warnschüsse. Beim nächsten Mal zielen wir genau.'], freigabe: ['Sie haben es nicht anders gewollt. Feuer frei.'], folgt: ['Gut so. Bleiben Sie auf Kurs, wir bringen Sie hinunter.'],
  daneben: ['Ziel weicht aus. Neuer Anflug.', 'Kein Treffer. Ich setze nach.'], treffer: ['Treffer. Die Maschine brennt.'] }
/** Abfangjäger: kommen, wenn eine gestohlene Maschine fliegt oder die Großfahndung jemanden in der Luft sucht */
export class Jagd {
  z = neu(); private J: Maschine[] = []; private R: Flug[] = []; private L: Licht[] = []; private gl = new THREE.SphereGeometry(1, 8, 6); private sp = new THREE.BoxGeometry(.09, .09, 7); private tr = 0; private bel = 0; private brand = 0; private folgte = false; private lastD = 0; private sinkt = 0; private fall = 0; private ziel: { id: string; gestohlen: boolean } | null = null; private lock = false
  constructor(private g: Game, private T: Tasks, private pol: Police, private fest: (o: { summe: number; tage: number; titel: string; text: string }) => void) {
    g.air.absturz = () => { if (!this.ziel || this.z.p === 'ruhe' || this.z.p === 'abzug' && !this.brand) return false; this.schluss(this.brand >= 1 ? 'abgeschossen' : 'abgestuerzt'); return true }
    g.onReset.push(() => this.weg())
  }
  /** Festnahme am Boden, solange das Luftraumverfahren offen ist */ stellen() { if (!this.ziel || !this.fall && !this.aktiv) return false; this.schluss(this.brand ? 'abgeschossen' : 'gelandet'); return true }
  get aktiv() { return this.z.p !== 'ruhe' } /** Für Karte und Radar */ get orte() { return this.J.map(j => j.p) }
  private funk(k: string) { const L = FUNK[k]; this.T.say(HEER, L[Math.floor(Math.random() * L.length)], 4.2); this.g.snd.tone(1500, .05, .05, 'square'); this.g.snd.burst(1800, .35, .05, 'bandpass', .05, 3) }
  private weg() { for (const j of this.J) j.J.dispose(); for (const r of this.R) r.o.removeFromParent(); for (const l of this.L) { l.o.removeFromParent(); (l.o.material as THREE.Material).dispose() } this.J = []; this.R = []; this.L = []; this.z = neu(); this.brand = this.fall = 0; this.ziel = null; this.g.air.getroffen = 0; this.pol.funk = ''; if (this.lock) { this.lock = false; this.g.ui.setObjective(null) } }
  /** Zahlen, sitzen, Ruf verlieren */
  private schluss(e: Ende) { const q = this.ziel!, m = craft(q.id), u = urteil(m.price, q.gestohlen, e), s = this.T.st; s.rep = Math.max(0, (s.rep ?? 50) - u.ruf); const text = `Strafe ${euro(u.busse)}${u.schaden ? `, Schadenersatz ${euro(u.schaden)}` : ''}, ${u.tage === 1 ? 'eine Nacht' : u.tage + ' Tage'} in Haft`; this.weg(); this.fest({ summe: u.busse + u.schaden, tage: u.tage, titel: e === 'gelandet' ? 'Zur Landung gezwungen' : e === 'abgeschossen' ? 'Abgeschossen' : 'Abgestürzt', text }) }
  private holen() { const g = this.g, a = g.air.f!, y = Math.atan2(a.v.x, a.v.z) + .5; for (let i = 0; i < 2; i++) { const J = new Kampfjet(i + 1), p = V(a.p.x - Math.sin(y) * (5200 + i * 260), Math.max(a.p.y + 500, g.world.ground.terrain(a.p.x, a.p.z) + 900), a.p.z - Math.cos(y) * (5200 + i * 260)); g.scene.add(J.group); this.J.push({ J, p, v: V(Math.sin(y) * 330, 0, Math.cos(y) * 330), roll: 0, pitch: 0, yaw: y, nah: 1e9 }) } }
  private licht(p: THREE.Vector3, v: THREE.Vector3, t: number, s: number, c: number[], spur = false) { const o = new THREE.Mesh(spur ? this.sp : this.gl, new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); o.position.copy(p); if (spur) o.quaternion.setFromUnitVectors(V(0, 0, 1), v.clone().normalize()); else o.scale.setScalar(s); this.g.scene.add(o); this.L.push({ o, v: v.clone(), t, s }) }
  /** Führt eine Maschine zu einem mitbewegten Punkt; Schräglage folgt aus der Querbeschleunigung */
  private flieg(j: Maschine, D: THREE.Vector3, vD: THREE.Vector3, dt: number, brenn: number, roll = 0) {
    const e = D.clone().sub(j.p), l = e.length(), w = vD.clone().addScaledVector(e, Math.min(.9, 330 / (l + 1))), sp = w.length(); w.multiplyScalar(kl(sp, 72, 430) / (sp || 1)); const a = w.sub(j.v).multiplyScalar(1.7), al = a.length(); if (al > 75) a.multiplyScalar(75 / al); j.v.addScaledVector(a, dt); j.p.addScaledVector(j.v, dt); const lo = this.g.world.ground.top(j.p.x, j.p.z) + 25; if (j.p.y < lo) { j.p.y += (lo - j.p.y) * Math.min(1, dt * 4); j.v.y = Math.max(j.v.y, 8) }
    const v = j.v.length(), yaw = Math.atan2(j.v.x, j.v.z), quer = a.x * Math.cos(yaw) - a.z * Math.sin(yaw), R = kl(Math.atan2(quer, 9.81 + Math.max(0, a.y)), -1.35, 1.35) + roll; j.yaw = yaw; const pr = j.roll; j.roll += (R - j.roll) * Math.min(1, dt * 2.6); const P = Math.asin(kl(j.v.y / v, -1, 1)) + kl((150 - v) / 78, 0, 1) * .24 + kl(al / 75, 0, 1) * .05; j.pitch += (P - j.pitch) * Math.min(1, dt * 3); j.J.group.position.copy(j.p); j.J.group.rotation.set(-j.pitch, yaw, -j.roll, 'YXZ'); j.J.brenner = brenn; j.J.update(dt, kl(al / 50, 0, 1), kl((j.roll - pr) / Math.max(dt, .001), -1, 1))
    const c = this.g.cam.position.distanceTo(j.p); if (j.nah > 260 && c < 260 && Math.abs(v - this.g.p.sp) > 60) { this.g.snd.burst(150, 2.8, .7); this.g.snd.burst(700, 1.8, .3, 'bandpass', .1); this.g.rig.shake = Math.max(this.g.rig.shake, .5) } j.nah = c
  }
  private schiessen() { const g = this.g, j = this.J[this.R.length % 2] ?? this.J[0]; if (!j) return; const o = rakete(), p = j.p.clone().add(V(0, -1.2, 0)); g.scene.add(o); this.R.push({ o, p, v: j.v.clone().multiplyScalar(1.15), t: 0, weg: false }); g.snd.burst(900, .9, .35, 'bandpass'); g.snd.hiss(); this.T.ui.toast('Lenkkörper im Anflug! Kurve hart ziehen oder ganz tief fliegen.', 'warn') }
  private treffer(at: THREE.Vector3) { const g = this.g, f = g.air.f; this.knall(at); if (!f) return; const klein = craft(this.ziel!.id).kind === 'prop' || craft(this.ziel!.id).kind === 'heli'; f.health = Math.max(.12, f.health - .5); this.brand = klein || this.brand || f.health < .3 ? 1 : .5; g.air.getroffen = this.brand; g.rig.shake = 1.6; this.funk('treffer'); this.T.ui.toast(this.brand >= 1 ? 'Die Maschine ist verloren. Spring ab!' : 'Triebwerk getroffen! Noch ein Treffer und es ist vorbei.', 'warn') }
  private knall(p: THREE.Vector3) { const g = this.g; g.snd.crash(8); g.snd.burst(70, 1.8, .8); for (let i = 0; i < 22; i++) { const r = () => (Math.random() - .5) * 34; g.smoke.emit(p.x, p.y, p.z, r(), r(), r(), .1 + Math.random() * .2, 3 + Math.random() * 4, .8, 2.5 + Math.random() * 2); if (i < 14) g.smoke.emit(p.x, p.y, p.z, r() * 1.4, r() * 1.4, r() * 1.4, 1, .5, 1, 1 + Math.random(), 1) } this.licht(p, V(), .35, 9, [9, 5, 2]) }
  update(dt: number) {
    const g = this.g, A = g.air, s = this.T.st, f = A.flying ? A.f : null, o = A.own; if (g.busy) return
    // Nach dem Absprung: Am Boden wartet die Militärstreife
    if (this.fall) { const schirm = g.ride?.kind === 'schirm'; if (!schirm && (this.fall += dt) > 3.2) { this.schluss(this.brand ? 'abgeschossen' : 'abgestuerzt'); return } }
    const hoch = f ? f.p.y - f.m.cg - A.height(f.p.x, f.p.z) : 0, oben = !!f && !f.wheels && !f.wreck && hoch > 25, grund = !!o && (!!o.stolen || s.wanted >= 3.01); if (f && o && grund && !this.ziel && oben) this.ziel = { id: o.id, gestohlen: !!o.stolen }
    if (this.ziel && !f && this.z.p !== 'ruhe' && !this.fall) { if (this.brand && g.ride?.kind === 'schirm') this.fall = .01 }
    // Landung unter Begleitung
    if (f && this.ziel && ['abfangen', 'warnung', 'feuer'].includes(this.z.p) && f.wheels && !f.wreck && f.speed < 6) { this.schluss('gelandet'); return }
    let folgt = false; if (f && this.aktiv) { let d = 1e9; for (const r of A.tr.runways) d = Math.min(d, Math.hypot(f.p.x - (r.a[0] + r.b[0]) / 2, f.p.z - (r.a[1] + r.b[1]) / 2)); this.sinkt += ((d < this.lastD ? 1 : 0) - this.sinkt) * Math.min(1, dt * .5); this.lastD = d; folgt = !!A.land || this.sinkt > .7 && d < 9000 && (f.v.y < -.5 || d < 3500) || f.wheels > 0; if (folgt && !this.folgte && this.J.length && this.z.p !== 'anflug') this.funk('folgt'); this.folgte = folgt }
    const P = f ? f.p : g.pos() as unknown as { x: number; y: number; z: number }, da = this.J.length > 0 && !!f && this.J[0].p.distanceTo(f.p) < 190, e = schritt(this.z, { fliegt: oben || !!f && this.z.p !== 'ruhe' && this.z.p !== 'alarm' && !f.wreck, grund: grund && !this.fall, hoch, da, folgt }, dt)
    // Solange die Jäger suchen, klingt die Fahndung nicht ab
    if (f && this.ziel && this.aktiv && this.z.p !== 'abzug') s.wanted = Math.max(s.wanted, 3)
    if (e === 'alarm') { this.T.ui.toast(`Funk: Gestohlene Maschine in der Luft. ${HEER} löst Alarmstart aus.`, 'warn'); g.snd.siren(.6) }
    if (e === 'start') { this.holen(); this.T.ui.toast('Zwei Abfangjäger sind auf dem Weg zu dir.', 'warn') } if (e === 'kontakt') { this.funk('kontakt'); g.snd.burst(60, 1.6, .7); this.T.ui.place('Abgefangen', `Zwei Kampfjets, ${HEER}. Mit „Landen“ (L) fliegst du brav zum Flughafen.`) }
    if (e === 'warnung') { this.funk('warnung'); this.tr = .01; s.wanted = Math.max(s.wanted, 4) } if (e === 'freigabe') { this.funk('freigabe'); s.wanted = 5 } if (e === 'schuss') this.schiessen(); if (e === 'verloren') this.T.ui.toast('Du bist vom Radar verschwunden. Bleib ganz tief!', 'gut'); if (e === 'wieder') this.T.ui.toast('Das Radar hat dich wieder erfasst.', 'warn'); if (e === 'entkommen') { this.T.ui.toast('Die Abfangjäger haben dich verloren und drehen ab.', 'gut'); this.ziel = this.brand ? this.ziel : null }
    if (this.z.p === 'ruhe' && !this.fall) { if (this.J.length) this.weg(); if (!f) this.ziel = null }
    this.pol.funk = !this.J.length && this.z.p !== 'alarm' || this.fall ? '' : folgt ? 'Die Abfangjäger begleiten dich zur Landung.' : this.z.p === 'alarm' ? 'Alarmstart! Kampfjets werden gleich bei dir sein.' : this.z.p === 'anflug' ? `Abfangjäger im Anflug: ${Math.round((this.J[0]?.p.distanceTo(V(P.x, P.y, P.z)) ?? 0) / 100) / 10} km` : this.z.p === 'abfangen' ? `Folge den Kampfjets zur Landung! Noch ${Math.max(1, Math.ceil(FRIST.abfangen - this.z.t))} Sekunden.` : this.z.p === 'warnung' ? `Warnschüsse! Feuerfreigabe in ${Math.max(1, Math.ceil(FRIST.warnung - this.z.t))} Sekunden.` : this.z.p === 'feuer' ? 'Feuer frei! Ausweichen, tief fliegen oder abspringen.' : this.z.p === 'suche' ? 'Vom Radar verschwunden. Bleib unter 60 Metern.' : ''
    const ziel = ['abfangen', 'warnung', 'feuer'].includes(this.z.p) && !!f; if (ziel !== this.lock) { this.lock = ziel; g.ui.setObjective(ziel ? 'Landen oder entkommen' : null, ziel ? 'L: automatisch landen. Unter 60 m verlierst du das Radar.' : undefined) }
    this.bewege(dt, P, f?.v ?? V())
  }
  private bewege(dt: number, P: { x: number; y: number; z: number }, v0: THREE.Vector3) {
    const g = this.g, f = g.air.f, p0 = V(P.x, P.y, P.z), sp = v0.length(), yaw = sp > 15 ? Math.atan2(v0.x, v0.z) : f?.yaw ?? 0, ph = this.z.p, B = (f?.m.B ?? 10) / 2 + JET.B / 2, vorn = V(Math.sin(yaw), 0, Math.cos(yaw)), links = V(Math.cos(yaw), 0, -Math.sin(yaw))
    this.J.forEach((j, i) => {
      if (ph === 'abzug' || ph === 'ruhe') { this.flieg(j, j.p.clone().add(V(Math.sin(j.yaw + (i ? -.25 : .25)) * 2600, 900, Math.cos(j.yaw + (i ? -.25 : .25)) * 2600)), V(), dt, 1); return }
      if (ph === 'suche' || sp < 62) { const r = ph === 'suche' ? 1500 : 420, w = g.t * (ph === 'suche' ? .11 : .24) + i * Math.PI, tv = V(Math.cos(w), 0, -Math.sin(w)).multiplyScalar(r * (ph === 'suche' ? .11 : .24)); this.flieg(j, p0.clone().add(V(Math.sin(w) * r, ph === 'suche' ? 420 : 45 + i * 30, Math.cos(w) * r)), tv.add(v0), dt, .25); return }
      const weit = ph === 'anflug', off = ph === 'feuer' ? vorn.clone().multiplyScalar(-620 - i * 160).addScaledVector(links, i ? -140 : 120).add(V(0, 70 + i * 30, 0)) : ph === 'warnung' && !i ? vorn.clone().multiplyScalar(70).addScaledVector(links, B + 16).add(V(0, 7, 0)) : i ? vorn.clone().multiplyScalar(-26).addScaledVector(links, -(B + 20)).add(V(0, 5, 0)) : vorn.clone().multiplyScalar(13).addScaledVector(links, B + 9).add(V(0, 3.5 + Math.sin(g.t * .7) * .6, 0))
      // Wackeln mit den Flügeln: das Zeichen „Folgen Sie mir“
      this.flieg(j, p0.clone().add(off), v0, dt, weit || ph === 'feuer' ? 1 : 0, ph === 'abfangen' && !i && this.z.t % 13 < 4 ? Math.sin(this.z.t * 5) * .55 : 0)
    })
    // Warnung: Leuchtkörper und Leuchtspur voraus
    if (ph === 'warnung' && this.J.length) { this.tr += dt; if (this.tr % 6 < 2.2 && (this.bel -= dt) < 0) { this.bel = .2; const j = this.J[0]; for (const e of [-1, 1]) this.licht(j.p.clone().addScaledVector(links, e * 1.2), j.v.clone().multiplyScalar(.82).add(V(links.x * e * 14, -9, links.z * e * 14)), 3.6, .55, [9, 6.5, 3.5]) } if (this.tr % 6 > 3.4 && this.tr % 6 < 4.6 && Math.random() < dt * 26) { const j = this.J[1], q = j.p.clone().addScaledVector(vorn, 6); this.licht(q, v0.clone().addScaledVector(vorn, 520).addScaledVector(links, 18), 1.3, 1, [8, 4, 1], true); g.snd.burst(420, .07, .22) } }
    for (let i = this.L.length - 1; i >= 0; i--) { const l = this.L[i]; l.t -= dt; l.o.position.addScaledVector(l.v, dt); if (l.s < 5 && l.s !== 1) { l.v.multiplyScalar(Math.exp(-dt * .5)); l.v.y -= 9 * dt; if (Math.random() < dt * 9) g.smoke.emit(l.o.position.x, l.o.position.y, l.o.position.z, 0, .5, 0, .85, .6, .3, 2) } (l.o.material as THREE.MeshBasicMaterial).opacity = Math.min(1, l.t * 2); if (l.t <= 0) { l.o.removeFromParent(); (l.o.material as THREE.Material).dispose(); this.L.splice(i, 1) } }
    for (let i = this.R.length - 1; i >= 0; i--) {
      const r = this.R[i]; r.t += dt; const F = g.air.f, sv = Math.min(560, r.v.length() + 190 * dt); if (F && !r.weg) { const d = F.p.clone().sub(r.p), l = d.length(); d.addScaledVector(F.v, l / sv * .8).normalize(); const u = r.v.clone().normalize(); u.lerp(d, Math.min(1, dt * 3.4)).normalize(); r.v.copy(u).multiplyScalar(sv)
        if (l < 14 + sv * dt) { const hoch = F.p.y - g.air.height(F.p.x, F.p.z); if (Math.random() < ausweichen(F.bank, F.gee, hoch)) { r.weg = true; this.T.ui.toast('Ausgewichen! Der Lenkkörper geht vorbei.', 'gut'); this.funk('daneben'); g.rig.shake = .9; g.snd.burst(1200, .7, .4, 'bandpass') } else { this.treffer(r.p.clone()); r.o.removeFromParent(); this.R.splice(i, 1); continue } } } else r.v.y -= 12 * dt
      r.p.addScaledVector(r.v, dt); r.o.position.copy(r.p); r.o.quaternion.setFromUnitVectors(V(0, 0, 1), r.v.clone().normalize()); if (Math.random() < dt * 55) g.smoke.emit(r.p.x, r.p.y, r.p.z, 0, 0, 0, .9, 1.1, .5, 2.4); if (r.t > 11 || r.p.y < g.world.ground.terrain(r.p.x, r.p.z)) { if (r.weg) this.licht(r.p, V(), .3, 5, [8, 4, 1.5]); r.o.removeFromParent(); this.R.splice(i, 1) }
    }
  }
}
