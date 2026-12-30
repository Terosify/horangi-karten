// Koreanische Sätze zerlegen: Partikeln abtrennen und gebeugte Verben auf ihre Grundform zurückführen.
import { glatt } from './abgleich.js';

const auf = (s) => s.normalize('NFD'), zu = (s) => s.normalize('NFC');
const HART = /[ᆨ-ᇂ]$/;                                                              // endet auf einen Konsonanten
// Was hinter dem Stamm stehen darf: S = 먹-, A = 먹어-, U = 먹으-, R = 만드- (das ㄹ fällt weg)
const DANACH = {
  S: /^(고(요|서|는|도)?|지(요|만|만요|마|는|도|를|마세요|않.*)?|죠|네요?|는(데|데요|지|지요|군요|다|다고|걸|걸요)?|다(고|가|는|면|니|요)?|습니(다|까|다만)|자(고|마자|요)?|기.{0,2}|게(요|도)?|겠.*|거(나|든|든요|든지)|도록|던(데|데요)?|니(까)?|냐(고)?|나(요)?|잖아요?|군요?|구나)$/,
  A: /^($|요|서|도|야|라|주|줘|줬|드|보|봐|봤|본|볼|버|있|져|졌|지|진|놓|둬|오|와|왔|가|갔|ᆻ(어|습니|다|고|지|는|네|던|을|으|거|기|었|죠|잖|군|나|니|냐))/,
  U: /^(ᆫ(다|데|가|지|$)|ᆯ(게|까|래|거|수|지|때|텐|$)|ᆷ(은|을|이|도|과|에)?$|ᆸ(니|시)|면|며|니까|러|려|세|시|셔|셨|신|실|십|므로|라|나)/,
  R: /^(ᆫ(다|데|가|지|$)|ᆯ(게|까|래|거|수|지|때|텐|$)|ᆸ(니|시)|는|네|니|나|세|시|셔|셨|신|실|십|오)/,
};
/** Alle Stämme der Verben und Adjektive im Wörterbuch, einmal aufgebaut. */
function staemme(buch) {
  if (buch.staemme) return buch.staemme;
  const m = new Map(), da = new Set();
  const dazu = (k, art, w) => { if (k.length < 2) return; if (!m.has(k)) m.set(k, []); m.get(k).push([art, w]); };
  for (const l of buch.ko.values()) for (const w of l) {
    if (!w.g?.endsWith('다') || da.has(w)) continue; da.add(w);
    const S = auf(glatt(w.g).slice(0, -1)), A = /요$/.test(w.ko) ? auf(glatt(w.ko).slice(0, -1)) : '', ohne = S.slice(0, -1), e = S.at(-1);
    dazu(S, 'S', w); if (A) dazu(A, 'A', w);
    if (!HART.test(S)) dazu(S, 'U', w);
    else if (e === 'ᆯ') { dazu(S, 'U', w); dazu(ohne, 'R', w); }
    else if (e === 'ᆸ' && !A.startsWith(S)) dazu(ohne + auf('우'), 'U', w);
    else if (e === 'ᆮ' && !A.startsWith(S)) dazu(ohne + 'ᆯ' + auf('으'), 'U', w);
    else if (e === 'ᆺ' && !A.startsWith(S)) dazu(ohne + auf('으'), 'U', w);
    else if (e === 'ᇂ' && !A.startsWith(S)) dazu(ohne, 'U', w);
    else dazu(S + auf('으'), 'U', w);
  }
  return (buch.staemme = m);
}
const PARTIKEL = '은|는|이|가|을|를|의|에|에서|에게|께|께서|한테|하고|로|으로|와|과|랑|이랑|도|만|까지|부터|보다|처럼|마다|밖에|쯤|씩|나|이나|야|아|이야|이다|다|요|이요|예요|이에요|입니다|입니까|인가요|이었어요|였어요|이고|인데|인데요|이라서|라서|이지만|네요|이네요|죠|이죠|이라고|라고|님|씨|한테서|에게서|네';
const NACH_NOMEN = new RegExp(`^(들)?(${PARTIKEL})?(은|는|도|만|요)?$`), MACHEN = /^(하|해|했|합|한|할|되|돼|됐|된|될|됩)/;

