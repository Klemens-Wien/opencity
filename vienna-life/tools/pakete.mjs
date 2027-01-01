// Fasst die Regionsdateien einer Karte spaltenweise zusammen: node tools/pakete.mjs <Ordner der Karte>
// Paket p_<i>.bin: u32 Anzahl, je Region u32 Beginn und u32 Länge, danach die unveränderten Dateien.
import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
const D = process.argv[2], S = new Map(); for (const f of readdirSync(D)) { const m = /^r_(\d+)_(\d+)\.bin$/.exec(f); if (m) { if (!S.has(m[1])) S.set(m[1], new Map()); S.get(m[1]).set(+m[2], readFileSync(`${D}/${f}`)) } }
for (const [i, R] of S) { const n = Math.max(...R.keys()) + 1, K = Buffer.alloc(4 + n * 8); K.writeUInt32LE(n, 0); let o = K.length; const T = [K]; for (let j = 0; j < n; j++) { const b = R.get(j) ?? Buffer.alloc(0); K.writeUInt32LE(o, 4 + j * 8); K.writeUInt32LE(b.length, 8 + j * 8); o += b.length; T.push(b) } writeFileSync(`${D}/p_${i}.bin`, Buffer.concat(T)); for (const j of R.keys()) unlinkSync(`${D}/r_${i}_${j}.bin`) }
const m = JSON.parse(readFileSync(`${D}/meta.json`, 'utf8')); m.paket = true; writeFileSync(`${D}/meta.json`, JSON.stringify(m)); console.log(S.size, 'Pakete')
