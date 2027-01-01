import L from './laender.json'
import { FERTIG, type Welt } from './ziel'
/** Weltkarte von Nordeuropa bis zum Golf. Umrisse: Natural Earth (gemeinfrei). Mercator, Farben im Stil des Spiels. */
const my = (lat: number) => -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI
const LAND = (L as number[][]).map(r => { const o = new Float32Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[i] / 50; o[i + 1] = my(r[i + 1] / 50) } return o })
export interface Blick { x: number; y: number; k: number }
/** Ausschnitt, der diese Punkte zeigt */
export function rahmen(w: number, h: number, P: Welt[], rand = .2): Blick { const X = P.map(p => p.lon), Y = P.map(p => my(p.lat)), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(w * (1 - rand * 2) / Math.max(6, x1 - x0), h * (1 - rand * 2) / Math.max(4, y1 - y0)) } }
export const punkt = (b: Blick, w: number, h: number, lon: number, lat: number): [number, number] => [(lon - b.x) * b.k + w / 2, (my(lat) - b.y) * b.k + h / 2]
/** Bogen der Flugroute, t 0..1: Lage und Richtung */
export function bogen(a: [number, number], b: [number, number], t: number): [number, number, number] { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), cx = (a[0] + b[0]) / 2 + dy / l * l * .13 * Math.sign(dx || 1), cy = (a[1] + b[1]) / 2 - dx / l * l * .13 * Math.sign(dx || 1), u = 1 - t; return [u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1], Math.atan2(2 * u * (cy - a[1]) + 2 * t * (b[1] - cy), 2 * u * (cx - a[0]) + 2 * t * (b[0] - cx))] }
/** Zeichnet Meer, Länder und Gradnetz */
export function land(x: CanvasRenderingContext2D, w: number, h: number, b: Blick) {
  const g = x.createRadialGradient(w * .5, h * .45, 0, w * .5, h * .5, Math.hypot(w, h) * .6); g.addColorStop(0, '#1f3f52'); g.addColorStop(1, '#12202f'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  x.strokeStyle = '#ffffff12'; x.lineWidth = 1; x.beginPath(); for (let l = -30; l <= 80; l += 10) { const [X] = punkt(b, w, h, l, 0); x.moveTo(X, 0); x.lineTo(X, h) } for (let l = 10; l <= 70; l += 10) { const [, Y] = punkt(b, w, h, 0, l); x.moveTo(0, Y); x.lineTo(w, Y) } x.stroke()
  x.fillStyle = '#d9c9a8'; x.strokeStyle = '#8d7756'; x.lineWidth = .8; x.lineJoin = 'round'; for (const r of LAND) { x.beginPath(); for (let i = 0; i < r.length; i += 2) { const X = (r[i] - b.x) * b.k + w / 2, Y = (r[i + 1] - b.y) * b.k + h / 2; i ? x.lineTo(X, Y) : x.moveTo(X, Y) } x.closePath(); x.fill(); x.stroke() }
}
export const F = '"Instrument Sans Variable","Instrument Sans",sans-serif'
/** Flugzeug von oben, Nase nach rechts */
export function flieger(x: CanvasRenderingContext2D, X: number, Y: number, a: number, s: number) { x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s); x.fillStyle = '#fff'; x.strokeStyle = '#2a0b13'; x.lineWidth = .9; x.beginPath(); x.moveTo(11, 0); x.quadraticCurveTo(9, -1.7, 5, -1.7); x.lineTo(1.5, -1.7); x.lineTo(-4, -9.6); x.lineTo(-6.2, -9.6); x.lineTo(-3.2, -1.7); x.lineTo(-7.5, -1.4); x.lineTo(-9.6, -4.2); x.lineTo(-11, -4.2); x.lineTo(-9.8, 0); x.lineTo(-11, 4.2); x.lineTo(-9.6, 4.2); x.lineTo(-7.5, 1.4); x.lineTo(-3.2, 1.7); x.lineTo(-6.2, 9.6); x.lineTo(-4, 9.6); x.lineTo(1.5, 1.7); x.lineTo(5, 1.7); x.quadraticCurveTo(9, 1.7, 11, 0); x.closePath(); x.fill(); x.stroke(); x.restore() }
/** Flugstrecke mit zurückgelegtem Teil */
export function route(x: CanvasRenderingContext2D, a: [number, number], b: [number, number], t: number, farbe = '#d2203c') { const zug = (u: number, v: number) => { x.beginPath(); for (let i = 0; i <= 40; i++) { const [X, Y] = bogen(a, b, u + (v - u) * i / 40); i ? x.lineTo(X, Y) : x.moveTo(X, Y) } x.stroke() }; x.lineCap = 'round'; x.strokeStyle = '#2a0b1390'; x.lineWidth = 2.5; x.setLineDash([2, 7]); zug(t, 1); x.setLineDash([]); if (t > 0) { x.strokeStyle = farbe; x.lineWidth = 4; zug(0, t) } }
/** Stadt mit Namen; Beschriftung weicht dem rechten Rand aus */
export function stadt(x: CanvasRenderingContext2D, [X, Y]: [number, number], name: string, o: { an?: boolean; hier?: boolean; w: number; klein?: string }) { const r = o.an ? 9 : 7; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = o.hier ? '#f4c95d' : o.an ? '#d2203c' : '#6d1f2f'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#fff'; x.stroke(); x.font = `650 ${o.an ? 19 : 16}px ${F}`; const re = X > o.w * .8; x.textAlign = re ? 'right' : 'left'; const u = X + (re ? -16 : 16); x.lineWidth = 4.5; x.lineJoin = 'round'; x.strokeStyle = '#1b0a10d0'; x.strokeText(name, u, Y + 1); x.fillStyle = '#fff'; x.fillText(name, u, Y + 1); if (o.klein) { x.font = `500 13px ${F}`; x.strokeText(o.klein, u, Y + 18); x.fillStyle = '#f0ddd2'; x.fillText(o.klein, u, Y + 18) } x.textAlign = 'left' }
export const alle = FERTIG