/** Bestes Wort zu einem Stück Text: {w, verb}. Wörter aus dem Grundwortschatz gehen vor. */
export function deute(stueck, buch, mitLuecke = false) {
  const g = glatt(stueck), j = auf(g), passt = (w) => !mitLuecke || /\s/.test(w.g ?? w.ko), kand = [];
  const e = (buch.ko.get(g) ?? []).filter(passt); if (e[0]) kand.push([e[0], 3, !!e[0].g]);
  const m = staemme(buch);
  for (let l = j.length; l > 1; l--) for (const [art, w] of m.get(j.slice(0, l)) ?? []) if (passt(w) && DANACH[art].test(zu(j.slice(l)))) kand.push([w, l / j.length + (art === 'A' ? 0.6 : 0.4), true]);
  if (!mitLuecke) for (let l = g.length - 1; l > 0; l--) {
    const w = (buch.ko.get(g.slice(0, l)) ?? []).find((x) => !x.g), rest = g.slice(l); if (!w) continue;
    if (NACH_NOMEN.test(rest)) kand.push([w, l / g.length + (l > 1 ? 0.7 : 0.45), false]); else if (l > 1 && MACHEN.test(rest)) kand.push([w, l / g.length + 0.2, true]);
  }
  kand.sort((a, b) => b[1] + (b[0].id ? 1.2 : 0) - a[1] - (a[0].id ? 1.2 : 0));
  if (!kand[0]) return null;
  // 쓰다 heißt schreiben, benutzen und bitter: Was gleich gut passt, kommt mit.
  const [w, wert, verb] = kand[0], alle = w.id ? [...new Set(kand.filter((k) => k[1] === wert).map((k) => k[0]).concat(wert === 3 ? e : []))].filter((x) => x !== w && x.id && (x.ko === w.ko || (x.g && x.g === w.g))) : [];
  return { w, verb, genau: wert === 3, auch: alle.filter((x) => x.g === w.g), neben: alle.filter((x) => x.g !== w.g && x.ko === w.ko).slice(0, 1) };       // 들어요: 들다 oder 듣다
}

const HELFER = new Set(['있다', '하다', '되다', '싶다', '않다', '이다', '것', '거', '수', '그', '이', '저', '안', '못', '때']);
const ZAHL = /^(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|몇)$/, ZAEHLER = /^(개|명|분|번|마리|권|잔|병|장|살|시|원|년|월|일|대|층|인분)/;
/** 남자아이 ist 남자 und 아이: zwei bekannte Nomen hintereinander. */
function geteilt(s, buch) {
  for (let l = s.length - 1; l > 1; l--) {
    const a = (buch.ko.get(s.slice(0, l)) ?? []).find((x) => x.id && !x.g), b = a && s.length - l > 1 && deute(s.slice(l), buch);
    if (b && b.w.id && !b.w.g) return [a, b.w];
  }
  return [];
}
/** Wörter eines Satzes, die eine Karte lohnen, als [Wort, weitere mit derselben Schreibung]. `liste` ist wahr, wenn es nur aneinandergereihte Vokabeln sind. */
export function zerlege(text, buch) {
  const t = text.split(/[^가-힣0-9]+/).filter(Boolean), aus = []; let liste = !/[.!?]/.test(text), verb = false;
  const dazu = (w, auch) => { if (!aus.some((x) => x[0] === w || x[1].includes(w))) aus.push([w, auch]); };
  for (let i = 0; i < t.length;) {
    let d = null, n = Math.min(4, t.length - i);
    for (; n > 1 && !(d = deute(t.slice(i, i + n).join(' '), buch, true)); n--);
    d ??= i && t[i] === '와' ? { w: (buch.ko.get('오다') ?? [])[0], verb: true, auch: [] } : deute(t[i], buch); if (!d?.genau) liste = false;     // mitten im Satz ist 와 „komm“, nicht „wow“
    const zwei = geteilt(t[i], buch); if (zwei.length && !d?.genau && (d?.w.g || !d?.w.id)) { for (const w of zwei) dazu(w, []); verb = false; i++; continue; }
    const zahl = ZAHL.test(t[i - 1] ?? '') && ZAEHLER.test(t[i]), hilft = d && (HELFER.has(d.w.g ?? d.w.ko) || (verb && /^(주다|보다|가다|오다|버리다)$/.test(d.w.g ?? '')) || (n === 1 && ZAHL.test(t[i])));
    if (d?.w && !zahl && !hilft) { dazu(d.w, d.auch); for (const x of d.neben ?? []) dazu(x, []); }
    verb = !!d?.verb; i += d ? n : 1;
  }
  return { woerter: aus, liste: liste && t.length > 1 };
}

