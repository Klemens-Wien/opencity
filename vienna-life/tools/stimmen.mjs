// Sammelt alle fest geschriebenen Sprechsätze: node tools/stimmen.mjs > saetze.json  →  [[Kennung, Stimme f|m|a, Satz], …]
import { parseAst } from 'rolldown/parseAst'; import fs from 'node:fs'; import path from 'node:path'; import { saetze, lage, stumm, kennung } from '../src/game/satz.ts'; import * as R from '../src/game/radiotexte.ts'
const out = new Map(); let ansage = false; const rein = (g, t) => { for (const s of saetze(t)) if (/[a-zäöüß]{2}/.test(s) && !/^[a-zäöü]\S*$/.test(s) && !/[{}<>=|]/.test(s)) for (const k of g) out.set(k + kennung(s), [ansage && k === 'f' ? 'a' : k, s]) }
// Vorlagen: nur ganze Sätze zwischen den Platzhaltern
const vorlage = (g, n) => { const t = n.quasis.map(q => q.value.cooked).join('\u0001'); for (const s of saetze(t)) if (!s.includes('\u0001') && s.length > 5) rein(g, s) }
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.ts') ? [path.join(d, e.name)] : [])
const GANZ = ['liebe', 'dating', 'ausfahrt', 'ansprache', 'stadtleben', 'personal', 'police', 'partner', 'partnertext', 'geschaeft'], satzig = s => s.length > 7 && /[.!?…]$/.test(s) && /^[A-ZÄÖÜ„]/.test(s)
for (const f of walk('src')) {
  const code = fs.readFileSync(f, 'utf8'), src = parseAst(code, { lang: 'ts' }), consts = new Map(), text = n => code.slice(n.start, n.end)
  const lit = (n, o) => { if (!n) return; switch (n.type) { case 'Literal': if (typeof n.value === 'string') o.push(n); return; case 'TemplateLiteral': o.push(n); return; case 'ConditionalExpression': lit(n.consequent, o); lit(n.alternate, o); return; case 'MemberExpression': lit(n.object, o); return; case 'CallExpression': n.arguments.forEach(a => lit(a, o)); return; case 'ArrayExpression': n.elements.forEach(a => lit(a, o)); return; case 'ObjectExpression': n.properties.forEach(a => lit(a.value, o)); return; case 'LogicalExpression': case 'BinaryExpression': lit(n.left, o); lit(n.right, o); return; case 'ParenthesizedExpression': case 'TSAsExpression': case 'TSNonNullExpression': lit(n.expression, o); return; case 'Identifier': if (consts.has(n.name)) { const c = consts.get(n.name); consts.delete(n.name); lit(c, o); consts.set(n.name, c) } } }
  const geh = (n, f) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(q => geh(q, f)); return } if (n.type) f(n); for (const k in n) if (k !== 'start' && k !== 'end') geh(n[k], f) }
  geh(src, n => { if (n.type === 'VariableDeclarator' && n.init && n.id.type === 'Identifier') consts.set(n.id.name, n.init) })
  geh(src, n => { if (n.type !== 'CallExpression') return; const nm = text(n.callee).split('.').pop(); if (nm !== 'say' && nm !== 'bubble' || !n.arguments[1]) return; const w = [], t = []; lit(n.arguments[0], w); lit(n.arguments[1], t); const N = w.filter(q => q.type === 'Literal').map(q => q.value), g = N.length && N.length === w.length ? [...new Set(N.filter(q => !stumm(q)).map(lage))] : ['f', 'm']; for (const q of t) if (q.type === 'Literal') { if (q.value.length > 5) rein(g, q.value) } else vorlage(g, q) })
  if (GANZ.includes(path.basename(f, '.ts'))) geh(src, n => { if (n.type === 'Literal' && typeof n.value === 'string' && satzig(n.value)) rein(['f', 'm'], n.value.replace(/^Hallo \{n\}\.|^Heeey \{n\}!/, '')); else if (n.type === 'TemplateLiteral') vorlage(['f', 'm'], n) })
}
// Radio
for (const s of Object.values(R.SENDER)) { rein([s.g], s.motto + '.'); for (const t of s.T) rein([s.g], t[2]); for (const t of s.plausch) rein([s.g], t); for (const [, t] of R.GRUSS) rein([s.g], t) }
for (const L of Object.values(R.WETTER)) for (const t of L) rein(['f'], t); for (const t of [...R.VERKEHR, ...R.NACH, ...R.NACHRICHT.map(q => q[1])]) rein(['f'], t); for (const t of R.WERBUNG) rein(['m'], t)
// U-Bahn: ruhigere Ansagestimme
ansage = true
const U = JSON.parse(fs.readFileSync('public/world/ubahn.json', 'utf8')), L = Object.keys(U), wo = new Map(); for (const l of L) for (const s of U[l].st) wo.set(s.n, [...(wo.get(s.n) ?? []), l]); rein(['f'], 'Nächste Station: Endstation dieser Strecke im Spiel.'); for (const [n, ls] of wo) { rein(['f'], `${n}.`); for (const l of ls) { const x = ls.filter(q => q !== l); if (x.length) rein(['f'], `Umsteigen zu ${x.join(' und ')}.`) } }
process.stdout.write(JSON.stringify([...out.entries()].map(([k, [g, s]]) => [k, g, s])))
