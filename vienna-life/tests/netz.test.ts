import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { gzipSync } from 'node:zlib'
import { alsJson, hole, netz, packe } from '../src/core/netz'
const A = (b: BodyInit | null, i?: ResponseInit) => new Response(b, i); let n = 0
const server = (...f: (() => Response | Promise<Response>)[]) => { n = 0; vi.stubGlobal('fetch', async () => { const g = f[Math.min(n++, f.length - 1)]; return g() }) }
const weg = () => { throw new TypeError('Failed to fetch') }
beforeEach(() => { netz.pause = 1; netz.warten = undefined }); afterEach(() => vi.unstubAllGlobals())
test('ein Aussetzer bricht das Laden nicht ab', async () => { server(weg, () => A('busy', { status: 503 }), () => A('zu viel', { status: 429 }), () => A('{"a":1}')); expect(await hole('x', alsJson)).toEqual({ a: 1 }); expect(n).toBe(4) })
test('beschädigte Antworten werden neu geholt', async () => { server(() => A('<!doctype html>', { headers: { 'content-type': 'text/html' } }), () => A('{"a":'), () => A('{"a":2}')); expect(await hole('x', alsJson)).toEqual({ a: 2 }); expect(n).toBe(3) })
test('fehlende Dateien melden sich mit Namen', async () => { server(() => A('', { status: 404 })); await expect(hole('u', alsJson, 'world/x.json')).rejects.toThrow('world/x.json: Fehler 404'); expect(n).toBe(3) })
test('ohne Verbindung wird gefragt und danach weitergeladen', async () => { let da = false, g = ''; vi.stubGlobal('fetch', async () => { if (!da) weg(); return A('5') }); netz.warten = async s => { g = s; da = true }; expect(await hole('u', alsJson, 'd')).toBe(5); expect(g).toBe('d: keine Verbindung') })
test('höchstens vier Anfragen zugleich, auch nach Fehlern', async () => { let l = 0, m = 0, k = 0; vi.stubGlobal('fetch', async () => { l++; m = Math.max(m, l); await new Promise(r => setTimeout(r, 3)); l--; if (k++ % 3 === 0) weg(); return A('1') }); expect((await Promise.all(Array.from({ length: 30 }, () => hole('u', alsJson)))).length).toBe(30); expect(m).toBe(4) })
test('Auspacken mit und ohne DecompressionStream', async () => { const z = gzipSync('Wien'), b = () => new Uint8Array(z).slice().buffer, t = (x: ArrayBuffer) => new TextDecoder().decode(x); expect(t(await packe(b()))).toBe('Wien'); vi.stubGlobal('DecompressionStream', undefined); expect(t(await packe(b()))).toBe('Wien'); expect(t(await packe(new TextEncoder().encode('roh').buffer as ArrayBuffer))).toBe('roh') })
