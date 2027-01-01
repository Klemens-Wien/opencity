import * as THREE from 'three'
import { WELT, DAHEIM } from '../reise/ziel'
import { U, NOISE } from '../render/materials'
import { Precip } from './precip'
import { WEATHER, coverAt, flora, temperature, weatherStep, type Cover, type WP, type Weather } from './weather'
export { WEATHER, type Weather }
const C = (h: number) => new THREE.Color(h), sm = THREE.MathUtils.smoothstep
// Sonnenhöhe (sin) -> Zenit, Horizont, Sonnenlicht, Sonnenstärke, Himmelslicht
const KEY: [number, THREE.Color, THREE.Color, THREE.Color, number, number][] = [
  [-1, C(0x03050b), C(0x0a0e18), C(0x9fb4e0), .10, .07], [-.2, C(0x060b18), C(0x10182a), C(0x9fb4e0), .10, .09], [-.1, C(0x101c38), C(0x2f3850), C(0xff8a50), .0, .17], [-.03, C(0x203a68), C(0x9a6a56), C(0xff7a3c), .15, .34],
  [.03, C(0x34598e), C(0xdc9462), C(0xff9048), 1.5, .5], [.14, C(0x3a6eae), C(0xd9bf9c), C(0xffbd82), 4.0, .78], [.36, C(0x2c66b2), C(0xaac4da), C(0xffe4c4), 6.2, 1.0], [1, C(0x205aa8), C(0x9cbdd8), C(0xfff1de), 7.4, 1.08]]
