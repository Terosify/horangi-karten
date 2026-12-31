// Oberfläche: Start, Üben, Hangul, Hören, Schnellcheck, Wörter, Hinzufügen, Einstellungen.
import { alleFormen, glatt, hatKoreanisch, nurKoreanisch, nurLesen, pruefeDeutsch, pruefeSprache, pruefeText, vergleich } from './abgleich.js';
import { aussprache, foermlich, hoeflich, klangGleich } from './laut.js';
import * as L from './lernen.js';
import { S, auffrischen, ersetzen, heuteTag, laden, leer, pruefen, sichern } from './speicher.js';
import { abbrechen, fertigGesprochen, handyStimme, hoeren, mitAufnahme, hoertZu, klang, mund, ohr, still, STIMMDATEI, tonFreigeben, vorlesen } from './sprache.js';
import { MB as UEB_MB, geladen, uebersetze } from './uebersetzer.js';
import { SY, landschaft, tigerBild } from './bilder.js';

const $ = (s, w = document) => w.querySelector(s);
const seite = $('#seite'), leiste = $('#leiste'), blatt = $('#blatt');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const mal = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

let GRUND = [], THEMEN = [], BILDER = {}, ALLE = null, BUCH = null, AUFNAHMEN = {}, woerter = [];
const heute = () => L.tagNr();
const holen = async (p, art = 'json') => { const r = await fetch(p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r[art](); };
const alleBilder = async () => (ALLE ??= await holen('data/bilder-alle.json'));
const buch = async () => (BUCH ??= new (await import('./lesen.js')).Buch(await holen('data/woerterbuch.tsv', 'text'), GRUND));
const sammeln = () => { woerter = [...S.eigene, ...GRUND]; };

const svg = (b) => `<svg viewBox="0 0 32 32" aria-hidden="true">${b}</svg>`;
const bildHtml = (w) => (w.bild ? `<img src="${esc(w.bild)}" alt="">` : BILDER[w.p] ? svg(BILDER[w.p]) : ALLE?.[w.p] ? svg(ALLE[w.p][1]) : '');
const bildOderLeer = (w) => bildHtml(w) || `<span class="leerbild">${SY.galerie}</span>`;

// ---------- Meldungen und Dialog ----------
let meldUhr;
function melde(text, knopf, tun, dauer = 5000) {
  const d = document.createElement('div'); d.append(Object.assign(document.createElement('span'), { textContent: text }));
  if (knopf) { const b = Object.assign(document.createElement('button'), { textContent: knopf }); b.onclick = () => { $('#meldung').replaceChildren(); tun(); }; d.append(b); }
  $('#meldung').replaceChildren(d); clearTimeout(meldUhr);
  if (dauer) meldUhr = setTimeout(() => $('#meldung').replaceChildren(), dauer);
}
function zeigeBlatt(html, an) {
  blatt.innerHTML = html; blatt.onclick = (e) => { if (e.target === blatt || e.target.closest('[data-zu]')) blatt.close(); };
  if (!blatt.open) blatt.showModal(); blatt.scrollTop = 0; an?.(blatt);
}
const frage = (titel, text, ja, art = '') => new Promise((fertig) => {
  zeigeBlatt(`<h2>${esc(titel)}</h2><p>${esc(text)}</p><div class="stapel"><button class="kn ${art}" id="ja">${esc(ja)}</button><button class="kn hell" data-zu>Abbrechen</button></div>`, (b) => {
    let ok = false; $('#ja', b).onclick = () => { ok = true; b.close(); }; b.addEventListener('close', () => fertig(ok), { once: true });
  });
});
const speichern = () => sichern().catch(() => melde('Der Lernstand ließ sich nicht speichern. Ist der Speicher voll?', null, null, 9000));

// ---------- Sprache einrichten ----------
let ohrDa = false, mundDa = false;
async function modelleDa() {
  try {
    ohrDa = (await (await caches.open('horangi-modelle-1')).keys()).length >= 5;
    mundDa = !!(await caches.match(new URL(STIMMDATEI, document.baseURI).href));
  } catch { /* ohne Zwischenspeicher wird bei Bedarf geladen */ }
}
/** Lagen nach einem Update noch alte Aufnahmen auf dem Handy, kommen gleich die neuen an ihre Stelle. */
async function stimmeTauschen() {
  const c = await caches.open('horangi-teile-1'), alt = (await c.keys()).filter((r) => r.url.includes('/stimme/worte') && !r.url.endsWith(STIMMDATEI));
  if (!alt.length) return;
  if (!mundDa) { await mund.laden(); mundDa = true; }
  for (const r of alt) await c.delete(r);
}
const kannHoeren = () => !!(navigator.mediaDevices?.getUserMedia && window.AudioWorkletNode && window.WebAssembly);
const MB = () => (brauchtMund() ? '92' : '87');
const brauchtMund = () => !handyStimme() && !mundDa && mund.zustand !== 'bereit';
const einrichtenNoetig = () => kannHoeren() && !ohrDa && ohr.zustand !== 'bereit';
async function einrichten() {
  const mitMund = brauchtMund();
  const zeigen = () => {
    const p = mitMund ? ohr.anteil * 0.92 + mund.anteil * 0.08 : ohr.anteil, k = $('#einricht');
    if (k) k.innerHTML = `<h2>Spracherkennung wird geladen</h2><div class="balken"><i style="width:${Math.round(p * 100)}%"></i></div><p class="klein">${Math.round(p * 100)} % – du kannst solange schon üben.</p>`;
    mikroZeigen();
  };
  ohr.hoerer.add(zeigen); mund.hoerer.add(zeigen); zeigen();
  try {
    await Promise.all([ohr.laden(), mitMund ? mund.laden() : null]); ohrDa = true; if (mitMund) mundDa = true;
    navigator.storage?.persist?.().catch(() => {});
    melde('Fertig. Du kannst jetzt sprechen, auch ohne Internet.', null, null, 3000);
  } catch (e) { console.error(e); melde('Das Laden hat nicht geklappt. Prüfe die Verbindung.', 'Nochmal', einrichten, 0); }
  finally { ohr.hoerer.delete(zeigen); mund.hoerer.delete(zeigen); if (ansicht === 'start') start(); mikroZeigen(); }
}
async function lies(w, langsam = false) {
  if (!handyStimme() && !mitAufnahme(w, AUFNAHMEN)) return melde('Für dieses Wort gibt es keine Aufnahme. Lade auf dem Handy die koreanische Stimme, dann liest die App auch eigene Wörter vor.', null, null, 7000);
  if (brauchtMund() && mund.zustand !== 'laedt') {
    melde('Die koreanische Stimme wird einmalig geladen (5 MB) …', null, null, 0);
    mund.laden().catch(() => {}).then(() => { if (/wird einmalig geladen/.test($('#meldung').textContent)) $('#meldung').replaceChildren(); });
  }
  try { await vorlesen(w, { ...S.wahl, langsam: langsam || S.wahl.langsam }); if (mund.zustand === 'bereit') mundDa = true; } catch (e) { console.error(e); melde('Vorlesen klappt gerade nicht. Für die eingebaute Stimme brauchst du einmal Internet.'); }
}

// ---------- Start ----------
let ansicht = '', installieren = null;
const heutigerStapel = () => L.stapel(woerter, S.stand, { heute: heute(), neuProTag: S.wahl.neu, neuHeute: heuteTag().n, extra: heuteTag().e, aus: S.wahl.aus });
const geschafft = () => Object.values(S.stand).filter((e) => e.g === heute()).length;
const nochImCheck = () => L.checkOffen(GRUND, S.stand, new Set(S.check.nein));
function start() {
  const st = heutigerStapel(), neu = st.filter((w) => !S.stand[w.id]).length, alt = st.length - neu, ok = geschafft(), tag = heuteTag();
  const fertig = !st.length && ok > 0, folge = L.serie(S.tage, heute());
  const e = woerter.map((w) => S.stand[w.id]).filter((x) => x && !x.p);
  const gut = e.filter(L.sitzt).length, wackel = e.filter((x) => !L.sitzt(x) && x.s <= 1).length, mittel = e.length - gut - wackel, offen = woerter.length - woerter.filter((w) => S.stand[w.id]).length;
  const teile = [['neu', offen, 'light-dark(#c3cbd0,#4d5f69)'], ['am Anfang', wackel, 'var(--ro)'], ['wird besser', mittel, '#ffb020'], ['sitzt', gut, 'var(--gr)']];
  const schwer = woerter.filter((w) => L.schwierig(S.stand[w.id])).sort((a, b) => L.schwaeche(S.stand[b.id]) - L.schwaeche(S.stand[a.id])).slice(0, 5);
  const koennte = L.extraRunde(woerter, S.stand, heute()).length;
  const nochNeu = L.neueWoerter(woerter, S.stand, S.wahl.aus).length;
  seite.innerHTML = `<div class="kopf">${landschaft({ munter: ok + tag.f > 0 || fertig, froh: fertig })}
    <div class="werte"><span class="wert" title="Tage in Folge">${svg(BILDER.fire)}<span>${folge}</span><span class="sr" style="font-size:15px;font-weight:800">${folge === 1 ? 'Tag' : 'Tage'}</span></span></div></div>
  <section class="heute"><h1>${st.length ? `Heute noch ${mal(st.length, 'Karte', 'Karten')}` : fertig ? 'Für heute geschafft!' : 'Heute ist nichts fällig'}</h1>
    <p class="sub">${st.length ? [neu && mal(neu, 'neues Wort', 'neue Wörter'), alt && `${alt} zum Wiederholen`].filter(Boolean).join(' und ') : fertig ? `${mal(ok, 'Wort sitzt', 'Wörter sitzen')} für heute. Die Elster ist da und gratuliert dem Tiger.` : 'Du kannst trotzdem weiterüben.'}</p>
    ${st.length ? `<div class="balken" role="img" aria-label="${ok} von ${ok + st.length} geschafft"><i style="width:${(100 * ok) / (ok + st.length)}%"></i></div><button class="kn" id="los">${ok ? 'Weiter üben' : 'Los geht’s'}</button>`
      : `<div class="stapel">${koennte ? `<button class="kn" id="schwach">Extra-Runde mit ${mal(koennte, 'Wort', 'Wörtern')}</button>` : ''}${nochNeu && S.wahl.neu ? `<button class="kn ${koennte ? 'hell' : ''}" id="mehr">${mal(Math.min(nochNeu, S.wahl.neu), 'neues Wort', 'neue Wörter')} dazunehmen</button>` : ''}</div>`}
  </section>
  ${einrichtenNoetig() ? `<div class="kasten" id="einricht"><h2>Zum Sprechen einrichten</h2><p>Einmalig ${MB()} MB laden, am besten im WLAN. Danach versteht dich die App ohne Internet, und deine Stimme bleibt auf dem Handy.</p><button class="kn blau" id="einr">Spracherkennung laden</button></div>` : ''}
  ${installieren ? `<div class="kasten"><h2>Als App installieren</h2><p>Dann liegt der Tiger auf deinem Startbildschirm und öffnet ohne Browserleiste.</p><button class="kn blau" id="inst">Installieren</button></div>` : ''}
  ${lernplan()}
  <section class="block"><h2>Dein Wortschatz</h2><div class="anteile" aria-hidden="true">${teile.map(([, n, c]) => (n ? `<i style="flex:${n};background:${c}"></i>` : '')).join('')}</div>
    <div class="zahlen">${teile.map(([t, n, c]) => `<div style="--c:${c}"><b>${n}</b><span>${t}</span></div>`).join('')}</div></section>
  ${schwer.length ? `<section class="block"><h2>Damit tust du dich schwer</h2><div>${schwer.map(zeile).join('')}</div></section>` : ''}`;
  const an = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  an('los', () => gehe('ueben')); an('zumcheck', () => gehe('check')); an('einr', einrichten); an('plan', () => { filter = 'plan'; suche = ''; gehe('woerter'); });
  an('schwach', () => { tag.e = [...new Set([...(tag.e ?? []), ...L.extraRunde(woerter, S.stand, heute()).map((w) => w.id)])]; speichern(); gehe('ueben'); });
  an('mehr', () => { tag.n -= Math.min(nochNeu, S.wahl.neu); speichern(); gehe('ueben'); });
  an('inst', async () => { installieren.prompt(); await installieren.userChoice; installieren = null; start(); });
  if (ohr.zustand === 'laedt') { const k = $('#einricht'); if (k) k.innerHTML = '<h2>Spracherkennung wird geladen</h2>'; }
}

function lernplan() {
  const { l, jetzt } = L.etappen(GRUND, S.stand, S.wahl.aus), naechste = L.neueWoerter(woerter, S.stand, S.wahl.aus);
  if (!jetzt) return '<section class="block"><h2>Dein Lernplan</h2><p>Du hast alle Wörter aus dem Plan begonnen. Jetzt geht es ums Behalten.</p></section>';
  const tage = S.wahl.neu ? Math.ceil(naechste.length / S.wahl.neu) : 0, dauer = tage > 60 ? `${Math.round(tage / 30)} Monaten` : tage > 13 ? `${Math.round(tage / 7)} Wochen` : mal(tage, 'Tag', 'Tagen');
  return `<section class="block"><h2>Dein Lernplan</h2><p class="etappe"><b>Etappe ${jetzt.nr} von ${l.length}</b><span>${jetzt.da} von ${jetzt.w.length} Wörtern begonnen</span></p>
  <div class="balken" role="img" aria-label="${jetzt.da} von ${jetzt.w.length}"><i style="width:${(100 * jetzt.da) / jetzt.w.length}%"></i></div>
  <p class="klein sub">Die wichtigsten Wörter kommen zuerst.${tage ? ` Mit ${mal(S.wahl.neu, 'neuem Wort', 'neuen Wörtern')} am Tag hast du in etwa ${dauer} alle ${GRUND.length} einmal gelernt.` : ''}</p>
  <div class="gleich"><span>Als Nächstes</span>${naechste.slice(0, 5).map((w) => `<button class="b" data-wort="${esc(w.id)}" aria-label="${esc(w.de)}">${bildOderLeer(w)}</button>`).join('')}</div><button class="kn hell" id="plan">Ganzen Plan ansehen</button>${nochImCheck().length ? `<button class="leise" id="zumcheck">${S.check.z > 1 ? 'Schnellcheck fortsetzen' : 'Schnellcheck: Was kannst du schon?'}</button>` : ''}</section>`;
}

// ---------- Üben ----------
// U.m: 'ueben' (Deutsch → Koreanisch), 'lesen' (Hangul-Modus) oder 'hoeren'. Die beiden Zusatzmodi haben
// einen eigenen Lernstand und zählen weder zum Tagesziel noch zu den Tagen in Folge.
let U = null;
const uebStand = () => (U.m === 'ueben' ? S.stand : S[U.m]);
function ueben() { runde(heutigerStapel(), 'ueben'); }
function runde(st, m) {
  U = { m, rest: st, jetzt: null, ok: 0, hakte: 0, gesamt: st.length, phase: '' };
  document.body.classList.add('uebt');
  if (m !== 'hoeren' && ohrDa && ohr.zustand === 'fehlt') ohr.laden().then(mikroZeigen, () => {});
  if (ALLE === null && S.eigene.some((w) => w.p && !BILDER[w.p])) alleBilder().catch(() => {});
  naechste();
}
/** Schriftgröße nach dem längsten Stück, das in eine Zeile muss. */
const groesse = (t) => { const w = t.split(' ').map((x) => x.length), l = Math.max(...w, Math.ceil(t.length * 0.55)); return `--g:min(${l <= 2 ? 84 : l <= 3 ? 74 : l <= 4 ? 64 : l <= 5 ? 54 : l <= 7 ? 42 : l <= 11 ? 32 : l <= 17 ? 28 : 24}px, ${(72 / Math.min(l, Math.max(11, ...w))).toFixed(1)}vw)`; };
/** Grundform und Aussprache, wo sie von der Anzeige abweichen. */
const beides = (w) => (w.g ? `<span class="lesung">Grundform: <span lang="ko">${esc(w.g)}</span></span>` : '') + (w.s && S.wahl.laut ? `<span class="laut" lang="ko" aria-label="gesprochen ${esc(w.s)}">[${esc(w.s)}]</span>` : '');
const oben = (anteil, text, rechts, titel) => `<div class="oben"><button class="rund" id="raus" aria-label="Beenden">${SY.zu}</button><div class="balken" role="img" aria-label="${esc(text)}"><i style="width:${100 * anteil}%"></i></div><b title="${esc(titel)}">${rechts}</b></div>`;
function naechste() {
  if (!U.rest.length) return ende();
  U.jetzt = U.rest.shift(); U.phase = 'frage'; U.neu = !uebStand()[U.jetzt.id]; U.gehoert = ''; U.geschaut = false; U.v = null; U.erster = null;
  const w = U.jetzt;
  seite.innerHTML = `<div class="ueben">${oben(U.ok / U.gesamt, `${U.ok} von ${U.gesamt} geschafft`, U.rest.length + 1, 'Karten im Stapel')}
  <div class="buehne"><div class="karte" id="karte">
    ${U.m === 'lesen' ? leseVorn(w) : U.m === 'hoeren' ? hoerVorn(w) : `<button class="seite vorn" id="vorn" aria-label="${esc(w.de)}${w.h ? ', ' + esc(w.h) : ''}. Karte umdrehen">${U.neu ? '<span class="marke">Neues Wort</span>' : ''}${bildHtml(w) ? `<span class="bild">${bildHtml(w)}</span>` : ''}<span class="de" lang="de">${esc(w.de)}</span>${w.h ? `<span class="sub">${esc(w.h)}</span>` : ''}</button>`}
    <div class="seite hinten${w.ko.length > 22 ? ' lang' : ''}" id="hinten" inert>${bildHtml(w) ? `<span class="bild">${bildHtml(w)}</span>` : ''}<span class="sub">${esc(w.de)}</span><span class="ko" lang="ko" style="${groesse(w.ko)}">${esc(w.ko)}</span>${beides(w)}
      <button class="hoer" id="nochmal">${SY.ton} Anhören</button></div></div></div>
  <div class="unten" id="unten"></div></div>`;
  $('#raus').onclick = () => gehe(U.m === 'ueben' ? 'start' : U.m);
  const um = () => { if (U.phase === 'frage' && !hoertZu()) falsch('umgedreht'); };
  if (U.m === 'ueben') $('#vorn').onclick = um; else if (U.m === 'lesen') $('#um').onclick = um;
  if ($('#wink')) $('#wink').onclick = () => { U.geschaut = true; $('#wink').outerHTML = bildHtml(w) ? `<span class="bild">${bildHtml(w)}</span>` : `<span class="sub">${esc(w.de)}</span>`; };
  $('#nochmal').onclick = () => lies(w);
  griffe();
  if (U.m === 'hoeren') return hoerStart(w);
  if (S.wahl.autoMikro && ohr.zustand === 'bereit') sprechen();
}
const kenneKnopf = () => (U.neu ? '<button class="leise" id="kenne">Kenne ich schon</button>' : '');
function kenneAn() {
  if (!U.neu) return;
  $('#kenne').onclick = () => {
    const w = U.jetzt, u = U, st = uebStand(); abbrechen(); still(); st[w.id] = L.bekannt(heute()); speichern();
    const schon = new Set([w.id, ...U.rest.map((x) => x.id)]), n = u.m !== 'ueben' ? null : L.neueWoerter(woerter, S.stand, S.wahl.aus).find((x) => !schon.has(x.id));
    if (n) U.rest.push(n); else U.gesamt--;
    melde(`„${kurz(u.m === 'lesen' ? w.ko : w.de)}“ kommt erst in zwei bis drei Wochen zur Kontrolle.`, 'Rückgängig', () => { delete st[w.id]; speichern(); if (U !== u) return neuZeichnen(); if (n) U.rest = U.rest.filter((x) => x !== n); else U.gesamt++; if (U.phase === 'frage') U.rest.unshift(U.jetzt); U.rest.unshift(w); naechste(); });
    if (!U.gesamt) return gehe(U.m === 'ueben' ? 'start' : U.m);
    naechste();
  };
}
function griffe(hinweis = '') {
  const k = kannHoeren();
  $('#unten').className = 'unten';
  if (U.m === 'hoeren') {
    $('#unten').innerHTML = `<p class="hinweis" id="hinweis" aria-live="polite">${hinweis || 'Welches Bild passt?'}</p><div class="zwei"><button class="kn hell" id="langsam">${SY.ton} Langsam</button><button class="kn hell" id="drehen">${SY.drehen} Weiß ich nicht</button></div>${kenneKnopf()}`;
    $('#langsam').onclick = () => { tonFreigeben(); lies(U.jetzt, true); }; $('#drehen').onclick = () => falsch('umgedreht'); kenneAn(); return;
  }
  $('#unten').innerHTML = `<p class="hinweis" id="hinweis" aria-live="polite">${hinweis || (U.m === 'lesen' ? 'Lies vor und denk an die Bedeutung' : 'Wie heißt das auf Koreanisch?')}</p>
  <div class="griffe"><button class="griff" id="tippen"><i>${SY.tasten}</i>${U.m === 'lesen' ? 'Bedeutung' : 'Tippen'}</button>
  ${k ? `<button class="griff haupt" id="mikro"><i>${SY.mikro}</i><span>Sprechen</span></button>` : '<span></span>'}
  <button class="griff" id="drehen"><i>${SY.drehen}</i>Umdrehen</button></div>${kenneKnopf()}`;
  $('#tippen').onclick = tippen; $('#drehen').onclick = () => { abbrechen(); falsch('umgedreht'); };
  if (k) $('#mikro').onclick = () => (hoertZu() ? fertigGesprochen() : sprechen());
  kenneAn(); mikroZeigen();
}
function mikroZeigen() {
  const m = $('#mikro'); if (!m) return;
  const l = ohr.zustand === 'laedt' && !hoertZu();
  m.classList.toggle('laedt', l); m.style.setProperty('--a', l ? ohr.anteil : 1);
  if (!hoertZu()) $('span', m).textContent = l && ohr.anteil < 1 ? `Lädt ${Math.round(ohr.anteil * 100)} %` : 'Sprechen';
}
/** Eine andere Karte mit derselben Bedeutung, etwa 구 statt 아홉: Das ist kein Fehler, nur nicht gesucht. */
const zwilling = (text, w) => woerter.find((x) => x.id !== w.id && x.de === w.de && alleFormen(x).some((f) => glatt(f) === glatt(text)));
const zwillingText = (x, w) => `„${esc(x.ko)}“ heißt auch „${esc(w.de)}“. Gesucht ist hier das andere Wort.`;
async function sprechen(erneut = '') {
  tonFreigeben();
  if (ohr.zustand === 'laedt' && !ohrDa) return melde('Die Spracherkennung lädt noch. Du kannst solange tippen oder umdrehen.');
  if (!ohrDa && ohr.zustand !== 'bereit') {
    if (await frage('Spracherkennung laden?', `Einmalig ${MB()} MB, am besten im WLAN. Danach geht es ohne Internet, und deine Stimme bleibt auf dem Handy.`, 'Jetzt laden')) einrichten();
    return;
  }
  const w = U.jetzt, m = $('#mikro'), h = $('#hinweis'), wort = U.m === 'lesen' ? nurLesen(w) : w;
  m.classList.add('hoert'); $('span', m).textContent = 'Moment …'; h.textContent = '';
  const zurueck = (t) => { if (U?.jetzt === w && U.phase === 'frage' && $('#unten')) griffe(t); };
  try {
    U.v ??= vergleich(wort, woerter);
    const g = await hoeren({
      vergleich: U.v,
      bereit: () => { if (m.isConnected) { $('span', m).textContent = 'Fertig'; h.innerHTML = `<b>${erneut || 'Sprich jetzt'}</b>`; } },
      pegel: (p) => m.style.setProperty('--p', p.toFixed(2)),
      denkt: () => { if (m.isConnected) { m.classList.remove('hoert'); $('span', m).textContent = 'Prüft …'; h.textContent = ''; } },
    });
    if (U?.jetzt !== w || U.phase !== 'frage') return;
    if (!g) return zurueck();
    if (g.fehler) { console.error(g.fehler); return zurueck('Die Erkennung hat gestockt. Versuch es noch einmal.'); }
    const r = pruefeSprache(g, wort, U.v, U.erster);
    if (r.leer) return zurueck('Ich habe nichts gehört. Tippe aufs Mikrofon und versuch es noch einmal.');
    const z = !r.ok && U.m === 'ueben' && zwilling(r.text, w); if (z) return zurueck(zwillingText(z, w));
    if (r.unklar) { U.erster = r.vor; zurueck(); return sprechen('Nicht ganz sicher. Sag es noch einmal'); }
    U.gehoert = r.genau || r.ok ? '' : r.text;
    r.ok ? richtig('gesprochen') : falsch('gesprochen');
  } catch (e) {
    console.error(e);
    zurueck(e.name === 'NotAllowedError' ? 'Das Mikrofon ist gesperrt. Erlaube es in Chrome über das Symbol neben der Adresse.'
      : e.name === 'NotFoundError' ? 'Ich finde kein Mikrofon.' : 'Das Mikrofon ließ sich nicht starten.');
  }
}
function tippen() {
  abbrechen(); tonFreigeben(); const lesen = U.m === 'lesen';
  $('#unten').innerHTML = `<form class="stapel" id="tf"><label class="feld" for="tipp">${lesen ? 'Was bedeutet das auf Deutsch?' : 'Auf Koreanisch, in Hangul'}</label><div class="tippfeld"><input type="text" id="tipp" lang="${lesen ? 'de' : 'ko'}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="kn">Prüfen</button></div></form><button class="leise" id="weg">Doch sprechen</button>`;
  $('#tipp').focus(); $('#weg').onclick = () => griffe();
  $('#tf').onsubmit = (e) => {
    e.preventDefault(); const t = $('#tipp').value.trim(), w = U.jetzt; if (!t) return;
    if (!lesen && !hatKoreanisch(t)) return melde('Schreib das Wort in Hangul. Die koreanische Tastatur schaltest du in den Handy-Einstellungen dazu.', null, null, 5000);
    if (lesen && hatKoreanisch(t)) return melde('Tippe die deutsche Bedeutung.', null, null, 2500);
    $('#meldung').replaceChildren();
    const gut = lesen ? pruefeDeutsch(t, w).ok : pruefeText(t, w).ok, z = !gut && !lesen && zwilling(t, w);
    if (z) { $('#tipp').select(); return melde(`„${z.ko}“ heißt auch „${w.de}“. Gesucht ist hier das andere Wort.`); }
    $('#tipp').blur(); U.gehoert = gut ? '' : t; gut ? richtig('getippt') : falsch('getippt');
  };
}
/** Trägt das Ergebnis ein und merkt sich den alten Stand, damit man es zurücknehmen kann. */
function eintragen(ok) {
  const id = U.jetzt.id, st = uebStand(), t = U.m === 'ueben' ? heuteTag() : null;
  U.vor ??= { e: st[id] && { ...st[id] }, t: { ...t } };
  if (U.vor.e) st[id] = { ...U.vor.e }; else delete st[id];
  if (t) Object.assign(t, U.vor.t);
  if (ok !== null) { if (t) { if (!st[id]) t.n++; t[ok ? 'r' : 'f']++; } st[id] = ok && U.geschaut ? L.werteMitBild(st[id], heute()) : L.werte(st[id], ok, heute()); }
  speichern();
}
function drehen(gut) {
  const k = $('#karte'); k.classList.remove('gut', 'schlecht'); void k.offsetWidth; k.classList.add('um', gut ? 'gut' : 'schlecht');
  $('#vorn').inert = true; $('#hinten').inert = false; navigator.vibrate?.(gut ? 30 : [40, 60, 40]);
}
function richtig(wie) {
  U.phase = 'richtig'; U.wie = wie; eintragen(true); drehen(true); if (S.wahl.toene) klang(true); if (S.wahl.vorlesen && U.m !== 'hoeren') setTimeout(() => U?.phase === 'richtig' && lies(U.jetzt), 350);
  const e = uebStand()[U.jetzt.id], in_ = e.d - heute();
  urteil(true, ['Richtig!', 'Stimmt!', 'Sehr gut!', 'Genau!'][Math.floor(Math.random() * 4)], `${U.geschaut ? 'Mit Bild gewusst. ' : ''}Kommt ${in_ === 1 ? 'morgen' : `in ${in_} Tagen`} wieder.`, 'Doch nicht gewusst', () => falsch('doch'));
}
function falsch(wie) {
  U.phase = 'falsch'; U.wie = wie; tonFreigeben(); eintragen(false); drehen(false); if (S.wahl.toene) klang(false);
  const w = U.jetzt; setTimeout(() => U?.jetzt === w && U.phase === 'falsch' && lies(w), S.wahl.toene ? 480 : 150);
  const auf = wie === 'umgedreht' || wie === 'doch', t = auf ? 'Die Karte kommt gleich noch einmal.' : `${{ getippt: 'Getippt', gewaehlt: 'Gewählt' }[wie] ?? 'Verstanden'}: „${U.gehoert}“. Die Karte kommt gleich noch einmal.`;
  urteil(false, auf ? 'Merk es dir' : 'Leider falsch', t, wie === 'umgedreht' ? 'Versehen, zurückdrehen' : wie === 'gewaehlt' ? '' : 'Ich lag richtig',
    () => { still(); if (wie !== 'umgedreht') { U.gehoert = ''; return richtig('selbst'); } eintragen(null); U.vor = null; U.phase = 'frage'; $('#karte').className = 'karte'; $('#vorn').inert = false; $('#hinten').inert = true; griffe(); });
}
function urteil(gut, titel, text, neben, tun) {
  const u = $('#unten'); u.className = `unten ${gut ? 'gut' : 'schlecht'}`;
  u.innerHTML = `<div class="urteil" role="status">${gut ? SY.haken : SY.zu}<div><h2>${esc(titel)}</h2><p>${esc(text)}</p></div></div><button class="kn ${gut ? 'gruen' : 'rot'}" id="weiter">Weiter</button>${neben ? `<button class="leise" id="neben">${esc(neben)}</button>` : ''}`;
  $('#weiter').onclick = weiter; if (neben) $('#neben').onclick = tun; $('#weiter').focus({ preventScroll: true });
}
function weiter() {
  if (U.phase !== 'richtig' && U.phase !== 'falsch') return;
  still(); if (U.phase === 'richtig') U.ok++; else { U.hakte++; U.rest = L.zurueck(U.rest, U.jetzt); }
  U.vor = null; naechste();
}
function ende() {
  if (U.m !== 'ueben') return zusatzEnde();
  const t = heuteTag(), n = geschafft(); U = null;
  if (S.wahl.toene) klang(true);
  seite.innerHTML = `<div class="ende">${tigerBild({ munter: true, froh: true })}<h1>Der Stapel ist leer!</h1><p class="sub">${mal(n, 'Wort', 'Wörter')} für heute geschafft, ${t.f ? `${t.f}-mal hat es gehakt` : 'ganz ohne Fehler'}. Die Elster bringt dem Tiger die gute Nachricht.</p><div class="stapel"><button class="kn" id="zurueck">Weiter</button></div></div>`;
  $('#zurueck').onclick = () => gehe('start');
}
addEventListener('keydown', (e) => {
  if (!U || e.repeat || blatt.open || /INPUT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (U.phase === 'frage' && e.key.toLowerCase() === 'm') { e.preventDefault(); $('#mikro')?.click(); }
  else if (U.phase === 'frage' && U.m === 'hoeren' && /^[1-4]$/.test(e.key)) { e.preventDefault(); document.querySelectorAll('.option')[e.key - 1]?.click(); }
  else if (U.phase === 'frage' && e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('#drehen')?.click(); }
  else if (U.phase !== 'frage' && e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); weiter(); }
});

// ---------- Hangul- und Hörmodus ----------
const MODI = {
  lesen: { titel: 'Hangul', was: 'gelesen', leer: 'Hier liest du Wörter in Hangul, ohne deutsche Übersetzung.', fertig: 'Für heute alles gelesen' },
  hoeren: { titel: 'Hören', was: 'gehört', leer: 'Hier hörst du ein Wort und tippst auf das passende Bild.', fertig: 'Für heute alles gehört' },
};
const leseVorn = (w) => `<div class="seite vorn kv" id="vorn"><button class="flaeche" id="um" aria-label="Karte umdrehen"></button>${U.neu ? '<span class="marke">Neu</span>' : ''}<span class="ko" lang="ko" style="${groesse(w.ko)}">${esc(w.ko)}</span><button class="hoer" id="wink">${SY.galerie} ${bildHtml(w) ? 'Bild' : 'Hinweis'} zeigen</button></div>`;
const hoerVorn = (w) => {
  const bekannt = woerter.filter((x) => S.stand[x.id] || S.hoeren[x.id]), l = L.auswahl(w, bekannt, GRUND, (x) => x.bild ?? x.p, (a, b) => alleFormen(a).some((f) => glatt(f) === glatt(b.ko)) || klangGleich(a.s ?? aussprache(a.ko), b.s ?? aussprache(b.ko)));
  return `<div class="seite vorn hv" id="vorn">${U.neu ? '<span class="marke">Neu</span>' : ''}<button class="laut-gross" id="vor" aria-label="Wort anhören">${SY.ton}</button><div class="optionen">${l.map((x) => `<button class="option" data-o="${esc(x.id)}">${bildOderLeer(x)}<span${x.de.length > 28 ? ' class="lang"' : ''}>${esc(x.de)}</span></button>`).join('')}</div></div>`;
};
function hoerStart(w) {
  const sag = () => { tonFreigeben(); lies(w); $('#vor')?.classList.add('spielt'); setTimeout(() => $('#vor')?.classList.remove('spielt'), 900); };
  $('#vor').onclick = sag; setTimeout(() => U?.jetzt === w && U.phase === 'frage' && sag(), 280);
  $('.optionen').onclick = (e) => {
    const o = e.target.closest('[data-o]'); if (!o || U.phase !== 'frage') return; still();
    if (o.dataset.o === w.id) return richtig('gewaehlt');
    U.gehoert = woerter.find((x) => x.id === o.dataset.o)?.de ?? ''; falsch('gewaehlt');
  };
}
let extra = false;
/** Im Hörmodus kommen nur Wörter vor, die auch vorgelesen werden können. */
const hoerbar = (w) => !!handyStimme() || mitAufnahme(w, AUFNAHMEN);
const zusatzStapel = (m) => L.zusatzStapel(m === 'hoeren' ? woerter.filter((w) => hoerbar(w) && bildHtml(w)) : woerter, S.stand, S[m], heute());
const zusatzKarten = (m) => { const k = zusatzStapel(m); return extra ? L.extraRunde(k.frei, S[m], heute()) : L.zusatzRunde(k); };
const zusatzUeben = (m) => () => { const st = zusatzKarten(m); extra = false; runde(st, m); };
function zusatzEnde() {
  const { ok, hakte, m } = U, k = zusatzStapel(m), n = Math.min(L.RUNDE, k.faellig.length + k.neu.length); U = null;
  if (S.wahl.toene) klang(true);
  seite.innerHTML = `<div class="ende">${tigerBild({ munter: true, froh: true })}<h1>Runde geschafft!</h1><p class="sub">${mal(ok, 'Karte', 'Karten')} ${MODI[m].was}, ${hakte ? `${hakte}-mal hat es gehakt` : 'ganz ohne Fehler'}.${n ? '' : ' Für heute hast du hier alle Karten durch.'}</p><div class="stapel">${n ? `<button class="kn" id="noch">Noch eine Runde mit ${mal(n, 'Karte', 'Karten')}</button>` : ''}<button class="kn ${n ? 'hell' : ''}" id="zurueck">Fertig</button></div></div>`;
  $('#zurueck').onclick = () => gehe(m); if (n) $('#noch').onclick = () => gehe(m + 'runde');
}
const STUFEN = [['neu', 'light-dark(#c3cbd0,#4d5f69)'], ['am Anfang', 'var(--ro)'], ['wird besser', '#ffb020'], ['sitzt', 'var(--gr)']];
const stufeVon = (e) => (!e ? 0 : e.s >= 4 ? 3 : e.s >= 2 ? 2 : 1);
const zusatzSeite = (m) => () => {
  const M = MODI[m], { frei, faellig, neu } = zusatzStapel(m), n = Math.min(L.RUNDE, faellig.length + neu.length), alle = frei.map((w) => [w, stufeVon(S[m][w.id])]);
  const ex = n ? 0 : L.extraRunde(frei, S[m], heute()).length, zahl = [0, 1, 2, 3].map((s) => alle.filter((x) => x[1] === s).length);
  const bald = woerter.filter((w) => { const e = S.stand[w.id]; return e && !e.p && e.r === 1 && !L.frei(w, S.stand, S[m]); }).length;
  const regel = 'Ein Wort kommt dazu, sobald du es beim normalen Üben an zwei Tagen richtig hattest, im Schnellcheck kanntest oder „Kenne ich schon“ getippt hast.';
  seite.innerHTML = `<header class="titel"><h1>${M.titel}</h1></header>` + (!frei.length
    ? `<div class="ende" style="padding-top:12px">${tigerBild()}<h2>Noch keine Wörter freigeschaltet</h2><p class="sub">${M.leer} ${regel}${bald ? ` ${mal(bald, 'Wort wartet', 'Wörter warten')} schon auf den zweiten Tag.` : ''}</p><div class="stapel"><button class="kn" id="normal">Wörter üben</button>${nochImCheck().length ? '<button class="kn hell" id="zumcheck">Zum Schnellcheck</button>' : ''}</div></div>`
    : `<section class="heute" style="padding-top:8px"><h2>${n ? `${mal(faellig.length + neu.length, 'Karte', 'Karten')} bereit` : M.fertig}</h2><p class="sub">${n ? [faellig.length && `${faellig.length} zum Wiederholen`, neu.length && `${neu.length} neu`].filter(Boolean).join(' und ') : 'Morgen geht es weiter, oder du übst freiwillig.'}</p>
      ${n ? `<button class="kn" id="mstart">Runde mit ${mal(n, 'Karte', 'Karten')} starten</button>` : ex ? `<button class="kn" id="mextra">Extra-Runde mit ${mal(ex, 'Karte', 'Karten')}</button>` : ''}</section>
    ${m === 'lesen' && einrichtenNoetig() ? '<p class="klein sub" style="padding-bottom:18px">Zum Sprechen lädst du einmalig die Spracherkennung, das geht unter „Üben“.</p>' : ''}
    <section class="block"><h2>${mal(alle.length, 'Wort', 'Wörter')} ${m === 'lesen' ? 'zum Lesen' : 'zum Hören'}</h2><div class="anteile" aria-hidden="true">${STUFEN.map(([, c], i) => (zahl[i] ? `<i style="flex:${zahl[i]};background:${c}"></i>` : '')).join('')}</div>
      <div class="zahlen">${STUFEN.map(([t, c], i) => `<div style="--c:${c}"><b>${zahl[i]}</b><span>${t}</span></div>`).join('')}</div>
      <div class="hangul">${alle.slice(0, 300).map(([w, s]) => `<button data-wort="${esc(w.id)}" style="--c:${STUFEN[s][1]}" lang="ko" aria-label="${esc(w.ko)}, ${STUFEN[s][0]}">${esc(w.ko)}</button>`).join('')}</div>${alle.length > 300 ? `<p class="klein sub">und ${alle.length - 300} weitere</p>` : ''}
      <p class="klein sub">${M.leer} ${regel}</p></section>`);
  const an = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
  an('normal', () => gehe('start')); an('zumcheck', () => gehe('check')); an('mstart', () => gehe(m + 'runde')); an('mextra', () => { extra = true; gehe(m + 'runde'); });
};

// ---------- Schnellcheck ----------
let C = null;
const checkBeginn = () => {
  const neu = S.check.z < 2 && !Object.keys(S.stand).length;
  document.body.classList.add('uebt');
  seite.innerHTML = `<div class="ende">${tigerBild({ munter: true })}<h1>${neu ? '안녕! Was kannst du schon?' : 'Schnellcheck'}</h1><p class="sub">Du siehst ein koreanisches Wort nach dem anderen, die wichtigsten zuerst. Tippe „Kenne ich“ oder „Kenne ich nicht“. Du kannst jederzeit aufhören und später weitermachen.</p><p class="sub">Was du kennst, wird übersprungen und erst nach zwei bis drei Wochen noch einmal geprüft. Alles andere lernst du der Reihe nach.</p><div class="stapel"><button class="kn" id="cs">Schnellcheck ${S.check.z > 1 ? 'fortsetzen' : 'starten'}</button><button class="kn hell" id="cw">${neu ? 'Ohne Check anfangen' : 'Zurück'}</button></div></div>`;
  $('#cs').onclick = () => { S.check.z = 2; speichern(); C = { offen: nochImCheck(), i: 0, ja: 0, nein: 0, weg: [] }; checkKarte(); };
  $('#cw').onclick = () => { S.check.z = Math.max(1, S.check.z); speichern(); gehe('start'); };
};
function checkKarte() {
  const w = C.offen[C.i]; if (!w) return checkEnde();
  seite.innerHTML = `<div class="ueben">${oben(C.i / C.offen.length, `Wort ${C.i + 1} von ${C.offen.length}`, C.i + 1, 'Wörter geprüft')}
  <div class="buehne"><div class="karte"><div class="seite vorn kv" id="vorn"><span class="ko" lang="ko" style="${groesse(w.ko)}">${esc(w.ko)}</span>${w.g ? `<span class="lesung">Grundform: <span lang="ko">${esc(w.g)}</span></span>` : ''}
    <button class="hoer" id="wink">${SY.galerie} Bedeutung zeigen</button></div></div></div>
  <div class="unten"><p class="hinweis" aria-live="polite">Weißt du, was das heißt?</p><div class="zwei"><button class="kn hell" id="cn">Kenne ich nicht</button><button class="kn gruen" id="cj">Kenne ich</button></div>
  <div class="reihe"><button class="leise" id="cr" ${C.weg.length ? '' : 'disabled'}>Rückgängig</button><button class="leise" id="ce">Für heute reicht’s</button></div></div></div>`;
  $('#raus').onclick = $('#ce').onclick = checkEnde;
  $('#wink').onclick = () => { $('#wink').outerHTML = `${bildHtml(w) ? `<span class="bild">${bildHtml(w)}</span>` : ''}<span class="de klein2">${esc(w.de)}</span>${w.h ? `<span class="sub">${esc(w.h)}</span>` : ''}`; };
  const weiter = (kennt) => {
    // Je mehr bekannt sind, desto weiter verteilen sich die Kontrollen, damit später nicht alle am selben Tag kommen.
    if (kennt) { const e = L.bekannt(heute()); e.d = heute() + 14 + Math.floor(Math.random() * Math.max(8, C.ja / 12)); delete e.g; S.stand[w.id] = e; C.ja++; } else { S.check.nein.push(w.id); C.nein++; }
    C.weg.push([w.id, kennt]); C.i++; speichern(); checkKarte();
    const l = C.weg.slice(-12); if (l.length === 12 && l.filter((x) => !x[1]).length === 10 && !C.sagt) { C.sagt = true; melde('Ab hier ist dir vieles neu. Du kannst jetzt gut aufhören und mit dem Lernen anfangen.', 'Aufhören', checkEnde, 8000); }
  };
  $('#cj').onclick = () => weiter(true); $('#cn').onclick = () => weiter(false);
  $('#cr').onclick = () => { const [id, k] = C.weg.pop(); if (k) { delete S.stand[id]; C.ja--; } else { S.check.nein = S.check.nein.filter((x) => x !== id); C.nein--; } C.i--; speichern(); checkKarte(); };
}
function checkEnde() {
  const { ja, nein } = C, rest = nochImCheck().length; C = null; $('#meldung').replaceChildren();
  if (!ja && !nein) return gehe('start');
  seite.innerHTML = `<div class="ende">${tigerBild({ munter: true, froh: ja > 0 })}<h1>${ja ? `${mal(ja, 'Wort', 'Wörter')} kennst du schon` : 'Dann fangen wir vorne an'}</h1><p class="sub">${ja ? 'Sie kommen frühestens in zwei Wochen zur Kontrolle und sind im Hangul- und im Hörmodus schon frei. ' : ''}${rest ? 'Den Check kannst du unter „Dein Lernplan“ jederzeit fortsetzen.' : 'Damit hast du den ganzen Plan geprüft.'}</p><div class="stapel"><button class="kn" id="zurueck">Zum Lernen</button></div></div>`;
  $('#zurueck').onclick = () => gehe('start');
}

// ---------- Wörter ----------
let filter = 'plan', suche = '';
const stufeFarbe = (e) => (e.s >= 4 ? 'var(--gr)' : e.s >= 2 ? '#ffb020' : 'var(--ro)');
const stufe = (e) => (!e ? '' : e.p ? '<span>pausiert</span>' : `<div class="stufe" style="--c:${stufeFarbe(e)}" role="img" aria-label="Stufe ${e.s} von 6">${[1, 2, 3, 4, 5, 6].map((i) => `<i class="${i <= Math.max(1, e.s) ? 'an' : ''}"></i>`).join('')}</div>`);
const zeile = (w) => `<div class="zeile"><span class="b">${bildOderLeer(w)}</span><button class="t" data-wort="${esc(w.id)}"><b lang="ko">${esc(w.ko)}</b><span>${w.g ? `<span lang="ko">${esc(w.g)}</span> · ` : ''}${esc(w.de)}</span>${stufe(S.stand[w.id])}</button><button class="rund" data-ton="${esc(w.id)}" aria-label="${esc(w.ko)} anhören">${SY.ton}</button></div>`;
seite.addEventListener('click', (e) => {
  const t = e.target.closest('[data-ton]'), w = e.target.closest('[data-wort]');
  if (t) { tonFreigeben(); lies(woerter.find((x) => x.id === t.dataset.ton)); }
  if (w) einzeln(woerter.find((x) => x.id === w.dataset.wort));
});
function liste() {
  const chips = [['plan', 'Lernplan'], ['alle', 'Alle'], ['schwer', 'Schwierig'], ['sitzt', 'Sitzt'], ...(S.eigene.length ? [['eigene', 'Eigene']] : []), ...THEMEN];
  if (!chips.some((c) => c[0] === filter)) filter = 'plan';
  seite.innerHTML = `<header class="titel"><h1>Wörter</h1></header><input type="search" id="suche" placeholder="Deutsch oder Koreanisch" aria-label="Wörter suchen" value="${esc(suche)}" autocomplete="off">
  <div class="chips" role="group" aria-label="Auswahl">${chips.map(([i, n, p]) => `<button class="chip" data-f="${i}" aria-pressed="${i === filter}">${p ? svg(BILDER[p]) : ''}${esc(n)}</button>`).join('')}</div><div id="treffer"></div>`;
  const zeigen = () => {
    const q = suche.trim().toLowerCase(), h = glatt(q), thema = THEMEN.find((t) => t[0] === filter);
    const l = woerter.filter((w) => { const e = S.stand[w.id];
      if (q) return w.de.toLowerCase().includes(q) || (h && hatKoreanisch(h) && alleFormen(w).some((f) => glatt(f).includes(h)));
      return filter === 'alle' || (filter === 'schwer' ? L.schwierig(e) : filter === 'sitzt' ? L.sitzt(e) : w.t === filter); });
    const rang = (w) => (w.de.toLowerCase() === q || alleFormen(w).some((f) => glatt(f) === h) ? 0 : w.de.toLowerCase().startsWith(q) || glatt(w.ko).startsWith(h) ? 1 : 2);
    if (q) l.sort((a, b) => rang(a) - rang(b));
    if (filter === 'schwer' && !q) l.sort((a, b) => L.schwaeche(S.stand[b.id]) - L.schwaeche(S.stand[a.id]));
    if (filter === 'plan' && !q) return planListe();
    const an = thema && !S.wahl.aus.includes(filter);
    $('#treffer').innerHTML = (thema && !q ? `<button class="schalter" role="switch" id="thema" aria-checked="${an}"><span>Neue Wörter aus diesem Thema lernen</span><i></i></button>` : '')
      + (l.slice(0, 120).map(zeile).join('') || `<p class="sub" style="padding:28px 0">${q ? 'Kein Wort gefunden. Unter „Neu“ kannst du es selbst anlegen.' : filter === 'schwer' ? 'Zurzeit macht dir kein Wort Probleme.' : 'Hier ist noch nichts. Übe ein paar Tage, dann füllt sich die Liste.'}</p>`)
      + (l.length > 120 ? `<p class="sub" style="padding:18px 0">${l.length - 120} weitere: Wähle ein Thema oder suche.</p>` : '');
    const t = $('#thema'); if (t) t.onclick = () => { S.wahl.aus = an ? [...S.wahl.aus, filter] : S.wahl.aus.filter((x) => x !== filter); speichern(); zeigen(); };
  };
  $('#suche').oninput = (e) => { suche = e.target.value; zeigen(); };
  $('.chips').onclick = (e) => { const c = e.target.closest('[data-f]'); if (!c) return; filter = c.dataset.f; suche = ''; $('#suche').value = ''; for (const x of document.querySelectorAll('.chip')) x.setAttribute('aria-pressed', x === c); zeigen(); };
  zeigen(); $(`.chip[data-f="${filter}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function planListe() {
  const { l, jetzt } = L.etappen(GRUND, S.stand, S.wahl.aus);
  $('#treffer').innerHTML = `<p class="klein sub" style="padding:14px 0">Der Plan beginnt mit den häufigsten und leichtesten Wörtern; Seltenes und Abstraktes kommt später. Themen, die du ausschaltest, werden übersprungen. Eigene Wörter kommen vor dem Plan dran.</p>`
    + l.map((e) => `<details class="stufen" data-e="${e.nr - 1}"><summary><span><b>Etappe ${e.nr}</b><small>${e === jetzt ? 'Hier bist du gerade: ' : ''}${e.da ? `${e.da} von ${e.w.length} begonnen${e.sitzt ? `, ${e.sitzt} sitzen` : ''}` : mal(e.w.length, 'neues Wort', 'neue Wörter')}</small></span></summary><div></div></details>`).join('');
  for (const d of document.querySelectorAll('.stufen')) {
    const fuellen = () => { if (d.open && !d.lastElementChild.childElementCount) d.lastElementChild.innerHTML = l[d.dataset.e].w.map(zeile).join(''); };
    d.ontoggle = fuellen; if (l[d.dataset.e] === jetzt) { d.open = true; fuellen(); }
  }
}
const neuZeichnen = () => ({ start, woerter: liste, lesen: zusatzSeite('lesen'), hoeren: zusatzSeite('hoeren') }[ansicht]?.());
const kurz = (s) => (s.length > 42 ? s.slice(0, 40).trim() + '…' : s);
function einzeln(w) {
  const e = S.stand[w.id], tage = e && e.d - heute(), gleiche = woerter.filter((x) => x !== w && glatt(x.ko) === glatt(w.ko));
  zeigeBlatt(`<div class="gross">${bildHtml(w) ? `<span class="bild">${bildHtml(w)}</span>` : ''}<span class="ko" lang="ko"${w.ko.length > 12 ? ' style="font-size:28px"' : ''}>${esc(w.ko)}</span>${beides(w)}<h2>${esc(w.de)}</h2>${w.h ? `<p class="sub">${esc(w.h)}</p>` : ''}
    <p class="sub">${!e ? 'Noch nicht geübt' : e.p ? 'Pausiert: kommt nicht mehr dran' : `${e.r}-mal richtig, ${e.f}-mal falsch. ${tage <= 0 ? 'Heute dran' : tage === 1 ? 'Morgen wieder dran' : `In ${tage} Tagen wieder dran`}`}</p>${['lesen', 'hoeren'].map((m) => (S[m][w.id] ? `<p class="sub">${MODI[m].titel}: ${S[m][w.id].r}-mal richtig, ${S[m][w.id].f}-mal falsch</p>` : '')).join('')}${gleiche.length ? `<p class="sub klein">Schreibt sich genauso: ${gleiche.map((x) => esc(x.de)).join('; ')}</p>` : ''}</div>
  <div class="stapel"><button class="kn blau" id="ton">${SY.ton} Anhören</button><div class="zwei"><button class="kn hell" id="pause">${e?.p ? 'Wieder üben' : 'Pausieren'}</button>${w.eigen ? '<button class="kn hell" id="aendern">Ändern</button>' : e ? '<button class="kn hell" id="neu">Neu lernen</button>' : '<button class="kn hell" id="kann">Kenne ich</button>'}</div>${w.eigen ? '<button class="leise" id="loeschen">Wort löschen</button>' : ''}</div>`, (b) => {
    const an = (id, f) => { const k = $('#' + id, b); if (k) k.onclick = f; };
    an('ton', () => { tonFreigeben(); lies(w); });
    an('pause', () => { const x = S.stand[w.id] ??= { s: 0, d: heute(), r: 0, f: 0, z: 0 }; if (x.p) { delete x.p; if (!x.r && !x.f) delete S.stand[w.id]; } else x.p = 1; speichern(); b.close(); neuZeichnen(); });
    an('neu', () => { const alt = S.stand[w.id]; delete S.stand[w.id]; speichern(); b.close(); neuZeichnen(); melde(`„${kurz(w.de)}“ beginnt von vorn.`, 'Rückgängig', () => { S.stand[w.id] = alt; speichern(); neuZeichnen(); }); });
    an('kann', () => { S.stand[w.id] = L.bekannt(heute()); speichern(); b.close(); neuZeichnen(); melde(`„${kurz(w.de)}“ kommt erst in zwei bis drei Wochen zur Kontrolle.`, 'Rückgängig', () => { delete S.stand[w.id]; speichern(); neuZeichnen(); }); });
    an('aendern', () => bearbeiten(w));
    an('loeschen', () => { const i = S.eigene.indexOf(w), alt = S.stand[w.id], altM = ['lesen', 'hoeren'].map((m) => [m, S[m][w.id]]); S.eigene.splice(i, 1); delete S.stand[w.id]; for (const [m] of altM) delete S[m][w.id]; sammeln(); speichern(); b.close(); neuZeichnen(); melde(`„${kurz(w.de)}“ gelöscht.`, 'Rückgängig', () => { S.eigene.splice(i, 0, w); if (alt) S.stand[w.id] = alt; for (const [m, x] of altM) if (x) S[m][w.id] = x; sammeln(); speichern(); neuZeichnen(); }); });
  });
}

// ---------- Hinzufügen ----------
const eigenId = (ko, g, de) => { const id = `eigen:${glatt(g || ko)}`; return S.eigene.some((w) => w.id === id) ? `${id}/${glatt(de).slice(0, 30)}` : id; };
const teileDe = (s) => s.toLowerCase().split(/[,;/]/).map((x) => x.trim().replace(/\s+sein$/, '')).filter(Boolean);
/** Schon vorhandene Wörter mit dieser Schreibung; das mit gleicher Bedeutung zuerst. */
function gibtEs(ko, g, de = '') {
  const f = new Set([ko, g].filter(Boolean).map(glatt)), d = new Set(teileDe(de)), passt = (w) => teileDe(w.de).some((x) => d.has(x));
  return woerter.filter((w) => [w.ko, w.g].some((x) => x && f.has(glatt(x)))).sort((a, b) => passt(b) - passt(a)).map((w) => ({ w, gleich: passt(w) || !!w.eigen }));
}
let FUND = null;                                                                 // die Trefferliste, die gerade zu sehen ist
function hinzu() {
  FUND = null;
  seite.innerHTML = `<header class="titel"><h1>Vokabeln hinzufügen</h1><p class="sub">Eigene Wörter kommen als Nächstes dran, noch vor dem Lernplan.</p></header>
  <section class="stapel" style="padding-bottom:26px"><h2>Aus einem Foto</h2><p class="klein sub">Nimm eine Vokabelliste, eine Buchseite oder einen Screenshot. Die App liest Wörter und Sätze, übersetzt sie und zeigt dir, was schon dabei ist. Das Bild bleibt auf dem Handy.</p>
  <div class="zwei"><button class="kn" id="kam">${SY.kamera} Foto</button><button class="kn hell" id="gal">${SY.galerie} Galerie</button></div><input type="file" id="f1" accept="image/*" capture="environment" hidden><input type="file" id="f2" accept="image/*" hidden></section>
  <section class="block"><h2>Von Hand</h2><div id="hand"></div></section>`;
  for (const [k, f] of [['kam', 'f1'], ['gal', 'f2']]) { $('#' + k).onclick = () => $('#' + f).click(); $('#' + f).onchange = (e) => e.target.files[0] && ausschnitt(e.target.files[0]); }
  formular($('#hand'), {}, (w) => { neuesWort(w); melde(`„${w.de}“ ist im Stapel.`); hinzu(); }, 'Wort hinzufügen');
}
/** Aus den Angaben wird eine Karte wie im Grundwortschatz, mit Aussprache und förmlicher Form. */
function karteAus({ de, ko, g, p, bild }) {
  const s = aussprache(ko);
  return { de, ko, ...(g && g !== ko ? { g, a: [foermlich(g)].filter(Boolean) } : {}), ...(s !== ko && !klangGleich(s, ko) ? { s } : {}), ...(p ? { p } : {}), ...(bild ? { bild } : {}) };
}
function neuesWort(x) {
  if (gibtEs(x.ko, x.g, x.de)[0]?.gleich) return false;
  S.eigene.push({ id: eigenId(x.ko, x.g, x.de), t: 'eigene', eigen: 1, ...karteAus(x) }); sammeln(); speichern(); return true;
}
function formular(ort, w, fertig, knopf) {
  let wahl = { p: w.p, bild: w.bild }, selbst = !!(w.p || w.bild);
  ort.innerHTML = `<form class="stapel" novalidate><label class="feld">Deutsch<input type="text" id="wde" value="${esc(w.de)}" maxlength="120" autocomplete="off"></label><p class="klein sub" id="wen2" hidden></p><div class="chips" id="vor" style="margin-block:0" hidden></div>
  <label class="feld">Koreanisch<input type="text" id="wko" lang="ko" value="${esc(w.g ?? w.ko)}" maxlength="50" autocomplete="off" autocapitalize="none"></label><button type="button" class="kn hell" id="wueb" hidden></button>
  <label class="feld" id="wgf" hidden>Höfliche Alltagsform (nur bei Verben und Adjektiven)<input type="text" id="wh" lang="ko" value="${esc(w.g ? w.ko : '')}" maxlength="40" autocomplete="off" autocapitalize="none"></label>
  <button type="button" class="wahlbild" id="wb"></button><p id="wfehler" style="color:var(--rot)" role="alert" hidden></p><button class="kn">${esc(knopf)}</button></form>`;
  const f = (i) => $('#' + i, ort), zeig = () => { f('wb').innerHTML = `<span class="b">${bildOderLeer(wahl)}</span><span>${wahl.p || wahl.bild ? 'Bild ändern' : 'Bild auswählen'}</span>`; };
  const schlicht = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').trim();
  const bildVon = async (de) => { if (selbst || !de) return; const { bildZu } = await import('./lesen.js'); wahl = { p: (await buch()).de.get(schlicht(de))?.[0]?.p ?? bildZu(de, await alleBilder().catch(() => ({}))) ?? undefined }; zeig(); };
  const englisch = (e) => { f('wen2').hidden = !e?.en || !!f('wde').value; f('wen2').textContent = e?.en ? `Englisch: ${e.en}` : ''; };
  /** Bei Wörtern auf -다 kommt die Alltagsform dazu, aus dem Wörterbuch oder nach der Regel. Nomen wie 바다 bleiben, wie sie sind. */
  const verb = async (setzen) => {
    const ko = f('wko').value.trim(), e = (await buch()).finde(ko), v = e.find((x) => x.g && glatt(x.g) === glatt(ko)), aufDa = ko.length > 1 && ko.endsWith('다') && (!!v || (!e.length && !/\s|니다$/.test(ko) && !/[ᆻᆫ]다$/.test(ko.normalize('NFD'))));   // 갔다 und 갑니다 sind schon gebeugt
    f('wgf').hidden = !aufDa; if (!aufDa) f('wh').value = ''; else if (setzen || !f('wh').value) f('wh').value = v?.ko ?? hoeflich(ko);
    return e[0];
  };
  zeig(); if (w.p && !BILDER[w.p]) alleBilder().then(zeig); if (w.ko) verb(false).then((e) => englisch(w.en ? w : e));
  f('wde').onchange = async () => {
    const de = f('wde').value.trim(); if (!de) return; f('wen2').hidden = true;
    const k = ((await buch()).de.get(schlicht(de)) ?? []).filter((x, i, l) => l.indexOf(x) === i).slice(0, 6);
    f('vor').hidden = !k.length || !!f('wko').value; f('vor').replaceChildren(...k.map((x) => { const c = Object.assign(document.createElement('button'), { type: 'button', className: 'chip', textContent: x.g ?? x.ko, lang: 'ko' }); c.onclick = () => { f('wko').value = x.g ?? x.ko; f('vor').hidden = true; verb(true); }; return c; })); bildVon(de);
  };
  f('wko').onchange = async () => { if (!f('wko').value.trim()) return; f('vor').hidden = true; const e = await verb(true); if (e && !f('wde').value) { if (e.de) { f('wde').value = e.de; bildVon(e.de); } else englisch(e); }
    const k = f('wueb'); k.hidden = !hatKoreanisch(f('wko').value) || !!f('wde').value.trim(); if (k.hidden) return;
    k.disabled = false; k.textContent = `Übersetzen lassen (lädt einmal ${UEB_MB} MB)`; if (await geladen()) helfen(); };
  // Ist die deutsche Bedeutung nicht bekannt, übersetzt die App selbst.
  const helfen = async () => {
    const ko = f('wko').value.trim(), k = f('wueb'), e = (await buch()).finde(ko)[0]; k.disabled = true; k.textContent = 'Wird übersetzt …'; $('#meldung').replaceChildren();
    try {
      await uebersetze([e?.en ? { en: e.en, verb: !!e.g } : { ko }], async (_, de) => {
        if (f('wko').value.trim() !== ko || f('wde').value.trim()) return; f('wde').value = de;
        const [{ satzBild }, { zerlege }] = await Promise.all([import('./lesen.js'), import('./satz.js')]), p = e ? null : satzBild(zerlege(ko, await buch()).woerter); if (p && !selbst) { wahl = { p }; if (!BILDER[p]) await alleBilder().catch(() => {}); zeig(); } else bildVon(de);
      }, (p) => { if (p < 1) k.textContent = `Übersetzer wird geladen, ${Math.round(p * 100)} %`; });
      k.hidden = true;
    } catch (x) { console.error(x); k.disabled = false; k.textContent = 'Nochmal versuchen'; melde('Das Übersetzen hat nicht geklappt. Beim ersten Mal brauchst du dafür Internet.', null, null, 8000); }
  };
  f('wueb').onclick = helfen;
  f('wb').onclick = () => bildWaehlen(f('wde').value, (x) => { selbst = true; wahl = x; zeig(); });
  $('form', ort).onsubmit = async (e) => {
    e.preventDefault(); const de = f('wde').value.trim(), grund = f('wko').value.trim().replace(/\s+/g, ' ').replace(/(?<=.)[.!…]+$/, ''); if (grund.endsWith('다') && f('wgf').hidden) await verb(false);
    const alltag = f('wgf').hidden ? '' : f('wh').value.trim(), ko = alltag || grund, g = alltag && alltag !== grund ? grund : undefined;
    const da = gibtEs(ko, g, de).find((x) => x.gleich && x.w !== w && x.w.id !== w.id)?.w;
    const fehler = !hatKoreanisch(grund) ? 'Das koreanische Wort fehlt, geschrieben in Hangul.' : !nurKoreanisch(ko) || !nurKoreanisch(grund) ? 'Im koreanischen Feld darf nur Hangul stehen.' : !de ? 'Das deutsche Wort fehlt.' : da ? `„${da.ko}“ gibt es schon („${da.de}“).` : '';
    f('wfehler').hidden = !fehler; f('wfehler').textContent = fehler; if (!fehler) fertig({ de, ko, g, ...wahl });
  };
}
function bearbeiten(w) {
  zeigeBlatt('<h2>Wort ändern</h2><div id="aend"></div><button class="leise" data-zu>Abbrechen</button>', (b) => formular($('#aend', b), w, (x) => {
    const alt = w.id, st = ['stand', 'lesen', 'hoeren'].map((m) => { const e = S[m][alt]; delete S[m][alt]; return [m, e]; }), gleich = glatt(x.g ?? x.ko) === glatt(w.g ?? w.ko);
    for (const c of Object.keys(w)) delete w[c];
    Object.assign(w, { id: gleich ? alt : eigenId(x.ko, x.g, x.de), t: 'eigene', eigen: 1 }, karteAus(x)); for (const [m, e] of st) if (e && (gleich || m === 'stand')) S[m][w.id] = e; speichern(); b.close(); neuZeichnen();
  }, 'Speichern'));
}
async function bildWaehlen(q, fertig) {
  const alt = blatt.open ? [...blatt.childNodes] : null, klick = blatt.onclick;
  const alle = await alleBilder(), { bilderSuche } = await import('./lesen.js');
  const zurueck = () => { if (alt) { blatt.replaceChildren(...alt); blatt.onclick = klick; } else blatt.close(); };
  blatt.replaceChildren();
  zeigeBlatt(`<h2>Bild auswählen</h2><input type="search" id="bq" aria-label="Bilder suchen" placeholder="Zum Beispiel Tasse" value="${esc(q)}"><div class="gitter" id="bg"></div><div class="zwei"><button class="kn hell" id="bf">${SY.galerie} Eigenes</button><button class="kn hell" id="bo">Ohne Bild</button></div><button class="leise" id="bz">Zurück</button><input type="file" id="bd" accept="image/*" hidden>`, (b) => {
    const zeig = () => { let n = bilderSuche($('#bq', b).value, alle); const nix = !n.length; if (nix) n = bilderSuche('', alle); $('#bg', b).innerHTML = (nix ? '<p class="sub klein" style="grid-column:1/-1">Dazu gibt es kein Bild. Such nach einem ähnlichen Wort oder nimm ein eigenes.</p>' : '') + n.map((x) => `<button type="button" data-p="${esc(x)}" aria-label="${esc(alle[x][0].split(' ').slice(0, 3).join(' '))}">${svg(alle[x][1])}</button>`).join(''); };
    zeig(); $('#bq', b).oninput = zeig; $('#bg', b).onclick = (e) => { const k = e.target.closest('[data-p]'); if (k) { zurueck(); fertig({ p: k.dataset.p }); } };
    $('#bo', b).onclick = () => { zurueck(); fertig({}); }; $('#bz', b).onclick = zurueck; $('#bf', b).onclick = () => $('#bd', b).click();
    $('#bd', b).onchange = async (e) => { try { const i = await createImageBitmap(e.target.files[0]), s = Math.min(i.width, i.height), c = document.createElement('canvas'); c.width = c.height = 360; c.getContext('2d').drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, 360, 360); zurueck(); fertig({ bild: c.toDataURL('image/jpeg', 0.8) }); } catch { melde('Dieses Bild lässt sich nicht öffnen.'); } };
  });
}
async function ausschnitt(datei) {
  let bild; try { bild = await createImageBitmap(datei); } catch { return melde('Dieses Bild lässt sich nicht öffnen.'); }
  const a = { x: 0.03, y: 0.03, b: 0.94, h: 0.94 };
  seite.innerHTML = `<header class="titel"><h1>Ausschnitt wählen</h1><p class="sub">Zieh die Ecken so, dass nur der Text im Rahmen ist, den du lernen möchtest.</p></header><div class="schnitt"><canvas></canvas><div class="rahmen">${['0 0', '1 0', '0 1', '1 1'].map((e) => `<i data-e="${e}" style="left:${e[0] * 100}%;top:${e[2] * 100}%"></i>`).join('')}</div></div><div class="stapel" style="padding:18px 0"><button class="kn" id="lesen">Vokabeln erkennen</button><button class="leise" id="ab">Abbrechen</button></div><div id="stand"></div>`;
  const c = $('.schnitt canvas'), r = $('.rahmen'), f = Math.min(1, 1200 / bild.width); c.width = bild.width * f; c.height = bild.height * f; c.getContext('2d').drawImage(bild, 0, 0, c.width, c.height);
  const zeig = () => Object.assign(r.style, { left: a.x * 100 + '%', top: a.y * 100 + '%', width: a.b * 100 + '%', height: a.h * 100 + '%' }); zeig();
  r.onpointerdown = (e) => {
    r.setPointerCapture(e.pointerId); const b = c.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, v = { ...a }, ecke = e.target.dataset.e?.split(' ').map(Number);
    const g = (x, u, o) => Math.max(u, Math.min(o, x));
    r.onpointermove = (m) => { const dx = (m.clientX - x0) / b.width, dy = (m.clientY - y0) / b.height;
      if (!ecke) { a.x = g(v.x + dx, 0, 1 - v.b); a.y = g(v.y + dy, 0, 1 - v.h); }
      else { if (ecke[0]) a.b = g(v.b + dx, 0.1, 1 - v.x); else { a.x = g(v.x + dx, 0, v.x + v.b - 0.1); a.b = v.x + v.b - a.x; } if (ecke[1]) a.h = g(v.h + dy, 0.04, 1 - v.y); else { a.y = g(v.y + dy, 0, v.y + v.h - 0.04); a.h = v.y + v.h - a.y; } } zeig(); };
    r.onpointerup = r.onpointercancel = () => { r.onpointermove = null; };
  };
  $('#ab').onclick = hinzu;
  $('#lesen').onclick = async () => {
    const k = $('#lesen'); k.disabled = true; k.textContent = 'Wird gelesen …'; const st = $('#stand'); st.innerHTML = '<div class="balken"><i style="width:4%"></i></div><p class="sub klein" style="margin-top:8px">Beim ersten Mal lädt die App dafür rund 7 MB.</p>';
    try {
      const m = await import('./lesen.js'), [b, alle] = await Promise.all([buch(), alleBilder()]);
      const { text: t, unsicher } = await m.textAus(m.vorbereiten(bild, a), (p) => { const i = $('#stand i'); if (i) i.style.width = 4 + p * 96 + '%'; }, b);
      if (ansicht !== 'neu' || !k.isConnected) return;
      gefunden(m.vorschlaege(t, b, unsicher).map((v) => schonDa({ ...v, p: v.p ?? (v.de ? m.bildZu(v.de, alle) : null) ?? undefined })), t, (de) => m.bildZu(de, alle) ?? undefined);
    } catch (e) { console.error(e); st.innerHTML = ''; k.disabled = false; k.textContent = 'Vokabeln erkennen'; melde('Das Bild ließ sich nicht lesen. Beim ersten Mal brauchst du dafür Internet.', null, null, 8000); }
  };
}
/** Gibt es das Wort schon? Bei mehreren Bedeutungen einer Schreibung bleiben alle stehen. */
function schonDa(v) {
  const da = (v.id && woerter.find((w) => w.id === v.id && (!v.de || v.mehr || w.de === v.de || gibtEs(v.ko, v.g, v.de)[0]?.gleich))) || gibtEs(v.ko, v.g, v.de).find((x) => x.gleich || !v.de)?.w;
  return Object.assign(v, da ? { ko: da.ko, g: da.g, de: v.mehr ? v.de : da.de, p: da.p, bild: da.bild, da: true } : { da: false });
}
function gefunden(l, gelesen = '', bildFuer = () => undefined) {
  FUND = l; let phase = '';                                                       // '', 'frage', 'laedt' oder 'fehler'
  const fertig = (v) => v.an && !v.da && v.de, offen = () => l.filter((v) => !v.da && !v.de), hier = () => FUND === l && ansicht === 'neu';
  const kasten = () => {
    const n = offen().length; if (!n || !phase) return '';
    if (phase === 'laedt') return '<section class="ueber"><h2 id="uet">Wird übersetzt …</h2><div class="balken"><i id="uei" style="width:3%"></i></div></section>';
    return `<section class="ueber"><h2>${phase === 'fehler' ? 'Das hat nicht geklappt' : 'Soll die App übersetzen?'}</h2><p class="klein sub">${phase === 'fehler' ? 'Prüfe die Verbindung und versuch es noch einmal.' : `Dafür lädt sie einmal rund ${UEB_MB} MB, am besten im WLAN. Danach übersetzt sie direkt auf dem Handy, auch ohne Internet.`}</p><button class="kn" id="ueb">${phase === 'fehler' ? 'Nochmal versuchen' : 'Übersetzer laden'}</button></section>`;
  };
  const uebersetzen = async () => {
    const o = offen(); phase = 'laedt'; zeig();
    try {
      await uebersetze(o.map((v) => (v.en ? { en: v.en, verb: !!v.g } : { ko: v.satz ?? v.ko })), (i, de) => {
        const v = o[i]; if (v.de || !de) return; v.de = de; v.auto = true; v.p ??= bildFuer(de);
        schonDa(v); if (hier()) zeig();
      }, (p) => { if (hier() && p < 1 && $('#uei')) { $('#uei').style.width = 3 + p * 97 + '%'; $('#uet').textContent = p < 0.99 ? `Übersetzer wird geladen, ${Math.round(p * 100)}\u00a0%` : 'Gleich fertig …'; } });
      phase = ''; navigator.storage?.persist?.().catch(() => {});
    } catch (e) { console.error(e); phase = 'fehler'; }
    if (hier()) zeig();
  };
  const zeile = (v, i) => {
    const hinweis = v.da ? 'schon dabei' : !v.de ? (phase === 'laedt' ? 'wird übersetzt …' : 'Übersetzung fehlt') : v.auto ? 'automatisch übersetzt' : '';
    return `<div class="fund ${!v.da && !v.sicher ? 'pruefe' : ''}"><input type="checkbox" data-i="${i}" aria-label="${esc(v.ko)} übernehmen" ${fertig(v) ? 'checked' : ''} ${v.da || !v.de ? 'disabled' : ''}><span class="b">${bildOderLeer(v)}</span><div><b lang="ko">${esc(v.ko)}</b>${v.g || v.de ? `<span>${[v.g && `<span lang="ko" style="display:inline">${esc(v.g)}</span>`, v.de && esc(v.de)].filter(Boolean).join(' · ')}</span>` : ''}${v.en && !v.da ? `<span>Englisch: ${esc(v.en)}</span>` : ''}${hinweis ? `<em>${hinweis}</em>` : ''}</div>${v.da ? '<span></span>' : `<button class="rund" data-a="${i}" aria-label="${esc(v.ko)} ändern">${SY.stift}</button>`}</div>`;
  };
  const zeig = () => {
    const y = scrollY, roh = gelesen.replace(/\s+/g, ' ').trim().slice(0, 120);
    seite.innerHTML = `<header class="titel"><h1>${l.length ? 'Bitte kurz prüfen' : 'Keine Vokabeln gefunden'}</h1><p class="sub">${l.length ? `Tippe auf den Stift, um etwas zu ändern.${l.some((v) => !v.da && !v.sicher) ? ' Gelb hinterlegte Wörter hat die App vielleicht falsch gelesen.' : ''}` : 'Probier es mit einem schärferen Foto oder einem kleineren Ausschnitt.'}</p>${!l.length && hatKoreanisch(roh) ? `<p class="sub">Gelesen hat die App: <span lang="ko">${esc(roh)}</span></p>` : ''}</header>
    ${kasten()}${l.map(zeile).join('')}
    <div class="stapel" style="padding:20px 0">${l.length ? '<button class="kn" id="dazu"></button>' : ''}<button class="kn hell" id="anders">Anderes Bild</button></div>`;
    scrollTo(0, y);
    const k = $('#dazu'), z = () => { if (k) { const n = l.filter(fertig).length; k.disabled = !n; k.textContent = n ? `${mal(n, 'Karte', 'Karten')} hinzufügen` : l.every((v) => v.da) ? 'Alles schon dabei' : 'Nichts ausgewählt'; } }; z();
    for (const c of document.querySelectorAll('[data-i]')) c.onchange = () => { l[c.dataset.i].an = c.checked; z(); };
    for (const c of document.querySelectorAll('[data-a]')) c.onclick = () => { const v = l[c.dataset.a]; zeigeBlatt('<h2>Karte ändern</h2><div id="aend"></div><button class="leise" data-zu>Abbrechen</button>', (b) => formular($('#aend', b), v, (x) => { for (const c of ['p', 'bild', 'auto', 'g', 'id', 'mehr', 'en']) delete v[c]; Object.assign(v, x, { sicher: true, an: true, da: false }); b.close(); zeig(); }, 'Übernehmen')); };
    $('#anders').onclick = hinzu; if ($('#ueb')) $('#ueb').onclick = uebersetzen;
    if (k) k.onclick = () => { const n = l.filter(fertig).filter(neuesWort).length; melde(`${mal(n, 'Karte', 'Karten')} hinzugefügt. Sie ${n === 1 ? 'kommt' : 'kommen'} als Nächstes dran.`); gehe('start'); };
  };
  zeig(); scrollTo(0, 0);
  if (offen().length) geladen().then((da) => { if (!hier()) return; if (da) uebersetzen(); else { phase = 'frage'; zeig(); } });
}

// ---------- Einstellungen ----------
function einstellungen() {
  const w = S.wahl, sch = (k, t, s = '') => `<button class="schalter" role="switch" data-s="${k}" aria-checked="${w[k]}"><span>${t}${s ? `<small>${s}</small>` : ''}</span><i></i></button>`;
  const hs = handyStimme();
  seite.innerHTML = `<header class="titel"><h1>Einstellungen</h1></header>
  <div class="schalter" style="cursor:default"><span>Neue Wörter pro Tag</span><span class="zaehler"><button id="wen" aria-label="Weniger">−</button><b id="nz" aria-live="polite">${w.neu}</b><button id="mehr" aria-label="Mehr">+</button></span></div>
  ${sch('laut', 'Aussprache in Klammern', 'Nur wenn sie von der Schreibung abweicht, etwa 한국말 [한궁말]')}${sch('vorlesen', 'Auch richtige Wörter vorlesen')}${sch('autoMikro', 'Mikrofon von selbst starten', 'Bei jeder neuen Karte, zum freihändigen Üben')}${sch('toene', 'Töne bei richtig und falsch')}
  <section class="block" style="margin-top:10px"><h2>Koreanische Stimme</h2><select id="stimme" aria-label="Koreanische Stimme"><option value="auto">Automatisch</option>${hs ? '<option value="handy">Stimme des Handys</option>' : ''}<option value="eingebaut">Eingebaute Aufnahmen</option></select>
  <p class="klein sub">${hs ? 'Automatisch nutzt die Stimme deines Handys. Klingt sie nicht gut, probier die eingebauten Aufnahmen (einmalig 5 MB).' : 'Dein Handy bietet diesem Browser keine koreanische Stimme ohne Internet an. Deshalb sprechen die eingebauten Aufnahmen (einmalig 5 MB). Eigene Wörter kann nur die Handy-Stimme vorlesen.'}</p>${sch('langsam', 'Langsam vorlesen')}<button class="kn hell" id="probe">${SY.ton} Probe hören</button></section>
  <section class="block"><h2>Schnellcheck</h2><p class="klein sub">Geh den Lernplan durch und überspring, was du schon kannst.</p><button class="kn hell" id="check" ${nochImCheck().length ? '' : 'disabled'}>${S.check.z > 1 ? 'Schnellcheck fortsetzen' : 'Schnellcheck starten'}</button></section>
  <section class="block"><h2>Sicherung</h2><p class="klein sub">Dein Lernstand liegt nur in diesem Browser. Wenn du die Browserdaten löschst oder das Handy wechselst, brauchst du eine Sicherungsdatei.</p><div class="zwei"><button class="kn hell" id="sich">Sichern</button><button class="kn hell" id="wieder">Einspielen</button></div><input type="file" id="sf" accept="application/json,.json" hidden></section>
  <section class="block"><h2>Datenschutz</h2><p class="klein">Stimme, Fotos, eigene Wörter und Lernstand verlassen dein Handy nicht. Die App lädt nur ihre eigenen Dateien; Verbindungen zu anderen Servern sind gesperrt. Es gibt kein Konto, keine Cookies und keine Statistik.</p>
  <p class="klein sub">Spracherkennung: Powered by Moonshine AI</p><details><summary>Quellen und Lizenzen</summary><ul><li>Spracherkennung: <b>Powered by Moonshine AI</b>. <a href="lizenzen/moonshine-NOTICE.txt">This Moonshine AI Model is licensed under the Moonshine AI Community License, Copyright © Moonshine AI Ltd. All Rights Reserved.</a></li><li>Rechenkern: ONNX Runtime von Microsoft (MIT); Sprechpausen: Silero VAD (MIT)</li><li>Eingebaute Stimme: künstlich erzeugt mit Supertonic 2 von Supertone (OpenRAIL-M)</li><li>Wortauswahl: Liste des Nationalen Instituts für koreanische Sprache (KOGL Typ 1) und TOPIK-I-Wortliste; Häufigkeiten aus wordfreq von Robyn Speer (CC BY-SA 4.0)</li><li>Aussprache und englisches Wörterbuch: <a href="https://krdict.korean.go.kr/">Koreanisches Lernwörterbuch</a> des Nationalen Instituts für koreanische Sprache (CC BY-SA 2.0 KR), gekürzt</li><li>Bilder: Fluent Emoji von Microsoft (MIT), Suchwörter von emojibase und Unicode CLDR</li><li>Flaggen: circle-flags von HatScripts (MIT)</li><li>Texterkennung: Tesseract und tesseract.js (Apache 2.0)</li><li>Übersetzer: Modelle von <a href="https://github.com/mozilla/translations">Firefox Translations</a> und <a href="https://github.com/browsermt/bergamot-translator">bergamot-translator</a> (MPL 2.0)</li><li>Schriften: Nunito und eine gekürzte Nanum Gothic (SIL OFL 1.1)</li></ul></details></section>
  <button class="leise" id="weg" style="color:var(--rot)">Lernstand löschen</button>`;
  $('#stimme').value = !hs && w.stimme === 'handy' ? 'auto' : w.stimme; $('#check').onclick = () => gehe('check');
  for (const b of document.querySelectorAll('[data-s]')) b.onclick = () => { const k = b.dataset.s; w[k] = !w[k]; b.setAttribute('aria-checked', w[k]); speichern(); };
  const neu = (d) => () => { w.neu = Math.max(0, Math.min(30, w.neu + d)); $('#nz').textContent = w.neu; speichern(); }; $('#wen').onclick = neu(-1); $('#mehr').onclick = neu(1);
  $('#stimme').onchange = (e) => { w.stimme = e.target.value; speichern(); };
  $('#probe').onclick = () => { tonFreigeben(); lies(GRUND.find((x) => x.id === '안녕하세요')); };
  $('#sich').onclick = () => {
    const a = document.createElement('a'), d = new Date(), n = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = `horangi-sicherung-${n}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); melde('Die Sicherung liegt in deinen Downloads.');
  };
  $('#wieder').onclick = () => $('#sf').click();
  $('#sf').onchange = async (e) => { const d = e.target.files[0]; e.target.value = ''; if (!d) return; try { const x = pruefen(JSON.parse(await d.text())); if (await frage('Sicherung einspielen?', `Sie enthält ${mal(Object.keys(x.stand).length, 'geübtes Wort', 'geübte Wörter')} und ${mal(x.eigene.length, 'eigenes Wort', 'eigene Wörter')}. Dein jetziger Lernstand wird ersetzt.`, 'Einspielen')) { await ersetzen(x); sammeln(); einstellungen(); melde('Sicherung eingespielt.'); } } catch (f) { melde(f instanceof SyntaxError ? 'Das ist keine Sicherung dieser App.' : f.message); } };
  $('#weg').onclick = async () => { if (await frage('Lernstand wirklich löschen?', 'Fortschritt, Tage in Folge und eigene Wörter gehen verloren. Die Einstellungen bleiben.', 'Alles löschen', 'rot')) { await ersetzen({ ...leer(), wahl: S.wahl, check: { z: 1, nein: [] } }); sammeln(); gehe('start'); melde('Du fängst wieder bei null an.'); } };
}

