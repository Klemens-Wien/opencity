/** Die Welt dieses Laufs: Wien oder eines der Reiseziele. Muss vor allen anderen Modulen geladen werden, weil Karte und Format davon abhängen. */
import { setFormat } from '../world/format'
import K from './karten.json'
export type WeltId = 'wien' | 'riviera' | 'engadin' | 'zuerich' | 'dubai'
export interface Karte { cx0: number; cx1: number; cz0: number; cz1: number; hs: number; hy: number; off: number; lon0: number; lat0: number; kx: number; ky: number }
export const KARTEN = K as unknown as Record<string, Karte>
export interface Klima { /** feste Jahreszeit, sonst nach Kalender */ zeit?: 'winter' | 'sommer'; /** Grad wärmer als Wien */ plus: number; /** wie oft es hier klar bleibt, 1 = wie in Wien */ klar: number; /** Mindestschnee am Boden */ schnee?: number; /** nie Regen */ trocken?: boolean }
export interface Welt {
  id: WeltId; name: string; land: string; kurz: string; text: string; ordner: string; lon: number; lat: number; /** Stunden gegenüber Wien */ zone: number; klima: Klima
  /** Name des Flughafens, Kennung, Punkt der Ankunft [x, z, Blick] */ hafen: string; code: string; gruss: string
  /** Flughafen: Mitte, Schalter für Privatflüge, Abstellplatz [x, z, Blick], Anfangspunkt für Flüge über der Stadt */ flug: { c: [number, number]; ga: [number, number]; platz: [number, number, number]; stadt: [number, number]; insel: string }
  /** Sehenswürdigkeiten für Karte, Navigation und Rundflug: Name, Ort, Flughöhe beim Rundflug */ orte: [string, number, number, number?][]
}
const RIV: [string, number, number, number?][] = [['Casinoplatz Monte-Carlo', 121, -20, 130], ['Hafen Port Hercule', -300, 380, 110], ['Fürstenpalast', -553, 806, 150], ['Ozeanographisches Museum', -107, 800, 130], ['Haarnadelkurve', 251, -197, 90], ['Strand Larvotto', 640, -780, 100], ['Hafen Fontvieille', -760, 1120, 110], ['Èze', -5300, 1350, 260], ['Cap Ferrat', -7882, 4665, 170], ['Hafen Nizza', -11450, 4550, 130], ['Promenade des Anglais', -13520, 4900, 120], ['Place Masséna', -12558, 4630, 140]]
const ENG: [string, number, number, number?][] = [['St. Moritz Dorf', 0, 40, 130], ['St. Moritzersee', 620, 420, 110], ['Kulm und Eisplatz', 301, -308, 120], ['Olympia-Bobbahn', 609, -432, 110], ['Corviglia Bergstation', -1558, -1136, 140], ['Piz Nair', -3989, -973, 170], ['Suvretta', -1522, 1414, 140], ['St. Moritz Bad', -520, 1480, 120], ['Silvaplanersee', -2850, 4100, 150], ['Pontresina', 4669, 421, 150], ['Muottas Muragl', 4778, -2691, 150], ['Samedan', 2380, -3980, 150]]
const DUB: [string, number, number, number?][] = [['Burj Khalifa', -24, 62, 340], ['Dubai Mall und Brunnen', 85, 283, 220], ['Museum der Zukunft', 741, -2431, 160], ['Dubai Frame', 2613, -4247, 190], ['Dubai Creek', 4300, -6900, 150], ['Burj Al Arab', -8965, 6217, 260], ['Palm Jumeirah', -14000, 8800, 420], ['Atlantis', -15846, 7421, 190], ['Dubai Marina', -13000, 12600, 380], ['Ain Dubai', -15170, 13027, 300], ['Wüstencamp', 8500, 14650, 160]]
export const WELTEN: Welt[] = [
  { id: 'wien', name: 'Wien', land: 'Österreich', kurz: 'Wien', text: 'Dein Ausgangspunkt: die ganze Stadt vom Lainzer Tiergarten bis zum Flughafen.', ordner: import.meta.env?.VITE_KARTE ?? 'world', lon: 16.3725, lat: 48.2085, zone: 0, klima: { plus: 0, klar: 1 }, hafen: 'Flughafen Wien, Privatflugzentrum', code: 'VIE', gruss: 'Willkommen daheim in Wien', flug: { c: [14300, 10400], ga: [12112, 8874], platz: [12150, 8915, 2.2], stadt: [100, 200], insel: 'Wien' }, orte: [] },
  { id: 'riviera', name: 'Monaco und Côte d’Azur', land: 'Monaco und Frankreich', kurz: 'Monaco', text: 'Monte-Carlo mit Hafen und Casino, die Küstenstraßen, Cap Ferrat und Nizza.', ordner: 'riviera', lon: 7.4265, lat: 43.7385, zone: 0, klima: { plus: 7, klar: 2.4, schnee: 0 }, hafen: 'Flughafen Nizza, Privatflüge', code: 'NCE', gruss: 'Bienvenue an der Côte d’Azur', flug: { c: [-16900, 8900], ga: [-17796, 8536], platz: [-17722, 8512, 1.4], stadt: [-250, 600], insel: 'der Côte d’Azur' }, orte: RIV },
  { id: 'engadin', name: 'St. Moritz und Engadin', land: 'Schweiz', kurz: 'St. Moritz', text: 'Wintersport auf 1 800 Metern: Skipisten, Chalets, Grandhotels und der gefrorene See.', ordner: 'engadin', lon: 9.8395, lat: 46.4975, zone: 0, klima: { zeit: 'winter', plus: -6, klar: 1.5, schnee: .82 }, hafen: 'Flugplatz Samedan', code: 'SMV', gruss: 'Allegra im Engadin', flug: { c: [3400, -4080], ga: [3003.2, -3725.2], platz: [3040, -3708, 1.1], stadt: [-100, 300], insel: 'dem Engadin' }, orte: ENG },
  { id: 'zuerich', name: 'Zürich', land: 'Schweiz', kurz: 'Zürich', text: 'Bahnhofstrasse, Altstadt und Seepromenade, dahinter die Alpen.', ordner: 'zuerich', lon: 8.54, lat: 47.372, zone: 0, klima: { plus: .5, klar: 1 }, hafen: 'Flughafen Zürich, Privatflüge', code: 'ZRH', gruss: 'Grüezi in Zürich', flug: { c: [1000, -9700], ga: [1000, -9700], platz: [1000, -9700, 0], stadt: [0, 300], insel: 'Zürich' }, orte: [] },
  { id: 'dubai', name: 'Dubai', land: 'Vereinigte Arabische Emirate', kurz: 'Dubai', text: 'Burj Khalifa, Marina, die Palme und dahinter die Wüste: 30 Kilometer Küste nach echter Karte.', ordner: 'dubai', lon: 55.2744, lat: 25.1972, zone: 3, klima: { zeit: 'sommer', plus: 13, klar: 4, schnee: 0, trocken: true }, hafen: 'Dubai International, Privatflüge', code: 'DXB', gruss: 'Marhaba in Dubai', flug: { c: [9500, -6000], ga: [6589.6, -7186.3], platz: [6612, -7196, 2.6], stadt: [-200, 500], insel: 'Dubai' }, orte: DUB }]
