import type { Game } from './game'
/* Fest eingebaut: Nachgeladene Teile sperrt der Browser, wenn das Spiel ohne Server als Datei läuft */
import PRESSE from './presse.jpg?inline'
import type { State } from './state'
import type { WeltId } from '../reise/ziel'
import type { Bildnis } from './bildnis'
import * as K from './konzern'
import * as H from './handel'
import { aussehen } from './geschaeft'
import { schild } from './etikett'
import { produktfoto } from './luxusware'
import { medien, type Bild } from './medien'
import { marke } from './marke'
/** Bilder für Nachrichten, Zeitungen und Magazine: Aufnahmen aus dem Spiel, Porträts, Produktfotos und die Pressefotos von deinen eigenen Auftritten */
export interface Motiv { bild: Bild; welt?: WeltId; u?: number; f?: number; w?: number; p?: string; foto?: number; nr?: number; art?: string }
/** Reihenfolge der Kacheln im Bildbogen, acht je Zeile */
export const KACHEL = ['wien', 'wien2', 'riviera', 'riviera2', 'engadin', 'engadin2', 'kitz', 'kitz2', 'dubai', 'dubai2', 'london', 'london2', 'newyork', 'newyork2', 'paris', 'paris2', 'zuerich', 'zuerich2', 'aspen', 'aspen2', 'lech', 'lech2', 'gala', 'buehne', 'messe', 'studio', 'boutique', 'buero', 'yacht', 'jet', 'auto', 'villa', 'hongkong', 'hongkong2'], KB = 480, KH = 270
let bogen: HTMLImageElement | null = null, laedt = false
const bilder = new Map<string, HTMLImageElement>()
/** Wird größer, sobald ein Bild nachgeladen ist; wer malt, kann daran erkennen, ob sich Neumalen lohnt */
export const BILDER = { n: 0, g: null as Game | null, b: null as Bildnis | null }
const fertig = () => { BILDER.n++ }
export function bogenLaden() { if (bogen || laedt) return; laedt = true; const i = new Image(); i.onload = () => { bogen = i; fertig() }; i.onerror = () => { laedt = false }; i.src = PRESSE }
const holen = (u: string) => { let i = bilder.get(u); if (!i) { if (bilder.size > 60) bilder.clear(); i = new Image(); i.onload = fertig; i.src = u; bilder.set(u, i) } return i.complete && i.naturalWidth ? i : null }
// ---------- Pressefotos ----------
const ORT = 'vl_presse'; let fotos: [number, string][] | null = null
const lade = () => fotos ??= (() => { try { return JSON.parse(localStorage.getItem(ORT) ?? '[]') } catch { return [] } })() as [number, string][]
/** Pressefoto ablegen; die neuesten zehn bleiben */
export function fotoNeu(u: string): number { const L = lade(), nr = Math.max(0, ...L.map(q => q[0])) + 1; L.unshift([nr, u]); while (L.length > 10) L.pop(); for (let i = 0; i < 4; i++) try { localStorage.setItem(ORT, JSON.stringify(L)); break } catch { L.pop() } return nr }
export const foto = (nr?: number) => nr === undefined ? undefined : lade().find(q => q[0] === nr)?.[1]
// ---------- Porträts ----------
const portraets = new Map<string, string>(), bestellt = new Set<string>()
export function portraet(s: State, id: string): HTMLImageElement | null { const u = portraets.get(id); if (u) return holen(u); const b = BILDER.b; if (!b || bestellt.has(id)) return null; const look = id === 'ich' ? s.look : (() => { const p = K.person(s, id); return p && aussehen(p) })(); if (!look) return null; bestellt.add(id); void b.foto(look).then(v => { portraets.set(id, v); fertig() }).catch(() => { bestellt.delete(id) }); return null }
/** Nach dem Umziehen stimmt das eigene Porträt nicht mehr */
export const neuesGesicht = () => { portraets.delete('ich'); bestellt.delete('ich') }
const EV: Record<string, string> = { gala: 'gala', klub: 'gala', soiree: 'gala', charity: 'gala', auto: 'auto', messe: 'messe' }
const deckend = (c: CanvasRenderingContext2D, i: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number, zoom: number, hoch = .5) => { const q = Math.max(w / sw, h / sh) * (1 + zoom), bw = w / q, bh = h / q; c.drawImage(i, sx + (sw - bw) / 2, sy + (sh - bh) * hoch, bw, bh, x, y, w, h) }
const kachel = (c: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number, zoom: number) => { bogenLaden(); const i = KACHEL.indexOf(id); if (!bogen || i < 0) { const G = c.createLinearGradient(x, y, x + w, y + h); G.addColorStop(0, '#16324f'); G.addColorStop(1, '#4b2a31'); c.fillStyle = G; c.fillRect(x, y, w, h); return } deckend(c, bogen, i % 8 * KB, Math.floor(i / 8) * KH, KB, KH, x, y, w, h, zoom) }
const kurs = (c: CanvasRenderingContext2D, s: State, m: Motiv, x: number, y: number, w: number, h: number) => { const v = medien(s).markt[m.welt ?? 'wien'] ?? 1, auf = v >= 1, n = 24; kachel(c, m.welt ?? 'wien', x, y, w, h, .1); c.fillStyle = '#081626b8'; c.fillRect(x, y, w, h); c.strokeStyle = '#ffffff22'; c.lineWidth = 1; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x, y + h * i / 5); c.lineTo(x + w, y + h * i / 5); c.stroke() } let z = (m.nr ?? 7) * 7919 % 2147483647 || 7; const r = () => (z = z * 16807 % 2147483647) / 2147483647; c.strokeStyle = auf ? '#7fd6a8' : '#f0917a'; c.lineWidth = Math.max(2, h / 70); c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, q = 1 + (v - 1) * t * t * (3 - 2 * t) + (r() - .5) * .025 * (1 - t), Y = y + h * (.55 - (q - 1) * 1.15); i ? c.lineTo(x + w * (.06 + t * .8), Y) : c.moveTo(x + w * .06, Y) } c.stroke(); c.fillStyle = '#fff'; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.font = `600 ${h * .15}px "Instrument Sans Variable", sans-serif`; c.fillText(Math.round((v - 1) * 100) ? `${auf ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))} %` : 'stabil', x + w * .95, y + h * .3) }
/** Malt ein Motiv formatfüllend */
export function malBild(c: CanvasRenderingContext2D, s: State, m: Motiv, x: number, y: number, w: number, h: number, zoom = 0) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const W = m.welt ?? (s.welt ?? 'wien') as WeltId, u = m.u ?? m.f, F = H.firma(s, u), fo = foto(m.foto), i = fo ? holen(fo) : null, ort = (m.nr ?? 0) % 2 ? W + '2' : W
  if (i) deckend(c, i, 0, 0, i.naturalWidth, i.naturalHeight, x, y, w, h, zoom)
  else if (m.bild === 'kurs') kurs(c, s, m, x, y, w, h)
  else if (m.bild === 'person') { const id = m.p && (K.person(s, m.p) ? m.p : null) || 'ich', P = portraet(s, id); if (P) deckend(c, P, 0, 0, P.naturalWidth, P.naturalHeight, x, y, w, h, zoom, .2); else kachel(c, ort, x, y, w, h, zoom) }
  else if (m.bild === 'ware') { const q = H.ware(s, u, m.w), P = q && F ? produktfoto(q, F.name) : null; kachel(c, 'boutique', x, y, w, h, .25); c.fillStyle = '#1a0c10b0'; c.fillRect(x, y, w, h); if (P) { const z = h * (1 + zoom) * .98; c.drawImage(P, x + (w - z * .8) / 2, y + (h - z) / 2, z * .8, z) } }
  else if (m.bild === 'event') kachel(c, (m.nr ?? 0) % 3 === 2 ? 'buehne' : EV[m.art ?? 'gala'] ?? 'gala', x, y, w, h, zoom)
  else if (m.bild === 'luxus') kachel(c, marke(s)?.u === u && u !== undefined ? 'boutique' : m.art ?? 'villa', x, y, w, h, zoom)
  else if (m.bild === 'firma') { kachel(c, (m.nr ?? 0) % 3 === 0 ? 'buero' : ort, x, y, w, h, zoom); const wf = m.p?.startsWith('w_') ? K.weltfirma(s, m.p.slice(2)) : undefined, n = F?.name ?? wf?.n; if (n) { const L = F?.logo ?? { z: n.length % 8, c1: [0x1c2433, 0x4b2a31, 0x1f4a3a, 0x3a2a22][n.length % 4], c2: 0xf0d9a8 }, q = document.createElement('canvas'); schild(q, n, L, 600, 200); const b = Math.min(w * .46, h * .8), H_ = b / 3; c.shadowColor = '#0008'; c.shadowBlur = h * .04; c.drawImage(q, x + w * .05, y + h * .08, b, H_); c.shadowBlur = 0 } }
  else kachel(c, ort, x, y, w, h, zoom)
  c.restore()
}
/** Text auf mehrere Zeilen verteilen */
export function zeilen(c: CanvasRenderingContext2D, t: string, w: number, max = 3): string[] { const L: string[] = []; let z = ''; for (const q of t.split(' ')) { const n = z ? z + ' ' + q : q; if (z && c.measureText(n).width > w) { L.push(z); z = q } else z = n } if (z) L.push(z); if (L.length > max) { L.length = max; let e = L[max - 1]; while (c.measureText(e + ' …').width > w && e.includes(' ')) e = e.slice(0, e.lastIndexOf(' ')); L[max - 1] = e + ' …' } return L }
