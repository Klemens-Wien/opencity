/** Fahndung: reine Spiellogik ohne Grafik. `wanted` läuft stufenlos von 0 bis 5, angezeigt werden aufgerundete Sterne. */
export type Crime = 'flugzeug' | 'knacken' | 'autoraub' | 'gefaehrdung' | 'streife' | 'rasen' | 'bank' | 'drohen' | 'angriff' | 'beamte' | 'heer'
export const CRIMES: Record<Crime, { heat: number; cap: number; text: string }> = {
  flugzeug: { heat: 2, cap: 4, text: 'Flugzeug entwendet' },
  knacken: { heat: 1, cap: 3, text: 'Autodiebstahl gemeldet' }, autoraub: { heat: 1, cap: 4, text: 'Die Fahrerin oder der Fahrer hat die Polizei gerufen' }, gefaehrdung: { heat: 1, cap: 4, text: 'Passant:in gefährdet' },
  streife: { heat: 1, cap: 5, text: 'Streifenwagen gerammt' }, rasen: { heat: 1, cap: 1, text: 'Eine Streife hat dich beim Rasen gesehen' }, bank: { heat: 3, cap: 5, text: 'Großfahndung nach Bankraub' },
  drohen: { heat: 1, cap: 2, text: 'Gezogene Ausrüstung gemeldet' }, angriff: { heat: 1, cap: 4, text: 'Angriff auf Passant:innen' }, beamte: { heat: 2, cap: 5, text: 'Angriff auf Einsatzkräfte' }, heer: { heat: 3, cap: 5, text: 'Angriff auf das Bundesheer' }
}
/** Je Stern: Streifen, Tempo, Sichtweite, Zeit zum Abhängen je Stern, Polizist:innen zu Fuß, Hubschrauber */
export const LEVELS = [
  { cars: 0, v: 1, sight: 0, lose: 6, foot: 0, heli: false }, { cars: 1, v: 1.5, sight: 40, lose: 14, foot: 1, heli: false }, { cars: 2, v: 1.65, sight: 48, lose: 17, foot: 2, heli: false },
  { cars: 4, v: 1.8, sight: 56, lose: 20, foot: 2, heli: false }, { cars: 5, v: 1.95, sight: 64, lose: 23, foot: 3, heli: true }, { cars: 7, v: 2.1, sight: 72, lose: 26, foot: 4, heli: true }
] as const
export const stars = (h: number) => Math.max(0, Math.min(5, Math.ceil(h - 1e-6)))
interface W { wanted: number }
/** Neue Tat; liefert die Sterne danach */
export function crime(s: W, k: Crime) { const c = CRIMES[k], n = stars(s.wanted); s.wanted = Math.max(s.wanted, Math.min(c.cap, n + c.heat)); return stars(s.wanted) }
/** Sichtkontakt hält den Stern voll, außer Sicht sinkt die Fahndung. In Verstecken geht es schneller. */
export function cool(s: W, dt: number, seen: boolean, hid: boolean, blind: number) { const n = stars(s.wanted); if (!n) { s.wanted = 0; return 0 } if (seen) s.wanted = Math.min(n, s.wanted + dt * .2); else if (blind > 3) s.wanted = Math.max(0, s.wanted - dt / LEVELS[n].lose * (hid ? 1.5 : 1)); return stars(s.wanted) }
export const fine = (h: number) => [0, 900, 3500, 12000, 30000, 75000][stars(h)]
/** Alte Spielstände zählten Sekunden */
export const migrate = (v: unknown) => typeof v !== 'number' || !(v > 0) ? 0 : v > 5 ? 3 : v
