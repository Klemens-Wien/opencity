import { Game } from './game/game'
import { Input, KEYS, type Act } from './game/input'
import { UI } from './game/ui'
import { Tasks, setupJobs } from './game/jobs'
import { MISSIONS, MissionRun } from './game/missions'
import type { State } from './game/state'
const root = document.getElementById('app')!, ui = new UI(root), input = new Input(root)
const fatal = (t: string) => { ui.progress(t, 0) }
async function main() {
  if (!document.createElement('canvas').getContext('webgl2')) { fatal('Dieses Gerät unterstützt WebGL 2 nicht. Vienna Life braucht einen aktuellen Browser mit Grafikbeschleunigung.'); return }
  const g = new Game(root, input); ui.g = g; g.ui = ui; for (const k in g.set.keys) KEYS[k as Act] = g.set.keys[k]
  await g.boot((s, f) => ui.progress(s, f)); const T = new Tasks(g), J = setupJobs(T), M = new MissionRun(T, J); ui.missions = MISSIONS; ui.touch()
  // Taxistand
  const stand = T.stand(); const standSpot = { x: stand.x, z: stand.z, r: 4, label: 'Taxidienst beginnen', cb: () => { if (T.job) T.quit(); else J.taxi() } }; g.extra.push(standSpot)
  ui.hooks = { start: async (slot: number, s: State) => { ui.progress('Wien wird geladen', .9); ui.closeMenu(); g.snd.start(); await g.start(slot, s); ui.loaded(); if (s.active) M.resume(); else if (!s.done.length && s.played < 5) M.start('ankunft'); g.save() }, shift: () => !!T.job, quit: () => T.quit(), mission: (id: string) => M.start(id), stopMission: () => M.stop(), resume: () => M.resume(), taxiStand: () => stand, supply: (id: string) => J.supply(id) }
  await g.fill(-20, 30, f => ui.progress('Innere Stadt', .92 + f * .08)); g.sky.hour = 18.9; g.sky.setWeather('wolkig', true); ui.menu(); g.frame(.016); ui.loaded()
  let last = performance.now(), ref = 0, auto = 0; const loop = (t: number) => { if (!hold.on) { const dt = (t - last) / 1000; last = t; try { g.frame(dt) } catch (e) { if (ref++ < 5) console.error(e) } if ((auto += dt) > 25) { auto = 0; if (g.playing && !g.paused) g.save(); M.refresh() } if (g.playing) { M.refresh(); if (input.once('pause', true) || input.once('handy', true)) { if (ui.inDialog) ui.closeDialog(); else if (ui.opened) ui.close(); else if (!ui.modal) ui.open('pause') } } } requestAnimationFrame(loop) }; const hold = { on: false }; requestAnimationFrame(loop)
  document.addEventListener('visibilitychange', () => { if (document.hidden && g.playing) { g.save(); if (!g.paused && !ui.modal) ui.open('pause') } }); addEventListener('pagehide', () => g.save())
  Object.assign(window, { __vl: { g, T, J, M, ui, hold, step: (n = 1, dt = .033) => { for (let i = 0; i < n; i++) g.frame(dt) }, info: () => { g.r.info.autoReset = false; g.r.info.reset(); g.frame(.016); return { ...g.r.info.render, prog: g.r.info.programs?.length, mem: g.r.info.memory } } } })
}
main().catch(e => { console.error(e); fatal('Laden fehlgeschlagen: ' + (e?.message ?? e)) })
