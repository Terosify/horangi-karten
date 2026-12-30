// Vokabeln aus Bildern: Texterkennung und Zuordnung, alles auf dem Gerät.
import { glatt, hatKoreanisch } from './abgleich.js';
import { foermlich } from './laut.js';
import { ergaenze } from './silben.js';
import { luecken, saetze, zerlege } from './satz.js';

const teil = (p) => new URL('../vendor/tesseract/' + p, import.meta.url).href;
let leser;
/** Text aus einem Bild (Canvas) lesen: {text, unsicher}. `melden(0..1)` nennt den Fortschritt. */
export async function textAus(leinwand, melden, buch) {
  const { createWorker } = (await import('../vendor/tesseract/tesseract.esm.min.js')).default;
  leser ??= createWorker(['kor', 'deu'], 1, {
    workerPath: teil('worker.min.js'), corePath: new URL('../vendor/tesseract', import.meta.url).href,
    langPath: new URL('../vendor/tesseract', import.meta.url).href, gzip: true,
    logger: (m) => { if (m.status === 'recognizing text') leser.melden?.(m.progress); }, errorHandler: () => {},
  }).catch((e) => { leser = null; throw e; });
  const w = await leser;
  const lies = async (sprachen, von, bis) => {
    if (leser.sprachen !== sprachen) { await w.reinitialize(sprachen, 1); leser.sprachen = sprachen; }
    leser.melden = (p) => melden(von + p * (bis - von));
    await w.setParameters({ preserve_interword_spaces: '1', user_defined_dpi: '200' });
    return (await w.recognize(leinwand, {}, { text: true, blocks: true })).data;
  };
  // Zusammen mit Deutsch werden Wörter mit seltenen Silben zu lateinischem Buchstabensalat, ohne Deutsch fehlt die
  // Übersetzung daneben. Deshalb zwei Lesungen, außer es ist alles klar koreanisch.
  const d = await lies('kor+deu', 0, 0.5), z = zeilenVon(d);
  if (z.some((x) => x.words.some((w) => /\p{Script=Latin}/u.test(w.text) || w.confidence < 40))) zusammen(z, zeilenVon(await lies('kor', 0.5, 1)));
  if (buch) await ergaenze(leinwand, z, buch, ganze);
  return sauber(d.blocks ?? []);
}
const zeilenVon = (d) => (d.blocks ?? []).flatMap((b) => b.paragraphs ?? []).flatMap((a) => a.lines);
/** Fügt Wörter einer Zeile zu dem zusammen, was zwischen zwei Lücken steht. */
function ganze(z) {
  const teile = z.text.trim().split(/\s+/), aus = []; let l = [];
  for (const w of z.words ?? []) { l.push(w); if (l.map((x) => x.text).join('') === teile[aus.length]) { aus.push(l); l = []; } }
  if (l.length || aus.length !== teile.length) return null;
  return aus.map((l) => ({ text: l.map((w) => w.text).join(''), confidence: Math.min(...l.map((w) => w.confidence)), bbox: { x0: Math.min(...l.map((w) => w.bbox.x0)), y0: Math.min(...l.map((w) => w.bbox.y0)), x1: Math.max(...l.map((w) => w.bbox.x1)), y1: Math.max(...l.map((w) => w.bbox.y1)) },
    symbols: l.flatMap((w) => (w.symbols?.length ? w.symbols : [w]).map((c) => ({ text: c.text, confidence: Math.min(c.confidence, w.symbols?.some((q) => q.confidence <= w.confidence + 5) ? 100 : w.confidence) }))) }));
}
/** Setzt in die gemischte Lesung die koreanischen Wörter der Lesung ohne Deutsch ein, wo sie besser sind. */
function zusammen(zeilen, nurKo) {
  const HG = /[가-힣]/, mitte = (b) => (b.y0 + b.y1) / 2, decken = (a, b) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > Math.min(a.x1 - a.x0, b.x1 - b.x0) * 0.4;
  const klar = (w) => { const s = w.symbols.filter((c) => HG.test(c.text)); return s.filter((c) => c.confidence >= 80).length * 2 > s.length; };
  const ko = nurKo.flatMap((z) => ganze(z) ?? []).filter((w) => HG.test(w.text));
  for (const z of zeilen) {
    const alt = ganze(z); if (!alt) continue;
    const neu = ko.filter((w) => mitte(w.bbox) > z.bbox.y0 && mitte(w.bbox) < z.bbox.y1 && alt.every((x) => !decken(w.bbox, x.bbox) || (HG.test(x.text) ? w.confidence >= x.confidence : klar(w) || x.confidence < 60)));
    if (!neu.length) continue;
    z.words = [...neu, ...alt.filter((x) => !neu.some((w) => decken(w.bbox, x.bbox)))].sort((a, b) => a.bbox.x0 - b.bbox.x0);
    z.text = z.words.map((w) => w.text).join(' '); z.confidence = z.words.reduce((s, w) => s + w.confidence, 0) / z.words.length;
  }
}
/** Text ohne das, was die Erkennung in Zeichnungen hineinliest, dazu die Zeichen, bei denen sie sich nicht sicher war. */
function sauber(bloecke) {
  const unsicher = [], lat = (z) => /\p{Ll}{3}/u.test(z.text);
  const text = bloecke.flatMap((b) => b.paragraphs ?? []).map((a) => a.lines.filter((z) => z.confidence >= 40 || lat(z)).map((z) => {
    let w = [...(z.words ?? [])], t = z.text.trim();
    for (; w.length > 1 && w.at(-1).confidence < 40 && !/[가-힣]{2}/.test(w.at(-1).text) && w.slice(0, -1).some((x) => x.confidence > 80); w.pop()) if (t.endsWith(w.at(-1).text)) t = t.slice(0, -w.at(-1).text.length).trim();
    for (; w.length > 1 && w[0].confidence < 40 && !/[가-힣]/.test(w[0].text); w.shift()) if (t.startsWith(w[0].text)) t = t.slice(w[0].text.length).trim();
    for (const x of w) if (x.confidence < 40) unsicher.push(glatt(x.text.replace(/[^가-힣]/g, '')));
    return t;
  }).join('\n')).filter(Boolean).join('\n\n');
  return { text, unsicher: unsicher.filter(Boolean) };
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
  // Ein Screenshot hat fast überall dieselbe Papierfarbe, ein Foto nie. Nur Fotos brauchen den Ausgleich.
  let haupt = 0; for (let i = 2; i < 254; i++) haupt = Math.max(haupt, h[i - 2] + h[i - 1] + h[i] + h[i + 1] + h[i + 2]);
  const foto = haupt <= n * 0.35, k = 255 / Math.max(30, o - u), dunkel = summe / n < 110 && (!foto || dunklesPapier(p, c.width, c.height));      // heller Text auf dunklem Grund wird umgedreht
  const w = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, (p[i * 4] - u) * k)); w[i] = dunkel ? 255 - v : v; }
  const papier = foto && grund(w, c.width, c.height);
  if (foto) { const v = w.slice(), b = c.width; for (let i = b + 1; i < n - b - 1; i++) w[i] = (v[i - b - 1] + v[i - b] + v[i - b + 1] + v[i - 1] + v[i] + v[i + 1] + v[i + b - 1] + v[i + b] + v[i + b + 1]) / 9; }   // Bildrauschen
  for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i++) {
    p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = papier ? Math.max(0, Math.min(255, (w[i] / papier(x, y) - 0.3) / 0.5 * 255)) : w[i];
  }
  g.putImageData(d, 0, 0);
  return papier ? gerade(c) : c;
}

