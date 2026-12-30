import * as THREE from 'three'
import { hole, packe, alsJson, alsBild } from './netz'
export const BASE = typeof document === 'undefined' ? '' : new URL('./', document.baseURI).href
export const bin = (path: string): Promise<ArrayBuffer> => hole(BASE + path, packe, path)
export const roh = (path: string): Promise<ArrayBuffer> => hole(BASE + path, b => b, path)
export const json = (path: string): Promise<any> => hole(BASE + path, alsJson, path)
export const image = (path: string): Promise<ImageBitmap> => hole(BASE + path, alsBild, path)
/** Zeichenfläche im Hintergrund; ältere Browser bekommen eine gewöhnliche */
const flaeche = (w: number, h: number) => { try { const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); if (g) return g } catch { /* fehlt */ } const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })! }
/** Liest einen 4-spaltigen Atlas (RGB + separates A) in ein Texturarray. */
async function atlas(name: string, size: number): Promise<{ d: Uint8Array; n: number }> {
  const [c, a] = await Promise.all([image(`tex/${name}.webp`), image(`tex/${name}_a.webp`)]), T = c.width / 4, n = c.height / T * 4
  const d = new Uint8Array(size * size * 4 * n), g = flaeche(size, size)
  for (let i = 0; i < n; i++) {
    const sx = i % 4 * T, sy = Math.floor(i / 4) * T; g.drawImage(c, sx, sy, T, T, 0, 0, size, size); const p = g.getImageData(0, 0, size, size).data; g.drawImage(a, sx, sy, T, T, 0, 0, size, size); const q = g.getImageData(0, 0, size, size).data
    // V zeigt nach oben: Zeilen spiegeln
    for (let y = 0; y < size; y++) { let o = (i * size * size + (size - 1 - y) * size) * 4, s = y * size * 4; for (let x = 0; x < size; x++, o += 4, s += 4) { d[o] = p[s]; d[o + 1] = p[s + 1]; d[o + 2] = p[s + 2]; d[o + 3] = q[s] } }
  }
  c.close(); a.close(); return { d, n }
}
export async function texArray(names: [string, number][], size: number, srgb: boolean, aniso: number) {
  const parts = await Promise.all(names.map(([n]) => atlas(n, size))), S = size * size * 4, tot = names.reduce((s, [, k]) => s + k, 0), d = new Uint8Array(S * tot); let o = 0
  parts.forEach((p, i) => { d.set(p.d.subarray(0, names[i][1] * S), o); o += names[i][1] * S })
  const t = new THREE.DataArrayTexture(d, size, size, tot); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true; t.onUpdate = () => { (t.image as any).data = null; t.onUpdate = null as any }
  return t
}
export async function tex(path: string, srgb = true, repeat = false) {
  const t = new THREE.Texture(await image(path)); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true; return t
}
