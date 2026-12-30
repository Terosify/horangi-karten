// Vergleicht Gesprochenes oder Getipptes mit dem gesuchten Wort. Alles rechnet auf dem Gerät.
import { abstand, aussprache, laute } from './laut.js';

const merk = new Map();
/** Lautfolge zu einer Schreibung. */
const klangVon = (s) => { let k = merk.get(s); if (!k) { k = laute(aussprache(s)); if (merk.size < 9000) merk.set(s, k); } return k; };

export const hatKoreanisch = (s) => /[가-힣ㄱ-ㆎ]/.test(s ?? '');
export const nurKoreanisch = (s) => /^[가-힣][가-힣\s/·.,!?~-]*$/.test(s ?? '');

// Satzzeichen, Leerzeichen und Klammern spielen keine Rolle.
export const glatt = (s) => (s || '').normalize('NFC').toLowerCase().replace(/\[[^\]]*\]/g, '').replace(/[^\p{L}\p{N}]/gu, '');

/** Alles, was als Antwort zählt: Alltagsform, Grundform, förmliche Form und weitere Schreibungen. */
const teile = (s) => (s.includes('/') ? [s, s.replaceAll('/', ''), ...s.split('/')] : [s]);
export const alleFormen = (w) => (w._a ??= [...new Set([w.ko, w.g, ...(w.a ?? [])].filter(Boolean).flatMap(teile))]);
const formen = (w) => (w._f ??= new Set(alleFormen(w).map(glatt)));
/** Fürs Lesen zählt nur, was auf der Karte steht. */
export const nurLesen = (w) => ({ id: w.id, ko: w.ko, s: w.s, de: w.de });

const sprechbar = (w) => alleFormen(w).filter((f) => !f.includes('/')).slice(0, 7);
const klaenge = (w) => (w._k ??= [...sprechbar(w).map(klangVon), ...(w.s ? [laute(w.s)] : [])]);
const gleich = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Ganze Sätze brauchen beim Sprechen mehr Luft und beim Prüfen etwas Nachsicht. */
const istSatz = (w) => /\s/.test(w.ko) && !w.ko.includes('/') && glatt(w.ko).length > 5;
/** Womit die Erkennung vergleichen soll: die gültigen Formen und die Wörter, die am ähnlichsten klingen. */
export function vergleich(w, alle, anzahl = 20) {
  const ziel = sprechbar(w), z = klaenge(w), l = [], da = new Set(ziel.map(glatt));
  for (const x of alle) {
    if (x === w || x.id === w.id) continue;
    for (const f of [x.ko, x.g]) {
      if (!f || f.includes('/') || da.has(glatt(f))) continue;
      da.add(glatt(f)); const k = klangVon(f); let n = 9;
      for (const y of z) { if (gleich(k, y)) { n = -1; break; } n = Math.min(n, abstand(k, y)); }
      if (n >= 0) l.push([n, f]);                                         // klingt gleich: Das kann niemand unterscheiden
    }
  }
  l.sort((a, b) => a[0] - b[0]);
  return { ziel, gegner: l.slice(0, anzahl).map((x) => x[1]), satz: istSatz(w) };
}

/** „네. 네. 네.“ zählt wie „네“, „어 사과요“ wie „사과“. */
function varianten(text) {
  const w = text.normalize('NFC').split(/[\s.,!?…]+/).filter(Boolean), aus = new Set([glatt(text)]);
  if (w.length > 1 && w.every((x) => x === w[0])) aus.add(glatt(w[0]));
  const h = w.length > 1 && w.length % 2 === 0 ? w.slice(0, w.length / 2).join('') : ''; if (h && h === w.slice(w.length / 2).join('')) aus.add(glatt(h));
  const ohne = w.filter((x) => !/^(어|음|그|저)$/.test(x)); if (ohne.length && ohne.length < w.length) aus.add(glatt(ohne.join('')));
  for (const v of [...aus]) { const k = v.replace(/(이에요|예요|입니다|이요|요)$/, ''); if (k && k !== v) aus.add(k); }
  return aus;
}

/**
 * Gesprochenes prüfen. `r` = {text, frei, ziel[], gegner[]} aus der Erkennung, `v` = der Vergleich von oben.
 * `vor` sind die Werte eines ersten, unklaren Versuchs; sie zählen mit.
 * Antwort: ok, leer oder unklar; `text` ist, was die Erkennung verstanden hat.
 */
export function pruefeSprache(r, w, v, vor) {
  if (!r || r.leer) return { leer: true };
  const f = formen(w), z = klaenge(w), vs = [...varianten(r.text)].filter(Boolean);
  if (vs.some((x) => f.has(x) || (hatKoreanisch(x) && z.some((y) => gleich(klangVon(x), y))))) return { ok: true, genau: true };
  const plus = (a, b) => (b ? a.map((x, i) => x + b[i]) : a), ziel = Math.max(...plus(r.ziel, vor?.ziel)), alle = plus(r.gegner, vor?.gegner), gegner = Math.max(-1e9, ...alle), frei = r.frei + (vor?.frei ?? 0);
  const n = vor ? 1.4 : 1, d = ziel - gegner, tief = ziel - frei;
  const nah = Math.min(1, ...vs.filter(hatKoreanisch).flatMap((x) => z.map((y) => abstand(klangVon(x), y))));
  const text = d < 0 && gegner > frei - 4 ? v.gegner[alle.indexOf(gegner)] : r.text;
  const mehr = { d, tief, nah, text };
  if ((d >= -2 * n && tief > -12 * n) || (nah <= 0.2 && d >= -3 * n) || (v.satz && nah <= 0.3 && d >= -5 * n)) return { ok: true, ...mehr };
  if (!vor && ((d >= -5 && tief > -16) || nah <= 0.34)) return { ok: false, unklar: true, vor: { ziel: r.ziel, gegner: r.gegner, frei: r.frei }, ...mehr };
  return { ok: false, ...mehr };
}

/** Getipptes prüfen. Leerzeichen und Satzzeichen sind egal. */
export function pruefeText(text, w) {
  return { ok: formen(w).has(glatt(text)) };
}

const schlicht = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  .replace(/^(der|die|das|ein|eine|einen|sich|zu|ich|es|ist) (?=.)/, '');
const umschrift = (s) => schlicht(s.replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue'));
/** Getippte deutsche Bedeutung: Eine der angegebenen reicht. Kleine Tippfehler bei langen Wörtern sind erlaubt. */
export function pruefeDeutsch(text, w) {
  const alle = w.de.replace(/\([^)]*\)/g, ' ').split(/[,;/]|(?<= )oder(?= )/).concat(w.de.replace(/[()]/g, ''), w.de.match(/\(([^)]*)\)/)?.[1]?.split(/[,;]/) ?? []).filter((x) => x && x.trim());
  const passt = (t) => { const e = [schlicht(t), umschrift(t)].filter(Boolean); return [w.de, ...alle].some((x) => [schlicht(x), umschrift(x)].some((y) => y && e.some((z) => z === y || (y.length > 5 && tippabstand(z, y) <= (y.length > 9 ? 2 : 1))))); };
  const teile = text.split(/[,;/]/).filter((x) => x.trim());
  return { ok: passt(text) || (teile.length > 1 && teile.every(passt)) };
}
function tippabstand(a, b) {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q.push(Math.min(p[j - 1] + (a[i - 1] !== b[j - 1]), p[j] + 1, q[j - 1] + 1)); p = q; }
  return p[b.length];
}
