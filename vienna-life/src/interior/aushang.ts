/** Was Kurstafeln und Bürowände anzeigen. Wird vom Spiel gefüllt. */
export interface Aushang { n: string; t: number; prod: number; k: number; /** eigene Zeilen für den Wandschirm: Bezeichnung, Anteil, Text */ L?: [string, number, string][] }
export const AUSHANG: { kurse: () => { n: string; p: number; h: number }[]; team: () => Aushang | null; /** Firma, die ein Büro gemietet hat */ sitz: (id: string) => Aushang | null } = { kurse: () => [], team: () => null, sitz: () => null }
