import { SITES, PLACES, front, siteDef, type SiteDef } from '../interior/sites'
/** Öffnungszeiten, Art und Angebot der Orte. [0, 24] = rund um die Uhr. */
export type Cat = 'heim' | 'salon' | 'geld' | 'essen' | 'laden' | 'arbeit' | 'tank' | 'amt' | 'bahn' | 'natur'
interface Info { cat: Cat; h: [number, number]; does: string[] }
const I = (cat: Cat, a: number, b: number, ...does: string[]): Info => ({ cat, h: [a, b], does })
const INFO: Record<string, Info> = {
  s_premium: I('salon', 8, 20, 'Autos kaufen', 'Probefahrt', 'Arbeit als Autoverkäufer:in'), s_nero: I('salon', 9, 20, 'Autos kaufen', 'Probefahrt'), s_rosso: I('salon', 9, 20, 'Autos kaufen', 'Probefahrt'), s_palais: I('salon', 9, 20, 'Autos kaufen', 'Probefahrt'), s_markt: I('salon', 8, 20, 'Gebrauchtwagen kaufen', 'Probefahrt'),
  cafe: I('essen', 6, 24, 'Kaffeehaus', 'Arbeit als Kellner:in'), restaurant: I('essen', 10, 24, 'Wiener Küche'), boutique: I('laden', 8, 21, 'Kleidung', 'Arbeit im Verkauf'), depot: I('arbeit', 5, 23, 'Arbeit als Lieferfahrer:in', 'Ware abholen'), werkstatt: I('arbeit', 6, 21, 'Reparatur', 'Umbau und Lackierung', 'Arbeit als Mechaniker:in'), buero: I('arbeit', 6, 21, 'Arbeit im Büro'), makler: I('arbeit', 8, 20, 'Immobilien kaufen und mieten', 'Arbeit als Makler:in'),
  bank: I('geld', 8, 18, 'Konto', 'Kredit', 'Sparbuch', 'Bankomat im Foyer'), bank2: I('geld', 8, 18, 'Konto', 'Kredit', 'Sparbuch'), bank3: I('geld', 8, 18, 'Konto', 'Kredit', 'Sparbuch'),
  supermarkt: I('laden', 6, 22, 'Lebensmittel'), moebel: I('laden', 9, 21, 'Möbel für dein Zuhause'), galerie: I('laden', 10, 20, 'Elektronik', 'Mode', 'Eissalon'), hotel: I('essen', 0, 24, 'Zimmer für die Nacht', 'Bar'), naschmarkt: I('essen', 6, 21, 'Marktstände', 'Imbiss'), heuriger: I('essen', 11, 24, 'Wein und Buffet'),
  polizei: I('amt', 0, 24, 'Auskunft', 'Fundbüro'), spital: I('amt', 0, 24, 'Untersuchung', 'Erholung'), hbf: I('bahn', 0, 24, 'U-Bahn', 'Imbiss', 'Schließfächer'), westbf: I('bahn', 0, 24, 'U-Bahn', 'Imbiss', 'Schließfächer'), baustelle: I('arbeit', 6, 20, 'Arbeit am Bau')
}
export const info = (D: SiteDef): Info => INFO[D.id] ?? (D.kind === 'tank' ? I('tank', 0, 24, 'Tanken', 'Laden', 'Imbiss') : D.kind === 'wohnung' || D.kind === 'villa' ? I('heim', 0, 24, 'Besichtigen', 'Kaufen oder mieten') : I('arbeit', 0, 24))
export const isOpen = (id: string, hour: number) => { const D = siteDef(id); if (!D) return true; const [a, b] = info(D).h, h = hour % 24; return b - a >= 24 || h >= a && h < b }
export const hoursText = (id: string) => { const [a, b] = info(siteDef(id)).h, f = (n: number) => `${String(n).padStart(2, '0')}:00`; return b - a >= 24 ? 'rund um die Uhr' : `${f(a)}–${f(b)} Uhr` }
export const CATS: Record<string, [string, string]> = { heim: ['#f4c95d', 'Wohnen'], salon: ['#6ec6ff', 'Autohäuser'], geld: ['#8ff0c0', 'Banken'], essen: ['#ffb27a', 'Essen und Trinken'], laden: ['#f7a08d', 'Geschäfte'], arbeit: ['#c7b3ff', 'Arbeit'], tank: ['#9fd6a6', 'Tankstellen'], amt: ['#ff8f9a', 'Polizei und Spital'], bahn: ['#ffffff', 'Bahnhöfe'], ubahn: ['#e3283a', 'U-Bahn'], ort: ['#ffe9b0', 'Sehenswürdigkeiten'], auto: ['#d2203c', 'Eigene Autos'], pin: ['#ff5fd2', 'Eigene Marker'] }
/** Bankomaten: im Foyer der Banken und an belebten Orten (Weltkoordinaten der Fassade) */
export const ATMS: [string, string, number][] = [['bank', 'Bankomat Schottentor', 2.6], ['bank2', 'Bankomat Mariahilf', 2.6], ['bank3', 'Bankomat Landstraße', 2.6], ['hbf', 'Bankomat Hauptbahnhof', 6], ['westbf', 'Bankomat Westbahnhof', 6], ['supermarkt', 'Bankomat Praterstern', 6], ['boutique', 'Bankomat Kärntner Straße', 6.4], ['cafe', 'Bankomat Kohlmarkt', 6.4]]
export const atmPos = (i: number): { x: number; z: number; nx: number; nz: number; y: number } => { const [id, , o] = ATMS[i], p = PLACES[siteDef(id).place]; return { x: p.x - p.nz * o + p.nx * .02, z: p.z + p.nx * o + p.nz * .02, nx: p.nx, nz: p.nz, y: p.y } }
void SITES; void front