/** Radiert den dunklen Tisch weg, der bis zum Bildrand reicht, und dreht ein leicht schief fotografiertes Blatt gerade: beim richtigen Winkel trennen sich Zeilen und Lücken am schärfsten. */
function gerade(c) {
  const f = 500 / Math.max(c.width, c.height), k = document.createElement('canvas'), b = k.width = Math.round(c.width * f), h = k.height = Math.round(c.height * f), g = k.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, b, h);
  const bild = g.getImageData(0, 0, b, h), q = bild.data, px = [], tisch = new Uint8Array(b * h), weiter = [];
  const pruefe = (i) => { if (!tisch[i] && q[i * 4] < 170) { tisch[i] = 1; weiter.push(i); } };
  for (let x = 0; x < b; x++) { pruefe(x); pruefe((h - 1) * b + x); } for (let y = 0; y < h; y++) { pruefe(y * b); pruefe(y * b + b - 1); }
  while (weiter.length) { const i = weiter.pop(), x = i % b; if (x) pruefe(i - 1); if (x < b - 1) pruefe(i + 1); if (i >= b) pruefe(i - b); if (i < (h - 1) * b) pruefe(i + b); }
  if (tisch.reduce((s, x) => s + x, 0) > b * h * 0.02) {
    for (let i = 0; i < b * h; i++) { const x = i % b, nah = tisch[i] || (x && tisch[i - 1]) || (x < b - 1 && tisch[i + 1]) || tisch[i - b] || tisch[i + b]; q[i * 4 + 3] = nah ? 255 : 0; if (nah) q[i * 4] = q[i * 4 + 1] = q[i * 4 + 2] = 255; }
    g.putImageData(bild, 0, 0); c.getContext('2d').drawImage(k, 0, 0, c.width, c.height);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) if (q[(y * b + x) * 4] < 110) px.push(x - b / 2, y);
  const schaerfe = (grad) => {
    const t = Math.tan(grad * Math.PI / 180), z = new Float32Array(h + 200); let s = 0;
    for (let i = 0; i < px.length; i += 2) { const y = px[i + 1] - px[i] * t + 100, u = y | 0; if (u >= 0 && u < z.length - 1) { z[u] += 1 - (y - u); z[u + 1] += y - u; } }
    for (let i = 1; i < z.length; i++) s += (z[i] - z[i - 1]) ** 2; return s;
  };
  let winkel = 0, best = schaerfe(0) * 1.03;
  for (const schritt of [1, 0.25]) { const m = winkel; for (let i = -7; i <= 7; i++) { const a = m + i * schritt, s = schaerfe(a); if (s > best) { best = s; winkel = a; } } }
  if (!winkel) return c;
  const n = document.createElement('canvas'); n.width = c.width; n.height = c.height;
  const d = n.getContext('2d', { willReadFrequently: true }); d.fillStyle = '#fff'; d.fillRect(0, 0, n.width, n.height); d.imageSmoothingQuality = 'high';
  d.translate(n.width / 2, n.height / 2); d.rotate(-winkel * Math.PI / 180); d.drawImage(c, -c.width / 2, -c.height / 2);
  return n;
}
/** Heller Text auf dunklem Grund? Ein helles Blatt auf einem dunklen Tisch zählt nicht: Wo Text steht, ist die häufigere Helligkeit das Papier. */
function dunklesPapier(p, breit, hoch) {
  const g = Math.max(16, Math.round(breit / 36)), z = new Uint16Array(256); let hell = 0, dunkel = 0;
  for (let r = 0; r + g <= hoch; r += g) for (let s = 0; s + g <= breit; s += g) {
    z.fill(0); let m = 0; for (let y = r; y < r + g; y += 2) for (let x = s; x < s + g; x += 2) { z[p[(y * breit + x) * 4]]++; m++; }
    const teil = (q) => { let i = 0; for (let a = z[0]; a < m * q; a += z[++i]); return i; }, a = teil(0.04), e = teil(0.96), v = (teil(0.5) - a) / Math.max(1, e - a);
    if (e - a < 40 || (v > 0.25 && v < 0.75)) continue; if (v > 0.5) hell++; else dunkel++;
  }
  return dunkel > hell;
}
/** Helligkeit des Papiers an jeder Stelle, damit Schatten und schräges Licht nicht stören. */
function grund(w, breit, hoch) {
  const g = Math.max(16, Math.round(breit / 28)), sp = Math.ceil(breit / g), ze = Math.ceil(hoch / g), h = new Float32Array(sp * ze), zahl = new Uint16Array(26);
  for (let r = 0; r < ze; r++) for (let s = 0; s < sp; s++) {
    zahl.fill(0); let m = 0;
    for (let y = r * g; y < Math.min(hoch, r * g + g); y += 2) for (let x = s * g; x < Math.min(breit, s * g + g); x += 2) { zahl[w[y * breit + x] / 10 | 0]++; m++; }
    let b = 25; for (let z = 0; b > 0 && (z += zahl[b]) < m * 0.3; b--); h[r * sp + s] = b * 10 + 5;
  }
  const filter = (q, art) => q.map((_, i) => { const s = i % sp, r = i / sp | 0; let a = 0, m = 0; for (let y = Math.max(0, r - 1); y <= Math.min(ze - 1, r + 1); y++) for (let x = Math.max(0, s - 1); x <= Math.min(sp - 1, s + 1); x++) { const v = q[y * sp + x]; m++; a = art ? Math.max(a, v) : a + v; } return art ? a : a / m; });
  const f = filter(filter(filter(h, true), false), false), hell = Math.max(60, [...f].sort((a, b) => a - b)[f.length * 0.95 | 0] * 0.35);
  return (x, y) => {
    const a = Math.max(0, Math.min(sp - 1.001, x / g - 0.5)), b = Math.max(0, Math.min(ze - 1.001, y / g - 0.5)), s = a | 0, r = b | 0, t = a - s, z = b - r, s2 = Math.min(sp - 1, s + 1), r2 = Math.min(ze - 1, r + 1);
    return Math.max(hell, (f[r * sp + s] * (1 - t) + f[r * sp + s2] * t) * (1 - z) + (f[r2 * sp + s] * (1 - t) + f[r2 * sp + s2] * t) * z);
  };
}

