import './reise/ziel'
import { Game } from './game/game'
import { Input, KEYS, type Act } from './game/input'
import { UI } from './game/ui'
import { Tasks, setupJobs } from './game/jobs'
import { setupLife } from './game/life'
import { setupOrt } from './game/ort'
import { setupFahrt } from './game/fahrt'
import { setupPersonal } from './game/personal'
import { setupAusfahrt } from './game/ausfahrt'
import { setupGeschaeft } from './game/geschaeft'
import { setupUebernahme } from './game/uebernahme'
import { setupAnlass } from './game/anlass'
import './interior/saal'
import './interior/filiale'
import './interior/studio'
import './interior/motorradhaus'
import './interior/auktionssaal'
import './interior/strandclub'
import { setupStrand } from './game/strand'
import './interior/mall'
import { setupMall } from './game/mall'
import { setupAuktion } from './game/auktion'
import { setupMedien } from './game/medienwelt'
import { setupDating } from './game/dating'
import { setupHund } from './game/hund'
import { setupPaarleben } from './game/paarleben'
import { setupBesuch } from './game/besuch'
import { setupImmo } from './game/immo'
import { setupGewerbe } from './game/gewerbeUi'
import { seasonOf } from './world/weather'
import { verbinde } from './game/konnektor'
import { Funk } from './game/funk'
import { setupStadtleben } from './game/stadtleben'
import { setupRaub } from './game/raub'
import { setupAnsprache } from './game/ansprache'
import { setupBegegnung } from './game/begegnung'
import { setupBerufe } from './game/berufe'
import { setupWirtschaft } from './game/wirtschaft'
import { erkenne } from './game/besitz'
import { netz } from './core/netz'
import { device, schonend } from './game/state'
import { setupLuxus } from './game/luxus'
import { Spass } from './fun/spass'
import { setupWelt } from './game/erweiterung'
import { REISE, WELT, DAHEIM, welt as landDef, wechsle } from './reise/ziel'
import { Natur } from './fun/natur'
import { Ski } from './fun/ski'
import { Dubai } from './fun/dubai'
import { Stadt } from './fun/stadt'
import { Handy } from './game/handy'
import { Yachten } from './fun/yacht'
import { setupReise, flugbild } from './reise/reise'
import * as Stand from './game/state'
import { starterCar } from './game/state'
import './interior/zentrale'
import { PLACES, SITES } from './interior/sites'
import { applyNames, loadNames } from './vehicles/data'
import type { State } from './game/state'
const root = document.getElementById('app')!, ui = new UI(root), input = new Input(root)
const fatal = (t: string) => { ui.progress(t, 0) }
/** Merker für diesen Tab: stürzt ein Handy beim Laden ab, startet der nächste Versuch mit einfacher Grafik */
const merk = { lies: (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } }, setz: (k: string, v: string | null) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v) } catch { /* Speicher gesperrt */ } } }
const einfach = (text: string, detail: string) => void ui.stoerung(text, detail, 'Mit einfacher Grafik neu laden').then(() => { merk.setz('vl_einfach', '1'); location.reload() })
let frage: Promise<void> | undefined
async function main() {
  applyNames(loadNames()); erkenne(); verbinde()
  if (!document.createElement('canvas').getContext('webgl2')) { fatal('Dieses Gerät unterstützt WebGL 2 nicht. Vienna Life braucht einen aktuellen Browser mit Grafikbeschleunigung.'); return }
  schonend.on = merk.lies('vl_einfach') === '1' || (merk.lies('vl_lade') === '1' && device() !== 'computer'); merk.setz('vl_lade', '1')
  netz.neu = () => ui.geladen(netz.bytes); netz.warten = grund => frage ??= ui.stoerung('Die Verbindung ist unterbrochen. Dein Fortschritt beim Laden bleibt erhalten.', grund, 'Nochmal versuchen').then(() => { frage = undefined })
  const flug = REISE?.art === 'flug' ? flugbild(root, REISE) : null
  const g = new Game(root, input); ui.g = g; g.ui = ui; for (const k in g.set.keys) KEYS[k as Act] = g.set.keys[k]
  g.r.domElement.addEventListener('webglcontextlost', () => { if (g.playing) g.save(); einfach('Die Grafik dieses Geräts ist ausgestiegen. Meist ist der Speicher voll: Schließe andere Tabs und Apps.', 'Grafikspeicher verloren') }); await g.boot((s, f) => { ui.progress(s, f); flug?.stand(f * .9) }); const T = new Tasks(g), J = setupJobs(T); ui.yachten = new Yachten(T); ui.natur = new Natur(T); ui.ski = new Ski(T); ui.dubai = new Dubai(T); ui.stadt = new Stadt(T); ui.handy = new Handy(T); ui.life = setupLife(T); setupOrt(T); const lux = setupLuxus(T); const fun = new Spass(g), welt = ui.welt = setupWelt(T); const fahrt = ui.fahrt = setupFahrt(T), haus = ui.haus = setupPersonal(T, fahrt), dating = ui.dating = setupDating(T, haus, fun), hund = ui.hund = setupHund(T, dating), paar = dating.extra.paar = setupPaarleben(T, dating, hund), ausfahrt = ui.ausfahrt = setupAusfahrt(T, fahrt, dating), besuch = ui.besuch = setupBesuch(T, fahrt, haus), wirt = ui.wirt = setupWirtschaft(T), immo = ui.immo = setupImmo(T, besuch), leben = setupStadtleben(T), funk = g.snd.funk = new Funk(g.snd, () => { const s = g.st, w = g.sky.weather, jz = seasonOf(g.sky.day); return { h: g.sky.hour, temp: g.sky.temp, wetter: ({ klar: 'klar', heiter: 'klar', wolkig: 'wolkig', bedeckt: 'wolkig', dunst: 'nebel', nebel: 'nebel', niesel: 'regen', regen: 'regen', stark: 'regen', gewitter: 'gewitter', wind: 'wind', schnee: 'schnee', schneesturm: 'schnee' })[w], tags: [jz, s.wanted > 0 && 'gesucht', (s.imp?.obj.length ?? 0) > 0 && 'immo', (s.imp?.obj.some(o => o.bau) || !!s.imp?.firma) && 'bau', (s.gew?.events.length ?? 0) > 0 && 'fest', !!s.gew?.gut && 'wein', s.cash + s.bank > 1e6 && 'reich', (s.liebe?.b.length ?? 0) > 0 && 'liebe'].filter((q): q is string => !!q) } }), gewerbe = ui.gewerbe = setupGewerbe(T), raub = T.raub = setupRaub(T), rede = setupAnsprache(T, fahrt, haus), berufe = setupBerufe(T), reise = ui.reise = setupReise(T); ui.gesch = setupGeschaeft(T, dating, ausfahrt, reise); ui.konz = setupUebernahme(ui.gesch); ui.anlass = setupAnlass(ui.gesch, ui.konz, besuch); ui.medien = setupMedien(T, ui.gesch, ui.konz, ui.anlass); setupAuktion(T, ui.gesch); setupStrand(T, ui.gesch); setupMall(T, ui.gesch); dating.extra.fliegen = reise.zurHochzeit; immo.fliegen = ui.hinfliegen = reise.zumHaus; dating.extra.bord = (x, z, w) => ui.yachten.feier(x, z, w + Math.PI); ui.begegnung = setupBegegnung(T); { const M = dating.M, zu2 = () => { const b = dating.begleitung; return b && { a: b.a, n: M.vor(M.person(b.id)) } }, mit = (ort: string, was: string) => { const b = dating.begleitung, z = b && M.bez(g.st, b.id); if (z && M.erlebt(g.st, z, ort, was)) dating.herzen(5) }; ui.ski.begleitung = zu2; ui.ski.nachHuette = mit; ui.dubai.nachEssen = mit } ui.touch()
  // Taxistand
  const stand = T.stand(); const standSpot = { x: stand.x, z: stand.z, r: 4, label: 'Taxidienst beginnen', cb: () => { if (T.job) T.quit(); else J.taxi() } }; g.extra.push(standSpot)
  /** Neue Figur: ein alter Kleinwagen vor der Tür, sonst keine Vorgaben */
  const welcome = (s: State) => { const p = PLACES.start, at = g.curb(p.x + p.nx * 7, p.z + p.nz * 7, 300) ?? p.car; if (!at) return; const o = starterCar(s, at[0], g.world.ground.terrain(at[0], at[1]), at[1], at[2]); g.spawnCar(o, o.x, g.street(o.x, o.z, o.y + 1).y, o.z, o.yaw); ui.place('Willkommen in Wien', 'Vor der Tür steht dein alter Spatz. Was du tust, entscheidest du.') }
  ui.hooks = { start: async (slot: number, s: State) => { const ziel = landDef(s.welt).id; if (ziel !== WELT.id) { Stand.save(slot, s); ui.progress(landDef(ziel).kurz + ' wird geladen', .05); wechsle({ ziel, von: WELT.id, slot, art: 'laden', stand: JSON.stringify(s) }); return } ui.progress(WELT.kurz + ' wird geladen', .9); ui.closeMenu(); g.snd.start(); await g.start(slot, s); ui.loaded(); if (DAHEIM && !s.cars.length && s.played < 5) welcome(s); g.save() }, shift: () => !!T.job, quit: () => T.quit(), taxiStand: () => stand, supply: (id: string) => J.supply(id) }
  const weiter = REISE ? Stand.parse(REISE.stand) ?? Stand.load(REISE.slot) : null, ton = () => { g.snd.start(); removeEventListener('pointerdown', ton); removeEventListener('keydown', ton) }
  if (!weiter) { await g.fill(-20, 30, f => ui.progress(DAHEIM ? 'Innere Stadt' : WELT.kurz, .92 + f * .08)); g.sky.hour = DAHEIM ? 18.9 : 17.2; g.sky.setWeather('wolkig', true) } netz.neu = netz.warten = undefined; merk.setz('vl_lade', null)
  if (weiter) { addEventListener('pointerdown', ton); addEventListener('keydown', ton); if (REISE!.art === 'flug') { const r = g.air.tr.runways[1] ?? g.air.tr.runways[0]; weiter.pos = { ...weiter.pos, x: r ? (r.a[0] + r.b[0]) / 2 : WELT.flug.platz[0], z: r ? (r.a[1] + r.b[1]) / 2 : WELT.flug.platz[1], site: null }; weiter.weather = WELT.klima.zeit === 'winter' ? 'heiter' : 'klar' } await ui.hooks.start(REISE!.slot, weiter); flug?.stand(1) } else { ui.menu(); g.frame(.016); ui.loaded() }
  let last = performance.now(), ref = 0, auto = 0; const loop = (t: number) => { if (!hold.on) { const dt = (t - last) / 1000; last = t; try { g.frame(dt) } catch (e) { if (ref++ < 5) console.error(e) } if ((auto += dt) > 25) { auto = 0; if (g.playing && !g.paused) g.save() } if (input.edge.length) { const E = input.edge.splice(0); if (ui.modal) { for (const b of E) ui.pad(b); if (!E.includes(9)) input.flush() } } if (g.playing) { const hz = input.once('handy', true); if (input.once('pause', true) || hz) { if (ui.inDialog) ui.closeDialog(); else if (ui.opened) ui.close(); else if (!ui.modal) hz ? ui.handy.auf() : ui.open('pause') } } } requestAnimationFrame(loop) }; const hold = { on: false }; requestAnimationFrame(loop)
  if (weiter && flug) { g.paused = true; flug.fertig(); void flug.ende.then(() => { g.paused = false; flug.weg(); void reise.ankunft({ ...REISE!, ...{ service: flug.service() } }) }) }
  document.addEventListener('visibilitychange', () => { if (document.hidden && g.playing) { g.save(); if (!g.paused && !ui.modal) ui.open('pause') } }); addEventListener('pagehide', () => g.save())
  Object.assign(window, { __vl: { g, T, J, ui, hold, fun, welt, lux, fahrt, haus, dating, ausfahrt, wirt, raub, rede, berufe, besuch, immo, gewerbe, leben, funk, reise, sites: SITES, places: PLACES, step: (n = 1, dt = .033) => { for (let i = 0; i < n; i++) g.frame(dt) }, info: () => { g.r.info.autoReset = false; g.r.info.reset(); g.frame(.016); return { ...g.r.info.render, prog: g.r.info.programs?.length, mem: g.r.info.memory } } } })
}
main().catch(e => { console.error(e); merk.setz('vl_lade', null); einfach('Das Spiel konnte nicht geladen werden.', String(e?.message ?? e)) })