// ---------- Rahmen ----------
const ANSICHTEN = { start, ueben, lesen: zusatzSeite('lesen'), lesenrunde: zusatzUeben('lesen'), hoeren: zusatzSeite('hoeren'), hoerenrunde: zusatzUeben('hoeren'), check: checkBeginn, woerter: liste, neu: hinzu, optionen: einstellungen };
const MENUE = [['start', 'Üben', SY.karten], ['lesen', 'Hangul', SY.lesen], ['hoeren', 'Hören', SY.hoeren], ['woerter', 'Wörter', SY.liste], ['neu', 'Neu', SY.plus], ['optionen', 'Optionen', SY.regler]];
const gehe = (a) => { if (location.hash === '#' + a) zeigen(); else location.hash = a; };
function zeigen() {
  let a = ANSICHTEN[location.hash.slice(1)] ? location.hash.slice(1) : 'start';
  if (a === 'start' && !S.check.z && !Object.keys(S.stand).length) a = 'check';              // allererster Start
  abbrechen(); still(); if (blatt.open) blatt.close();
  if (a !== 'ueben' && !a.endsWith('runde')) { document.body.classList.remove('uebt'); U = null; } C = null;
  ansicht = a; leiste.hidden = false;
  leiste.innerHTML = MENUE.map(([i, n, s]) => `<a href="#${i}" ${i === a ? 'aria-current="page"' : ''}>${s}${n}</a>`).join('');
  if (a === 'ueben' && !heutigerStapel().length) return gehe('start');
  if (a.endsWith('runde') && !zusatzKarten(a.slice(0, -5)).length) return gehe(a.slice(0, -5));
  ANSICHTEN[a](); scrollTo(0, 0);
}
let tagJetzt = heute();
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { abbrechen(); still(); return; }
  const neuerTag = tagJetzt !== heute(); tagJetzt = heute();
  if ((await auffrischen().catch(() => false)) || neuerTag) { sammeln(); if (['start', 'woerter', 'lesen', 'hoeren'].includes(ansicht) || (U && neuerTag)) zeigen(); }
});
addEventListener('hashchange', zeigen);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installieren = e; if (ansicht === 'start') start(); });
addEventListener('appinstalled', () => { installieren = null; if (ansicht === 'start') start(); melde('Installiert. Du findest den Tiger auf deinem Startbildschirm.'); });

