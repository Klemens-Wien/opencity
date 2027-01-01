/** Luftraumüberwachung: reine Spiellogik ohne Grafik. Abläufe, Fristen und Strafen sind frei erfunden. */
export type Phase = 'ruhe' | 'alarm' | 'anflug' | 'abfangen' | 'warnung' | 'feuer' | 'suche' | 'abzug'
export const FRIST = { alarm: 12, abfangen: 48, warnung: 24, schuss: 9, tief: 18, suche: 35 }
/** Unter dieser Höhe über Grund verschwindet die Maschine nach einer Weile vom Radar */
export const TIEF = 60
export interface Lage { fliegt: boolean; /** gestohlen oder Großfahndung */ grund: boolean; /** Höhe über Grund */ hoch: number; /** Die Jäger sind in Position */ da: boolean; /** Anflug auf eine Piste oder im Sinkflug zum Flughafen */ folgt: boolean }
export interface Zustand { p: Phase; t: number; /** Zeit im Tiefflug */ tief: number; schuss: number }
export const neu = (): Zustand => ({ p: 'ruhe', t: 0, tief: 0, schuss: 0 })
export type Ereignis = 'alarm' | 'start' | 'kontakt' | 'warnung' | 'freigabe' | 'schuss' | 'verloren' | 'wieder' | 'entkommen' | 'ende' | null
/** Ein Zeitschritt; liefert, was gerade passiert ist */
export function schritt(z: Zustand, L: Lage, dt: number): Ereignis {
  const zu = (p: Phase, e: Ereignis) => { z.p = p; z.t = 0; return e }; z.t += dt
  if (z.p === 'abzug') return z.t > 16 ? zu('ruhe', null) : null
  if (!L.fliegt || !L.grund) return z.p === 'ruhe' ? (z.t = 0, null) : z.p === 'alarm' ? zu('ruhe', null) : zu('abzug', 'ende')
  if (z.p === 'ruhe') return zu('alarm', 'alarm')
  if (z.p === 'alarm') return z.t > FRIST.alarm ? zu('anflug', 'start') : null
  if (z.p === 'suche') { if (L.hoch > TIEF * 1.6) { z.tief = 0; return zu('anflug', 'wieder') } return z.t > FRIST.suche ? zu('abzug', 'entkommen') : null }
  z.tief = L.hoch < TIEF && !L.folgt ? z.tief + dt : Math.max(0, z.tief - dt * 2); if (z.tief > FRIST.tief) { z.tief = 0; return zu('suche', 'verloren') }
  if (z.p === 'anflug') return L.da ? zu('abfangen', 'kontakt') : null
  if (L.folgt && z.p !== 'feuer') { z.t -= dt; return null }
  if (L.folgt) { z.p = 'abfangen'; z.t = FRIST.abfangen * .6; return null }
  if (z.p === 'abfangen') return z.t > FRIST.abfangen ? zu('warnung', 'warnung') : null
  if (z.p === 'warnung') { if (z.t > FRIST.warnung) { z.schuss = FRIST.schuss * .5; return zu('feuer', 'freigabe') } return null }
  if ((z.schuss += dt) > FRIST.schuss) { z.schuss = 0; return 'schuss' } return null
}
/** Ausweichchance: harte Kurve oder Tiefflug */
export const ausweichen = (schraeg: number, last: number, hoch: number) => Math.min(.75, (Math.abs(schraeg) > .9 && last > 1.5 ? .5 : 0) + (hoch < TIEF ? .4 : 0))
export type Ende = 'gelandet' | 'abgestuerzt' | 'abgeschossen'
export interface Urteil { busse: number; schaden: number; tage: number; ruf: number }
const rund = (v: number) => Math.round(v / 1000) * 1000
/** Strafe nach Wert der Maschine. Wer der Aufforderung folgt, kommt deutlich billiger davon. */
export function urteil(preis: number, gestohlen: boolean, ende: Ende): Urteil {
  const b = gestohlen ? Math.max(250_000, Math.min(12_000_000, preis * .1)) : 400_000, mild = ende === 'gelandet'
  return { busse: rund(b * (mild ? .5 : ende === 'abgeschossen' ? 2 : 1.5)), schaden: mild || !gestohlen ? 0 : rund(Math.min(40_000_000, preis * .4)), tage: mild ? 1 : ende === 'abgeschossen' ? 4 : 3, ruf: mild ? 6 : 20 }
}
