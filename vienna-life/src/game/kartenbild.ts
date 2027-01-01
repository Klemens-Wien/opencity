import { WELT } from '../reise/ziel'
let c: HTMLCanvasElement | null = null
/** Kartenbild für Plan und Minikarte: im Engadin liegt Schnee, Wiesen und Pisten sind weiß, Wälder bleiben dunkel */
export function kartenbild(im: ImageBitmap): CanvasImageSource & { width: number; height: number } {
  if (WELT.id !== 'engadin') return im; if (c) return c; c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), D = d.data
  for (let i = 0; i < D.length; i += 4) { const r = D[i], g = D[i + 1], b = D[i + 2]; if (b > r * 1.25) { D[i] = 176; D[i + 1] = 200; D[i + 2] = 214; continue } if (g < r * 1.02 && g < 150) continue; const l = Math.min(1, Math.max(0, (g - 78) / 30)); D[i] = 62 + 168 * l; D[i + 1] = 84 + 152 * l; D[i + 2] = 74 + 170 * l } x.putImageData(d, 0, 0); return c
}
