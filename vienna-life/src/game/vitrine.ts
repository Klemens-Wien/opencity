import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { modell } from './ausruestung'
/** Produktbilder: zeichnet ein 3D-Modell einmal mit Studiolicht und merkt sich das Bild. */
const bilder = new Map<string, string>(); let sz: THREE.Scene | null = null
const cam = new THREE.PerspectiveCamera(22, 1.6, .05, 20)
function studio(r: THREE.WebGLRenderer) {
  if (sz) return sz; sz = new THREE.Scene(); const P = new THREE.PMREMGenerator(r), R = new RoomEnvironment(); sz.environment = P.fromScene(R, .03).texture; P.dispose(); R.dispose(); sz.environmentIntensity = .7
  const k = new THREE.DirectionalLight(0xfff0dc, 3.2), f = new THREE.DirectionalLight(0x9fc4ff, 1.4); k.position.set(2, 4, 3); f.position.set(-3, 1, -2); sz.add(k, f)
  const c = document.createElement('canvas'); c.width = 320; c.height = 200; const x = c.getContext('2d')!, G = x.createRadialGradient(160, 90, 10, 160, 100, 210); G.addColorStop(0, '#8a5a60'); G.addColorStop(1, '#2c1118'); x.fillStyle = G; x.fillRect(0, 0, 320, 200); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; sz.background = t; return sz
}
export function foto(r: THREE.WebGLRenderer, id: string, w = 320, h = 200): string {
  const q = bilder.get(id); if (q) return q; const dom = r.domElement; if (dom.width < w || dom.height < h) return ''
  const s = studio(r), o = modell(id), W = new THREE.Group(); W.add(o); const B = new THREE.Box3().setFromObject(o), m = B.getCenter(new THREE.Vector3()), g = B.getSize(new THREE.Vector3()), lang = g.z > g.x * 1.4; o.position.sub(m); W.rotation.y = lang ? -1.12 : .5; s.add(W)
  const R = (lang ? Math.max(g.z * .52, g.y * .9) : Math.max(g.x, g.y) * .72) + .02, d = lang ? (g.z * .45 + .02) / Math.tan(11 * Math.PI / 180) / 1.6 * 1.12 + g.z * .22 : R / Math.tan(11 * Math.PI / 180) / .95; cam.aspect = w / h; cam.position.set(0, d * .22, d); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  const tm = r.toneMapping, ex = r.toneMappingExposure, au = r.autoClear, T = r.getRenderTarget(), sh = r.shadowMap.enabled, dp = r.getPixelRatio(), cv = document.createElement('canvas'); cv.width = w; cv.height = h
  r.setRenderTarget(null); r.shadowMap.enabled = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = true; r.setViewport(0, 0, w / dp, h / dp); r.setScissor(0, 0, w / dp, h / dp); r.setScissorTest(true)
  try { r.render(s, cam); cv.getContext('2d')!.drawImage(dom, 0, dom.height - h, w, h, 0, 0, w, h) } finally { r.setScissorTest(false); r.toneMapping = tm; r.toneMappingExposure = ex; r.autoClear = au; r.shadowMap.enabled = sh; r.setViewport(0, 0, dom.width / dp, dom.height / dp); r.setRenderTarget(T); s.remove(W); W.traverse(q => { if (q instanceof THREE.Mesh) q.geometry.dispose() }) }
  const u = cv.toDataURL('image/jpeg', .86); bilder.set(id, u); return u
}
