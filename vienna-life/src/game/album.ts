import type { State } from './state'
/** Fotoalbum am Handy: Bilder liegen getrennt vom Spielstand, damit Speichern schnell bleibt */
export interface Foto { u: string; t: string; d: number; h: number }
const K = 'vl_album', MAX = 36
let L: Foto[] | null = null
export const album = (): Foto[] => { if (!L) try { L = JSON.parse(localStorage.getItem(K) ?? '[]') as Foto[] } catch { L = [] } return L }
const sichern = () => { const A = album(); while (A.length > MAX) A.pop(); for (let i = 0; i < 6; i++) try { localStorage.setItem(K, JSON.stringify(A)); return } catch { A.splice(Math.max(4, Math.floor(A.length * .7))) } }
export function albumNeu(u: string, t: string, s: State, h = s.hour) { album().unshift({ u, t, d: s.day, h }); sichern() }
export function albumWeg(i: number) { album().splice(i, 1); sichern() }
