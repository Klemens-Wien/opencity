// Packt eine fertige Fassung in eine einzige HTML-Datei zum Doppelklicken: läuft ohne Internet, Server und Installation.
// Aufruf: node tools/eine_datei.mjs <dist-Ordner> <Ziel.html>
import fs from 'node:fs'; import path from 'node:path'
const [D, Z] = process.argv.slice(2), lies = f => fs.readFileSync(path.join(D, f)), A = fs.readdirSync(path.join(D, 'assets')), nur = r => { const q = A.filter(f => r.test(f)); if (q.length !== 1) throw new Error('Erwarte genau eine Datei: ' + r); return q[0] }
const wn = nur(/^chunk\.worker.*\.js$/), text = f => { const s = lies('assets/' + f).toString(); if (/<\/script/i.test(s)) throw new Error('</script in ' + f); return s.replaceAll('<!--', '\\x3C!--') }
const css = lies('assets/' + nur(/\.css$/)).toString().replace(/url\(\.\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${lies('assets/' + f).toString('base64')})`)
let js = text(nur(/^index-.*\.js$/)); const neu = js.replace(/new URL\(`chunk\.worker-[^`]+`,import\.meta\.url\)\.href/, 'self.__worker()'); if (neu === js) throw new Error('Worker-Stelle nicht gefunden'); js = neu
// Bei Dateien vom Datenträger verweigern Browser Hintergrundprogramme vom Typ „module“, daher startet es als gewöhnliches Skript.
// Im Hintergrundprogramm: Dateien beim Fenster bestellen
const wvor = `{const w=new Map();let n=0;self.addEventListener('message',e=>{const d=e.data;if(d&&d.__d){e.stopImmediatePropagation();const f=w.get(d.__d);w.delete(d.__d);f(d.b?new Response(d.b):new Response('',{status:404}))}});self.fetch=u=>new Promise(r=>{w.set(++n,r);self.postMessage({__f:n,u:String(u)})})}\n`
const vor = `{const hol=u=>{const m=/([\\w-]+\\/[^/?#]+)(?:[?#].*)?$/.exec(decodeURI(String(u))),e=m&&document.getElementById('d:'+m[1]);if(!e)return null;const s=e.textContent;if(Uint8Array.fromBase64)return Uint8Array.fromBase64(s).buffer;const t=atob(s),b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return b.buffer};
window.fetch=async u=>{const b=hol(u);return b?new Response(b):new Response('',{status:404})};
self.__worker=()=>URL.createObjectURL(new Blob([document.getElementById('worker').textContent],{type:'text/javascript'}));
const W=window.Worker;window.Worker=class extends W{constructor(a){super(a);this.addEventListener('message',e=>{const d=e.data;if(d&&d.__f){e.stopImmediatePropagation();const b=hol(d.u);this.postMessage({__d:d.__f,b},b?[b]:[])}})}}}`
const o = fs.openSync(Z, 'w'), w = s => fs.writeSync(o, s)
w(`<!DOCTYPE html>\n<html lang="de"><head><meta charset="utf-8"><title>Vienna Life</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${css}</style></head><body><div id="app"></div><p id="auf" style="position:fixed;inset:0;margin:0;display:grid;place-content:center;background:#2a0a12;color:#f4e6c8;font:20px system-ui,sans-serif">Vienna Life wird geöffnet …</p>\n<script>${vor}</script>\n<script type="text/plain" id="worker">${wvor}${text(wn)}</script>\n`)
let n = 0; for (const d of fs.readdirSync(D)) { if (d === 'assets' || !fs.statSync(path.join(D, d)).isDirectory()) continue; for (const f of fs.readdirSync(path.join(D, d))) { w(`<script type="text/plain" id="d:${d}/${f}">${lies(d + '/' + f).toString('base64')}</script>\n`); n++ } }
w(`<script type="module">document.getElementById('auf').remove();\n${js}</script></body></html>`); fs.closeSync(o); console.log(n, 'Dateien,', (fs.statSync(Z).size / 1e6).toFixed(0), 'MB')
