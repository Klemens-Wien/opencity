/** Kooperative Abläufe für Jobs und Missionen: schreiben sich wie eine Geschichte, sind jederzeit abbrechbar. */
export class Abort extends Error { constructor() { super('abgebrochen') } }
interface Wait { test: () => any; ok: (v: any) => void; no: (e: Error) => void; flow: Flow }
export class Flow {
  dead = false; private clean: (() => void)[] = []; done = false
  constructor(private s: Scheduler, public title: string, public kind: 'job' | 'mission') {}
  /** Wartet, bis test() etwas Wahres liefert */
  until<T>(test: () => T): Promise<Exclude<T, false | null | undefined>> { if (this.dead) return Promise.reject(new Abort()); return new Promise((ok, no) => this.s.waits.push({ test, ok, no, flow: this })) }
  sleep(sec: number) { const t = this.s.t + sec; return this.until(() => this.s.t >= t) }
  onEnd(f: () => void) { this.clean.push(f) }
  finish() { if (this.done) return; this.done = true; for (const f of this.clean.reverse()) f(); this.clean = [] }
  cancel() { if (this.dead) return; this.dead = true; for (const w of this.s.waits.filter(w => w.flow === this)) w.no(new Abort()); this.s.waits = this.s.waits.filter(w => w.flow !== this); this.finish() }
}
export class Scheduler {
  waits: Wait[] = []; t = 0
  tick(dt: number) { this.t += dt; for (const w of [...this.waits]) { const v = w.test(); if (v) { this.waits.splice(this.waits.indexOf(w), 1); w.ok(v) } } }
  run(title: string, kind: 'job' | 'mission', f: (f: Flow) => Promise<void>, fail?: (e: Error) => void) { const fl = new Flow(this, title, kind); f(fl).then(() => fl.finish(), e => { fl.finish(); if (!(e instanceof Abort)) { console.error(e); fail?.(e) } }); return fl }
}
