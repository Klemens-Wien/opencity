import { besitz } from './state'
/** Wem gehört das Spiel? Die eigene private Seite trägt eine Kennzeichnung im Kopf, überall sonst hilft der Besitzercode.
 *  Im Quelltext steht nur die Prüfsumme des Codes. */
const SUMME = '002195fd3dc082472adaeb32f53317ebd4bc625f86be64d1544d47b97aed0fcf', MERK = 'vl_besitz'
export function erkenne() { let ls = false; try { ls = localStorage.getItem(MERK) === SUMME.slice(0, 16) } catch { /* Speicher gesperrt */ } besitz.on = ls || import.meta.env.VITE_BESITZ === '1' || !!document.querySelector('meta[name="vl-besitz"]') ; return besitz.on }
export async function loese(code: string): Promise<boolean> { const k = code.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (k.length < 12 || !globalThis.crypto?.subtle) return false; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vienna-life:' + k)), h = [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''); if (h !== SUMME) return false; besitz.on = true; try { localStorage.setItem(MERK, SUMME.slice(0, 16)) } catch { /* gilt dann bis zum Neuladen */ } return true }
