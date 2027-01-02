import type { State } from './state'
import * as S from './state'
import { gew, type Los } from './gewerbe'
import { CARS, byId } from '../vehicles/data'
import { MOTOS } from '../vehicles/motodaten'
/** Abendauktion im Saal: sechs bis acht Lose, jeden Tag und in jeder Stadt andere. Reine Rechnung ohne Oberfläche. */
export interface AbendLos extends Los { /** Fahrzeug */ m?: string; farbe?: number; /** Saat für das Aussehen */ saat: number; /** Höhepunkt des Abends */ gross?: boolean; /** Eigenes Stück aus der Sammlung */ eigen?: number; /** Ergebnis */ erg?: { preis: number; wer: string } }
export interface Abend { tag: number; welt: string; lose: AbendLos[] }
const E: Record<string, [string, string][]> = {
  Gemälde: [['Abend über dem Fluss', 'L. Hohenwarth, 1908'], ['Garten in der Mittagshitze', 'E. Rosenfeld, 1911'], ['Frau am Fenster', 'H. Tannhauser, 1913'], ['Winter vor der Stadt', 'A. Moosbrugger, 1889'], ['Segel im Morgendunst', 'C. Marchetti, 1902'], ['Komposition in Rot und Gold', 'V. Delorme, 1957']],
  Schmuck: [['Collier mit Saphiren', 'Aus einem Palais, um 1900'], ['Collier „Nachthimmel“', 'Aurelio & Söhne, 1936'], ['Smaragdcollier einer Sängerin', 'Privatbesitz']],
  Uhr: [['Taschenuhr mit Mondphase', 'Meister Prohaska, Wien'], ['Tourbillon, Einzelstück', 'Werkstatt Lindner, 1921'], ['Kaminuhr mit Pendel', 'Werkstatt Lindner, 1830']],
  Instrument: [['Konzertflügel', 'Klavierfabrik Wessely, 1895'], ['Flügel aus dem Opernhaus', 'Klavierfabrik Wessely, 1911']],
  Kurioses: [['Globus mit falschem Ozean', 'Aus einem Palais'], ['Himmelsglobus', 'Privatbesitz, um 1760']]
}
const SPANNE: Record<string, [number, number]> = { Gemälde: [60_000, 4_800_000], Schmuck: [45_000, 1_600_000], Uhr: [12_000, 620_000], Instrument: [18_000, 380_000], Kurioses: [4_000, 90_000] }
export const runde = (n: number) => { const k = n > 2e7 ? 5e5 : n > 2e6 ? 5e4 : n > 2e5 ? 5e3 : n > 2e4 ? 500 : 50; return Math.max(k, Math.round(n / k) * k) }
const zufall = (t: string) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); let q = (h >>> 0) % 2147483646 + 1; return () => (q = q * 16807 % 2147483647) / 2147483647 }
/** Katalog des Tages; bleibt den ganzen Tag gleich */
export function abend(s: State): Abend {
  const w = gew(s), welt = s.welt ?? 'wien'; if (w.abend?.tag === s.day && w.abend.welt === welt) return w.abend; const r = zufall(welt + s.day + s.name), R = () => r(), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)], L: AbendLos[] = []
  const stueck = (art: string, k = 1, gross = false) => { const [n, von] = pick(E[art].filter(q => !L.some(l => l.name === q[0]))), [a, b] = SPANNE[art], v = a * Math.pow(b / a, .25 + R() * .75) * k, f = !gross && R() < .12, m = v * (.66 + R() * .4); L.push({ uid: w.uid++, art, name: n, von, wert: runde(f ? v * .08 : v), lo: runde(m * .8), hi: runde(m * 1.3), faelschung: f, saat: 1 + Math.floor(R() * 1e6), ...(gross ? { gross } : {}) }) }
  const wagen = (mo: boolean) => { const P = mo ? MOTOS.filter(m => m.price > 20000) : CARS.filter(m => m.price > 140000 && m.cls !== 'Transporter'), m = pick(P), k = .8 + R() * .55, v = m.price * k; L.push({ uid: w.uid++, art: mo ? 'Motorrad' : 'Wagen', name: `${m.brand} ${m.name}`, von: pick(['Erstbesitz, wenig gefahren', 'Aus einer Sammlung am See', 'Nur auf Ausstellungen bewegt']), wert: runde(v), lo: runde(v * .7), hi: runde(v * 1.15), faelschung: false, m: m.id, farbe: pick(m.colors), saat: 1 + Math.floor(R() * 1e6) }) }
  stueck('Uhr'); stueck('Gemälde'); wagen(true); stueck(pick(['Instrument', 'Kurioses'])); stueck('Schmuck'); wagen(false); stueck('Gemälde', 6.5, true)
  return w.abend = { tag: s.day, welt, lose: L }
}
/** Eigenes Sammlerstück kommt als erstes Los unter den Hammer */
export function einliefern(s: State, uid: number): string | null { const w = gew(s), q = w.samml.find(k => k.uid === uid), A = abend(s); if (!q || q.rest || q.leih || q.verkauf) return 'Dieses Stück ist gerade nicht verfügbar.'; if (A.lose.some(l => l.eigen === uid)) return 'Dieses Stück steht schon im Katalog.'; if (A.lose.filter(l => l.eigen).length >= 3) return 'Drei eigene Stücke am Abend sind genug.'; A.lose.unshift({ uid: w.uid++, art: E[q.art] || q.art === 'Möbel' ? q.art : 'Kurioses', name: q.name, von: q.von, wert: q.wert, lo: runde(q.wert * .7), hi: runde(q.wert * 1.25), faelschung: false, saat: uid * 977 + 5, eigen: uid }); return null }
export interface Bieter { name: string; max: number; /** Platz im Saal; −1 = Telefon */ platz: number }
export interface Saalrunde { preis: number; wer: number | 'ich' | null; B: Bieter[]; ruf: number }
const WER = ['Dame mit Perlenkette', 'Herr mit Einstecktuch', 'Sammlerin aus Graz', 'Museum der Moderne', 'Junger Galerist', 'Baronin in Reihe zwei', 'Kunsthändler aus Triest', 'Paar mit Katalog']
/** Öffnet ein Los: wer heute mitbietet und wie weit */
export function oeffne(l: AbendLos, vip?: string, r = Math.random): Saalrunde { const n = 3 + Math.floor(r() * 3), i = Math.floor(r() * WER.length), B: Bieter[] = Array.from({ length: n }, (_, k) => ({ name: k === 0 && vip ? vip + ' am Telefon' : WER[(i + k) % WER.length], platz: k === 0 && vip ? -1 : k, max: l.lo * .7 + (l.hi * 1.12 - l.lo * .7) * r() })); return { preis: runde(l.lo * .55), wer: null, B, ruf: 0 } }
export const schritt = (p: number, kraft = false) => { const n = runde(p * (kraft ? 1.25 : 1.08)); return n > p ? n : p + runde(p * .08) }
/** Du bietest. Ein kräftiger Sprung verunsichert einen Teil der Konkurrenz */
export function ich(R: Saalrunde, kraft: boolean, r = Math.random) { R.preis = R.wer === null && !kraft ? R.preis : schritt(R.preis, kraft); R.wer = 'ich'; R.ruf = 0; if (kraft) for (const b of R.B) if (r() < .35) b.max *= .8 }
/** Ein Atemzug im Saal: ein Gegengebot (Index) oder der nächste Hammerruf (−1). Bei Ruf 3 fällt der Hammer */
export function atemzug(R: Saalrunde, r = Math.random): number { const n = R.wer === null ? R.preis : schritt(R.preis), L = R.B.map((b, i) => i).filter(i => i !== R.wer && R.B[i].max >= n); if (L.length && r() < (R.ruf ? .62 : .9)) { const i = L[Math.floor(r() * L.length)]; R.preis = n; R.wer = i; R.ruf = 0; return i } R.ruf++; return -1 }
/** Zuschlag verbuchen */
export function hammer(s: State, l: AbendLos, R: Saalrunde): string | null {
  const w = gew(s); if (l.eigen !== undefined) { const i = w.samml.findIndex(k => k.uid === l.eigen); l.weg = true; if (R.wer === null) { l.erg = { preis: 0, wer: 'niemand' }; return null } if (i >= 0) w.samml.splice(i, 1); S.gain(s, Math.round(R.preis * .92), 'Auktion ' + l.name); l.erg = { preis: R.preis, wer: R.B[R.wer as number].name }; return null }
  if (R.wer === 'ich') { const k = Math.round(R.preis * 1.12); if (l.m) { const c = S.buyCar(s, byId(l.m), l.farbe!, k); if (typeof c === 'string') return c; c.km = 1200 + l.saat % 9000 } else { if (!S.pay(s, k, 'Auktion ' + l.name)) return 'Dafür reicht dein Geld nicht.'; w.samml.push({ uid: l.uid, art: l.art, name: l.name, von: l.von, wert: l.wert, kauf: k, echt: !l.faelschung, seit: s.day }) } l.erg = { preis: R.preis, wer: 'ich' } } else l.erg = { preis: R.preis, wer: R.wer === null ? 'niemand' : R.B[R.wer].name }
  l.weg = true; return null
}
