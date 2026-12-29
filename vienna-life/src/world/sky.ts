import * as THREE from 'three'
import { U, NOISE } from '../render/materials'
export type Weather = 'klar' | 'wolkig' | 'bedeckt' | 'regen' | 'nebel'
interface WP { cloud: number; dark: number; fog: number; rain: number }
export const WEATHER: Record<Weather, WP> = {
  klar: { cloud: .28, dark: 0, fog: .00009, rain: 0 }, wolkig: { cloud: .58, dark: .22, fog: .00014, rain: 0 },
  bedeckt: { cloud: .95, dark: .62, fog: .00026, rain: 0 }, regen: { cloud: 1, dark: .78, fog: .00055, rain: 1 }, nebel: { cloud: .85, dark: .5, fog: .0042, rain: 0 }
}
const C = (h: number) => new THREE.Color(h)
// Sonnenhöhe (sin) -> Zenit, Horizont, Sonnenlicht, Intensität, Himmelslicht
const KEY: [number, THREE.Color, THREE.Color, THREE.Color, number, number][] = [
  [-1, C(0x05070f), C(0x0d1220), C(0x9fb4e0), .10, .10], [-.16, C(0x0a1024), C(0x1c2438), C(0x9fb4e0), .10, .13], [-.06, C(0x1c2c54), C(0x8a5a58), C(0xff8a50), .0, .30],
  [.02, C(0x35568e), C(0xf09a62), C(0xff8b45), 1.1, .5], [.14, C(0x3f74b8), C(0xf0c79a), C(0xffb878), 2.6, .8], [.36, C(0x2f6fc0), C(0xb6d0e8), C(0xffe2bd), 4.0, 1.0], [1, C(0x2260b4), C(0xa6c8e8), C(0xfff2de), 4.8, 1.1]]
