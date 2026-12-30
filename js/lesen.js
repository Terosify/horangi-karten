// Vokabeln aus Bildern: Texterkennung und Zuordnung, alles auf dem Gerät.
import { glatt, hatKoreanisch } from './abgleich.js';
import { foermlich } from './laut.js';

const teil = (p) => new URL('../vendor/tesseract/' + p, import.meta.url).href;
let leser;
/** Text aus einem Bild (Canvas) lesen. `melden(0..1)` nennt den Fortschritt. */
export async function textAus(leinwand, melden) {
  const { createWorker } = (await import('../vendor/tesseract/tesseract.esm.min.js')).default;
  leser ??= createWorker(['kor', 'deu'], 1, {
    workerPath: teil('worker.min.js'), corePath: new URL('../vendor/tesseract', import.meta.url).href,
    langPath: new URL('../vendor/tesseract', import.meta.url).href, gzip: true,
    logger: (m) => { if (m.status === 'recognizing text') leser.melden?.(m.progress); }, errorHandler: () => {},
  }).catch((e) => { leser = null; throw e; });
  leser.melden = melden;
  const w = await leser;
  await w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '200' });
  return (await w.recognize(leinwand)).data.text;
}

/** Bringt ein Foto auf gute Größe und hebt den Kontrast an. `a` = Ausschnitt {x,y,b,h} von 0 bis 1. */
export function vorbereiten(bild, a = { x: 0, y: 0, b: 1, h: 1 }) {
  const sx = a.x * bild.width, sy = a.y * bild.height, sb = a.b * bild.width, sh = a.h * bild.height;
  const f = Math.min(2.5, 1800 / sb, 2600 / sh);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sb * f)); c.height = Math.max(1, Math.round(sh * f));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(bild, sx, sy, sb, sh, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, h = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) h[p[i] = (p[i] * 77 + p[i + 1] * 151 + p[i + 2] * 28) >> 8]++;
  const n = p.length / 4; let u = 0, o = 255;
  for (let s = 0; u < 255 && (s += h[u]) < n * 0.01; u++);
  for (let s = 0; o > 0 && (s += h[o]) < n * 0.05; o--);
  let summe = 0; for (let i = 0; i < 256; i++) summe += i * h[i];
  const dunkel = summe / n < 110, k = 255 / Math.max(30, o - u);      // heller Text auf dunklem Grund wird umgedreht
  for (let i = 0; i < p.length; i += 4) {
    let v = Math.max(0, Math.min(255, (p[i] - u) * k)); if (dunkel) v = 255 - v;
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  return c;
}

const KO = '가-힣';
const KOREANISCH = new RegExp(`[${KO}]+(?:[ ~/-]+[${KO}]+)*`, 'g');
const schlicht = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')
  .replace(/\([^)]*\)/g, ' ').trim().replace(/^(der|die|das|ein|eine|sich|zu) /, '').replace(/[^a-z ]/g, '').trim();

/** Zerlegt erkannten Text in Paare aus koreanischem und deutschem Teil. */
export function paare(text) {
  const zeilen = text.split('\n').map((z) => z.normalize('NFC').replace(/[|_=<>*•·«»\\]/g, ' ').trim()).filter(Boolean).map((z) => {
    // [한궁말] oder (가다): Aussprache fällt weg, die Grundform in Klammern bleibt als eigener Teil
    const ohne = z.replace(new RegExp(`\\[[${KO}\\s]*\\]`, 'g'), ' '), ko = (ohne.match(KOREANISCH) ?? []).map((x) => x.replace(/\s+/g, ' ').trim());
    const de = ohne.replace(KOREANISCH, ' ').replace(/[^\p{Script=Latin}\s,;/()\-!?.]/gu, ' ').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(/^[^\p{L}(]+|[^\p{L})!?]+$/gu, '').trim();
    return { ko, de: /\p{L}{2,}/u.test(de) ? de : '' };
  });
  // Stehen Wort und Übersetzung untereinander, entscheidet der Anfang der Liste, was oben steht.
  const rein = zeilen.filter((z) => !z.ko.length !== !z.de), oben = rein.length > 1 && !rein[0].ko.length && !!rein[rein.length - 1].ko.length;
  const aus = [];
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i], n = zeilen[i + 1];
    if (!z.ko.length) { if (oben && z.de && n?.ko.length && !n.de) { aus.push({ ko: n.ko, de: z.de }); i++; } continue; }
    if (z.de) { aus.push({ ...z }); continue; }
    if (!oben && n && !n.ko.length && n.de) { aus.push({ ko: z.ko, de: n.de }); i++; continue; }      // Übersetzung steht darunter
    aus.push({ ...z });
  }
  return aus;
}

