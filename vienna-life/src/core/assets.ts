import * as THREE from 'three'
export const BASE = typeof document === 'undefined' ? '' : new URL('./', document.baseURI).href
export async function bin(path: string): Promise<ArrayBuffer> {
  const r = await fetch(BASE + path); if (!r.ok) throw new Error(`${path}: ${r.status}`)
  let b = await r.arrayBuffer(); const h = new Uint8Array(b, 0, 2)
  if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return b
}
export async function image(path: string): Promise<ImageBitmap> {
  const r = await fetch(BASE + path); if (!r.ok) throw new Error(`${path}: ${r.status}`)
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
}
/** Liest einen 4-spaltigen Atlas (RGB + separates A) in ein Texturarray. */
async function atlas(name: string, size: number): Promise<{ d: Uint8Array; n: number }> {
  const [c, a] = await Promise.all([image(`tex/${name}.webp`), image(`tex/${name}_a.webp`)]), T = c.width / 4, n = c.height / T * 4
  const d = new Uint8Array(size * size * 4 * n), cv = new OffscreenCanvas(size, size), g = cv.getContext('2d', { willReadFrequently: true })!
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
