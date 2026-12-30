// Lernlogik: wann welches Wort wieder drankommt. Reine Funktionen, ohne Bildschirm und Speicher.
//
// Ein Eintrag je Wort: s = Stufe 0–6, d = Tag der nächsten Abfrage, r/f = richtig/falsch gezählt,
// z = zuletzt geübt, x = Tag des letzten Fehlers, g = Tag, an dem es für heute geschafft war, p = pausiert.

export const TAGE = [0, 1, 3, 7, 14, 30, 60];
export const HOCH = TAGE.length - 1;

/** Fortlaufende Nummer des Kalendertags am Ort des Nutzers. */
export const tagNr = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

const streuung = (tage, zufall) => (tage < 7 ? tage : Math.round(tage * (0.88 + zufall() * 0.24)));

export function werte(alt, ok, heute, zufall = Math.random) {
  const e = { s: 0, d: heute, r: 0, f: 0, ...alt, z: heute };
  if (!ok) {
    e.f++;
    if (e.x !== heute) e.s = e.s >= 5 ? 2 : e.s >= 3 ? 1 : 0;
    e.x = heute; e.d = heute; delete e.g;
    return e;
  }
  e.r++; e.g = heute;
  if (e.x === heute) { e.s = Math.max(1, e.s); e.d = heute + 1; }          // heute schon falsch: morgen noch einmal
  else if (alt && alt.d > heute) e.d = Math.max(alt.d, heute + 1);           // freiwillig vorgezogen: Plan bleibt
  else { e.s = Math.min(HOCH, e.s + 1); e.d = heute + streuung(TAGE[e.s], zufall); }
  return e;
}

/** „Kenne ich schon“: erst in zwei bis drei Wochen zur Kontrolle. */
export const bekannt = (heute, zufall = Math.random) => ({ s: 4, d: heute + 12 + Math.floor(zufall() * 11), r: 0, f: 0, z: heute, g: heute });

/** Je höher, desto wackliger sitzt das Wort. */
export const schwaeche = (e) => (e ? (e.f + 1) / (e.r + e.f + 2) + (HOCH - e.s) * 0.08 : 0);
export const schwierig = (e) => !!e && !e.p && e.f > 0 && (e.s <= 2 || e.f / (e.r + e.f) > 0.4);
export const sitzt = (e) => !!e && !e.p && e.s >= 4;

/** Reihenfolge der neuen Wörter: eigene zuerst, danach der Lernplan, so wie die Wortliste sortiert ist. */
export function neueWoerter(woerter, stand, aus) {
  const offen = woerter.filter((w) => !stand[w.id] && (w.eigen || !aus.includes(w.t)));
  return [...offen.filter((w) => w.eigen), ...offen.filter((w) => !w.eigen)];
}

/** Der Lernplan in Etappen zu 100 Wörtern. `jetzt` ist die erste Etappe, in der noch neue Wörter warten. */
export const ETAPPE = 100;
export function etappen(grund, stand, aus = []) {
  const l = [];
  for (let i = 0; i < grund.length; i += ETAPPE) {
    const w = grund.slice(i, i + ETAPPE);
    l.push({ nr: l.length + 1, w, da: w.filter((x) => stand[x.id]).length, sitzt: w.filter((x) => sitzt(stand[x.id])).length, offen: w.some((x) => !stand[x.id] && !aus.includes(x.t)) });
  }
  return { l, jetzt: l.find((e) => e.offen) };
}

