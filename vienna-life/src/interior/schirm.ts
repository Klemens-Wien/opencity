import * as THREE from 'three'
/** Gemeinsamer Bildschirm aller Fernseher: Die Redaktion malt auf diese Leinwand, jedes Gerät zeigt dasselbe laufende Programm */
export const SCHIRM = { cv: null as HTMLCanvasElement | null, tx: null as THREE.CanvasTexture | null, m: null as THREE.MeshBasicMaterial | null, /** zuletzt im Bild, in ms */ gesehen: -1e9 }
export const textur = (cv: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t }
/** Leuchtende Fläche mit dem Fernsehprogramm, Blick nach +z */
export function schirm(w: number, h: number): THREE.Mesh {
  if (!SCHIRM.cv) { const cv = SCHIRM.cv = document.createElement('canvas'); cv.width = 960; cv.height = 540; const c = cv.getContext('2d'); if (c) { c.fillStyle = '#0a1626'; c.fillRect(0, 0, 960, 540) } SCHIRM.tx = textur(cv); SCHIRM.m = new THREE.MeshBasicMaterial({ map: SCHIRM.tx, toneMapped: false, color: 0xd6d6d6 }) }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), SCHIRM.m!); m.onBeforeRender = () => { SCHIRM.gesehen = performance.now() }; return m
}
