/** Fahndung: reine Spiellogik ohne Grafik. `wanted` läuft stufenlos von 0 bis 5, angezeigt werden aufgerundete Sterne. */
export type Crime = 'flugzeug' | 'knacken' | 'autoraub' | 'gefaehrdung' | 'streife' | 'rasen' | 'bank' | 'drohen' | 'angriff' | 'beamte' | 'heer' | 'laden' | 'ueberfall' | 'juwelen'
export const CRIMES: Record<Crime, { heat: number; cap: number; text: string }> = {
  flugzeug: { heat: 2, cap: 4, text: 'Flugzeug entwendet' },
  knacken: { heat: 1, cap: 3, text: 'Autodiebstahl gemeldet' }, autoraub: { heat: 1, cap: 4, text: 'Die Fahrerin oder der Fahrer hat die Polizei gerufen' }, gefaehrdung: { heat: 1, cap: 4, text: 'Passant:in gefährdet' },
  streife: { heat: 1, cap: 5, text: 'Streifenwagen gerammt' }, rasen: { heat: 1, cap: 1, text: 'Eine Streife hat dich beim Rasen gesehen' }, bank: { heat: 3, cap: 5, text: 'Großfahndung nach Bankraub' },
  laden: { heat: 2, cap: 3, text: 'Überfall auf ein Geschäft' }, ueberfall: { heat: 3, cap: 4, text: 'Überfall gemeldet' }, juwelen: { heat: 4, cap: 5, text: 'Großfahndung nach Überfall' },
  drohen: { heat: 1, cap: 2, text: 'Gezogene Ausrüstung gemeldet' }, angriff: { heat: 1, cap: 4, text: 'Angriff auf Passant:innen' }, beamte: { heat: 2, cap: 5, text: 'Angriff auf Einsatzkräfte' }, heer: { heat: 3, cap: 5, text: 'Angriff auf das Bundesheer' }
}
/** Je Stern: Streifen, Tempo, Sichtweite, Zeit zum Abhängen je Stern, Polizist:innen zu Fuß, Hubschrauber, Straßensperren, Schusswechsel */
export const LEVELS = [
  { cars: 0, v: 1, sight: 0, lose: 6, foot: 0, heli: false, block: 0, fire: false }, { cars: 2, v: 1.7, sight: 55, lose: 20, foot: 2, heli: false, block: 0, fire: false }, { cars: 3, v: 1.9, sight: 68, lose: 27, foot: 3, heli: false, block: 0, fire: false },
  { cars: 5, v: 2.1, sight: 82, lose: 34, foot: 4, heli: false, block: 1, fire: true }, { cars: 7, v: 2.3, sight: 95, lose: 42, foot: 5, heli: true, block: 2, fire: true }, { cars: 9, v: 2.5, sight: 110, lose: 50, foot: 6, heli: true, block: 3, fire: true }
] as const
/** Unter vier Sternen kommt der Hubschrauber nur im Notfall: wenn die Verfolgung so lange dauert (Sekunden) */
export const NOTFALL = 50
export const luft = (n: number, dauer: number) => LEVELS[n].heli || n === 3 && dauer > NOTFALL
/** So lange nach dem letzten Sichtkontakt bleibt die Fahndung voll, danach wird das Gebiet abgesucht */
export const FUNK = 5
export const stars = (h: number) => Math.max(0, Math.min(5, Math.ceil(h - 1e-6)))
interface W { wanted: number }
/** Neue Tat; liefert die Sterne danach */
export function crime(s: W, k: Crime) { const c = CRIMES[k], n = stars(s.wanted); s.wanted = Math.max(s.wanted, Math.min(c.cap, n + c.heat)); return stars(s.wanted) }
/** Sichtkontakt hält den Stern voll, außer Sicht sinkt die Fahndung. In Verstecken geht es schneller. */
export function cool(s: W, dt: number, seen: boolean, hid: boolean, blind: number) { const n = stars(s.wanted); if (!n) { s.wanted = 0; return 0 } if (seen) s.wanted = Math.min(n, s.wanted + dt * .2); else if (blind > FUNK) s.wanted = Math.max(0, s.wanted - dt / LEVELS[n].lose * (hid ? 1.5 : 1)); return stars(s.wanted) }
export const fine = (h: number) => [0, 900, 3500, 12000, 30000, 75000][stars(h)]
/** Alte Spielstände zählten Sekunden */
export const migrate = (v: unknown) => typeof v !== 'number' || !(v > 0) ? 0 : v > 5 ? 3 : v
