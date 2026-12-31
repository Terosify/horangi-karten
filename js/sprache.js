// Zuhören, Vorlesen und Töne. Nichts davon verlässt das Gerät.
import { hatKoreanisch } from './abgleich.js';

/** Startet einen Hintergrund-Prozess, der die Sperre der Seite gegen fremde Server erbt. */
function arbeiter(datei) {
  const u = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(datei, import.meta.url).href)};`], { type: 'text/javascript' }));
  return new Worker(u, { type: 'module' });
}

/** Ein Modell mit Ladezustand: 'fehlt' | 'laedt' | 'bereit' | 'fehler'. */
class Teil {
  constructor(datei) { this.datei = datei; this.zustand = 'fehlt'; this.anteil = 0; this.hoerer = new Set(); }
  melden() { for (const f of this.hoerer) f(this); }
  laden() {
    return (this.warten ??= new Promise((ja, nein) => {
      this.zustand = 'laedt'; this.anteil = 0; this.melden();
      this.w = arbeiter(this.datei);
      const aus = (text) => { this.zustand = 'fehler'; this.text = text; this.warten = null; this.w?.terminate(); this.w = null; this.melden(); nein(new Error(text)); };
      this.w.onerror = (e) => aus(e.message || 'Der Hintergrund-Prozess ließ sich nicht starten.');
      this.w.addEventListener('message', ({ data }) => {
        if (data.typ === 'anteil') { this.anteil = data.p; this.melden(); }
        if (data.typ === 'bereit') { this.zustand = 'bereit'; this.melden(); ja(); }
        if (data.typ === 'fehler' && this.zustand === 'laedt') aus(data.text);
      });
      this.w.postMessage({ typ: 'laden' });
    }));
  }
}
export const ohr = new Teil('./asr-worker.js');

/** Die eingebaute Stimme: fertige Aufnahmen aller Wörter in einer Datei. Neue Aufnahmen brauchen einen neuen Namen. */
export const STIMMDATEI = 'stimme/worte-2.bin';
export const mund = {
  zustand: 'fehlt', anteil: 0, hoerer: new Set(), plan: null, daten: null,
  melden() { for (const f of this.hoerer) f(this); },
  /** Die Liste der Aufnahmen; sie ist klein und gehört zur App. */
  async liste() { return (this.plan ??= await (await fetch(new URL('../stimme/liste.json', import.meta.url))).json()); },
  laden() {
    return (this.warten ??= (async () => {
      this.zustand = 'laedt'; this.anteil = 0; this.melden();
      const { groesse } = await this.liste(), r = await fetch(new URL('../' + STIMMDATEI, import.meta.url)); if (!r.ok) throw new Error(`Stimme: ${r.status}`);
      const aus = new Uint8Array(groesse), l = r.body.getReader(); let n = 0;
      for (;;) { const { done, value } = await l.read(); if (done) break; aus.set(value, n); n += value.length; this.anteil = n / groesse; this.melden(); }
      if (n !== groesse) throw new Error('Die Stimme ist unvollständig.');
      this.daten = aus; this.zustand = 'bereit'; this.melden();
    })().catch((e) => { this.zustand = 'fehler'; this.warten = null; this.melden(); throw e; }));
  },
};

// ---------- Zuhören ----------
let aktiv = null, nr = 0;
export const hoertZu = () => !!aktiv;

/**
 * Hört ein Wort oder einen Satz lang zu und vergleicht es mit `vergleich` = {ziel, gegner}. Rückgabe: Werte der Erkennung, oder null nach Abbruch.
 * `pegel(0..1)` und `denkt()` melden zwischendurch.
 */
export async function hoeren({ vergleich, pegel, denkt, bereit, dauer = vergleich?.satz ? 14000 : 7000 } = {}) {
  abbrechen(); still();
  const id = ++nr; let strom, ctx, uhr, fertig;
  const ende = new Promise((ja) => { fertig = ja; });
  const lauf = aktiv = { id, fertig, stopp: () => ohr.w?.postMessage({ typ: 'ende', id }) };
  const zu = ({ data }) => {
    if (data.typ === 'fehler') fertig({ fehler: data.text });
    if (data.id !== id) return;
    if (data.typ === 'denkt') denkt?.();
    if (data.typ === 'gehoert') fertig(data);
  };
  try {
    [strom] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } }),
      ohr.laden(),
    ]);
    if (aktiv !== lauf) return null;
    ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule(new URL('./mikro-worklet.js', import.meta.url).href);
    if (aktiv !== lauf) return null;
    ohr.w.addEventListener('message', zu);
    ohr.w.postMessage({ typ: 'start', id, vergleich });
    const knoten = new AudioWorkletNode(ctx, 'mikro', { numberOfOutputs: 0 });
    knoten.port.onmessage = ({ data }) => {
      let l = 0; for (const v of data) l += v * v;
      pegel?.(Math.min(1, Math.sqrt(l / data.length) * 7));
      ohr.w?.postMessage({ typ: 'ton', id, ton: data }, [data.buffer]);
    };
    ctx.createMediaStreamSource(strom).connect(knoten);
    bereit?.();
    uhr = setTimeout(lauf.stopp, dauer);
    return await ende;
  } finally {
    clearTimeout(uhr);
    strom?.getTracks().forEach((t) => t.stop());
    ohr.w?.removeEventListener('message', zu);
    if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    if (aktiv === lauf) aktiv = null;
  }
}
export const fertigGesprochen = () => aktiv?.stopp();
export function abbrechen() {
  if (!aktiv) return;
  const a = aktiv; aktiv = null; ohr.w?.postMessage({ typ: 'weg' }); a.fertig(null);
}

// ---------- Vorlesen ----------
let aus, quelle, sprichNr = 0;
const tonCtx = () => { aus ??= new AudioContext(); if (aus.state === 'suspended') aus.resume().catch(() => {}); return aus; };
/** Beim ersten Tippen aufrufen, damit der Browser später Ton zulässt. */
export const tonFreigeben = () => { tonCtx(); if ('speechSynthesis' in window) speechSynthesis.getVoices(); };

/** Koreanische Stimme des Handys, die ohne Internet spricht. */
export function handyStimme() {
  if (!('speechSynthesis' in window)) return null;
  const s = speechSynthesis.getVoices().filter((v) => /^ko([-_]|$)/i.test(v.lang) && v.localService);
  return s.find((v) => v.default) ?? s[0] ?? null;
}
export function still() {
  sprichNr++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  quelle?.pause(); quelle = null;
}
function mitHandy(wort, v, langsam) {
  return new Promise((ja, nein) => {
    const u = new SpeechSynthesisUtterance(wort.ko.replaceAll('/', ', '));
    u.voice = v; u.lang = v.lang; u.rate = langsam ? 0.65 : 0.9;
    const uhr = setTimeout(() => { speechSynthesis.cancel(); nein(new Error('Die Handy-Stimme antwortet nicht.')); }, 2500);
    u.onstart = () => clearTimeout(uhr);
    u.onend = () => { clearTimeout(uhr); ja(); };
    u.onerror = (e) => { clearTimeout(uhr); (e.error === 'interrupted' || e.error === 'canceled') ? ja() : nein(new Error(e.error)); };
    speechSynthesis.speak(u);
  });
}
/** 은/는 besteht aus zwei Aufnahmen, die nacheinander kommen. */
export const mitAufnahme = (w, worte) => w.ko.split('/').every((x) => worte[x]);
const hatAufnahme = async (w) => { const l = await mund.liste().catch(() => null); return !!l && mitAufnahme(w, l.worte); };
async function mitEingebauter(wort, langsam, id) {
  const { worte } = await mund.liste(); if (!mitAufnahme(wort, worte)) throw new Error('ohne Aufnahme');
  await mund.laden();
  for (const x of wort.ko.split('/')) { if (id !== sprichNr) return; await abspielen(...worte[x], langsam); }
}
async function abspielen(ab, laenge, langsam) {
  const u = URL.createObjectURL(new Blob([mund.daten.subarray(ab, ab + laenge)], { type: 'audio/ogg; codecs=opus' })), a = new Audio(u);
  a.preservesPitch = true; a.playbackRate = langsam ? 0.72 : 1; quelle = a;
  try { await new Promise((ja, nein) => { a.onended = a.onpause = ja; a.onerror = () => nein(new Error('Die Aufnahme lässt sich nicht abspielen.')); a.play().catch(nein); }); }
  finally { URL.revokeObjectURL(u); if (quelle === a) quelle = null; }
}
/** Liest ein Wort auf Koreanisch vor: mit der Handy-Stimme, sonst mit der eingebauten. */
export async function vorlesen(wort, { stimme = 'auto', langsam = false } = {}) {
  if (!hatKoreanisch(wort.ko)) return;
  still();
  const id = sprichNr, v = handyStimme();
  if (v && (stimme !== 'eingebaut' || !(await hatAufnahme(wort)))) {
    try { await mitHandy(wort, v, langsam); return; } catch { if (id !== sprichNr) return; }
  }
  if (id === sprichNr) await mitEingebauter(wort, langsam, id);
}

/** Kurzer Ton: hell für richtig, tief für falsch. */
export function klang(gut) {
  const c = tonCtx(), t = c.currentTime;
  for (const [i, f] of (gut ? [659, 988] : [262, 208]).entries()) {
    const o = c.createOscillator(), g = c.createGain(), a = t + i * 0.11;
    o.type = gut ? 'sine' : 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.16, a + 0.015); g.gain.exponentialRampToValueAtTime(0.001, a + 0.28);
    o.connect(g).connect(c.destination); o.start(a); o.stop(a + 0.3);
  }
}
