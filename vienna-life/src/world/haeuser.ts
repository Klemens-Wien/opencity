import { WELT } from '../reise/ziel'
import { bin } from '../core/assets'
/** Ein Haus aus den offenen Daten der Stadt Wien */
export interface Haus { x: number; z: number; /** Jahr oder Bauperiode */ zeit: number | string; stock: number; name: string; arch: string; adr: string; /** Land außerhalb von Wien */ welt?: string; /** Grundfläche */ f?: number }
const Z = 60, key = (x: number, z: number) => Math.floor(x / Z) * 100003 + Math.floor(z / Z)
/** Bauzeit als lesbarer Text */
export const bauzeit = (z: number | string) => typeof z === 'number' ? `Erbaut ${z}` : !z ? '' : /^(vor|nach) /i.test(z) ? `Erbaut ${z.toLowerCase()}` : `Erbaut ${z.replace(/\s*-\s*/, ' bis ')}`
/** Stadtführer: echte Adressen, Baujahre, Architekten und Hausnamen, lädt im Hintergrund nach */
export class Haeuser {
  private zelle = new Map<number, Haus[]>(); private alle: Haus[] = []; n = 0
  async load() { this.set(JSON.parse(new TextDecoder().decode(await bin(WELT.ordner + '/haus.bin')))) }
  set(d: { s: string[]; h: [number, number, number | string, number, string, string, number, string, number?][] }) { for (const [x, z, zeit, stock, name, arch, s, nr, f] of d.h) { const k = key(x, z), h: Haus = { ...(f ? { f } : {}), ...(WELT.id !== 'wien' ? { welt: WELT.id } : {}), x, z, zeit, stock, name: name.length > 36 ? name.split(/[;,]/)[0].trim() : name, arch, adr: `${d.s[s]} ${nr}`.trim() }; let l = this.zelle.get(k); if (!l) this.zelle.set(k, l = []); l.push(h); this.alle.push(h); this.n++ } }
  /** Zufälliges Haus mit vollständiger Adresse, das eine Bedingung erfüllt */
  zufall(wenn: (h: Haus) => boolean, r = Math.random): Haus | null { for (let i = 0; i < 400 && this.n; i++) { const h = this.alle[Math.floor(r() * this.n)]; if (h.stock > 0 && (h.welt || h.zeit && /\d/.test(h.adr)) && !/kirche|schule|kapelle|spital|friedhof|amt|museum|botschaft|gruft|kloster/i.test(h.name) && wenn(h)) return h } return null }
  /** Das Haus, vor dem man steht: nächste Adresse in Blickrichtung */
  vor(x: number, z: number, yaw: number, r = 34): Haus | null { const px = x + Math.sin(yaw) * 9, pz = z + Math.cos(yaw) * 9; let b: Haus | null = null, m = r; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of this.zelle.get(key(px + i * Z, pz + j * Z)) ?? []) { const d = Math.hypot(h.x - px, h.z - pz) - (h.arch || h.name ? 3 : 0); if (d < m) { m = d; b = h } } return b }
}
