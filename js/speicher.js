// Lernstand und eigene Wörter, nur in diesem Browser (IndexedDB).
import { tagNr } from './lernen.js';

const NAME = 'horangi-karten';
let db;
const oeffnen = () => (db ??= new Promise((ja, nein) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ja(r.result);
  r.onerror = () => { db = null; nein(r.error); };
}));
const kv = async (art, f) => {
  const d = await oeffnen();
  return new Promise((ja, nein) => {
    const t = d.transaction('kv', art), r = f(t.objectStore('kv'));
    t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nein(t.error);
  });
};

export const VORGABE = {
  neu: 10, aus: [], laut: true, vorlesen: false, autoMikro: false, toene: true, langsam: false, stimme: 'auto',
};
export const leer = () => ({ v: 1, app: 'horangi', rev: 0, stand: {}, lesen: {}, hoeren: {}, tage: {}, eigene: [], check: { z: 0, nein: [] }, wahl: { ...VORGABE } });

export let S = leer();
export async function laden() {
  const x = await kv('readonly', (s) => s.get('stand'));
  if (x) S = pruefen(x);
  return S;
}
let kette = Promise.resolve();
/** Schreibt den ganzen Stand, eins nach dem anderen. */
export function sichern() {
  S.rev++;
  const kopie = structuredClone(S);
  kette = kette.catch(() => {}).then(() => kv('readwrite', (s) => s.put(kopie, 'stand')));
  return kette;
}
/** Übernimmt einen neueren Stand, etwa aus einem zweiten offenen Fenster. */
export async function auffrischen() {
  const x = await kv('readonly', (s) => s.get('stand'));
  if (x && x.rev > S.rev) { S = pruefen(x); return true; }
  return false;
}
export function ersetzen(x) { const rev = S.rev; S = pruefen(x); S.rev = rev; return sichern(); }

export function heuteTag() {
  const t = tagNr();
  return (S.tage[t] ??= { n: 0, r: 0, f: 0 });
}

const zahl = (x, d = 0) => (Number.isFinite(x) ? Math.max(0, Math.floor(x)) : d);
const text = (x, n = 80) => String(x ?? '').slice(0, n);
const BILD = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;

/** Macht aus gelesenen Daten einen gültigen Stand; Unbekanntes fällt weg. Wirft, wenn es keine Sicherung ist. */
export function pruefen(x) {
  if (!x || typeof x !== 'object' || x.v !== 1 || typeof x.stand !== 'object') throw new Error('Das ist keine Sicherung dieser App.');
  const s = leer();
  s.rev = zahl(x.rev);
  for (const feld of ['stand', 'lesen', 'hoeren']) for (const [id, e] of Object.entries(x[feld] ?? {})) {
    if (!e || typeof e !== 'object') continue;
    const n = { s: Math.min(6, zahl(e.s)), d: zahl(e.d), r: zahl(e.r), f: zahl(e.f), z: zahl(e.z) };
    if (e.x) n.x = zahl(e.x); if (e.g) n.g = zahl(e.g); if (e.p) n.p = 1;
    s[feld][text(id, 160)] = n;
  }
  for (const [t, d] of Object.entries(x.tage ?? {})) {
    if (/^\d+$/.test(t) && d) s.tage[t] = { n: zahl(d.n), r: zahl(d.r), f: zahl(d.f), ...(Array.isArray(d.e) ? { e: d.e.map((i) => text(i, 160)) } : {}), ...(d.m ? { m: zahl(d.m) } : {}) };
  }
  for (const w of Array.isArray(x.eigene) ? x.eigene : []) {
    if (!w?.id || !w.ko || !w.de) continue;
    s.eigene.push({ id: text(w.id, 160), t: 'eigene', eigen: 1, de: text(w.de, 120), ko: text(w.ko, 60), ...(w.g ? { g: text(w.g, 60) } : {}), ...(w.s ? { s: text(w.s, 60) } : {}), ...(Array.isArray(w.a) ? { a: w.a.slice(0, 12).map((x) => text(x, 40)) } : {}),
      ...(w.p ? { p: text(w.p, 60).replace(/[^a-z0-9-]/g, '') } : {}), ...(BILD.test(w.bild ?? '') ? { bild: w.bild } : {}) });
  }
  if (x.app !== 'horangi') throw new Error('Diese Sicherung gehört zu einer anderen App.');
  s.check = { z: Math.min(3, zahl(x.check?.z)), nein: Array.isArray(x.check?.nein) ? x.check.nein.slice(-4000).map((i) => text(i, 160)) : [] };
  const w = x.wahl ?? {};
  for (const k of Object.keys(VORGABE)) if (typeof w[k] === typeof VORGABE[k]) s.wahl[k] = w[k];
  s.wahl.neu = Math.min(30, zahl(s.wahl.neu, 10));
  s.wahl.aus = Array.isArray(s.wahl.aus) ? s.wahl.aus.map((t) => text(t, 20)) : [];
  if (!['auto', 'handy', 'eingebaut'].includes(s.wahl.stimme)) s.wahl.stimme = 'auto';
  return s;
}