/** Ziele, deren Karte fertig gebaut ist */
export const FERTIG = WELTEN.filter(w => w.id === 'wien' || KARTEN[w.id])
/** Was beim Wechsel der Welt über das Neuladen hinweg übergeben wird */
export interface Uebergabe { ziel: WeltId; von: WeltId; slot: number; art: 'flug' | 'laden'; /** Luftfahrzeug und Dauer in Minuten */ craft?: string; farbe?: number; eigen?: boolean; min?: number; km?: number; /** Landung selbst fliegen */ selbst?: boolean; /** Spielstand, falls der Browser keinen Speicher erlaubt */ stand?: string; klasse?: string }
const KEY = 'vl_reise'
function holen(): Uebergabe | null {
  let t: string | null = null
  try { t = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY) } catch { /* gesperrt */ }
  if (!t && typeof window !== 'undefined' && window.name?.startsWith(KEY)) { t = window.name.slice(KEY.length); window.name = '' }
  try { const u = t ? JSON.parse(t) as Uebergabe : null; return u && FERTIG.some(w => w.id === u.ziel) ? u : null } catch { return null }
}
/** Ohne Übergabe: die Welt des zuletzt gespeicherten Spielstands */
function letzte(): WeltId {
  let b: WeltId = 'wien', t = 0
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (!/^vl_save\d/.test(k)) continue; const d = JSON.parse(localStorage.getItem(k)!); if ((d?.stamp ?? 0) > t) { t = d.stamp; b = d.welt ?? 'wien' } } } catch { /* leer oder gesperrt */ }
  return FERTIG.some(w => w.id === b) ? b : 'wien'
}
const url = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('ziel') as WeltId | null
export const REISE: Uebergabe | null = typeof window === 'undefined' ? null : holen()
export const WELT: Welt = FERTIG.find(w => w.id === (REISE?.ziel ?? (url && FERTIG.some(q => q.id === url) ? url : typeof localStorage === 'undefined' ? 'wien' : letzte()))) ?? WELTEN[0]
export const DAHEIM = WELT.id === 'wien'
if (!DAHEIM) setFormat({ ...KARTEN[WELT.id], wien: false, meer: WELT.id === 'riviera' || WELT.id === 'dubai' })
/** Neu laden in einer anderen Welt */
export function wechsle(u: Uebergabe) {
  const t = JSON.stringify(u); let ok = false; try { sessionStorage.setItem(KEY, t); ok = sessionStorage.getItem(KEY) === t } catch { /* gesperrt */ }
  if (!ok) window.name = KEY + t
  location.reload()
}
/** Entfernung zweier Welten in Kilometern */
export function strecke(a: Welt, b: Welt) { const r = Math.PI / 180, q = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(q)) }
export const welt = (id?: string) => WELTEN.find(w => w.id === id) ?? WELTEN[0]