const abstand = (a, b) => {
  let p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q.push(Math.min(p[j - 1] + (a[i - 1] !== b[j - 1]), p[j] + 1, q[j - 1] + 1)); p = q; }
  return p[b.length];
};
// Buchstabenweise vergleichen: 사고 und 사과 unterscheiden sich nur in einem Vokal.
const ANHANG = /^(은|는|이|가|을|를|에|의|도|만|로|와|과|랑|나|들|께|야|아|요|에서|에게|께서|한테|하고|으로|까지|부터|이나|보다|처럼|마다|이랑|에는|에도|들이|들은|들을|이다|예요|이에요|입니다|이고|인데)$/;
const zeichen = (s) => glatt(s).normalize('NFD');

/** Wörterbuch: der Grundwortschatz mit deutscher Bedeutung, dahinter ein größeres mit englischer. */
export class Buch {
  constructor(tsv, grund = []) {
    this.ko = new Map(); this.de = new Map(); this.max = 1;
    const dazu = (e, formen, deutsch) => {
      for (const f of formen) { const s = glatt(f); if (!s) continue; if (!this.ko.has(s)) this.ko.set(s, []); this.ko.get(s).push(e); this.max = Math.max(this.max, s.length); }
      for (const d of deutsch) for (const k of new Set([schlicht(d), ...d.split(/[,;/]/).map(schlicht)])) if (k) (this.de.get(k) ?? this.de.set(k, []).get(k)).push(e);
    };
    for (const w of grund) dazu(w, [w.ko, ...(w.g ? [w.g, foermlich(w.g)] : []), ...(w.ko.includes('/') ? w.ko.split('/') : [])], [w.de]);
    for (const w of grund) dazu(w, (w.a ?? []).filter((x) => !this.ko.get(glatt(x))?.includes(w)), []);
    for (const z of tsv.split('\n')) {
      const [grundform, alltag, en] = z.split('\t'); if (!en) continue;
      dazu(alltag ? { ko: alltag, g: grundform, en } : { ko: grundform, en }, alltag ? [grundform, alltag, foermlich(grundform)] : [grundform], []);
    }
  }
  /** Alle Einträge zu einer Schreibung, der Grundwortschatz zuerst. */
  finde(ko) { return this.ko.get(glatt(ko)) ?? []; }
  /** Bestes Wort zu einem Paar. `sicher` ist falsch, wenn du genauer hinsehen solltest. */
  zuordnen(ko, de) {
    const teile = de.split(/[,;/]/).map((s) => s.trim()).filter(Boolean), da = this.finde(ko), passt = [schlicht(de), ...teile.map(schlicht)].flatMap((d) => this.de.get(d) ?? []);
    const beide = da.find((e) => passt.includes(e));
    if (beide) return { ...fund(beide), de: beide.de, sicher: true };
    if (da.length && !de) return { ...fund(da[0]), de: da[0].de ?? '', sicher: true };
    // Das deutsche Wort ist bekannt und das koreanische sieht fast so aus: wohl verlesen
    let best, wert = 1;
    for (const e of new Set(passt)) for (const f of [e.ko, e.g].filter(Boolean)) { const a = abstand(zeichen(ko), zeichen(f)) / Math.max(zeichen(ko).length, zeichen(f).length); if (a < wert) { wert = a; best = e; } }
    if (best && wert <= 0.4) return { ...fund(best), de: best.de, sicher: false };
    if (da.length) return { ...fund(da[0]), p: da[0].de && !teile.length ? da[0].p : undefined, id: da.every((e) => e.id) ? da[0].id : undefined, de, sicher: true };
    const a = this.aehnlich(ko);
    if (a) return { ...fund(a), p: undefined, id: undefined, de, sicher: false };
    return { ko, de, sicher: false };
  }
  /** Verlesene Wörter: genau ein Eintrag, der sich nur in einem Buchstaben unterscheidet, etwa 등산하다 statt 동산하다. */
  aehnlich(ko) {
    const s = glatt(ko), z = zeichen(ko), l = new Set(); if (s.length < 2) return null;
    for (const [f, e] of this.ko) if (f.length === s.length && Math.abs(f.normalize('NFD').length - z.length) <= 1 && abstand(z, f.normalize('NFD')) === 1) l.add(e[0]);
    return l.size === 1 ? [...l][0] : null;
  }
  /** Bekannte Wörter aus Fließtext heraussuchen, längste zuerst. */
  zerlegen(text) {
    const aus = [];
    for (const wort of text.split(/\s+/)) {
      const g = glatt(wort); let l = g.length, e;
      for (; l > 1 && !(e = this.ko.get(g.slice(0, l))?.[0]); l--);                 // 학교에: der Anfang des Wortes zählt, die Partikel nicht
      if (e && (l === g.length || ANHANG.test(g.slice(l)))) aus.push(e);
    }
    return aus;
  }
}
const fund = (e) => ({ ko: e.ko, ...(e.g ? { g: e.g } : {}), ...(e.p ? { p: e.p } : {}), ...(e.id ? { id: e.id } : {}), ...(e.en ? { en: e.en } : {}) });

