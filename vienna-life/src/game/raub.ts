import type { Tasks } from './jobs'
import type { Crime } from './wanted'
import * as S from './state'
import { byId, euro } from '../vehicles/data'
import { PLACES, SITES, front, siteDef, type SiteDef } from '../interior/sites'
/** Überfälle als reines Glücksspiel mit der Zeit: Die Beute wächst, der Alarm läuft ab, wer zu gierig ist, hat die Polizei am Hals.
 *  Frei erfunden und bewusst abstrakt, ohne Bezug zu echten Abläufen. */
export interface Beute { min: number; max: number; tat: Crime; sek: number; was: string }
export const BEUTE: Record<string, Beute> = {
  bank: { min: 60000, max: 400000, tat: 'bank', sek: 30, was: 'Bank' }, juwelier: { min: 80000, max: 300000, tat: 'juwelen', sek: 24, was: 'Juwelier' }, casino: { min: 50000, max: 200000, tat: 'juwelen', sek: 28, was: 'Casino' }, luxus: { min: 30000, max: 120000, tat: 'ueberfall', sek: 22, was: 'Luxusgeschäft' },
  autohaus: { min: 15000, max: 60000, tat: 'ueberfall', sek: 20, was: 'Autohaus' }, hotel: { min: 5000, max: 20000, tat: 'ueberfall', sek: 20, was: 'Hotel' }, grosses: { min: 3000, max: 12000, tat: 'ueberfall', sek: 18, was: 'Geschäft' }, laden: { min: 800, max: 5000, tat: 'laden', sek: 15, was: 'Geschäft' }, klein: { min: 250, max: 1800, tat: 'laden', sek: 12, was: 'Laden' }
}
const FEST: Record<string, keyof typeof BEUTE> = { bank: 'bank', bank2: 'bank', bank3: 'bank', casino: 'casino', juwel: 'juwelier', couture: 'luxus', lederhaus: 'luxus', schneider: 'luxus', duft: 'luxus', hotel: 'hotel', grandhotel: 'luxus', resort: 'luxus', galerie: 'grosses', moebel: 'grosses', boutique: 'laden', supermarkt: 'laden', cafe: 'klein', restaurant: 'laden', club: 'grosses' }
const CATB: Record<string, keyof typeof BEUTE> = { bankf: 'bank', juwelier: 'juwelier', mode: 'laden', geschenk: 'klein', greissler: 'klein', kiosk: 'klein', cafe2: 'klein', gast: 'laden', apo: 'klein', hotel2: 'hotel' }
/** Was sich hier holen lässt. Spitäler, Kirchen, Schulen, Ämter und Wohnhäuser sind tabu. */
export function beute(D: SiteDef): Beute | null { const k = D.kind === 'salon' && D.id.startsWith('s_') ? 'autohaus' : D.kind === 'tank' ? 'klein' : D.cat ? CATB[D.cat] : FEST[D.id]; return k ? BEUTE[k] : null }
export const SPERRE = 2
/** Beute nach t Sekunden: am Anfang schnell, dann immer zäher */
export const ertrag = (b: Beute, t: number, glueck: number) => Math.round((b.min + (b.max - b.min) * (1 - Math.exp(-1.3 * Math.min(1, t / b.sek))) / (1 - Math.exp(-1.3))) * (.6 + .5 * glueck) * Math.min(1, t / 6) / 10) * 10
const PERS = ['seller', 'verkauf', 'bank', 'bar', 'kasse', 'chef', 'makler', 'verkaufElektronik', 'verkaufMode', 'eis', 'rezeption', 'tank'], ACTS = ['counter', 'bank', 'dealer', 'lux', 'groceries', 'snack', 'pharmacy', 'jewel', 'gifts', 'hotel', 'furniture', 'clubbar', 'cluboffice', 'spa', 'shopclothes']
const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
export function setupRaub(T: Tasks) {
  const g = T.g, ui = T.ui; let lauf: { D: SiteDef; b: Beute; t: number; alarm: number; glueck: number; los: boolean; x: number; z: number; name: string } | null = null, tick = 0, clips: { d: { clip?: string }; c?: string }[] = [], vorsprung = -1, melde: Crime | null = null
  const pol = () => (T as any).pol as { report: (k: Crime) => number }
  /** Wer steht in Reichweite hinter dem Tresen? */
  const wer = () => { const s = g.site; if (!s || g.car || g.ride) return null; let bd = 4.2, best: { x: number; z: number; name: string } | null = null; for (const { d, a } of g.npcs.get(s) ?? []) if (PERS.includes(d.role) && a.group.visible) { const [x, z] = s.toWorld(a.group.position.x, a.group.position.z), q = Math.hypot(x - g.p.x, z - g.p.z); if (q < bd && Math.abs(s.y + (d.y ?? 0) - g.p.y) < 2) { bd = q; best = { x, z, name: d.role === 'bank' ? 'Schalter' : d.role === 'bar' ? 'Bar' : 'Verkauf' } } } if (!best) for (const u of s.uses) if (ACTS.includes(u.act)) { const [x, z] = s.toWorld(u.x, u.z), q = Math.hypot(x - g.p.x, z - g.p.z); if (q < bd - 1 && Math.abs(s.y + u.y - 1 - g.p.y) < 1.6) { bd = q; best = { x, z, name: 'Kassa' } } } return best }
  const darf = () => { const s = g.site; if (!s || lauf || T.job || ui.welt?.St.akt || T.st.wanted > 0 || ui.modal) return null; const D = siteDef(s.id), b = beute(D); return b ? { D, b } : null }
  const los = async () => {
    const o = darf(), w = wer(); if (!o || !w) return; const { D, b } = o, z = T.st.raub?.[D.id]; if (z !== undefined && T.st.day - z < SPERRE) { T.say(w.name, 'Schon wieder Sie? Die Kassa ist seit dem letzten Mal leer.'); return }
    const s = g.site!, V = D.kind === 'salon' ? [...new Map((g.show.get(s) ?? []).filter(v => v?.group.visible).map(v => [v.m.id, v.m])).values()] : [], i = await ui.ask(`Überfall: ${D.name}`, `Reine Spielmechanik: Je länger du bleibst, desto mehr Beute. Wenn der Alarm losgeht, sucht dich halb Wien.\nMöglich sind ${euro(b.min)} bis ${euro(b.max)}.`, [{ t: 'Kassa ausräumen', s: `Alarm nach höchstens ${b.sek} Sekunden` }, ...(V.length ? [{ t: 'Mit einem Ausstellungswagen verschwinden', s: 'Du fährst sofort los, der Alarm auch' }] : [])], { cancel: 'Doch lieber nicht' }); if (i < 0 || g.site !== s) return
    if (i === 1) { const k = await ui.ask('Welcher Wagen?', 'Er steht gleich mit laufendem Motor vor der Tür.', V.map(m => ({ t: `${m.brand} ${m.name}`, s: euro(m.price) })), { cols: true }); if (k < 0) return; merke(D); wagen(D, V[k].id); return }
    const v = await ui.timing('Alles auf eine Karte', 'Triff den richtigen Moment, dann bemerkt man dich später.', { zone: .15, speed: 1, label: 'Jetzt (Leertaste)' }); if (g.site !== s) return; merke(D); lauf = { D, b, t: 0, alarm: b.sek * (.55 + .45 * v) + (g.armed ? 3 : 0), glueck: v, los: true, x: w.x, z: w.z, name: w.name }; g.near2 = null; ducken(true); g.snd.burst(300, .3, .3, 'bandpass'); T.say(w.name, pick(['Bitte bleiben Sie ruhig, nehmen Sie alles!', 'Das ist jetzt nicht Ihr Ernst!', 'Nehmen Sie das Geld und gehen Sie!']), 5); ui.toast('Bleib beim Tresen, um mehr zu holen. Lauf rechtzeitig hinaus!', 'warn')
  }
  const merke = (D: SiteDef) => { (T.st.raub ??= {})[D.id] = T.st.day }
  const ducken = (an: boolean) => { if (!an) { for (const q of clips) q.d.clip = q.c; clips = []; return } const s = g.site; if (s) for (const { a, d } of g.npcs.get(s) ?? []) { clips.push({ d, c: d.clip }); const [lx, lz] = s.toLocal(g.p.x, g.p.z), hart = !PERS.includes(d.role) || Math.random() < .3; d.clip = hart ? 'duck' : 'haende'; a.groove = 0; if (!hart) a.group.rotation.y = Math.atan2(lx - a.group.position.x, lz - a.group.position.z); a.play(d.clip, .35) } }
  const wagen = (D: SiteDef, id: string) => { const m = byId(id); g.fade(async () => { const p = PLACES[D.place], r = g.curb(p.x + p.nx * 7, p.z + p.nz * 7, 300) ?? p.car; if (!r) return; await g.fill(r[0], r[1], () => {}); g.leaveSite(); const o: S.OwnedCar = { uid: -Math.floor(Math.random() * 1e9) - 1, id, color: m.colors[0], km: 12, fuel: .8, health: 1, dents: [], garage: null, x: 0, y: 0, z: 0, yaw: 0, paid: 0, ins: false, stolen: true }, c = g.spawnCar(o, r[0], g.street(r[0], r[1], g.world.ground.terrain(r[0], r[1]) + 1).y, r[1], r[2]); g.p.x = r[0]; g.p.z = r[1]; g.p.y = c.y; g.warm = true; g.busy = false; g.getIn(c); g.busy = true; c.phys.on = true; g.rig.snap(); pol().report('ueberfall'); ui.place(`${m.brand} ${m.name}`, 'Häng die Polizei ab, dann gehört er dir') }) }
  const ende = (art: 'raus' | 'alarm') => {
    const L = lauf; if (!L) return; lauf = null; ui.extra(''); ui.setObjective(null); const n = ertrag(L.b, L.t, L.glueck); if (n > 0) { T.st.cash += n; S.note(T.st, 'Beute ' + L.D.name, n); T.loot += n } T.st.rep = Math.max(0, (T.st.rep ?? 0) - 2); g.snd.cash(); if (art === 'alarm') { g.snd.siren(2); g.snd.bell(1, .3); pol().report(L.b.tat); ui.place('Alarm!', `${euro(n)} erbeutet. Raus hier!`) } else { ducken(false); melde = L.b.tat; vorsprung = 9; ui.place(euro(n) + ' erbeutet', 'Noch weiß niemand Bescheid. Verschwinde!') } g.save()
  }
  g.onReset.push(() => { lauf = null; clips = []; vorsprung = -1; melde = null; T.loot = 0; g.near2 = null }); let war = false
  g.parts.push({ update: dt => {
    if (vorsprung > 0 && (vorsprung -= dt) <= 0 && melde) { pol().report(melde); melde = null }
    if (T.st.wanted > 0) war = true; else if (war) { war = false; if (T.loot > 0) { ui.place('Entkommen', `${euro(T.loot)} Beute gehören jetzt dir`); g.snd.done(); T.loot = 0 } }
    if (lauf) { const L = lauf; if (!g.site || g.site.id !== L.D.id) { ende('raus'); return } const d = Math.hypot(g.p.x - L.x, g.p.z - L.z), da = d < 4.6; if (da) L.t += dt; L.alarm -= dt; ui.setObjective('Überfall: ' + L.D.name, da ? 'Beute einsammeln oder rechtzeitig hinaus' : 'Hinaus, bevor der Alarm losgeht'); ui.extra(`Beute ${euro(ertrag(L.b, L.t, L.glueck))} · Alarm in ${Math.max(0, Math.ceil(L.alarm))} s`); if (L.alarm < 6 && Math.floor(L.alarm * 2) !== Math.floor((L.alarm + dt) * 2)) g.snd.tone(880, .07, .07, 'square'); if (L.alarm <= 0) ende('alarm'); return }
    if ((tick -= dt) < 0) { tick = .15; g.near2 = darf() && wer() ? { label: 'Überfallen', cb: () => void los() } : g.nah2.reduce((a, f) => a ?? f(), null as typeof g.near2); if (clips.length && !g.site) ducken(false) }
  } }); void SITES; void front
  return { los, get lauf() { return lauf }, wagen }
}
export type RaubApi = ReturnType<typeof setupRaub>
