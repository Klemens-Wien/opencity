import * as THREE from 'three'
import { World } from './world/world'
import { Landmarks } from './world/landmarks'
import { BASE } from './core/assets'
import { Sky } from './world/sky'
import { Pipeline, PRESET, type Quality } from './render/pipeline'
document.body.style.cssText = 'margin:0;overflow:hidden;background:#000'
const q = (location.hash.slice(1) || 'mittel') as Quality
const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); document.body.append(r.domElement)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .15, 9000)
const world = new World(PRESET[q]), sky = new Sky(scene, r), pipe = new Pipeline(r, scene, cam, q); scene.add(world.root)
await world.init(8, () => {}); const lm = new Landmarks(world); lm.build(await (await fetch(BASE + 'world/landmarks.json')).json()); scene.add(lm.group); lm.update(0); const T0 = performance.now()
const S = { x: 0, y: 30, z: 60, tx: 0, ty: 20, tz: 0 }
;(window as any).__vl = { world, sky, cam, S, r, scene, pipe, step(n = 1) { for (let i = 0; i < n; i++) world.update(S.x, S.z, 0, 0, 50) }, shot() { cam.position.set(S.x, S.y, S.z); cam.lookAt(S.tx, S.ty, S.tz); cam.updateMatrixWorld(); sky.update(.016, (performance.now() - T0) / 1000, cam, new THREE.Vector3()); pipe.light(sky.lightDir, sky.sunColor, sky.sunI); pipe.render(.016); return { calls: r.info.render.calls, tris: r.info.render.triangles } } }
