import type { Game } from './game'
import type { State } from './state'
import { BLATT, medien, sendung, type Meldung } from './medien'
import { kampagne, kollektion, marke, markenfirma, type Kampagne } from './marke'
import { BILDER, bogenLaden, malBild, portraet, zeilen } from './pressebild'
import { produktfoto } from './luxusware'
import { schild } from './etikett'
import { vip } from './prominenz'
import { SCHIRM, textur } from '../interior/schirm'
import * as THREE from 'three'
import { WELT, welt } from '../reise/ziel'
/** Weltblick 24: Sendeablauf und Bildregie. Gesendet wird nur, was im Spiel geschehen ist; dazwischen laufen gebuchte Werbefilme. */
export interface Beitrag { k: 'anker' | 'bericht' | 'werbung'; m?: Meldung; w?: Kampagne; sek: number }
const SANS = '"Instrument Sans Variable", "Helvetica Neue", Arial, sans-serif', NACHT = '#0b1b2e', GOLD = '#e9b44c', uhr = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`
export const LEER: Meldung = { nr: 0, d: 1, t: 'Ein ruhiger Tag in der Geschäftswelt.', x: 'Sobald etwas geschieht, erfahren Sie es hier zuerst.', bild: 'ort', g: 1 }
/** Ablauf: Begrüßung, die wichtigsten Meldungen, dazwischen gebuchte Filme */
export function ablauf(s: State, n = 8): Beitrag[] { const L = sendung(s, n), M = L.length ? L : [LEER], O: Beitrag[] = [{ k: 'anker', m: M[0], sek: 7 }], W = (marke(s)?.kamp ?? []).filter(k => k.art === 'film' || k.art === 'gesicht'); M.forEach((m, i) => { O.push({ k: 'bericht', m, sek: 9 }); if (W.length && i % 3 === 1) O.push({ k: 'werbung', w: W[Math.floor(i / 3) % W.length], sek: 7 }) }); return O }
const logo = (c: CanvasRenderingContext2D, x: number, y: number, h: number) => { c.fillStyle = NACHT; c.fillRect(x, y, h * 3.55, h); c.fillStyle = GOLD; c.fillRect(x + h * 3.55, y, h * .95, h); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `700 ${h * .56}px ${SANS}`; c.fillText('Weltblick', x + h * .36, y + h * .53); c.fillStyle = NACHT; c.fillText('24', x + h * 3.72, y + h * .53) }
const werbung = (c: CanvasRenderingContext2D, s: State, k: Kampagne, W: number, H: number, t: number) => {
  const u = markenfirma(s), L = kollektion(s), w = L.length ? L[k.nr % L.length] : undefined, P = w && u ? produktfoto(w, u.name) : null, G = c.createLinearGradient(0, 0, W, H); G.addColorStop(0, '#2a141a'); G.addColorStop(1, '#4b2a31'); c.fillStyle = G; c.fillRect(0, 0, W, H); if (!u || !w) return; const hoch = H > W, p = k.p ? portraet(s, k.p) : null
  if (hoch) { if (P) { const z = W * 1.12 * (1 + t * .03); c.drawImage(P, (W - z) / 2, H * .2, z, z * 1.25) } const g = c.createLinearGradient(0, H * .6, 0, H); g.addColorStop(0, '#1c0b1000'); g.addColorStop(.5, '#1c0b10'); c.fillStyle = g; c.fillRect(0, H * .6, W, H * .4); if (p) { c.drawImage(p, p.naturalWidth * .22, 0, p.naturalWidth * .56, p.naturalHeight, 0, 0, W, H * .32) } const q = document.createElement('canvas'); schild(q, u.name, u.logo ?? { z: w.z, c1: w.c1, c2: w.c2 }, 720, 220); c.drawImage(q, W * .12, H * .04, W * .76, W * .232) }
  else { if (p) c.drawImage(p, 0, p.naturalHeight * .02, p.naturalWidth, p.naturalHeight * .96, 0, 0, W * .62, H); if (P) { const z = H * 1.06 * (1 + t * .04); c.drawImage(P, W * .6 - (z - H) / 2, -(z - H) / 2, z * .8, z) } const q = document.createElement('canvas'); schild(q, u.name, u.logo ?? { z: w.z, c1: w.c1, c2: w.c2 }, 720, 220); c.drawImage(q, W * .05, H * .07, W * .34, W * .104) }
  c.fillStyle = '#fff'; c.textBaseline = 'alphabetic'; c.textAlign = hoch ? 'center' : 'left'; let z = (hoch ? W : H) * .15; do c.font = `${z}px Federo, serif`; while (c.measureText(w.n).width > W * (hoch ? .86 : .5) && (z -= 2) > 14); c.shadowColor = '#000a'; c.shadowBlur = z * .3; c.fillText(w.n, hoch ? W / 2 : W * .05, H * (hoch ? .9 : .82)); c.font = `500 ${(hoch ? W : H) * .05}px ${SANS}`; c.fillText(k.p ? `Getragen von ${vip(k.p)?.n ?? ''}` : 'Ab sofort in unseren Boutiquen', hoch ? W / 2 : W * .05, H * (hoch ? .945 : .9), W * .9); c.shadowBlur = 0
}
/** Ein Bild der Sendung, Querformat. t läuft von 0 bis 1 */
export function mal(c: CanvasRenderingContext2D, s: State, b: Beitrag, W: number, H: number, t: number, h: number, lauf: number) {
  const m = b.m ?? LEER, Q = H / 540; c.textAlign = 'left'; if (b.k === 'werbung' && b.w) { werbung(c, s, b.w, W, H, t); logo(c, W - 210 * Q, 24 * Q, 30 * Q); return }
  if (b.k === 'anker') { malBild(c, s, { bild: 'ort', art: 'studio' }, 0, 0, W, H, .02); anker(c, W, H, t, s) } else malBild(c, s, { ...m, art: m.bild === 'event' ? undefined : undefined }, 0, 0, W, H, .07 - t * .05)
  const g = c.createLinearGradient(0, H * .42, 0, H); g.addColorStop(0, '#07111d00'); g.addColorStop(.62, '#07111de0'); g.addColorStop(1, '#07111d'); c.fillStyle = g; c.fillRect(0, H * .42, W, H * .58); logo(c, 34 * Q, 28 * Q, 36 * Q); c.textAlign = 'right'; c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.shadowColor = '#000b'; c.shadowBlur = 8 * Q; c.font = `600 ${24 * Q}px ${SANS}`; c.fillText(uhr(h), W - 34 * Q, 46 * Q); c.shadowBlur = 0
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const ein = Math.min(1, t * 9), titel = b.k === 'anker' ? `Guten ${h < 11 ? 'Morgen' : h < 18 ? 'Tag' : 'Abend'}. Das ist Weltblick 24.` : m.t, sub = b.k === 'anker' ? `Heute wichtig: ${m.t}` : m.x; c.font = `600 ${38 * Q}px ${SANS}`; const L = zeilen(c, titel, W - 90 * Q, 3); c.font = `400 ${21 * Q}px ${SANS}`; const S2 = zeilen(c, sub, W - 90 * Q, 2), y1 = H - 62 * Q, y0 = y1 - S2.length * 27 * Q - L.length * 43 * Q; c.globalAlpha = ein; c.fillStyle = GOLD; c.fillRect(38 * Q, y0 - 34 * Q, 46 * Q * ein, 4 * Q); if (m.welt && b.k === 'bericht') { c.font = `600 ${19 * Q}px ${SANS}`; c.fillStyle = '#ffffffd0'; c.fillText(`${welt(m.welt).kurz}${m.d === s.day ? ', heute' : m.d === s.day - 1 ? ', gestern' : ''}`, 96 * Q, y0 - 27 * Q) } c.fillStyle = '#fff'; c.font = `600 ${38 * Q}px ${SANS}`; L.forEach((z, i) => c.fillText(z, 38 * Q, y0 + (i + .55) * 43 * Q)); c.font = `400 ${21 * Q}px ${SANS}`; c.fillStyle = '#dbe4ee'; S2.forEach((z, i) => c.fillText(z, 38 * Q, y0 + L.length * 43 * Q + (i + .6) * 27 * Q)); c.globalAlpha = 1
  // Laufband mit den übrigen Meldungen
  const bh = 36 * Q; c.fillStyle = NACHT; c.fillRect(0, H - bh, W, bh); c.fillStyle = GOLD; c.fillRect(0, H - bh, W, 2 * Q); c.font = `500 ${18 * Q}px ${SANS}`; c.textBaseline = 'middle'; c.fillStyle = '#fff'; const T = sendung(s, 10).map(q => q.t), B = T.map(q => c.measureText(q).width + 56 * Q), ges = B.reduce((n, v) => n + v, 0); if (ges) { let x = -(lauf * 62 * Q % ges); for (let i = 0; x < W; i++) { const k = i % T.length; if (x + B[k] > 0) { c.fillStyle = GOLD; c.fillRect(x + 18 * Q, H - bh / 2 - 3 * Q, 7 * Q, 7 * Q); c.fillStyle = '#fff'; c.fillText(T[k], x + 38 * Q, H - bh / 2 + 1 * Q) } x += B[k] } }
}
const anker = (c: CanvasRenderingContext2D, W: number, H: number, t: number, s: State) => { void t; malBild(c, s, { bild: 'luxus', art: 'studio' }, 0, 0, W, H, .03) }
/** Hochformat für die Stelen der Stadt */
export function malHoch(c: CanvasRenderingContext2D, s: State, b: Beitrag, W: number, H: number, h: number) {
  if (b.k === 'werbung' && b.w) { werbung(c, s, b.w, W, H, 0); return } const m = b.m ?? LEER; c.fillStyle = NACHT; c.fillRect(0, 0, W, H); malBild(c, s, m, 0, 0, W, H * .5, 0); const g = c.createLinearGradient(0, H * .36, 0, H * .5); g.addColorStop(0, '#0b1b2e00'); g.addColorStop(1, NACHT); c.fillStyle = g; c.fillRect(0, H * .36, W, H * .145); logo(c, W * .07, H * .03, W * .085); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = GOLD; c.fillRect(W * .07, H * .535, W * .13, H * .006); c.fillStyle = '#fff'; c.font = `600 ${W * .083}px ${SANS}`; const L = zeilen(c, m.t, W * .86, 6); L.forEach((z, i) => c.fillText(z, W * .07, H * .595 + i * W * .1)); const y = H * .595 + L.length * W * .1; c.font = `400 ${W * .048}px ${SANS}`; c.fillStyle = '#cfdae6'; zeilen(c, m.x, W * .86, 3).forEach((z, i) => c.fillText(z, W * .07, y + W * .01 + i * W * .064)); c.fillStyle = '#ffffffb0'; c.font = `600 ${W * .05}px ${SANS}`; c.fillText(uhr(h), W * .07, H * .965); c.textAlign = 'right'; c.fillText(m.welt ? welt(m.welt).kurz : 'Welt', W * .93, H * .965)
}
export const SENDER = { s: null as Sender | null }
/** Laufender Sender: ein Ablauf für alle Geräte und Stelen */
export class Sender {
  A: Beitrag[] = []; i = 0; t = 0; lauf = 0; private letzt = 0; private nT = 0; private n = -1; /** Hochformat der Stelen */ cv: HTMLCanvasElement; tx: THREE.CanvasTexture; gesehen = -1e9; private hi = -1; private ht = 0
  constructor(private g: Game) { this.cv = document.createElement('canvas'); this.cv.width = 432; this.cv.height = 768; this.tx = textur(this.cv); bogenLaden(); g.parts.push(this); g.onReset.push(() => { this.A = []; this.hi = -1 }) }
  get b(): Beitrag { const s = this.g.st; if (!this.A.length || this.i >= this.A.length) { this.A = ablauf(s); this.i = 0; this.t = 0 } return this.A[this.i] }
  weiter(d = 1) { this.b; this.i += d; this.t = 0; if (this.i < 0) this.i = this.A.length - 1 }
  /** Zeit weiterlaufen lassen; auch aus der Vollbildansicht, wenn das Spiel steht */
  schritt(dt: number) { this.t += dt; this.lauf += dt; if (this.t > this.b.sek) this.weiter() }
  stunde() { return this.g.sky.hour }
  update(dt: number) {
    const now = performance.now(); if (now - this.gesehen > 900 && now - SCHIRM.gesehen > 900) { this.t += dt; if (this.t > 9) { this.i++; this.t = 0 } return } this.schritt(dt); const s = this.g.st, h = this.stunde()
    if (now - SCHIRM.gesehen < 900 && SCHIRM.cv && (this.nT -= dt) < 0) { this.nT = this.g.set.quality === 'niedrig' ? .5 : .1; const c = SCHIRM.cv.getContext('2d')!; mal(c, s, this.b, 960, 540, Math.min(1, this.t / this.b.sek), h, this.lauf); SCHIRM.tx!.needsUpdate = true }
    if (now - this.gesehen < 900 && ((this.ht += dt) > 8 || this.hi < 0 || this.n !== BILDER.n && this.ht > .5)) { if (this.ht > 8 || this.hi < 0) { this.hi++; this.ht = 0 } this.n = BILDER.n; const L = this.stelen(s); malHoch(this.cv.getContext('2d')!, s, L[this.hi % L.length], 432, 768, h); this.tx.needsUpdate = true } void this.letzt
  }
  /** Auf den Stelen: Nachrichten und die Plakate, die für diese Stadt gebucht sind */
  stelen(s: State): Beitrag[] { const N = sendung(s, 6).map((m): Beitrag => ({ k: 'bericht', m, sek: 8 })), K = (marke(s)?.kamp ?? []).filter(k => k.art === 'stele' && k.welt === WELT.id || k.art === 'gesicht' || k.art === 'film'), O: Beitrag[] = []; (N.length ? N : [{ k: 'bericht', m: LEER, sek: 8 } as Beitrag]).forEach((b, i) => { O.push(b); if (K.length && i % 2 === 1 || K.length && N.length < 2) O.push({ k: 'werbung', w: K[i % K.length], sek: 8 }) }); return O }
  /** Was Salma Idris zum Beitrag sagt */
  text(b: Beitrag): string { const h = this.stunde(), m = b.m ?? LEER; return b.k === 'werbung' ? '' : b.k === 'anker' ? `Guten ${h < 11 ? 'Morgen' : h < 18 ? 'Tag' : 'Abend'}, hier ist Weltblick 24. Ich bin Salma Idris.` : `${m.t} ${m.x}` }
}
void BLATT; void kampagne; void medien
