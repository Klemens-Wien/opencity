import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Game } from './game'
import type { CarModel } from '../vehicles/data'
import { CarView } from '../vehicles/view'
/** Drehbare 3D-Ansicht eines Autos in Menüs: ziehen dreht rundum, Mausrad oder zwei Finger zoomen.
 *  Gezeichnet wird mit dem Zeichner des Spiels in einen Ausschnitt, danach wandert das Bild in die Fläche im Menü. */
export class Ansicht {
  private sz = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(30, 2, .1, 60); private v: CarView | null = null; private x: CanvasRenderingContext2D; private yaw = .75; private pitch = .2; private zoom = 1; private vy = 0; private ruht = 0; private zeiger = new Map<number, [number, number]>(); private env: THREE.WebGLRenderTarget; private platte: THREE.Mesh; private letzt = performance.now(); private leer = true; private boden: THREE.Texture
  innen = false; offen = false; licht = true; weg = false
  constructor(private g: Game, public cv: HTMLCanvasElement) {
    this.x = cv.getContext('2d')!; const P = new THREE.PMREMGenerator(g.r), R = new RoomEnvironment(); this.env = P.fromScene(R, .03); P.dispose(); R.dispose(); this.sz.environment = this.env.texture; this.sz.background = new THREE.Color(0x241016)
    const k = new THREE.DirectionalLight(0xfff0dc, 2.6), f = new THREE.DirectionalLight(0xbcd4ff, 1.1); k.position.set(4, 7, 5); f.position.set(-6, 4, -5); this.sz.add(k, f, new THREE.HemisphereLight(0xffffff, 0x4a3038, .8))
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d')!, G = q.createRadialGradient(128, 128, 10, 128, 128, 128); G.addColorStop(0, '#0d0508'); G.addColorStop(.42, '#1a0b10'); G.addColorStop(.55, '#5a3038'); G.addColorStop(.57, '#f4c95d'); G.addColorStop(.585, '#5a3038'); G.addColorStop(1, '#241016'); q.fillStyle = G; q.fillRect(0, 0, 256, 256); this.boden = new THREE.CanvasTexture(c); this.boden.colorSpace = THREE.SRGBColorSpace
    this.platte = new THREE.Mesh(new THREE.CircleGeometry(6.2, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.boden })); this.platte.position.y = -.01; this.sz.add(this.platte)
    cv.style.touchAction = 'none'; cv.style.cursor = 'grab'
    cv.onpointerdown = e => { e.preventDefault(); this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId) } catch { /* synthetisch */ } cv.style.cursor = 'grabbing' }
    cv.onpointermove = e => { const o = this.zeiger.get(e.pointerId); if (!o) return; const b = cv.getBoundingClientRect(); if (this.zeiger.size === 2) { const a = [...this.zeiger].find(([i]) => i !== e.pointerId)![1], d0 = Math.hypot(o[0] - a[0], o[1] - a[1]), d1 = Math.hypot(e.clientX - a[0], e.clientY - a[1]); this.zoome(d0 / (d1 || 1)) } else { this.vy = (e.clientX - o[0]) / b.width * 6; this.yaw -= this.vy; this.pitch = Math.max(-.02, Math.min(1.25, this.pitch + (e.clientY - o[1]) / b.height * 2)) } this.zeiger.set(e.pointerId, [e.clientX, e.clientY]); this.ruht = 2.5 }
    cv.onpointerup = cv.onpointercancel = e => { this.zeiger.delete(e.pointerId); cv.style.cursor = 'grab' }; cv.onwheel = e => { e.preventDefault(); this.zoome(e.deltaY > 0 ? 1.1 : .9) }
    cv.tabIndex = 0; cv.onkeydown = e => { const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (d) { this.yaw += d; this.ruht = 3; e.preventDefault(); e.stopPropagation() } }
    g.vorBild.add(this.bild)
  }
  /** Blick nach vorn beim Einsteigen, draußen wieder der alte Blick */
  wechsel() { this.innen = !this.innen; if (this.innen) { this.alt = [this.yaw, this.pitch]; this.yaw = .75; this.pitch = .12 } else [this.yaw, this.pitch] = this.alt }
  private alt: [number, number] = [.75, .2]
  zoome(f: number) { this.zoom = Math.max(.55, Math.min(1.5, this.zoom * f)); this.ruht = 2 }
  zeig(m: CarModel, col: number) { if (this.v && this.v.m === m) { this.v.setPaint(col); return } this.v?.dispose(); this.v = new CarView(m, col); this.sz.add(this.v.group); this.v.group.traverse(o => { o.castShadow = o.receiveShadow = false }); this.v.drawDash(0, 850, 'P', .8, 0) }
  private bild = () => {
    const cv = this.cv; if (!cv.isConnected) { if (!this.leer) this.ende(); return } this.leer = false; const v = this.v, w0 = cv.clientWidth, h0 = cv.clientHeight; if (!v || !w0 || !h0) return; const now = performance.now(), dt = Math.min(.05, (now - this.letzt) / 1000); this.letzt = now
    if (!this.zeiger.size) { if (Math.abs(this.vy) > .001) { this.yaw -= this.vy; this.vy *= Math.pow(.02, dt) } if ((this.ruht -= dt) < 0 && !this.innen) this.yaw += dt * .32 }
    const r = this.g.r, dom = r.domElement, pr = Math.min(2, devicePixelRatio || 1), k = Math.min(1, dom.width / (w0 * pr), dom.height / (h0 * pr)), w = Math.max(2, Math.floor(w0 * pr * k)), h = Math.max(2, Math.floor(h0 * pr * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
    v.want = this.offen ? [1, 1] : [0, 0]; v.update(dt, { steer: .3, omega: [0, 0, 0, 0], comp: [0, 0, 0, 0], light: this.licht ? .7 : 0, brake: 0, indL: false, indR: false })
    const c = this.cam; c.aspect = w / h; v.group.updateMatrixWorld(true); if (this.innen) { c.fov = c.aspect > 1.2 ? 62 : 80; c.near = .04; c.position.copy(v.eye).applyMatrix4(v.group.matrixWorld); const a = -this.yaw + .75, p = -(this.pitch - .2) * .8 - .12; c.lookAt(c.position.x + Math.sin(a) * Math.cos(p), c.position.y + Math.sin(p), c.position.z + Math.cos(a) * Math.cos(p)) } else { const L = v.L, f = 30, d = Math.max(L * .62 / Math.tan(f * Math.PI / 360) / c.aspect, v.H * 1.05 / Math.tan(f * Math.PI / 360)) * this.zoom + v.W * .5; c.fov = f; c.near = .1; c.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, v.H * .45 + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); if (c.position.y < .12) c.position.y = .12; c.lookAt(0, v.H * .42, 0) } c.updateProjectionMatrix(); c.updateMatrixWorld()
    const tm = r.toneMapping, ex = r.toneMappingExposure, au = r.autoClear, T = r.getRenderTarget(), sh = r.shadowMap.enabled, dp = r.getPixelRatio(); r.setRenderTarget(null); r.shadowMap.enabled = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.autoClear = true; r.setViewport(0, 0, w / dp, h / dp); r.setScissor(0, 0, w / dp, h / dp); r.setScissorTest(true)
    try { r.render(this.sz, c); this.x.drawImage(dom, 0, dom.height - h, w, h, 0, 0, w, h) } catch (e) { console.warn(e); this.ende() } r.setScissorTest(false); r.toneMapping = tm; r.toneMappingExposure = ex; r.autoClear = au; r.shadowMap.enabled = sh; r.setViewport(0, 0, dom.width / dp, dom.height / dp); r.setRenderTarget(T)
  }
  ende() { if (this.weg) return; this.weg = true; this.g.vorBild.delete(this.bild); this.v?.dispose(); this.v = null; this.env.dispose(); this.boden.dispose(); this.platte.geometry.dispose(); (this.platte.material as THREE.Material).dispose() }
}