const ENDE = /[.!?…。]["'”’)]?$/;
/** Lücken richten, die die Erkennung verschluckt oder erfunden hat: 아주재미있었어요 → 아주 재미있었어요, 할아버 지는 → 할아버지는. */
export function luecken(text, buch) {
  const t = text.split(' ');
  for (let i = 0; i < t.length - 1; i++) if (/[가-힣]$/.test(t[i]) && getrennt(t[i], t[i + 1], buch)) t.splice(i, 2, t[i] + t[i + 1]);
  return t.map((w) => {
    const h = w.match(/^[가-힣]{4,}/)?.[0]; if (!h || deute(h, buch) || geteilt(h, buch).length) return w;
    for (let l = h.length - 2; l > 1; l--) { const a = deute(h.slice(0, l), buch), b = deute(h.slice(l), buch); if (a?.w.id && b?.w.id) return w.slice(0, l) + ' ' + w.slice(l); }
    return w;
  }).join(' ');
}
/** Mitten im Wort umgebrochen, wie es im Koreanischen üblich ist? 찾 | 았어요 ergibt zusammen ein Wort, einzeln nicht. */
function getrennt(a, b, buch) {
  const l = a.match(/[가-힣]+$/)?.[0], r = b.match(/^[가-힣]+/)?.[0]; if (!buch || !l || !r) return false;
  return !!deute(l + r, buch) && !(deute(l, buch) && deute(r, buch));
}
/** Fügt umgebrochene Zeilen eines Absatzes zusammen und trennt an den Satzenden. */
export function saetze(zeilen, buch) {
  // 가 und 나 (oder A und B) am Zeilenanfang sind die Sprecher eines Lehrbuchdialogs, Klammern und Striche Reste vom Rand.
  const wer = /^(가|나|다|[A-D])\s*[:.)]?\s+(?=\S)/, sprecher = zeilen.some((z) => /^(가|A)[\s:.)]/.test(z)) && zeilen.some((z) => /^(나|B)[\s:.)]/.test(z));
  zeilen = zeilen.map((z) => z.replace(/^[^가-힣A-Za-z0-9"'“‘]+/, '')).map((z) => (sprecher ? z.replace(wer, '\n$&').replace(/\n(가|나|다|[A-D])\s*[:.)]?\s+/, '\n') : z));
  const voll = Math.max(...zeilen.map((z) => z.length)), mitEnde = zeilen.some((z) => ENDE.test(z)), aus = []; let offen = '';
  for (const z of zeilen) {
    if (z[0] === '\n') { if (offen) aus.push(offen); offen = ''; }                              // neuer Sprecher, neuer Satz
    offen += (offen && !getrennt(offen, z, buch) ? ' ' : '') + z.trim();
    if (mitEnde && !ENDE.test(z) && z.length >= 8 && z.length >= voll * 0.6) continue;
    aus.push(offen); offen = '';
  }
  if (offen) aus.push(offen);
  return aus.flatMap((z) => z.match(/[^.!?…。]+[.!?…。]*["'”’)]?/g) ?? []).map((z) => z.replace(/\s+/g, ' ').trim()).filter((z) => /[가-힣]/.test(z));
}