/** Macht aus erkanntem Text eine Liste zum Prüfen. */
export function vorschlaege(text, buch) {
  const aus = [], da = new Set();
  const dazu = (v, an) => { const s = glatt(v.ko) + '/' + (v.id ?? ''); if (v.ko && !da.has(s) && hatKoreanisch(v.ko)) { da.add(s); aus.push({ ...v, an }); } };
  for (const { ko, de } of paare(text)) {
    if (de) {
      // 가다 (가요) gehen: Der Teil, den das Wörterbuch kennt, gewinnt, sonst der erste.
      const k = ko.find((x) => buch.finde(x).some((e) => e.id)) ?? ko.find((x) => buch.finde(x).length) ?? ko[0]; dazu(buch.zuordnen(k, de), true);
    } else for (const t of ko) {
      const e = buch.finde(t)[0];
      if (e) dazu({ ...fund(e), de: e.de ?? '', sicher: true }, true);
      else { const l = buch.zerlegen(t); if (l.length) for (const w of l) dazu({ ...fund(w), de: w.de ?? '', sicher: true }, false); else if (t.length < 12) { const a = buch.aehnlich(t); dazu(a ? { ...fund(a), de: a.de ?? '', sicher: false } : { ko: t, de: '', sicher: false }, false); } }
    }
  }
  return aus.slice(0, 80);
}

/** Bildname zu einem deutschen Wort aus der großen Sammlung {name: [stichwörter, svg]}. */
export function bildZu(de, alle) {
  const w = schlicht(de.split(/[,;/(]/)[0]); if (w.length < 2) return null;
  let bester = null, wert = 0;
  for (const [n, [l]] of Object.entries(alle)) {
    const s = l.split(' ').map(schlicht);
    const p = s[0] === w && s.length < 12 ? 4 : s[0] === w ? 3 : s.includes(w) ? 2 : w.length > 4 && s.some((x) => x.length > 4 && (x === w + 'n' || x === w + 'en' || w === x + 'n')) ? 1.5 : 0;
    const q = p && p + 1 / s.length; if (q > wert) { wert = q; bester = n; }
  }
  return bester;
}
export function bilderSuche(q, alle, max = 60) {
  const w = schlicht(q); if (!w) return Object.keys(alle).slice(0, max);
  const t = [];
  for (const [n, [l]] of Object.entries(alle)) { const s = schlicht(l); const i = (' ' + s).indexOf(' ' + w); if (i >= 0) t.push([i, n]); else if (w.length > 3 && s.includes(w)) t.push([999, n]); }
  return t.sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
}