const mischen = (l, zufall) => {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** Der Stapel für heute: Fälliges, dazu neue Wörter bis zum Tagesziel und freiwillig Dazugeholtes. */
export function stapel(woerter, stand, { heute, neuProTag, neuHeute = 0, extra = [], aus = [] }, zufall = Math.random) {
  const faellig = woerter.filter((w) => {
    const e = stand[w.id];
    return e && !e.p && e.g !== heute && (e.d <= heute || extra.includes(w.id));
  });
  const neu = neueWoerter(woerter, stand, aus).slice(0, Math.max(0, neuProTag - neuHeute));
  // Schwaches kommt eher vorne, aber nicht jeden Tag in derselben Reihenfolge.
  const alt = faellig.map((w) => [schwaeche(stand[w.id]) + zufall() * 0.25, w]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  const aus_ = [], n = mischen(neu, zufall), schritt = n.length ? Math.max(1, Math.floor(alt.length / n.length)) : 0;
  alt.forEach((w, i) => { aus_.push(w); if (n.length && (i + 1) % schritt === 0) aus_.push(n.shift()); });
  return [...aus_, ...n];
}

/** Wörter für eine freiwillige Runde: schon gesehene, heute noch nicht geschaffte, wacklige zuerst. */
export function extraRunde(woerter, stand, heute, anzahl = 10, zufall = Math.random) {
  return woerter.filter((w) => { const e = stand[w.id]; return e && !e.p && e.g !== heute; })
    .map((w) => [schwaeche(stand[w.id]) * (0.6 + zufall() * 0.8), w]).sort((a, b) => b[0] - a[0]).slice(0, anzahl).map((x) => x[1]);
}

/** Eine falsche Karte kommt nach drei bis sechs anderen wieder. */
export function zurueck(rest, w, zufall = Math.random) {
  const a = [...rest];
  a.splice(Math.min(a.length, 3 + Math.floor(zufall() * 4)), 0, w);
  return a;
}

/** Tage in Folge, an denen geübt wurde; heute zählt erst, wenn schon geübt wurde. */
export function serie(tage, heute) {
  const da = (t) => { const x = tage[t]; return !!x && (x.r || 0) + (x.f || 0) > 0; };
  let n = 0;
  for (let t = da(heute) ? heute : heute - 1; da(t); t--) n++;
  return n;
}

// ---------- Hangul- und Hörmodus: eigener Lernstand je Wort und Modus ----------
const eins = (s) => s.replace(/\s/g, '');
/** Frei ist ein Wort, das an zwei Tagen richtig war oder als bekannt gilt. Begonnenes bleibt frei, Pausiertes nicht. */
export function frei(w, stand, eigen) {
  const e = stand[w.id];
  return !e?.p && (!!eigen[w.id] || (!!e && (e.r >= 2 || e.s >= 4)));
}
/** Was in einem Zusatzmodus ansteht. Gleich geschriebene Wörter wie 배 (Bauch, Schiff, Birne) kommen nur einmal vor. */
export function zusatzStapel(woerter, stand, eigen, heute) {
  const l = woerter.filter((w) => frei(w, stand, eigen)), da = new Set();
  l.sort((a, b) => !!eigen[b.id] - !!eigen[a.id]);
  const f = l.filter((w) => !da.has(eins(w.ko)) && da.add(eins(w.ko)));
  const faellig = f.filter((w) => { const e = eigen[w.id]; return e && e.g !== heute && e.d <= heute; }).sort((a, b) => schwaeche(eigen[b.id]) - schwaeche(eigen[a.id]));
  return { frei: f, faellig, neu: f.filter((w) => !eigen[w.id]) };
}
/** Eine Runde: erst Fälliges, dann Neues, in gemischter Folge. */
export const RUNDE = 10;
export const zusatzRunde = ({ faellig, neu }, zufall = Math.random) => mischen([...faellig, ...neu].slice(0, RUNDE), zufall);

const kurz = (s) => s.toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;/]/).map((x) => x.trim()).filter(Boolean);
/** Vier Bilder fürs Hören: das richtige und drei andere, gern aus demselben Thema, nie mit gleichem Klang, Bild oder gleicher Bedeutung. */
export function auswahl(w, bekannt, alle, bildVon, gleicherKlang, zufall = Math.random) {
  const hat = [w], de = new Set(kurz(w.de)), bilder = new Set([bildVon(w)]);
  const nimm = (l) => { for (const x of l) {
    if (hat.length > 3) return;
    const b = bildVon(x); if (!b || bilder.has(b) || kurz(x.de).some((d) => de.has(d)) || hat.some((y) => y === x || gleicherKlang(x, y))) continue;
    hat.push(x); bilder.add(b); for (const d of kurz(x.de)) de.add(d);
  } };
  const b = mischen(bekannt, zufall);
  nimm(b.filter((x) => x.t === w.t).slice(0, 60)); if (hat.length < 4) nimm(mischen(alle.filter((x) => x.t === w.t), zufall).slice(0, 60)); if (hat.length < 4) nimm(b.slice(0, 80)); if (hat.length < 4) nimm(mischen(alle, zufall).slice(0, 80));
  return mischen(hat, zufall);
}

// ---------- Schnellcheck: im Lernplan der Reihe nach fragen, was schon sitzt ----------
export const checkOffen = (grund, stand, gesehen) => grund.filter((w) => !stand[w.id] && !gesehen.has(w.id));

/** Mit aufgedecktem Bild gewusst: richtig, aber die Stufe steigt nicht. */
export function werteMitBild(alt, heute, zufall = Math.random) {
  const e = werte(alt, true, heute, zufall);
  if (alt && e.s > alt.s) { e.s = Math.max(1, alt.s); e.d = heute + streuung(TAGE[e.s], zufall); }
  return e;
}
