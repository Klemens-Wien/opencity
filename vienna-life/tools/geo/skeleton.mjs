// Eingabe: je Zeile ein Polygon [[ring],...] -> Ausgabe: je Zeile Skelettflächen [[x,y,t]...] oder null
import fs from 'node:fs'
import { createRequire } from 'node:module'
const [, , inp, out, ab = '0'] = process.argv
// Bricht die Bibliothek ab (Speicher, entartetes Polygon), ist sie danach unbrauchbar: Zeile auslassen, mit Code 3 enden, der Aufrufer setzt dahinter fort.
// Die Bibliothek ist nur für Browser gebaut: Umgebung vortäuschen, solange sie lädt.
const P = globalThis.process, w = [], require = createRequire(import.meta.url)
globalThis.window = globalThis.self = globalThis; globalThis.document = { currentScript: { src: '' } }
Object.defineProperty(globalThis, 'process', { value: undefined, configurable: true, writable: true })
const { SkeletonBuilder } = require('straight-skeleton')
await SkeletonBuilder.init()
Object.defineProperty(globalThis, 'process', { value: P, configurable: true, writable: true })
for (const l of fs.readFileSync(inp, 'utf8').split('\n').filter(Boolean).slice(+ab)) {
  let r = null, aus = false
  try {
    const s = SkeletonBuilder.buildFromPolygon(JSON.parse(l))
    if (s) r = s.polygons.map(p => p.map(i => s.vertices[i].map(v => Math.round(v * 100) / 100)))
  } catch (e) { aus = e instanceof WebAssembly.RuntimeError || /abort|memory/i.test(String(e)) }
  w.push(JSON.stringify(r) + '\n')
  if (aus) { fs.appendFileSync(out, w.join('')); P.exit(3) }
}
fs.appendFileSync(out, w.join(''))
