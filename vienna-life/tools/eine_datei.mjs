// Packt eine fertige Fassung in eine einzige HTML-Datei zum Doppelklicken: läuft ohne Internet, Server und Installation.
// Aufruf: node tools/eine_datei.mjs <dist-Ordner> <Ziel.html> [MB je Teil]. Mit MB-Angabe liegen die Daten in Teil1.dat, Teil2.dat … daneben.
import fs from 'node:fs'; import path from 'node:path'
const [D, Z, MB] = process.argv.slice(2), lies = f => fs.readFileSync(path.join(D, f)), A = fs.readdirSync(path.join(D, 'assets')), nur = r => { const q = A.filter(f => r.test(f)); if (q.length !== 1) throw new Error('Erwarte genau eine Datei: ' + r); return q[0] }
const wn = nur(/^chunk\.worker.*\.js$/), text = f => { const s = lies('assets/' + f).toString(); if (/<\/script/i.test(s)) throw new Error('</script in ' + f); return s.replaceAll('<!--', '\\x3C!--') }
const css = lies('assets/' + nur(/\.css$/)).toString().replace(/url\(\.\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${lies('assets/' + f).toString('base64')})`)
let js = text(nur(/^index-.*\.js$/)); const neu = js.replace(/new URL\(`chunk\.worker-[^`]+`,import\.meta\.url\)\.href/, 'self.__worker()'); if (neu === js) throw new Error('Worker-Stelle nicht gefunden'); js = neu
// Bei Dateien vom Datenträger verweigern Browser Hintergrundprogramme vom Typ „module“, daher startet es als gewöhnliches Skript.
// Im Hintergrundprogramm: Dateien beim Fenster bestellen
const wvor = `{const w=new Map();let n=0;self.addEventListener('message',e=>{const d=e.data;if(d&&d.__d){e.stopImmediatePropagation();const f=w.get(d.__d);w.delete(d.__d);f(d.b?new Response(d.b):new Response('',{status:404}))}});self.fetch=u=>new Promise(r=>{w.set(++n,r);self.postMessage({__f:n,u:String(u)})})}\n`
const vor = `{const T=new Map();window.V=(n,s)=>{const b=new Uint8Array(s.length);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);T.set(n,b)};const hol=u=>{const m=/([\\w-]+\\/[^/?#]+)(?:[?#].*)?$/.exec(decodeURI(String(u)));if(m&&T.has(m[1]))return T.get(m[1]).slice().buffer;const e=m&&document.getElementById('d:'+m[1]);if(!e)return null;const s=e.textContent;if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s).buffer;const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return b.buffer};
window.fetch=async u=>{const b=hol(u);return b?new Response(b):new Response('',{status:404})};
self.__worker=()=>URL.createObjectURL(new Blob([document.getElementById('worker').textContent],{type:'text/javascript'}));
const W=window.Worker;window.Worker=class extends W{constructor(a){super(a);this.addEventListener('message',e=>{const d=e.data;if(d&&d.__f){e.stopImmediatePropagation();const b=hol(d.u);this.postMessage({__d:d.__f,b},b?[b]:[])}})}}}`
const o = fs.openSync(Z, 'w'), w = s => fs.writeSync(o, s)
w(`<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><title>Vienna Life</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${css}</style></head><body><div id="app"></div><p id="auf" style="position:fixed;inset:0;margin:0;display:grid;place-content:center;background:#2a0a12;color:#f4e6c8;font:20px system-ui,sans-serif">Vienna Life wird geöffnet …</p>\n<script>${vor}</script>\n<script type="text/plain" id="worker">${wvor}${text(wn)}</script>\n`)
const L = fs.readdirSync(D).filter(d => d !== 'assets' && fs.statSync(path.join(D, d)).isDirectory()).flatMap(d => fs.readdirSync(path.join(D, d)).map(f => d + '/' + f)); let teile = 0
if (!MB) for (const f of L) w(`<script type="text/plain" id="d:${f}">${lies(f).toString('base64')}</script>\n`)
else {
  // Rohe Bytes als Zeichenkette (x-user-defined): fast ohne Aufschlag, anders als Base64
  const roh = b => { const o = Buffer.allocUnsafe(b.length * 2); let n = 0; for (const c of b) { if (c === 10 || c === 13 || c === 34 || c === 92) { o[n++] = 92; o[n++] = c === 10 ? 110 : c === 13 ? 114 : c } else o[n++] = c } return o.subarray(0, n) }
  let P = [], g = 0; const aus = () => { if (!P.length) return; fs.writeFileSync(path.join(path.dirname(Z), `Teil${++teile}.dat`), Buffer.concat([...P, Buffer.from(`F(${teile});`)])); P = []; g = 0 }
  for (const f of L) { const b = roh(lies(f)); if (g + b.length > MB * 1e6) aus(); P.push(Buffer.from(`V("${f}","`), b, Buffer.from('");\n')); g += b.length + 80 } aus()
  w(`<script>{const da=new Set,p=document.getElementById('auf');window.F=i=>{da.add(i);p.textContent='Vienna Life wird geöffnet … '+Math.round(da.size/${teile}*100)+' %'};window.fehlt=()=>{const f=[];for(let i=1;i<=${teile};i++)if(!da.has(i))f.push('Teil'+i+'.dat');return f}}</script>\n`)
  for (let i = 1; i <= teile; i++) w(`<script src="Teil${i}.dat" charset="x-user-defined"></script>\n`)
}
w(`<script type="module">{const f=window.fehlt?.()??[],p=document.getElementById('auf');if(f.length){p.style.padding='24px';p.textContent=f.length===${teile}?'Bitte zuerst die ZIP-Datei entpacken: Rechtsklick auf die ZIP-Datei, „Alle extrahieren“, dann im neuen Ordner Vienna-Life.html öffnen. Alle Dateien müssen im selben Ordner bleiben.':'Es fehlt noch: '+f.join(', ')+'. Lege alle Dateien in denselben Ordner wie diese Seite, genau mit diesen Namen, und lade neu.';throw new Error('Teile fehlen')}p.remove()}\n${js}</script></body></html>`); fs.closeSync(o); console.log(L.length, 'Dateien,', (fs.statSync(Z).size / 1e6).toFixed(1), 'MB,', teile, 'Teile')