export class Sky {
  hour = 9; day = 172; weather: Weather = 'klar'; cur: WP = { ...WEATHER.klar }; wet = 0; lightning = 0
  sunDir = new THREE.Vector3(); lightDir = new THREE.Vector3(); sunColor = new THREE.Color(); sunI = 1; hemi = new THREE.HemisphereLight(0xffffff, 0x554a3c, .3); fog = new THREE.FogExp2(0xffffff, .0001); envI = 1; night = 0
  dome: THREE.Mesh; private envScene = new THREE.Scene(); private pm: THREE.PMREMGenerator; private rt?: THREE.WebGLRenderTarget; private last = { h: -9, c: -9, t: -99 }; private uni: any; rainMesh: THREE.LineSegments; private zen = new THREE.Color(); private hor = new THREE.Color()
  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer) {
    this.pm = new THREE.PMREMGenerator(renderer)
    this.uni = { zen: { value: this.zen }, hor: { value: this.hor }, sun: { value: this.sunDir }, sunC: { value: this.sunColor }, cloud: { value: .3 }, dark: { value: 0 }, uTime: U.uTime, night: U.uNight, env: { value: 0 }, moon: { value: new THREE.Vector3() }, fl: { value: 0 } }
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */`varying vec3 d; uniform vec3 zen,hor,sun,sunC,moon; uniform float cloud,dark,uTime,night,env,fl; ${NOISE}
      float dens(vec2 p){ float n=fbm(p)+.45*fbm(p*3.1+uTime*.004)-.22; return smoothstep(1.02-cloud*.95,1.22-cloud*.62,n+.32); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.),s=max(dot(v,sun),0.); vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,y),.55)); float low=1.-smoothstep(.0,.4,abs(sun.y));
        c+=sunC*(pow(s,6.)*.22*low+pow(s,48.)*.28+pow(s,400.)*.7)*(1.-dark)*step(-.12,sun.y); vec3 grey=vec3(dot(c,vec3(.33)))*mix(vec3(.92,.96,1.04),vec3(1.),night); c=mix(c,grey*(.92-.3*dark),dark);
        if(night>.05){ vec2 q=v.xz/(1.+v.y)*190.; vec2 i=floor(q); float r=h21(i); vec2 o=fract(q)-.5; c+=step(.985,r)*smoothstep(.16,.0,length(o))*night*(1.-cloud)*y*vec3(.8,.9,1.)*1.2; float m=dot(v,moon); c+=vec3(.9,.92,1.)*smoothstep(.99985,.99992,m)*1.6*night*(1.-dark*.9)+vec3(.3,.35,.5)*pow(max(m,0.),700.)*.35*night; }
        if(v.y>.012){ vec2 p=v.xz/(v.y+.11)*.75+uTime*.0022; float a=dens(p); float b=dens(p+sun.xz*.10/(abs(sun.y)+.25)); float li=clamp(1.-b*.75,0.,1.); vec3 lit=mix(hor*.72+zen*.12,sunC*.32+hor*.78,li*(1.-dark)); lit=mix(lit,vec3(dot(hor,vec3(.33)))*(.95-.42*dark-.22*a),.35+.6*dark); lit+=sunC*pow(s,10.)*(1.-a)*.35*(1.-dark); c=mix(c,lit,a*smoothstep(.012,.13,v.y)*.94); }
        c+=fl*vec3(.7,.75,1.)*(.3+cloud);
        if(env<.5) c+=sunC*smoothstep(.99990,.99996,dot(v,sun))*22.*(1.-dark)*(1.-cloud*dens(v.xz/(v.y+.11)*.75+uTime*.0022))*step(-.02,v.y);
        if(env>.5) c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.05,1.,.94),.84);
        if(v.y<0.) c=mix(c,mix(hor*.5,(hor*.22+sunC*.16*max(0.,sun.y+.05)*(1.-dark))*vec3(1.05,.97,.86),env),smoothstep(0.,-.06,v.y)); gl_FragColor=vec4(max(c,0.),1.); }`
    })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -1000; scene.add(this.dome)
    const e = this.dome.clone(); const em = mat.clone(); em.uniforms = { ...this.uni, env: { value: 1 } }; em.depthTest = false; e.material = em; e.scale.setScalar(50); em.vertexShader = 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'; this.envScene.add(e)
    scene.fog = this.fog; scene.add(this.hemi)
    // Regen: 7000 Fäden in einer mitlaufenden Box, Bewegung im Vertexshader
    const N = 7000, p = new Float32Array(N * 6), k = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1))
    this.rainMesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, a: U.uRain, night: U.uNight, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() } }, vertexShader: `attribute float k; uniform float uTime; uniform vec3 cam,vel; varying float f; void main(){ vec3 B=vec3(46.,26.,46.); vec3 p=position*B; vec3 w=vec3(1.4,-17.,.6); p+=w*uTime*(.85+.3*fract(position.x*37.)); p=mod(p-cam,B)-B*.5; vec3 s=w*.030-vel*.012; p+=s*k; f=(1.-k*.8)*smoothstep(23.,8.,length(p.xz)); gl_Position=projectionMatrix*viewMatrix*vec4(p+cam,1.); }`, fragmentShader: 'uniform float a,night; varying float f; void main(){ gl_FragColor=vec4(vec3(.72,.78,.85)*mix(1.,.35,night),f*a*.34); }' }))
    this.rainMesh.frustumCulled = false; this.rainMesh.visible = false; scene.add(this.rainMesh)
  }
  setWeather(w: Weather, instant = false) { this.weather = w; if (instant) { this.cur = { ...WEATHER[w] }; this.wet = this.cur.rain; this.last.t = -99 } }
  update(dt: number, t: number, cam: THREE.Camera, vel: THREE.Vector3) {
    const T = WEATHER[this.weather], k = 1 - Math.exp(-dt / 14); for (const q of ['cloud', 'dark', 'fog', 'rain'] as const) this.cur[q] += (T[q] - this.cur[q]) * k
    this.wet += ((this.cur.rain > .2 ? 1 : 0) - this.wet) * (1 - Math.exp(-dt / (this.cur.rain > .2 ? 12 : 70)))
    // Sonnenstand für Wien, wahre Ortszeit ~ MESZ - 1 h
    const lat = 48.2 * Math.PI / 180, dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (this.day + 10) / 365), H = (this.hour - 13) * 15 * Math.PI / 180
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)), c = Math.sqrt(1 - sy * sy)
    this.sunDir.set(-Math.sin(az) * c, sy, Math.cos(az) * c)
    let i = 0; while (i < KEY.length - 2 && sy > KEY[i + 1][0]) i++
    const a = KEY[i], b = KEY[i + 1], f = Math.min(1, Math.max(0, (sy - a[0]) / (b[0] - a[0]))), d = this.cur.dark
    this.zen.lerpColors(a[1], b[1], f); this.hor.lerpColors(a[2], b[2], f); this.sunColor.lerpColors(a[3], b[3], f); this.sunI = (a[4] + (b[4] - a[4]) * f) * (1 - d * .93) * (1 - this.cur.cloud * .12); const amb = a[5] + (b[5] - a[5]) * f
    this.night = 1 - THREE.MathUtils.smoothstep(sy, -.12, .10); this.night = Math.max(this.night, d * .16)
    if (sy > -.05) this.lightDir.copy(this.sunDir); else { this.lightDir.set(.45, .75, .48).normalize(); this.sunI = .22 * (1 - d) } this.uni.moon.value.set(.45, .75, .48).normalize()
    this.lightDir.y = Math.max(this.lightDir.y, .09); this.lightDir.normalize()
    U.uNight.value = this.night; U.uWet.value = this.wet; U.uRain.value = this.cur.rain; U.uTime.value = t; U.uHour.value = this.hour; U.uSunDir.value.copy(this.sunDir)
    this.uni.cloud.value = this.cur.cloud; this.uni.dark.value = d
    this.lightning = Math.max(0, this.lightning - dt * 4); if (this.cur.rain > .8 && Math.random() < dt * .02) this.lightning = 1; this.uni.fl.value = this.lightning * .6
    this.fog.density = this.cur.fog; this.fog.color.copy(this.hor).lerp(this.zen, .12); const g = (this.fog.color.r + this.fog.color.g + this.fog.color.b) / 3; this.fog.color.lerp(new THREE.Color(g, g, g * 1.03), d).multiplyScalar(.94 - .3 * d)
    this.hemi.intensity = .16 * amb + this.lightning * 2; this.hemi.color.copy(this.zen).lerp(this.hor, .75)
    this.rainMesh.visible = this.cur.rain > .04; const rm = this.rainMesh.material as THREE.ShaderMaterial; rm.uniforms.cam.value.copy(cam.position); rm.uniforms.vel.value.copy(vel)
    // Umgebungslicht nur bei merklicher Änderung neu berechnen
    if ((Math.abs(this.hour - this.last.h) > .08 || Math.abs(this.cur.cloud - this.last.c) > .06) && t - this.last.t > 1.5 || this.last.t < -50) {
      this.last = { h: this.hour, c: this.cur.cloud, t }; const o = this.rt; this.rt = this.pm.fromScene(this.envScene, 0, .1, 100); this.scene.environment = this.rt.texture; o?.dispose()
    }
    this.scene.environmentIntensity = .95
  }
}
