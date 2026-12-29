import * as THREE from 'three'
import { CSM } from 'three/examples/jsm/csm/CSM.js'
import { EffectComposer, Pass, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, VignetteEffect, SMAAPreset, BrightnessContrastEffect, HueSaturationEffect } from 'postprocessing'
// @ts-expect-error: ohne Typen
import { N8AOPostPass } from 'n8ao'
import { setCSM, U } from './materials'
export type Quality = 'niedrig' | 'mittel' | 'hoch' | 'ultra'
export const PRESET: Record<Quality, { near: number; mid: number; far: number; tex: number; interiors: number; ratio: number; casc: number; shadow: number; shFar: number; ao: boolean; msaa: number; peds: number; cars: number; props: number; ssr: number; rain: number; grass: number }> = {
  niedrig: { near: 150, mid: 700, far: 1500, tex: 256, interiors: 0, ratio: .75, casc: 1, shadow: 1024, shFar: 90, ao: false, msaa: 0, peds: 32, cars: 20, props: 130, ssr: 0, rain: .45, grass: 0 },
  mittel: { near: 230, mid: 1000, far: 2400, tex: 512, interiors: 1, ratio: 1, casc: 2, shadow: 2048, shFar: 200, ao: true, msaa: 0, peds: 75, cars: 38, props: 200, ssr: 14, rain: .8, grass: 15 },
  hoch: { near: 320, mid: 1400, far: 3400, tex: 512, interiors: 1, ratio: 1.25, casc: 3, shadow: 2048, shFar: 340, ao: true, msaa: 4, peds: 120, cars: 58, props: 280, ssr: 20, rain: 1.2, grass: 26 },
  ultra: { near: 420, mid: 2000, far: 5000, tex: 512, interiors: 1, ratio: 2, casc: 4, shadow: 2048, shFar: 480, ao: true, msaa: 4, peds: 170, cars: 80, props: 360, ssr: 26, rain: 1.6, grass: 38 }
}
/** Hebt Farbe und Tiefe des Bildes in halber Auflösung auf: Quelle der Spiegelungen im nächsten Bild */
class Grab extends Pass {
  rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); private m: THREE.ShaderMaterial; private vp = new THREE.Matrix4()
  constructor(private cam3: THREE.PerspectiveCamera) {
    super('Grab'); this.needsSwap = false; this.needsDepthTexture = true
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: null }, d: { value: null }, nf: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=position.xy*.5+.5; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: 'uniform sampler2D c; uniform highp sampler2D d; uniform vec2 nf; varying vec2 u; void main(){ float z=texture2D(d,u).r; vec3 q=texture2D(c,u).rgb; if(any(isnan(q))||any(isinf(q))) q=vec3(0.); gl_FragColor=vec4(clamp(q,0.,24.),nf.x*nf.y/(nf.y-z*(nf.y-nf.x))); }' }); this.fullscreenMaterial = this.m
  }
  setDepthTexture(d: THREE.Texture) { this.m.uniforms.d.value = d }
  render(r: THREE.WebGLRenderer, inp: THREE.WebGLRenderTarget | null) { if (!inp || !U.uSSR.value) return; this.m.uniforms.c.value = inp.texture; this.m.uniforms.nf.value.set(this.cam3.near, this.cam3.far); r.setRenderTarget(this.rt); r.render(this.scene, this.camera); U.tPrev.value = this.rt.texture; U.uPVP.value.copy(this.vp.multiplyMatrices(this.cam3.projectionMatrix, this.cam3.matrixWorldInverse)) }
  setSize(w: number, h: number) { this.rt.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)) }
  dispose() { this.rt.dispose(); U.tPrev.value = null; super.dispose() }
}
export class Pipeline {
  composer: EffectComposer; csm: CSM; ao: any; bloom: BloomEffect; tone: ToneMappingEffect; scale = 1
  constructor(public r: THREE.WebGLRenderer, scene: THREE.Scene, public cam: THREE.PerspectiveCamera, public q: Quality) {
    const P = PRESET[q]; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping
    this.csm = new CSM({ maxFar: P.shFar, cascades: P.casc, mode: 'practical', parent: scene, shadowMapSize: P.shadow, lightDirection: new THREE.Vector3(-1, -1, -1), camera: cam, lightFar: 900, lightMargin: 260, lightNear: 1 })
    this.csm.fade = true; for (const l of this.csm.lights) { l.shadow.bias = -.00012; l.shadow.normalBias = .06 } setCSM(this.csm)
    this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: P.msaa }); this.composer.addPass(new RenderPass(scene, cam)); U.uSSR.value = P.ssr; if (P.ssr) this.composer.addPass(new Grab(cam))
    if (P.ao) { this.ao = new N8AOPostPass(scene, cam, 1, 1); Object.assign(this.ao.configuration, { aoRadius: 2.2, distanceFalloff: 1, intensity: 2.6, halfRes: q !== 'ultra', gammaCorrection: false, aoSamples: 12, denoiseSamples: 4, denoiseRadius: 10 }); this.composer.addPass(this.ao) }
    this.bloom = new BloomEffect({ mipmapBlur: true, intensity: .55, luminanceThreshold: 1.05, luminanceSmoothing: .35, radius: .72 }); this.tone = new ToneMappingEffect({ mode: ToneMappingMode.AGX })
    this.composer.addPass(new EffectPass(cam, this.bloom, this.tone, new BrightnessContrastEffect({ brightness: .02, contrast: .09 }), new HueSaturationEffect({ saturation: .17 }), new VignetteEffect({ darkness: .34, offset: .28 }))); this.composer.addPass(new EffectPass(cam, new SMAAEffect({ preset: SMAAPreset.MEDIUM })))
    this.resize()
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, PRESET[this.q].ratio) * this.scale); this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.csm.updateFrustums() }
  light(dir: THREE.Vector3, c: THREE.Color, i: number) { this.csm.lightDirection.copy(dir).negate(); for (const l of this.csm.lights) { l.color.copy(c); l.intensity = i } }
  render(dt: number) { this.csm.update(); this.composer.render(dt) }
  dispose() { this.composer.dispose(); this.csm.remove(); this.csm.dispose() }
}
