import * as THREE from 'three'
import type { Car } from './car'
import type { Tasks } from './jobs'
import type { FahrtApi, Ziel } from './fahrt'
import { Autopilot, fahrweg } from './fahrt'
import type { HausApi } from './personal'
import * as S from './state'
import { byId, euro, type CarModel } from '../vehicles/data'
import { CarView } from '../vehicles/view'
import { Actor } from '../people/people'
import { uniform } from '../people/uniform'
import { foyerOf, front, siteDef } from '../interior/sites'
import { isOpen } from './places'
import { parseHouse } from './houseid'
import { std } from '../render/materials'
const pick = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)]
const MAKLER = 'Maklerin', KANZLEI = 'der Immobilienkanzlei'
/** Ladefläche des Autotransporters: Höhe, Mitte und Heck in Wagenkoordinaten */
const BETT = { y: 1.1, z: -1.15, heck: -4.8 }
interface Liefer { o: S.OwnedCar; m: CarModel; ort: { x: number; z: number; name: string; heim: string | null }; t: number; A: Autopilot | null; truck: Car | null; fracht: CarView | null; rampe: THREE.Group | null; phase: 0 | 1 | 2 | 3; ab: number; sagt: boolean; mark: any }
/** Führungen mit Firmenchauffeur, Chauffeur der eigenen Residenz, Lieferung mit dem Autotransporter */
export function setupBesuch(T: Tasks, F: FahrtApi, P: HausApi) {
  const g = T.g, ui = T.ui, A = g.acts, L: Liefer[] = []; let raum = '', tour = '', halle: { car: Car; a: Actor | null; id: string; x: number; z: number } | null = null, hl = false, tick = 0, gelobt = ''
  const mein = (id: string) => T.st.own.includes(id), vor = (id: string): Ziel => { const D = siteDef(id), [x, z] = front(D, D.plot ? 4 : 2.4); return { x, z, name: D.name } }
  /** Hinein: bei Wohnungen zuerst in die Eingangshalle */
  const hinein = (id: string) => { const D = siteDef(id); if (D.plot) { ui.toast('Tritt ein, das Tor ist offen.', 'gut'); return } g.enter(foyerOf(id) ?? id) }
  /** Führung: Der Verkäufer schickt sofort einen Chauffeur und zahlt die Fahrt */
  const fuehrung = async (id: string): Promise<boolean> => {
    const D = siteDef(id), heim = !!S.prop(id) && D.kind !== 'salon', wer = heim ? KANZLEI : `„${D.name}“`; if (!heim && !isOpen(id, g.sky.hour)) { ui.toast(`${D.name} hat gerade geschlossen.`, 'warn'); return false }
    const z = vor(id), a = g.pos(), an = () => { if (heim) g.viewing = id; if (Math.hypot(g.p.x - z.x, g.p.z - z.z) < 70) setTimeout(() => { T.say(heim ? MAKLER : 'Empfang', heim ? `Willkommen! Ich zeige Ihnen gern alles: ${D.name}.` : `Willkommen bei ${D.name}! Kommen Sie herein, ein Getränk steht bereit.`, 6); if (!g.site && !g.car && !g.ride) hinein(id) }, 900) }
    if (heim) { g.viewing = id; tour = ''; raum = '' } if (Math.hypot(a.x - z.x, a.z - z.z) < 90) { g.travel(z.x, z.z, z.name, 0, () => { an() }); return true }
    return F.rufe(z, 'firma', { wer, auto: heim ? S.prop(id).price > 2.5e6 ? 'hartwell' : 'kronberg' : ({ s_nero: 'hartwell', s_arena: 'ashcombe', s_palais: 'hartwell', s_kristall: 'hartwell', s_rosso: 'ashcombe' } as Record<string, string>)[id] ?? 'kronberg', sofort: true, an, gruss: `Guten Tag! ${wer.replace(/^der/, 'Die')} schickt mich. Die Fahrt zu ${D.name} geht aufs Haus.` })
  }
  /** Nach dem Kauf: Der Chauffeur bringt dich ins neue Zuhause */
  const gekauft = async (id: string) => { const D = siteDef(id), z = vor(id), a = g.pos(); g.viewing = null; g.refreshGarage(); ui.place('Gratulation!', D.name + ' gehört jetzt dir'); if (g.site && (g.site.id === id || g.site.id === foyerOf(id))) return; const i = await ui.ask('Dein neues Zuhause', `${D.name} gehört dir. Der Hauschauffeur kann dich gleich hinbringen. Er wartet ab jetzt immer vor deiner Tür, gratis.`, [{ t: 'Mit dem Chauffeur hinfahren', s: 'gratis', off: Math.hypot(a.x - z.x, a.z - z.z) < 90 }, 'Sofort hin', 'Später']); if (i === 0) void F.rufe(z, 'firma', { wer: 'deine Residenz', auto: 'hartwell', an: () => hinein(id), gruss: 'Gratulation zum neuen Zuhause! Ich bin ab heute Ihr Hauschauffeur.' }); if (i === 1) g.travel(z.x, z.z, z.name, 0, () => hinein(id)) }
  const kaufe = async (id: string) => { const p = S.prop(id), i = await ui.ask(siteDef(id).name, `${p.text}\n${p.m2} m², ${p.rooms} Zimmer, ${p.slots} Stellplätze.`, [{ t: 'Kaufen', s: euro(p.price), off: S.money(T.st) < p.price || mein(id) }, ...(p.rent ? [{ t: 'Mieten', s: euro(p.rent) + ' am Tag', off: S.hasHome(T.st, id) }] : [])]); if (i < 0) return; const e = i ? S.rentProp(T.st, id) : S.buyProp(T.st, id); if (e) { ui.toast(e, 'warn'); return } g.snd.done(); g.save(); if (i) ui.place('Willkommen daheim', siteDef(id).name); else void gekauft(id) }
  // ---------- Eingangshalle ----------
  const alt = A.exit; A.exit = (a, u, s) => { const f = s ? foyerOf(s.id) : null; if (f) g.enter(f, false, 'lift'); else alt(a, u, s) }
  A.lift = async id => { if (S.hasHome(T.st, id) || g.viewing === id) { g.snd.bell(1, .2); g.enter(id); return } const p = S.prop(id), i = await ui.ask(siteDef(id).name, `${p.text}\nKaufpreis ${euro(p.price)}${p.rent ? `, Miete ${euro(p.rent)} pro Tag` : ''}.`, ['Wohnung besichtigen', 'Gleich kaufen oder mieten']); if (i === 0) { g.viewing = id; tour = ''; g.enter(id) } if (i === 1) void kaufe(id) }
  A.realtyDoor = async id => { const i = await ui.ask(siteDef(id).name, S.prop(id).text, ['Führung starten', 'Angebot im Detail']); if (i === 0) { g.viewing = id; tour = ''; hinein(id) } if (i === 1) void kaufe(id) }
  let post = -1
  A.concierge = async id => {
    const haus = /^h_|^f_/.test(id) ? parseHouse(id) : null, da = haus ? T.st.own.concat(T.st.rented ?? []).some(q => q.startsWith(id.replace(/^f/, 'h').replace(/_\d+$/, '_'))) : S.hasHome(T.st, id), wohn = haus ? null : id
    const i = await ui.ask('Concierge', da ? 'Willkommen zu Hause! Was darf ich für Sie tun?' : 'Grüß Gott! Womit kann ich dienen?', [{ t: 'Post abholen', off: !da || post === T.st.day }, { t: 'Einen Wagen rufen', s: da ? 'Hauschauffeur, gratis' : 'Taxi' }, ...(wohn && !da ? [{ t: 'Wohnung besichtigen' }] : [{ t: 'Etwas zu trinken, bitte', s: 'aufs Haus' }]), 'Erzählen Sie mir vom Haus'])
    if (i === 0) { post = T.st.day; const b = pick([0, 0, 60, 120, 250]); if (b) { S.gain(T.st, b, 'Gutschrift per Post'); g.snd.cash() } ui.toast(b ? `Ein Brief mit einer Gutschrift über ${euro(b)}` : pick(['Eine Einladung zur Vernissage', 'Der Theaterspielplan', 'Eine Ansichtskarte aus Hallstatt']), 'gut') }
    if (i === 1) { if (da) ruf = true; ui.fahrziel('taxi'); if (da) ui.toast('Tippe dein Ziel an und wähle „Hauschauffeur“.') } if (i === 2) { if (wohn && !da) { g.viewing = id; tour = ''; T.say('Concierge', 'Sehr gern, der Aufzug bringt Sie hinauf.'); setTimeout(() => g.enter(id), 900) } else { T.st.energy = Math.min(1, T.st.energy + .08); ui.toast('Ein Glas Wasser mit Zitrone. Tut gut.', 'gut') } }
    if (i === 3) T.say('Concierge', pick(['Der Boden ist Marmor aus Salzburg, jede Platte von Hand verlegt.', 'Der Luster hängt seit der Eröffnung hier. Einmal im Jahr wird jedes Glas geputzt.', 'Die Blumen kommen jeden Montag frisch vom Naschmarkt.', 'Im Haus wohnen ruhige Leute. Meistens.']), 7)
  }
  // ---------- Hauschauffeur: wartet vor jedem eigenen Haus ----------
  let ruf = false
  const hausweg = () => { const h = halle; halle = null; if (!h) return; h.a?.dispose(); h.a?.group.removeFromParent(); if (g.cars.has(h.car.own.uid) && g.car !== h.car) g.dropCar(h.car) }
  const hausda = async (id: string) => { hl = true; try { const [x, z] = front(siteDef(id), siteDef(id).plot ? 6 : 5), k = g.curb(x, z, 120); if (!k) return; const car = g.tempCar('hartwell', 0x121317, k), h: NonNullable<typeof halle> = { car, a: null, id, x: k[0], z: k[1] }; halle = h; car.phys.on = false; const a = await Actor.create(uniform('boss'), false); if (halle !== h) { a.dispose(); return } h.a = a; const [u, w] = car.doorPos(1, .55); a.play('idle_breathe_01'); a.group.position.set(u, g.gy(u, w, car.y + 1).y, w); a.group.rotation.y = Math.atan2(g.p.x - u, g.p.z - w); g.scene.add(a.group) } finally { hl = false } }
  const kann = () => { const a = g.pos(); return T.st.own.some(id => { const D = siteDef(id), [x, z] = front(D, 3); return g.site?.id === id || g.site?.id === foyerOf(id) || Math.hypot(x - a.x, z - a.z) < 90 }) || ruf }
  /** Fahrt mit dem Hauschauffeur, von zu Hause aus gratis */
  const haus = async (z: Ziel) => { ruf = false; hausweg(); return F.rufe(z, 'firma', { wer: 'deine Residenz', auto: 'hartwell', farbe: 0x121317, sofort: true, gruss: `Guten Tag! ${z.name}, sehr gern.` }) }
  g.offers.push(put => { if (!halle || g.ride || ui.modal) return; const [x, z] = halle.car.doorPos(1, .5), [u, w] = halle.car.doorPos(-1, .5), f = () => { ruf = true; ui.fahrziel('taxi') }; put(x, z, 3, 'Mit dem Hauschauffeur fahren', f); put(u, w, 3, 'Mit dem Hauschauffeur fahren', f) })
  // ---------- Autotransporter ----------
  const heimort = () => { const D = siteDef(T.st.home), [x, z] = front(D, D.plot ? 6 : 4); return { x, z, name: D.name, heim: T.st.home } }
  const RM = { s: std({ color: 0x9aa0a4, roughness: .45, metalness: .6 }), r: std({ color: 0xb01218, roughness: .5, metalness: .2 }) }
  const rampe = () => { const r = new THREE.Group(); for (const x of [-.78, .78]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.42, .06, 3), RM.s); b.position.set(x, -.52, -1.42); b.rotation.x = -.36; r.add(b) } r.visible = false; return r }
  const bett = () => { const r = new THREE.Group(); for (const x of [-1.2, 1.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.08, .16, 7.2), RM.r); b.position.set(x, .06, -1.15); r.add(b); for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.07, .5, .07), RM.s); p.position.set(x, .3, 2.2 - i * 1.68); r.add(p) } const q = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 6.8), RM.s); q.position.set(x, .54, -1.15); r.add(q) } for (const x of [-.78, .78]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.46, .04, 7), RM.s); b.position.set(x, 0, -1.15); r.add(b) } return r }
  const los = (l: Liefer): boolean => {
    const { x, z } = l.ort; for (let k = 0; k < 24; k++) { const w = k * 2.4 + Math.random(), r = 130 + k % 4 * 45, n = g.graph.nearest(x + Math.sin(w) * r, z + Math.cos(w) * r, e => e.c >= 2 && e.c <= 7 && e.len > 20 && !e.h, 60); if (!n) continue; const p = g.graph.at(g.graph.edges[n.e], n.s), W = fahrweg(g, p.x, p.z, x, z); if (!W || W.len > 620 || W.s1 - W.s0 < 70 || Math.hypot(W.x[1] - g.pos().x, W.z[1] - g.pos().z) < 55) continue
      const t = g.tempCar('transporter', 0xf2f0ea, [W.x[1], W.z[1], 0]), c = new CarView(l.m, l.o.color), rp = rampe(); c.group.position.set(0, BETT.y, BETT.z); const G = new THREE.Group(), b = bett(); b.position.y = BETT.y - .04; rp.position.set(0, BETT.y, BETT.heck); G.add(b, c.group, rp); t.view.tilt.add(G); const a = new Autopilot(g, t, W, uniform('bau')); a.parke(); a.ziel = W.s1; l.A = a; l.truck = t; l.fracht = c; l.rampe = rp; l.phase = 1; l.t = 0; return true } return false
  }
  const fertig = (l: Liefer, at: [number, number, number] | null) => { l.fracht?.dispose(); l.fracht = null; if (l.mark) { g.unmark(l.mark); l.mark = null } if (!T.st.cars.includes(l.o)) return; if (at) { l.o.garage = null; g.spawnCar(l.o, at[0], g.street(at[0], at[1], g.world.ground.terrain(at[0], at[1]) + 1).y, at[1], at[2]); T.say('Fahrer', `So, Ihr ${l.m.name} ist da. Der Schlüssel steckt, gute Fahrt!`, 6); ui.place(`${l.m.brand} ${l.m.name}`, 'Geliefert, frisch vom Autotransporter') } else { l.o.garage = l.ort.heim ?? T.st.home; ui.toast(`Dein ${l.m.name} steht in der Garage: ${siteDef(l.o.garage).name}`, 'gut') } g.refreshGarage(); g.save(); g.snd.done() }
  const liefere = (o: S.OwnedCar, hier = false) => { const m = byId(o.id), a = g.pos(), ort = hier ? { x: a.x, z: a.z, name: 'deinem Standort', heim: null } : heimort(); o.garage = T.st.home; g.save(); L.push({ o, m, ort, t: 0, A: null, truck: null, fracht: null, rampe: null, phase: 0, ab: 0, sagt: false, mark: null }) }
  /** Nach der Bestellung: Wo soll der Wagen hin, und wie kommst du dorthin? */
  const bestellt = async (o: S.OwnedCar) => { const m = byId(o.id), h = heimort(), a = g.pos(), fern = Math.hypot(a.x - h.x, a.z - h.z), drin = !!g.site && !g.site.outdoor || g.tr.under, i = await ui.ask('Bestellung bestätigt', `Dein ${m.brand} ${m.name} wird gerade verladen. Wohin soll der Autotransporter kommen?`, [{ t: `Nach Hause: ${h.name}`, s: fern < 220 ? 'Du bist schon da' : 'Der Chauffeur bringt dich hin, gratis' }, { t: 'Sofort nach Hause und zuschauen', off: fern < 90 }, { t: 'Hierher zu mir', s: drin ? 'Der Lkw hält vor der Tür' : 'an den Straßenrand' }, 'Einfach in die Garage stellen']); if (i === 3 || i < 0) { liefere(o); const l = L[L.length - 1]; l.sagt = true; l.t = -1e6; l.ab = 25; ui.toast(`Der ${m.name} steht in etwa einer halben Minute in deiner Garage.`, 'gut'); return } liefere(o, i === 2); if (i === 0 && fern >= 220) void F.rufe({ x: h.x, z: h.z, name: h.name }, 'firma', { wer: 'dem Autohaus', auto: 'kronberg', gruss: 'Guten Tag! Ihr neuer Wagen ist schon unterwegs, ich bringe Sie nach Hause.' }); else if (i === 1) g.travel(h.x, h.z, h.name, 0); else ui.toast('Der Autotransporter ist unterwegs.' + (drin ? ' Geh vor die Tür.' : ''), 'gut') }
  /** 3D-Katalog aus dem Fahrzeugmenü */
  const katalog = (m: CarModel) => { const D = S_ID(m); ui.dealer(m.dealer ?? 'premium', m.id, { onBuy: (c, col) => { const r = S.buyCar(T.st, c, col); if (typeof r === 'string') { ui.toast(r, 'warn'); return } g.snd.done(); void bestellt(r) }, onFahrt: c => void fuehrung(S_ID(c) ?? D ?? 's_premium'), zu: () => ui.open('autos') }) }
  const S_ID = (m: CarModel) => m.dealer ? 's_' + m.dealer : null
  const V = new THREE.Vector3()
  const lauf = (dt: number) => { for (const l of [...L]) {
    if (!T.st.cars.includes(l.o)) { raus(l); continue } l.t += dt; if (l.ab > 0 && l.phase === 0) { if ((l.ab -= dt) <= 0) { fertig(l, null); L.splice(L.indexOf(l), 1) } continue }
    const a = g.pos(), d = Math.hypot(a.x - l.ort.x, a.z - l.ort.z), drin = !!g.site && !g.site.outdoor || g.tr.under
    if (l.phase === 0) { if (d < 260 && !drin && !g.busy && l.t > 2 && L.every(q => q === l || q.phase === 0 || q.phase === 3)) { if (g.ride && d > 90) continue; if (los(l)) { l.mark = g.mark(...ende(l), 3, 'Autotransporter', '#f4c95d'); ui.toast(`Da kommt der Autotransporter mit deinem ${l.m.name}!`, 'gut') } else { const k = g.curb(l.ort.x, l.ort.z, 220); fertig(l, k); L.splice(L.indexOf(l), 1) } } else if (drin && d < 260 && !l.sagt && l.t > 6) { l.sagt = true; ui.toast('Der Autotransporter wartet draußen auf dich.', 'gut') } else if (l.t > 420) { fertig(l, null); L.splice(L.indexOf(l), 1) } continue }
    const t = l.truck!, c = l.fracht; if (!g.cars.has(t.own.uid)) { if (l.phase < 3) fertig(l, null); L.splice(L.indexOf(l), 1); continue } if (l.phase < 3 && (d > 420 || l.t > 150 && l.phase === 1)) { fertig(l, d > 420 ? null : g.curb(l.ort.x, l.ort.z, 220)); raus(l); continue }
    if (l.phase === 1) { if (l.A!.update(dt)) { l.ab += dt; if (l.ab > .8) { l.phase = 2; l.ab = 0; l.rampe!.visible = true; g.snd.door(false) } } }
    else if (l.phase === 2 && c) { l.A!.update(dt); l.ab += dt; const u = Math.min(1, Math.max(0, (l.ab - .7) / 4.6)), s = u * u * (3 - 2 * u), z0 = BETT.z, z1 = BETT.heck - 2.9 - l.m.body.L / 2, z = z0 + (z1 - z0) * s, k = Math.max(0, Math.min(1, (BETT.heck + .6 - z) / 3.4)), h = k * k * (3 - 2 * k); c.group.position.set(0, BETT.y * (1 - h) + (-t.view.tilt.position.y) * h, z); c.group.rotation.x = -Math.sin(k * Math.PI) * .2; c.update(dt, { steer: 0, omega: [0, 0, 0, 0].fill(u > 0 && u < 1 ? -4 : 0), comp: [0, 0, 0, 0], light: .6, brake: 1, indL: false, indR: false }); if (l.ab > 5.8) { c.group.getWorldPosition(V); const frei = ![...g.cars.values()].some(q => q !== t && Math.hypot(q.x - V.x, q.z - V.z) < 3.2); const p: [number, number, number] = [V.x, V.z, t.yaw]; fertig(l, frei ? p : g.curb(V.x, V.z, 220)); l.rampe!.visible = false; l.phase = 3; l.t = 0; l.A!.ziel = l.A!.w.len - 1 } }
    else { l.A!.update(dt); const e = Math.hypot(t.x - a.x, t.z - a.z); if (e > 90 || l.t > 16 && (e > 40 || l.t > 40)) raus(l) }
  } }
  const ende = (l: Liefer): [number, number] => { const [x, z] = l.A!.lage(l.A!.w.s1); return [x, z] }
  const raus = (l: Liefer) => { const i = L.indexOf(l); if (i >= 0) L.splice(i, 1); if (l.mark) g.unmark(l.mark); l.fracht?.dispose(); l.fracht = null; if (l.truck) { l.A?.ende(); if (g.cars.has(l.truck.own.uid)) g.dropCar(l.truck) } }
  // ---------- Führung durch die Räume ----------
  const zeig = () => { const s = g.site; if (!s || g.viewing !== s.id || S.hasHome(T.st, s.id) || !s.raeume.length) { if (!s) { raum = '' } return } if (tour !== s.id) { tour = s.id; raum = ''; } if (g.busy) return; const [x, z] = s.toLocal(g.p.x, g.p.z), r = s.raeume.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && (q.y === undefined || Math.abs(g.p.y - s.y - q.y) < 1.8)); if (r && r.name !== raum) { raum = r.name; ui.bubble(MAKLER, `${r.name}: ${r.text}`, 6) } }
  g.onReset.push(() => { L.length = 0; halle?.a?.dispose(); halle = null; raum = tour = ''; ruf = false })
  g.parts.push({ update: dt => {
    lauf(dt); halle?.a?.update(dt); if ((tick -= dt) > 0) return; tick = .5; zeig(); if (gelobt !== (g.site?.id ?? '')) gelobt = g.site?.id ?? ''
    const a = g.pos(), draus = (!g.site || g.site.outdoor) && !g.tr.under && !g.busy, nah = draus && !g.ride && !F.kommt && !T.st.wanted ? T.st.own.find(id => { const [x, z] = front(siteDef(id), 4); return Math.hypot(x - a.x, z - a.z) < 60 }) : undefined
    if (halle) { const d = Math.hypot(halle.x - a.x, halle.z - a.z); if (d > 110 || g.ride || F.kommt || T.st.wanted > 0 || !g.cars.has(halle.car.own.uid) || g.car === halle.car) hausweg() } else if (nah && !hl && !L.some(l => l.phase > 0 && l.phase < 3) && !g.car && g.world.ready(a.x, a.z, 4)) void hausda(nah)
  } }); void P
  return { fuehrung, gekauft, kaufe, katalog, bestellt, liefere, haus, kann, get halle() { return halle }, get lieferungen() { return L } }
}
export type Besuch = ReturnType<typeof setupBesuch>
