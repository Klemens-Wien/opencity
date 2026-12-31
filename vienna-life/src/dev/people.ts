import * as THREE from 'three'
import { Sky } from '../world/sky'
import { Pipeline } from '../render/pipeline'
import { std } from '../render/materials'
import { Actor, CrowdModel, loadAnims, loadAvatar, loadTex, LOOK } from '../people/people'
const r = new THREE.WebGLRenderer(); document.body.append(r.domElement); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .02, 3000), sky = new Sky(scene, r), pipe = new Pipeline(r, scene, cam, 'mittel')
const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), std({ color: 0x8a857c, roughness: .9 })); f.receiveShadow = true; scene.add(f); await loadAnims(); let V: Actor[] = [], C: CrowdModel[] = []
;(window as any).__c = { async show(names: string[], o: any) {
  V.forEach(v => v.dispose()); C.forEach(c => c.mesh.forEach(m => m.removeFromParent())); C = []; V = []
  if (o.volk) { for (const [i, n] of names.entries()) { const [a, t] = await Promise.all([loadAvatar(n), loadTex(n, 768)]), c = new CrowdModel(a, t[0], t[1], 4); c.mesh.forEach(m => scene.add(m)); c.begin(); c.put(o.lod ?? 0, new THREE.Matrix4().makeRotationY(o.rot ?? 0).setPosition((i - (names.length - 1) / 2) * (o.gap ?? .6), 0, 0), 'gestic_talk_neutral_01', 1, [.1, .1, .2, 0], [.1, .1, .1, 0]); c.end(); C.push(c) } }
  else { V = await Promise.all(names.map(n => Actor.create({ ...LOOK, avatar: n }))); V.forEach((v, i) => { v.group.position.x = (i - (names.length - 1) / 2) * (o.gap ?? .6); v.group.rotation.y = o.rot ?? 0; scene.add(v.group); if (o.clip) v.play(o.clip, 0); for (let k = 0; k < 30; k++) v.update(.05); const F = o.f?.[i % o.f.length], u = (v as any).u; if (F) { u.uFa.value.fromArray(F); u.uGz.value.set(F[4] ?? 0, F[5] ?? 0) } }) }
  sky.hour = o.h ?? 10; sky.setWeather(o.w ?? 'wolkig', true); const y = o.y ?? 1.6; cam.fov = 24; cam.position.set(0, y, o.d ?? 3); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); pipe.resize(); cam.updateMatrixWorld(); for (let i = 0; i < 3; i++) { sky.update(.016, 1, cam, new THREE.Vector3()); pipe.light(sky.lightDir, sky.sunColor, sky.sunI); pipe.render(.016) } } }