// Android nennt seine Stimmen erst kurz nach dem Start; danach stimmen Downloadgröße und Hörmodus.
if ('speechSynthesis' in window) {
  let da = !!handyStimme();
  speechSynthesis.addEventListener?.('voiceschanged', () => { const n = !!handyStimme(); if (n !== da) { da = n; if (['start', 'hoeren', 'optionen'].includes(ansicht) && !blatt.open) (ansicht === 'optionen' ? zeigen : neuZeichnen)(); } });
}
async function bereitschaft() {
  if (!('serviceWorker' in navigator)) return;
  const hatte = !!navigator.serviceWorker.controller; let laedt = false, will = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((hatte || will) && !laedt) { laedt = true; location.reload(); } });
  const r = await navigator.serviceWorker.register('sw.js');
  const anbieten = (w) => melde('Es gibt eine neue Version.', 'Aktualisieren', () => { will = true; w.postMessage('jetzt'); }, 0);
  if (r.waiting && hatte) anbieten(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) anbieten(w); }); });
}
try {
  const [d, b] = await Promise.all([holen('data/woerter.json'), holen('data/bilder.json'), modelleDa(), mund.liste().then((l) => { AUFNAHMEN = l.worte; }).catch(() => {}), laden().catch((e) => { console.error(e); melde('Dein Lernstand ist in diesem Fenster nicht erreichbar, zum Beispiel im privaten Modus.', null, null, 0); })]);
  GRUND = d.woerter; THEMEN = d.themen; BILDER = b; sammeln();
  if (S.eigene.some((w) => w.p && !BILDER[w.p])) await alleBilder().catch(() => {});
  zeigen(); bereitschaft().catch(console.error); stimmeTauschen().catch(console.error);
} catch (e) { console.error(e); seite.innerHTML = '<p class="warte">Die App konnte nicht geladen werden. Prüfe die Verbindung und lade die Seite neu.</p>'; }
