import * as THREE from 'three'
import { CSM } from 'three/examples/jsm/csm/CSM.js'
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, SMAAEffect, VignetteEffect, SMAAPreset, BrightnessContrastEffect, HueSaturationEffect } from 'postprocessing'
// @ts-expect-error: ohne Typen
import { N8AOPostPass } from 'n8ao'
import { setCSM } from './materials'
export type Quality = 'niedrig' | 'mittel' | 'hoch' | 'ultra'
export const PRESET: Record<Quality, { near: number; mid: number; far: number; tex: number; interiors: number; ratio: number; casc: number; shadow: number; shFar: number; ao: boolean; msaa: number; peds: number; cars: number; props: number }> = {
  niedrig: { near: 150, mid: 700, far: 1500, tex: 256, interiors: 0, ratio: .75, casc: 1, shadow: 1024, shFar: 90, ao: false, msaa: 0, peds: 32, cars: 20, props: 130 },
  mittel: { near: 230, mid: 1000, far: 2400, tex: 512, interiors: 1, ratio: 1, casc: 2, shadow: 2048, shFar: 200, ao: true, msaa: 0, peds: 75, cars: 38, props: 200 },
  hoch: { near: 320, mid: 1400, far: 3400, tex: 512, interiors: 1, ratio: 1.25, casc: 3, shadow: 2048, shFar: 340, ao: true, msaa: 4, peds: 120, cars: 58, props: 280 },
  ultra: { near: 420, mid: 2000, far: 5000, tex: 512, interiors: 1, ratio: 2, casc: 4, shadow: 2048, shFar: 480, ao: true, msaa: 4, peds: 170, cars: 80, props: 360 }
}
export class Pipeline {
  composer: EffectComposer; csm: CSM; ao: any; bloom: BloomEffect; tone: ToneMappingEffect; scale = 1
  constructor(public r: THREE.WebGLRenderer, scene: THREE.Scene, public cam: THREE.PerspectiveCamera, public q: Quality) {
    const P = PRESET[q]; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping
    this.csm = new CSM({ maxFar: P.shFar, cascades: P.casc, mode: 'practical', parent: scene, shadowMapSize: P.shadow, lightDirection: new THREE.Vector3(-1, -1, -1), camera: cam, lightFar: 900, lightMargin: 260, lightNear: 1 })
    this.csm.fade = true; for (const l of this.csm.lights) { l.shadow.bias = -.00012; l.shadow.normalBias = .06 } setCSM(this.csm)
    this.composer = new EffectComposer(r, { frameBufferType: THREE.HalfFloatType, multisampling: P.msaa }); this.composer.addPass(new RenderPass(scene, cam))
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
