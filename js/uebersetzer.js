// Übersetzer auf dem Gerät: lädt bei Bedarf und gibt den Arbeitsspeicher nach einer Pause wieder frei.

let w, nr = 0, uhr;
const warten = new Map();
export const MB = 65;
const zu = () => { clearTimeout(uhr); w?.terminate(); w = null; };
function an() {
  if (w) return w;
  w = new Worker(new URL('./uebersetzer-worker.js', import.meta.url));
  w.onmessage = ({ data: d }) => {
    if (d.typ === 'anteil') { for (const a of warten.values()) a.melden?.(d.p); return; }
    const a = warten.get(d.id); if (!a) return;
    if (d.typ === 'text') a.stueck(d.i, d);
    else if (d.typ === 'fertig') { warten.delete(d.id); if (!warten.size) uhr = setTimeout(zu, 60000); a.ja(); }
    else if (d.typ === 'fehler') { zu(); for (const x of warten.values()) x.nein(new Error(d.text)); warten.clear(); }                // nächstes Mal frisch anfangen
  };
  w.onerror = (e) => { e.preventDefault?.(); zu(); for (const a of warten.values()) a.nein(new Error(e.message || 'Der Übersetzer ließ sich nicht starten.')); warten.clear(); };
  return w;
}
/** Liegt der Übersetzer schon auf dem Gerät? */
export async function geladen() {
  try {
    const l = (await (await caches.open('horangi-teile-1')).keys()).filter((r) => r.url.includes('/modelle/uebersetzer-')).length;
    return l >= 5;
  } catch { return false; }
}
/** Glättet, was der Übersetzer an Eigenheiten mitbringt. */
export function glaetten(de, vorlage = '') {
  let s = de.replace(/\s+/g, ' ').trim().replace(/^[-–—•]\s*/, '').replace(/^["„“'‚](.*)["“”'‘]$/, '$1').replace(/\b(mal|sehr|schon|bitte) \1\b/g, '$1').replace(/\bMom\b|\bMum\b/g, 'Mama').replace(/\bDad\b/g, 'Papa');
  const t = s.match(/[^.!?]+[.!?]*/g)?.map((x) => x.trim()) ?? [];
  if (t.length > 1 && t.every((x) => x.toLowerCase() === t[0].toLowerCase())) s = t[0];              // Komm her! Komm her!
  if (/\?$/.test(vorlage)) s = s.replace(/[.!]$/, '?');
  s = s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  return (s.match(/[.!?]/g) ?? []).length === 1 ? s.replace(/\.$/, '') : s;
}
/** Höchstens drei englische Bedeutungen, jede für sich. Verben stehen in einem kleinen Satz, damit im Deutschen die Grundform herauskommt: I want to drop. → fallen lassen */
const vorlagen = (x) => (x.ko ? [{ ko: x.ko }] : x.en.split(';').slice(0, 3).map((e) => e.replace(/^\s*(being|having) /, '').trim()).filter(Boolean).map((e) => ({ en: x.verb ? `I want to ${e}.` : e })));
const grundform = (s) => (s.match(/^Ich (?:will|möchte|wollte) (?:es |sie |ihn )?(.+?)[.!]?$/)?.[1] ?? '').replace(/(^| )(mich|mir)(?= )/, '$1sich');
/** Übersetzt der Reihe nach: {ko} oder {en, verb}. `stueck(i, de)` meldet jedes fertige. */
export function uebersetze(texte, stueck, melden) {
  clearTimeout(uhr);
  return new Promise((ja, nein) => {
    const id = ++nr, teile = texte.flatMap((x, i) => vorlagen(x).map((v, n, l) => ({ v, i, letzte: n === l.length - 1 }))); let l = [];
    warten.set(id, { ja, nein, melden, stueck: (n, { de }) => {
      const { i, letzte } = teile[n], x = texte[i], s = x.en && x.verb ? grundform(de.trim()) : glaetten(de, x.ko);
      if (s && !l.some((y) => y.toLowerCase() === s.toLowerCase())) l.push(s); if (letzte) { stueck(i, l.join(', ')); l = []; }
    } });
    an().postMessage({ id, texte: teile.map((t) => t.v) });
  });
}
