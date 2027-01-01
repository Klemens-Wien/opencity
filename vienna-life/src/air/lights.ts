import * as THREE from 'three'
import type { Game } from '../game/game'
/** Straßenbeleuchtung der ganzen Stadt als Lichtpunkte für den Blick aus der Luft. In der Nähe übernehmen die echten Laternen. */
export function cityLights(g: Game) {
  const p: number[] = [], c: number[] = [], h = (n: number) => { const v = Math.sin(n * 91.17) * 43758.5453; return v - Math.floor(v) }; let k = 0
  for (const e of g.graph.edges) {
    if (e.c > 8 || e.c === 0 || e.air || e.len < 14) continue; const gap = e.c < 4 ? 34 : e.c < 7 ? 42 : 56, off = Math.min(9, e.w / 2 + 1); let side = 1
    for (let s = gap * (.3 + .4 * h(++k)); s < e.len; s += gap) { const q = g.graph.at(e, s), t = g.graph.at(e, Math.min(e.len, s + 1)), dx = t.x - q.x, dz = t.z - q.z, l = Math.hypot(dx, dz) || 1, x = q.x - dz / l * off * side, z = q.z + dx / l * off * side; side = -side; const r = h(++k); p.push(x, g.world.ground.terrain(x, z) + 7.5, z); r < .62 ? c.push(1, .82, .56) : c.push(1, .62, .28); c.push(e.c < 4 ? 1.25 : .8 + r * .3) }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('col', new THREE.Float32BufferAttribute(c, 4))
  const m = new THREE.Points(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { n: { value: 0 }, h: { value: 700 }, f: { value: 0 } }, vertexShader: 'attribute vec4 col; varying vec3 c; varying float a; uniform float n,h; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; float d=max(1.,-p.z); float s=1.5*col.w*h/d; gl_PointSize=clamp(s,1.6*col.w,9.); a=n*smoothstep(170.,420.,d)*exp(-d*.00009)*min(1.,.35+420./d); /* flacher Blick: tausende Punkte liegen übereinander, sonst wird der Horizont weiß */ a*=mix(1.,clamp(abs(cameraPosition.y-position.y)/d*8.,.05,1.),smoothstep(700.,2200.,d)); c=col.rgb; }', fragmentShader: 'varying vec3 c; varying float a; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=exp(-r*r*3.)*(1.-smoothstep(.8,1.,r)); if(a<.004) discard; gl_FragColor=vec4(c*k*a*1.5,1.); }' }))
  m.frustumCulled = false; m.visible = false; m.renderOrder = 3; return m
}