const KO = '가-힣';
const KOREANISCH = new RegExp(`[${KO}]+(?:[ ~/-]+[${KO}]+)*`, 'g');
const schlicht = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss')
  .replace(/\([^)]*\)/g, ' ').trim().replace(/^(der|die|das|ein|eine|sich|zu) /, '').replace(/[^a-z ]/g, '').trim();

/** Zerlegt erkannten Text in Paare aus koreanischem und deutschem Teil. */
export function paare(text, deutsch = () => true) {
  const zeilen = text.split('\n').map((z) => z.normalize('NFC').replace(/[|_=<>*•·«»\\]/g, ' ').trim()).filter(Boolean).map((z) => {
    // [한궁말] oder (가다): Aussprache fällt weg, die Grundform in Klammern bleibt als eigener Teil
    const ohne = z.replace(new RegExp(`\\[[${KO}\\s]*\\]`, 'g'), ' '), ko = (ohne.match(KOREANISCH) ?? []).map((x) => x.replace(/\s+/g, ' ').trim());
    const de = ohne.replace(KOREANISCH, ' ').replace(/[^\p{Script=Latin}\s,;/()\-!?.]/gu, ' ').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').replace(/^[^\p{L}(]+|[^\p{L})!?]+$/gu, '').trim();
    // LEVEL, S oder eine Seitenzahl neben dem Satz ist keine Übersetzung.
    return { zeile: z, ko, de: (/\p{Ll}{2}/u.test(de) && /\p{L}{3}/u.test(de)) || (/\p{L}{2}/u.test(de) && (ko.length || /\p{Ll}/u.test(de)) && deutsch(de)) ? de : '' };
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
}
const fund = (e) => ({ ko: e.ko, ...(e.g ? { g: e.g } : {}), ...(e.p ? { p: e.p } : {}), ...(e.id ? { id: e.id } : {}), ...(e.en ? { en: e.en } : {}) });

/** Bild eines Satzes: das des ersten Worts mit Bild. */
export const satzBild = (woerter) => woerter.map((x) => x[0]).find((w) => w.p)?.p;
/** Karte für einen Satz oder ein unbekanntes Wort; die Übersetzung kommt später dazu. */
export const satzKarte = (satz, woerter) => { const s = satz.replace(/["'“”‘’()]/g, '').trim(); return { satz: s, ko: s.replace(/[.!…。,]+$/, ''), de: '', p: satzBild(woerter), sicher: true }; };

/** Macht aus erkanntem Text eine Liste zum Prüfen. */
export function vorschlaege(text, buch, unsicher = []) {
  const aus = [], da = new Set();
  const dazu = (v, an) => { const s = glatt(v.ko) + '/' + (v.id ?? ''); if (v.ko && !da.has(s) && hatKoreanisch(v.ko)) { da.add(s); aus.push({ ...v, an, sicher: v.sicher && !unsicher.some((u) => glatt(v.satz ?? v.ko).includes(u)) }); } };
  const wort = ([w, auch = []], an) => dazu({ ...fund(w), de: [...new Set([w, ...auch].map((x) => x.de).filter(Boolean))].join(' / '), mehr: auch.length > 0, sicher: true }, an);
  // Reiner koreanischer Text wird absatzweise gesammelt, weil Sätze über mehrere Zeilen gehen können.
  const teile = []; let absatz = [];
  const zu = () => { if (absatz.length) teile.push({ saetze: saetze(absatz, buch) }); absatz = []; };
  for (const block of text.split(/\n\s*\n/)) {
    for (const p of paare(block, (d) => buch.de.has(schlicht(d)))) if (p.de) { zu(); teile.push(p); } else if (buch.finde(p.ko.join(' ')).length) { zu(); teile.push({ saetze: [p.ko.join(' ')] }); } else absatz.push(p.zeile);
    zu();
  }
  for (const t of teile) if (t.saetze) t.saetze = t.saetze.map((s) => luecken(s, buch)).map((z) => ({ z, e: buch.finde(z), ...zerlege(z, buch) }));
  const wenig = teile.reduce((n, t) => n + (t.saetze?.filter((x) => !x.e.length && !x.liste).length ?? 0), 0) <= 3;
  for (const { ko, de, saetze: l } of teile) {
    if (de) {
      // 가다 (가요) gehen: Der Teil, den das Wörterbuch kennt, gewinnt, sonst der erste.
      const k = ko.find((x) => buch.finde(x).some((e) => e.id)) ?? ko.find((x) => buch.finde(x).length) ?? ko[0]; dazu(buch.zuordnen(k, de), true);
    } else for (const { z, e, woerter, liste } of l) {
      if (e.length) { wort([e[0], e.slice(1).filter((x) => x.id && e[0].id && x.ko === e[0].ko)], true); continue; }
      if (liste) { for (const w of woerter) wort(w, true); continue; }
      const s = satzKarte(z, woerter), a = !woerter.length && glatt(z).length > 1 ? buch.aehnlich(z) : null;
      if (a) { dazu({ ...fund(a), de: a.de ?? '', sicher: false }, false); continue; }     // verlesen: 등산하다 statt 동산하다
      // Nur Hangul, Zahlen und Kürzel wie TV; alles andere ist verlesen.
      const rein = s.ko.split(' ').every((x) => /^[가-힣]+[,.!?~…]*$|^\d+([.:,]\d+)?[가-힣%]*[,.!?]*$|^[A-Z]{2,4}[가-힣]*[,.!?]*$/.test(x));
      if (glatt(z).length > 1 && s.ko.length <= 48 && rein) dazu(s, wenig);
      for (const w of woerter) wort(w, wenig);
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
