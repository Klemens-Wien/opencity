import * as THREE from 'three'
import { Site } from './build'
import { lit, U } from '../render/materials'
/** Leuchtlinien, die nachts aufdrehen; viele Quader in einem Zeichenaufruf */
export function leuchten(s: Site, B: [number, number, number, number, number, number, number?][], c: number, tag = .5, nacht = 2.6) { const m = lit(new THREE.MeshStandardMaterial({ color: 0x222222, emissive: c, roughness: .5 }), undefined, 'leuchtlinie'); m.onBeforeRender = () => { m.emissiveIntensity = tag + (nacht - tag) * U.uNight.value }; const I = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, B.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); B.forEach((b, i) => I.setMatrixAt(i, M.compose(new THREE.Vector3(b[0], b[1], b[2]), Q.setFromAxisAngle(Y, b[6] ?? 0), new THREE.Vector3(b[3], b[4], b[5])))); I.frustumCulled = false; s.extras.push(I); return I }
/** Bewegliches Bauteil mit eigenem Ursprung */
export function teil(s: Site, x: number, y: number, z: number, f: (t: Site) => void, in_?: THREE.Object3D) { const t = new Site('teil', 0, 0, 0, 0); t.amb = .95; f(t); t.finish(); const G = t.group; G.position.set(x, y, z); G.rotation.set(0, 0, 0); if (in_) in_.add(G); else s.extras.push(G); return G }