export class Sky {
  hour = 9; day = 172; weather: Weather = 'klar'; cur: WP = { ...WEATHER.klar }; cover: Cover = { wet: 0, pud: 0, snow: 0 }; temp = 15; windA = .8; gust = 0; lightning = 0; onThunder: (dist: number) => void = () => {}
  sunDir = new THREE.Vector3(); lightDir = new THREE.Vector3(); sunColor = new THREE.Color(); sunI = 1; hemi = new THREE.HemisphereLight(0xffffff, 0x554a3c, .3); fog = new THREE.FogExp2(0xffffff, .0001); night = 0; precip: Precip; trees = .5; groundY = 0; envK = .62
  dome: THREE.Mesh; private envScene = new THREE.Scene(); private pm: THREE.PMREMGenerator; private rt?: THREE.WebGLRenderTarget; private last = { h: -9, c: -9, t: -99, s: -9 }; private uni: any; private zen = new THREE.Color(); private hor = new THREE.Color(); private g = new THREE.Color(); private flash: number[] = []
  get wet() { return this.cover.wet } get rainMesh() { return this.precip.group }
  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, dense = 1) {
    this.pm = new THREE.PMREMGenerator(renderer); this.precip = new Precip(dense); scene.add(this.precip.group)
    this.uni = { zen: { value: this.zen }, hor: { value: this.hor }, sun: { value: this.sunDir }, sunC: { value: this.sunColor }, cloud: { value: .3 }, dark: { value: 0 }, drift: { value: new THREE.Vector2() }, night: U.uNight, env: { value: 0 }, moon: { value: new THREE.Vector3() }, fl: { value: 0 }, haze: { value: 0 }, snowG: { value: 0 }, lp: { value: 0 } }
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: /* glsl */`varying vec3 d; uniform vec3 zen,hor,sun,sunC,moon; uniform vec2 drift; uniform float cloud,dark,night,env,fl,haze,snowG,lp; ${NOISE}
      float fb5(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*vn(p);p=m*p*2.07+13.7;a*=.5;}return s;}
      // Quellwolken: verzerrtes Rauschen, untere Schwelle folgt der Bewölkung
      float dens(vec2 p){ vec2 w=vec2(fbm(p*.9+3.1),fbm(p*.9+7.7))-.5; float n=fb5(p*1.15+w*1.1); float cov=mix(.72,.20,cloud); return max(smoothstep(cov,cov+mix(.26,.42,cloud),n+.06*sin(p.x*.35)),smoothstep(.78,.97,cloud)*(.93+.07*n)); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.),s=max(dot(v,sun),0.); float up=smoothstep(-.12,.02,sun.y);
        vec3 c=mix(hor,zen,1.-exp(-y*3.4)); c=mix(c,hor*1.06,exp(-y*11.)*.75); float low=1.-smoothstep(.0,.42,abs(sun.y));
        c+=sunC*(pow(s,5.)*.16*low+pow(s,32.)*.20+pow(s,260.)*.55)*(1.-dark)*up;
        if(night>.05){ vec2 q=v.xz/(1.+v.y)*210.; vec2 i=floor(q); float r=h21(i); vec2 o=fract(q)-.5; c+=step(.988,r)*smoothstep(.15,.0,length(o))*night*night*(1.-cloud)*y*vec3(.8,.88,1.)*(.3+r*.6-.4); float m=dot(v,moon); float dsk=smoothstep(.99989,.99992,m); c+=(vec3(.95,.93,.86)*dsk*(.75+.25*fbm(v.xy*260.))*1.4+vec3(.26,.30,.42)*pow(max(m,0.),500.)*.22)*night*(1.-dark*.9); c+=vec3(.085,.055,.032)*lp*exp(-y*4.5)*(1.+1.6*cloud); }
        // Schleierwolken
        if(v.y>.02){ vec2 p=v.xz/(v.y+.25); vec2 e=vec2(p.x*.6+p.y*.9,p.y*2.4-p.x*1.7); float ci=fb5(e*.8+drift*.35)*fb5(p*1.7+4.); c=mix(c,hor*.55+vec3(.42,.43,.45)*(1.-night)+sunC*.25*pow(s,8.)*up,smoothstep(.24,.52,ci)*.42*(1.-dark)*smoothstep(.02,.3,v.y)*(1.-night*.9)); }
        if(v.y>.008){ vec2 p=v.xz/(v.y+.085)*.62+drift; float a=dens(p); if(a>.003){ vec2 sd=sun.xz/(abs(sun.y)+.35)*.16; float b=dens(p+sd),b2=dens(p+sd*2.2); float th=clamp(b*.62+b2*.38,0.,1.); float li=exp(-th*2.3)*(1.-.35*a);
          vec3 amb=mix(hor,zen,.35)*.55+vec3(dot(hor,vec3(.33)))*.42; vec3 lit=amb+sunC*li*mix(1.05,.7,low)*up*(1.-dark*.92); float sil=pow(s,9.)*(1.-a)*1.3+pow(s,3.)*.12; lit+=sunC*sil*up*(1.-dark);
          float bel=fb5(p*2.6+drift); vec3 gr=vec3(dot(amb,vec3(.33)))*mix(vec3(1.02,1.05,1.1),vec3(1.),night)*(1.05-.55*dark)*(.50+.95*bel); lit=mix(lit,gr,clamp(dark*1.12,0.,1.)); lit+=vec3(.11,.07,.042)*lp*night*(.6+.6*bel); c=mix(c,lit,a*smoothstep(.008,.11,v.y)*.97); } }
        c=mix(c,mix(hor,vec3(dot(hor,vec3(.33))),.5)*(1.-.25*dark),haze*exp(-y*mix(5.,.9,haze)));
        c+=fl*vec3(.62,.7,1.)*(.25+cloud*.9*(.5+vn(v.xz*3.)));
        if(env<.5) c+=sunC*smoothstep(.99989,.99995,dot(v,sun))*34.*(1.-dark)*(1.-haze)*(1.-dens(v.xz/(v.y+.085)*.62+drift)*.98)*step(-.02,v.y);
        if(env>.5){ c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.03,1.,.96),.55); }
        if(v.y<0.) c=mix(c,mix(hor*.5,mix((hor*.17+sunC*.17*max(0.,sun.y+.05)*(1.-dark))*vec3(1.06,.97,.85),(hor*.62+sunC*.42*max(0.,sun.y+.05)*(1.-dark)),snowG),env),smoothstep(0.,-.06,v.y)); gl_FragColor=vec4(max(c,0.),1.); }`
    })
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -1000; scene.add(this.dome)
    const e = this.dome.clone(); const em = mat.clone(); em.uniforms = { ...this.uni, env: { value: 1 } }; em.depthTest = false; e.material = em; e.scale.setScalar(50); em.vertexShader = 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'; this.envScene.add(e)
    scene.fog = this.fog; scene.add(this.hemi)
  }
  setWeather(w: Weather, instant = false) { if (!WEATHER[w]) w = 'heiter'; this.weather = w; if (instant) { this.cur = { ...WEATHER[w] }; this.cover = coverAt(this.day, w); this.last.t = -99 } }
  /** Licht und Pflanzen sofort neu berechnen, etwa nach einem Wechsel der Jahreszeit */
  refresh() { this.last.t = -99 }
  update(dt: number, t: number, cam: THREE.Camera, vel: THREE.Vector3) {
    // Wetter zieht auf: Wolken zuerst, Niederschlag folgt der geschlossenen Decke
    const T = WEATHER[this.weather], c = this.cur, go = (k: keyof WP, r: number, to = T[k]) => { const d = to - c[k], m = dt * r; c[k] += Math.abs(d) < m ? d : Math.sign(d) * m }
    go('cloud', 1 / 55); go('dark', 1 / 60); go('wind', 1 / 28); go('bolt', 1 / 20); c.fog += (T.fog - c.fog) * (1 - Math.exp(-dt / 26)); const shut = sm(c.cloud, .82, .97); go('rain', 1 / 38, T.rain * shut); go('snow', 1 / 45, T.snow * shut)
    this.temp = temperature(this.day, this.hour, c)
    // Sonnenstand nach Breite und Länge des Ortes, wahre Ortszeit ~ MESZ - 1 h
    const lat = WELT.lat * Math.PI / 180, dec = -23.44 * Math.PI / 180 * Math.cos(2 * Math.PI * (this.day + 10) / 365), mesz = this.day > 88 && this.day < 298 ? 13 : 12, H = (this.hour - mesz - (DAHEIM ? 0 : WELT.zone - (mesz > 12 && WELT.zone ? 1 : 0) - (WELT.lon - 16.37) / 15)) * 15 * Math.PI / 180
    const sy = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)), q = Math.sqrt(1 - sy * sy)
    this.sunDir.set(-Math.sin(az) * q, sy, Math.cos(az) * q); weatherStep(this.cover, c, this.temp, Math.max(0, sy) * (1 - c.cloud * .8), dt)
    let i = 0; while (i < KEY.length - 2 && sy > KEY[i + 1][0]) i++
    const a = KEY[i], b = KEY[i + 1], f = Math.min(1, Math.max(0, (sy - a[0]) / (b[0] - a[0]))), d = c.dark
    this.zen.lerpColors(a[1], b[1], f); this.hor.lerpColors(a[2], b[2], f); this.sunColor.lerpColors(a[3], b[3], f); this.sunI = (a[4] + (b[4] - a[4]) * f) * (1 - d * .965) * (1 - c.cloud * .1) * (1 - Math.min(.9, c.fog * 90)); const amb = a[5] + (b[5] - a[5]) * f
    // Einzelne Wolken ziehen vor der Sonne vorbei
    const cs = c.cloud > .2 && c.cloud < .9 ? .5 + .5 * Math.sin(t * .045 * (1 + c.wind * 2)) * Math.sin(t * .021 + 1.7) : 0; this.sunI *= 1 - .55 * cs * sm(c.cloud, .2, .7)
    this.night = Math.max(1 - sm(sy, -.13, .07), d * .14); const nightT = 1 - sm(sy, -.13, .02)
    if (sy > -.05) this.lightDir.copy(this.sunDir); else { this.lightDir.set(.45, .75, .48).normalize(); this.sunI = .16 * (1 - d) } this.uni.moon.value.set(.45, .75, .48).normalize()
    this.lightDir.y = Math.max(this.lightDir.y, .09); this.lightDir.normalize()
    // Wind dreht langsam und bläst in Böen
    this.windA += dt * .012 * Math.sin(t * .013) * (1 + c.wind); this.gust = Math.max(0, .5 + .5 * Math.sin(t * .37) * Math.sin(t * .113 + 2) + .25 * Math.sin(t * 1.3)); const w = c.wind * (.62 + .5 * this.gust), wx = Math.cos(this.windA), wz = Math.sin(this.windA); U.uWind.value.set(wx, wz, w, U.uWind.value.w + dt * (.5 + w * 2.6)); this.uni.drift.value.x += wx * dt * (.0016 + c.wind * .007); this.uni.drift.value.y += wz * dt * (.0016 + c.wind * .007)
    const F = flora(this.day); U.uNight.value = this.night; U.uWet.value = this.cover.wet; U.uPud.value = this.cover.pud; U.uSnow.value = this.cover.snow; U.uRain.value = c.rain; U.uTime.value = t; U.uHour.value = this.hour; U.uSunDir.value.copy(this.sunDir); U.uFrost.value = sm(-this.temp, 0, 5) * (1 - c.rain); U.uFlora.value.set(F.leaf, F.autumn, F.bloom, F.fresh); U.uDry.value = F.dry
    this.uni.cloud.value = c.cloud; this.uni.dark.value = d; this.uni.haze.value = Math.min(1, c.fog * 170); this.uni.snowG.value = this.cover.snow; this.uni.lp.value = nightT
    // Gewitter: Blitze flackern, der Donner folgt mit der Entfernung
    this.lightning = Math.max(0, this.lightning - dt * 5); for (let k = this.flash.length - 1; k >= 0; k--) if ((this.flash[k] -= dt) <= 0) { this.lightning = Math.max(this.lightning, .5 + Math.random() * .5); this.flash.splice(k, 1) }
    if (c.bolt > .5 && c.rain > .4 && dt > 0 && Math.random() < dt * .11) { const D = 300 + Math.random() ** 1.4 * 3200, v = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); this.lightning = 1; this.flash.push(.09, .17 + Math.random() * .1); if (Math.random() < .3) this.flash.push(.4); if (D < 2600) this.precip.strike(cam.position, Math.atan2(v.x, v.z) + (Math.random() - .5) * 2.4, D); this.onThunder(D) }
    const fl = this.lightning; this.uni.fl.value = fl * .55
    this.fog.density = c.fog; this.fog.color.copy(this.hor).lerp(this.zen, .22); const g = (this.fog.color.r + this.fog.color.g + this.fog.color.b) / 3; this.fog.color.lerp(this.g.setRGB(g, g * 1.01, g * 1.05), Math.max(d, .15)).multiplyScalar(.93 - .22 * d); this.fog.color.addScalar(nightT * .012 * (1 + c.fog * 220) + fl * .3)
    U.uFS.value.copy(this.sunColor).multiplyScalar((1 - d) * .5 * sm(sy, -.05, .06) * (1 - nightT)); U.uFD.value.copy(this.sunDir); U.uFH.value.set(c.fog > .004 ? 110 : c.fog > .0006 ? 260 : 900, 165)
    U.uSunC.value.copy(this.sunColor).multiplyScalar(this.sunI * .2); U.uAmb.value.copy(this.fog.color).lerp(this.sunColor, .25 * (1 - d)).multiplyScalar(.95).addScalar(.03 + fl * .4)
    const bn = Math.max(0, this.sunI) * .17 * (sy > -.05 ? 1 : 0); this.hemi.intensity = .12 * amb + bn + fl * 2.6; this.hemi.color.copy(this.zen).lerp(this.hor, .7).lerp(this.g.copy(this.sunColor), bn / (bn + .12 * amb + .01) * .75); this.hemi.groundColor.setHex(0x7c6c58).lerp(this.g.setHex(0xc8ccd4), this.cover.snow * .8)
    this.precip.group.visible = true; this.precip.update(dt, cam.position, vel, c.rain, c.snow, F.fall * (.12 + .55 * c.wind) * this.trees, F.bloom * (.1 + .4 * c.wind) * this.trees, this.groundY, innerHeight * devicePixelRatio)
    // Umgebungslicht nur bei merklicher Änderung neu berechnen
    if ((Math.abs(this.hour - this.last.h) > .07 || Math.abs(c.cloud + d - this.last.c) > .05 || Math.abs(this.cover.snow - this.last.s) > .12) && t - this.last.t > 1.5 || this.last.t < -50) {
      this.last = { h: this.hour, c: c.cloud + d, t, s: this.cover.snow }; const o = this.rt, f0 = this.uni.fl.value; this.uni.fl.value = 0; this.rt = this.pm.fromScene(this.envScene, 0, .1, 100); this.uni.fl.value = f0; this.scene.environment = this.rt.texture; o?.dispose()
    }
    this.scene.environmentIntensity = this.envK
  }
}
