import * as THREE from 'three'
import type { Look } from './look'
import type { Actor } from './people'
import { V, armform, gelenk, hautton, huelle, neu, std } from './brautkleid'
/** Smoking für den Bräutigam: Sakko mit Satinrevers, Hemd, Fliege, Einstecktuch, Bundfaltenhose und Ansteckblume. */
export const ANZUEGE = { smoking: { name: 'Schwarzer Smoking', sakko: 0x15161a, hose: 0x131418, revers: 0x08080a }, nacht: { name: 'Nachtblauer Smoking', sakko: 0x18233c, hose: 0x10131c, revers: 0x0a0d16 }, creme: { name: 'Cremefarbenes Dinnerjacket', sakko: 0xe9dfcc, hose: 0x17181c, revers: 0xf1e9d9 } } as const
export type Anzug = keyof typeof ANZUEGE
export const anzugLook = (w: Anzug, blume = true): Partial<Look> => ({ gear: [`anzug:${w}:${blume ? 1 : 0}`], uni: 9, on: [0, 0, 1, 0], shoe: '#0b0b0c', hat: 0, bag: 0, hell: undefined })
const G = new Map<string, THREE.BufferGeometry>(), w = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, Math.min(a, b), Math.max(a, b)) * (a < b ? 1 : -1) + (a < b ? 0 : 1)
function form(a: Actor['a']) {
  const da = G.get(a.name); if (da) return da; const l = a.lods[0], h = a.h, k = h / 1.8, arme = ([[7, 8, 9], [16, 17, 18]] as const).map(q => q.map(j => gelenk(a, j))), cz = gelenk(a, 1).z, hals = gelenk(a, 4), beine = ([[25, 26 + 0], [29, 30]] as const), B = [0, 1].map(i => { const x = i ? 1 : -1; let sx = 0, n = 0, sz = 0; for (let q = 0; q < l.pos.length / 3; q++) if (l.zone[q] === 1 && l.pos[q * 3 + 1] < h * .2 && l.pos[q * 3] * x > 0) { sx += l.pos[q * 3]; sz += l.pos[q * 3 + 2]; n++ } return n ? V(sx / n, 0, sz / n) : V(x * .1, 0, 0) }); void beine
  const g = huelle(a, i => l.zone[i] === 1 || l.zone[i] === 2, (v, j) => {
    const ob = j === 7 || j === 16; if (ob || j === 8 || j === 17) { armform(arme[j < 10 ? 0 : 1], ob, v, (q, t) => (.061 - .024 * q) * k + (ob ? .03 * (1 - w(0, .35, t)) : 0)); return }
    const u = v.y / h; if (u < .44) { const c = B[v.x > 0 ? 1 : 0], R = (.07 + .035 * w(.18, .44, u)) * k, f = w(.44, .38, u), x = v.x - c.x, z = v.z - c.z, d = Math.hypot(x, z) / R; const e = d > 1 ? d : d < .8 ? d / .8 : 1; v.x = c.x + x * (1 - f + f / e); v.z = c.z + z * (1 - f + f / e); return }
    // Sakko: Schultern gerade, Taille leicht, unten locker über die Hüfte
    if (u < .79) { const b = (.158 + .03 * w(.62, .74, u) + .025 * w(.58, .48, u)) * k, t = (.118 + .016 * w(.62, .74, u) + .02 * w(.58, .48, u)) * k, z0 = cz + .005, d = Math.hypot(v.x / b, (v.z - z0) / t); if (d > 1) { v.x /= d; v.z = (v.z - z0) / d + z0 } return }
    const eng = .016 * w(.822, .834, u), b = (.066 - eng + .16 * w(.838, .795, u)) * k, t = (.066 - eng + .035 * w(.84, .795, u)) * k, z0 = hals.z + .004, d = Math.hypot(v.x / b, (v.z - z0) / t); if (d > 1) { v.x /= d; v.z = (v.z - z0) / d + z0 }
  }, 16, .007, z => THREE.MathUtils.clamp(z - cz, -.4, .4)); G.set(a.name, g); return g
}
export function anzug(A: Actor, gear: string): { weg: THREE.Object3D[]; lauf: (dt: number) => void; frei: () => void } {
  const [, art, bl] = gear.split(':') as [string, Anzug, string], F = ANZUEGE[art] ?? ANZUEGE.smoking, a = A.a, k = a.h / 1.8, c = (x: number) => ({ value: new THREE.Color(x) })
  const m = neu(0xffffff, .78, `{ vec3 q=vR; float arm=step(.5,q.z),t=q.z-1.,x=q.x/uK,y=q.y,v=(1.-arm)*step(.02,q.z); vec3 s=uS; float web=.94+.06*bh(floor(vec2(x*900.,y*1600.)));
    float jack=smoothstep(.452,.4535,y+.02*v*smoothstep(.05,.0,abs(x))); vec3 o=mix(uH2,s,jack); o*=1.-.5*(1.-arm)*smoothstep(.0035,.0,abs(y-.4535));
    float k0=.655,hw=.071*smoothstep(0.,1.,clamp((y-k0)/(.80-k0),0.,1.))*1.0; float aus=v*step(k0,y); float ax=abs(x);
    float rev=aus*step(ax,hw+.036*smoothstep(k0,k0+.05,y)*(1.+.25*smoothstep(.765,.755,y))); float kerb=aus*smoothstep(.0035,.0015,abs(y-.772-(ax-hw)*.16))*step(hw,ax)*rev;
    o=mix(o,uR,rev); o*=1.-.55*aus*smoothstep(.0028,.0,abs(ax-hw-.036*smoothstep(k0,k0+.05,y)*(1.+.25*smoothstep(.765,.755,y)))); o*=1.-.7*kerb;
    float hemd=aus*step(ax,hw); vec3 hm=vec3(.93,.93,.92)*(1.-.07*step(.5,fract(ax*72.))*step(ax,.04)); hm*=1.-.3*smoothstep(.012,.0,hw-ax); hm=mix(hm,vec3(.02),smoothstep(.0042,.0032,length(vec2(x,(fract(y*26.)-.5)/26.*1.0)*vec2(1.,1.75)))*step(y,.79)); o=mix(o,hm,hemd);
    float kr=(1.-arm)*smoothstep(.8045,.8055,y-.012*smoothstep(.03,-.03,q.z))*step(ax,.074-.1*max(0.,.8105-y)); o=mix(o,vec3(.94),kr); o*=1.-.3*kr*smoothstep(.0025,.0,abs(y-.8085-ax*.12))*step(.0,q.z); o=mix(o,uHaut,(1.-arm)*smoothstep(.8295,.8305,y-.004*smoothstep(.0,-.05,q.z))*step(ax,.085));
    o*=1.-.6*v*step(.4535,y)*step(y,k0)*smoothstep(.0022,.0008,abs(x+.004+.05*max(0.,.55-y)));
    float kn=min(length(vec2(x-.004,(y-.64)*1.75)),length(vec2(x-.004,(y-.60)*1.75))); o=mix(o,uR*.6+.02,v*smoothstep(.0085,.0075,kn));
    float ta=v*step(.072,x)*step(x,.118)*step(.733,y)*step(y,.7445+.004*sin(x*190.)); o=mix(o,vec3(.95),ta);
    for(int i=0;i<2;i++){ float sx=i==0?-1.:1.; o*=1.-.35*v*step(abs(x-sx*.105),.04)*smoothstep(.0022,.0008,abs(y-.565)); }
    o=mix(o,vec3(.94),arm*smoothstep(.955,.958,t)); o*=1.-.4*arm*smoothstep(.006,.0,abs(t-.956));
    o*=1.-.22*(1.-jack)*(1.-arm)*smoothstep(.004,.0,abs(ax-.098))*step(.0,q.z+.1);
    diffuseColor.rgb=o*web; }`, 'anzug', { uS: c(F.sakko), uH2: c(F.hose), uR: c(F.revers), uK: { value: k }, uHaut: { value: hautton(A) } }, false, 'uniform vec3 uS,uH2,uR,uHaut; uniform float uK; ')
  const M = new THREE.SkinnedMesh(form(a), m); M.bind(A.mesh.skeleton, new THREE.Matrix4()); M.frustumCulled = false; M.castShadow = M.receiveShadow = true; A.group.add(M); const weg: THREE.Object3D[] = [M], mats: THREE.Material[] = [m]
  // Fliege und Ansteckblume sitzen an der Brust
  const P = M.geometry.attributes.position, vorn = (x: number, y: number) => { let z = -9, d = 9; for (let i = 0; i < P.count; i++) { const q = Math.hypot(P.getX(i) - x, P.getY(i) - y); if (q < .035 && P.getZ(i) > z) z = P.getZ(i); d = Math.min(d, q) } return z > -9 ? z : .1 }, K = new THREE.Group(), sa = std(0x0a0a0c, .34); mats.push(sa)
  { const y = a.h * .799, z = vorn(0, y) + .006, kn = new THREE.Mesh(new THREE.BoxGeometry(.017, .019, .014, 2, 2, 2), sa); kn.position.set(0, y, z + .002); K.add(kn); for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(.046, .04, .009, 8, 4, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + .023) / .046; p.setY(i, p.getY(i) * (.36 + .64 * Math.sin(Math.min(1, u * 1.15) * 1.5))); p.setZ(i, p.getZ(i) * (.6 + u * .7) + Math.cos(p.getY(i) * 190) * .0016 - u * .007) } g.computeVertexNormals(); const o = new THREE.Mesh(g, sa); o.position.set(s * .03, y, z); o.scale.x = s; if (s < 0) { o.scale.x = 1; o.rotation.z = Math.PI } K.add(o) } }
  if (bl === '1') { const x = .083 * k, y = a.h * .765, z = vorn(x, y) + .008, F2 = [std(0xfaf3ea, .7), std(0x55753f, .8)]; mats.push(...F2); for (let i = 0; i < 9; i++) { const q = i * 2.4, r = Math.sqrt(i / 9) * .013, o = new THREE.Mesh(new THREE.SphereGeometry(.0075, 8, 6), F2[0]); o.scale.set(1, 1, .55); o.position.set(x + Math.cos(q) * r, y + Math.sin(q) * r, z + .006 - r * .35); K.add(o) } for (const s of [-1, 0, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(.014, 7, 5), F2[1]); o.scale.set(.42, 1.3, .2); o.rotation.z = s * .7; o.position.set(x + s * .011, y - .019, z); K.add(o) } }
  K.traverse(o => { o.castShadow = true }); K.applyMatrix4(new THREE.Matrix4().fromArray(a.inv, 3 * 16)); A.bones[3].add(K); weg.push(K)
  return { weg, lauf: () => {}, frei: () => { for (const q of mats) q.dispose(); K.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() }) } }
}
