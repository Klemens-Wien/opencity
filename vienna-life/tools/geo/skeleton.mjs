// Eingabe: je Zeile ein Polygon [[ring],...] -> Ausgabe: je Zeile Skelettflächen [[x,y,t]...] oder null
import fs from 'node:fs'
import { createRequire } from 'node:module'
const [, , inp, out] = process.argv
// Die Bibliothek ist nur für Browser gebaut: Umgebung vortäuschen, solange sie lädt.
const P = globalThis.process, w = fs.createWriteStream(out), require = createRequire(import.meta.url)
globalThis.window = globalThis.self = globalThis; globalThis.document = { currentScript: { src: '' } }
Object.defineProperty(globalThis, 'process', { value: undefined, configurable: true, writable: true })
const { SkeletonBuilder } = require('straight-skeleton')
await SkeletonBuilder.init()
Object.defineProperty(globalThis, 'process', { value: P, configurable: true, writable: true })
for (const l of fs.readFileSync(inp, 'utf8').split('\n').filter(Boolean)) {
  let r = null
  try {
    const s = SkeletonBuilder.buildFromPolygon(JSON.parse(l))
    if (s) r = s.polygons.map(p => p.map(i => s.vertices[i].map(v => Math.round(v * 100) / 100)))
  } catch {}
  w.write(JSON.stringify(r) + '\n')
}
w.end()
