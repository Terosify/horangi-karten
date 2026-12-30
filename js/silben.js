// Die Texterkennung kennt rund 450 koreanische Silben nicht, darunter 샀, 맙, 춥 und 팠. An diesen Stellen liefert sie
// irgendeine andere Silbe mit Sicherheit 0. Hier werden passende Silben eingesetzt: Es muss ein Wort entstehen, und es
// muss im Bild so aussehen.
import { glatt } from './abgleich.js';
import { deute } from './satz.js';

const FEHLT = [...'깁냅웁솟젓끓뜯밟휩씁헛뭇짖찢눕빡뚫얹뿜넉엎렷쩔꿰떳훔흩딪얽찡뜸찹춥킵덥썰뜬랗찼굶궂붓씻칫푹꺾훑뺏뻗얕녔췄밉툼싹픕낯웬곁둡쌉쌌짭맴윽댐쭉꾀딛뱉늑늠훤뺨쏠쭈잽쁨둠셌맸뵙댑댈댔뭅놔댕쩡뚤뽐뾰씌틋짊냘갇헷헹팠쉰낍낀꼈둬뒀빕맣탔홉맙쁩쁠켤땀콧펐뜹떴쩍꿉꿨쎄닦쉴눠눴풉깎끕옳얗굵늙핍틉껍댁씹얇낫맬갚긁꿇낡낱볐챕챈챌챘뤘닳닿뎌딥딤뎠뒹떫멎앓짢꽝읊잦짙짚찧엾곪툭핥옇덟빴켭켠켬뀝뀐뀔뀜폈썹짬핌갰앱쭙쭤쪄찝찐쪘깡몹렜툽궈굼궜텁엤큽컸잤땠놉귤뻤엌볍붑뜁뛴뛸뜀숟걀얬늡껌싣짠갛넙멧봬뵀뽕빤멨윷귄꽁밈몄냇퉈퉜랠뗘띱띤띨띰뗬잣맏몫샙샜솥겋숩뻘샅늉멓텄쏜얌쩐왈쥡쥔쥘쥠컫뜩갭갠갬쯧샀멉껐폅폄뺍뺀뺄뺌뺐짰넜깹깬깰깸깼빱멥귑귈귐궐귓깠꽈꼰꽜륵꽉꾹뀁꿴꿸뀀뉩뉜뉠뉨넋컥뎁뎀뎄멩놰뇝뇐뇔뇜뇄뿍땁땄땝땔땜떱뗍뗀뗄뗌뗐껑띕띈띌띔훗휜휨휙뻑흽흴흼썽밧뱁뱄텨텼벚벱벰벴탰뵈뵌뵐뵘숴쉈뺑삡삔삘삠뼜넛섣렙뼉돗쉿쏴쏩쏨쐈쏙쐬쐐쐽쐰쐴쐼쐤팎쨌쩝쩜앴엊럿읩읜읠읨쭌쭐쭘쭸왠튿잰잴쟀쟤즙쫘쫍쫀쫄쫌쫬츰칵뭄걔넵넨넴넸괐춧괍괌캤쿵텅튑튄튈튐팜팥팹팰팼퍽펭큅퀼큄햅볕헙'];
const HANGUL = /[가-힣]/;

const H = 44;                                                                       // Höhe, in der verglichen wird
/** Grauwerte eines Wortes, auf den Schriftrand zugeschnitten und auf eine feste Größe gebracht. */
function form(q, breit, hoch, ziel) {
  let x0 = breit, x1 = -1, y0 = hoch, y1 = -1;
  for (let y = 0; y < hoch; y++) for (let x = 0; x < breit; x++) if (q[y * breit + x] > 110) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 4 || y1 - y0 < 4) return null;
  const b = x1 - x0 + 1, h = y1 - y0 + 1, B = ziel ?? Math.max(24, Math.min(480, Math.round(H * b / h))), summe = new Float64Array((b + 1) * (h + 1)), aus = new Float32Array(B * H);
  for (let y = 0; y < h; y++) for (let x = 0, z = 0; x < b; x++) { z += q[(y + y0) * breit + x + x0]; summe[(y + 1) * (b + 1) + x + 1] = summe[y * (b + 1) + x + 1] + z; }
  // Jeder Zielpunkt mittelt ein etwas größeres Feld, damit Schriftart und Strichstärke weniger zählen.
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
    const l = Math.max(0, Math.floor((x - 0.9) * b / B)), r = Math.min(b, Math.ceil((x + 1.9) * b / B)), o = Math.max(0, Math.floor((y - 0.9) * h / H)), u = Math.min(h, Math.ceil((y + 1.9) * h / H));
    aus[y * B + x] = (summe[u * (b + 1) + r] - summe[o * (b + 1) + r] - summe[u * (b + 1) + l] + summe[o * (b + 1) + l]) / ((r - l) * (u - o));
  }
  return { aus, B, art: b / h, x0, f: B / b };
}
/** Übereinstimmung zweier Bilder im Streifen von l bis r, Bild b um (dx, dy) verschoben: 1 heißt gleich. */
function gleich(a, b, B, l, r, dx = 0, dy = 0) {
  let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let y = Math.max(0, -dy); y < Math.min(H, H - dy); y++) for (let x = Math.max(l, -dx); x < Math.min(r, B - dx); x++) { const p = a[y * B + x], q = b[(y + dy) * B + x + dx]; n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; }
  const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va > 1 && vb > 1 ? (ab - sa * sb / n) / Math.sqrt(va * vb) : 0;
}
let tafel;
const SCHRIFT = ['700 56px Rund', '400 56px sans-serif'];
/** Wie gut das Wort zum Bild passt, zur Hälfte an den Silben von a bis e gemessen. */
function aehnlichkeit(bild, wort, a = -1, e = 0) {
  let best = -1;
  tafel ??= Object.assign(document.createElement('canvas'), { width: 1100, height: 96 }).getContext('2d', { willReadFrequently: true });
  const b = Math.min(1100, wort.length * 60 + 30);
  for (const s of SCHRIFT) {
    tafel.fillStyle = '#fff'; tafel.fillRect(0, 0, b, 96); tafel.fillStyle = '#000'; tafel.font = s; tafel.textBaseline = 'middle'; tafel.fillText(wort, 10, 48);
    const d = tafel.getImageData(0, 0, b, 96).data, q = new Uint8Array(b * 96); for (let i = 0; i < q.length; i++) q[i] = 255 - d[i * 4];
    const g = form(q, b, 96, bild.B); if (!g) continue;
    const ganz = gleich(bild.aus, g.aus, bild.B, 0, bild.B) - Math.abs(Math.log(g.art / bild.art)) * 0.4; if (a < 0) { best = Math.max(best, ganz); break; }
    const x = (n) => Math.max(0, Math.min(bild.B, Math.round((10 + tafel.measureText(wort.slice(0, n)).width - g.x0) * g.f))), l = x(a), r = x(e + 1);
    let nah = 0; if (r - l > 6) for (let dx = -3; dx <= 3; dx += 1.5) for (let dy = -2; dy <= 2; dy += 2) nah = Math.max(nah, gleich(bild.aus, g.aus, bild.B, l, r, Math.round(dx), dy));
    best = Math.max(best, 0.4 * ganz + 0.6 * nah);
  }
  return best;
}
/** Wie viele Buchstaben sich unterscheiden, gemessen an der Länge. */
function anders(a, b) {
  const x = a.normalize('NFD'), y = b.normalize('NFD'); let p = [...Array(y.length + 1).keys()];
  for (let i = 1; i <= x.length; i++) { const q = [i]; for (let j = 1; j <= y.length; j++) q.push(Math.min(p[j - 1] + (x[i - 1] !== y[j - 1]), p[j] + 1, q[j - 1] + 1)); p = q; }
  return p[y.length] / Math.max(x.length, y.length);
}
/** Fehlende Silben, die sich von c in höchstens zwei Buchstaben unterscheiden: [Silbe, Abstand]. */
const NAH = new Map();
function nahe(c) {
  if (!NAH.has(c)) { const n = c.normalize('NFD').length; NAH.set(c, FEHLT.map((x) => [x, Math.round(anders(c, x) * Math.max(n, x.normalize('NFD').length))]).filter((x) => x[1] <= 2)); }
  return NAH.get(c);
}
/** Alles, was statt der Silben von a bis e im Wort stehen könnte. */
function moeglich(s, a, e, buch) {
  const v = s.slice(0, a), n = s.slice(e + 1), lang = e - a + 1, name = v + '?' + n + lang, merk = (buch.moeglich ??= new Map()); if (merk.has(name)) return merk.get(name);
  const l = new Set(), nimm = (m) => { if (deute(v + m + n, buch)) l.add(v + m + n); };
  for (const x of FEHLT) { nimm(x); if (lang < 3 && (x.charCodeAt(0) - 0xac00) % 28) { nimm(x + '어'); if (/[ᅡᅣᅩ]/.test(x.normalize('NFD'))) nimm(x + '아'); } }
  if (v.length + n.length) for (const k of buch.ko.keys()) if (k.length > v.length + n.length && k.length <= v.length + n.length + lang + 1 && k.startsWith(v) && k.endsWith(n)) l.add(k);
  for (const k of formen(buch)) if (k.length >= s.length && k.length <= s.length + 1 && k.startsWith(v) && k.endsWith(n)) l.add(k);
  merk.set(name, l); return l;
}
/** Alle Wortformen des Wörterbuchs, in denen eine fehlende Silbe steckt, einmal aufgebaut: 슬펐어요, 씻다, 큽니다. */
function formen(buch) {
  if (buch.formen) return buch.formen;
  const l = new Set(), da = new Set(), nimm = (x) => { if (x && [...x].some((c) => FEHLT.includes(c))) l.add(x); };
  for (const [k, e] of buch.ko) { nimm(k); for (const w of e) if (w.g && !da.has(w)) { da.add(w); const c = w.ko.at(-2); if (/[가-힣]요$/.test(w.ko) && (c.charCodeAt(0) - 0xac00) % 28 === 0) { const v = glatt(w.ko).slice(0, -2) + String.fromCharCode(c.charCodeAt(0) + 20); nimm(v + '어요'); nimm(v + '습니다'); nimm(v + '다'); } } }
  return (buch.formen = [...l]);
}
/** Bessert die Zeilen der Texterkennung aus. Danach besteht jede Zeile aus ganzen Wörtern mit Sicherheit. */
export async function ergaenze(leinwand, zeilen, buch, ganze) {
  const g = leinwand.getContext('2d', { willReadFrequently: true });
  await document.fonts.load(SCHRIFT[0], '가').catch(() => {});
  const schluss = performance.now() + 5000;                                         // auf unlesbaren Bildern nicht ewig rechnen
  for (const z of zeilen) {
    const worte = HANGUL.test(z.text) && ganze(z); if (!worte) continue;
    const alle = worte.flatMap((w) => w.symbols); if (alle.length > 6 && alle.filter((c) => c.confidence >= 70).length < alle.length * 0.4) continue;      // Buchstabensalat
    let neu = false, brauchbar = 0;
    for (const w of worte) {
      if (performance.now() > schluss) break;
      const teil = w.text.match(/^([^가-힣]*)([가-힣]+)([^가-힣]*)$/); if (!teil || teil[2].length > 12) continue;
      const [, vorn, s, hinten] = teil, sicher = w.symbols.filter((c) => HANGUL.test(c.text)).map((c) => c.confidence), wort = deute(s, buch); if (sicher.length !== s.length) continue;
      const u = sicher.map((c, i) => [c, i]).filter(([c]) => c < 40).map((x) => x[1]), l = new Set();
      if (u.length) for (const x of moeglich(s, u[0], u.at(-1), buch)) l.add(x);
      else for (let i = 0; i < s.length; i++) if (!wort || sicher[i] < 97) for (const [x, n] of nahe(s[i])) { if (n > 1 && wort && sicher[i] >= 85) continue; const t = s.slice(0, i) + x + s.slice(i + 1); if (deute(t, buch)) l.add(t); }     // sieht fast so aus: 낫다 und 낮다
      if (!l.size) continue;
      const k = w.bbox, x = Math.max(0, k.x0 - 3), y = Math.max(0, k.y0 - 3), b = Math.min(leinwand.width, k.x1 + 3) - x, h = Math.min(leinwand.height, k.y1 + 3) - y, d = g.getImageData(x, y, b, h).data, q = new Uint8Array(b * h);
      for (let j = 0; j < q.length; j++) q[j] = 255 - d[j * 4];
      const bild = form(q, b, h); if (!bild) continue;
      if (l.size > 24) { const v = [...l].map((t) => [t, aehnlichkeit(bild, vorn + t + hinten) - anders(s, t) * 0.25]).sort((p, r) => r[1] - p[1]).slice(0, 24); l.clear(); for (const [t] of v) l.add(t); }
      const von = vorn.length + (u[0] ?? 0), messe = (t, a, e) => aehnlichkeit(bild, vorn + t + hinten, a, e);
      let wert, jetzt;
      if (u.length) { wert = [...l].map((t) => [t, messe(t, von, von + u.at(-1) - u[0] + t.length - s.length) - anders(s, t) * 0.25 - (deute(t, buch)?.w.id ? 0 : 0.05)]); jetzt = messe(s, von, von + u.at(-1) - u[0]) - (wort ? 0.1 : 0.3); }
      else { wert = [...l].map((t) => { const i = vorn.length + [...t].findIndex((c, i) => c !== s[i]); return [t, messe(t, i, i) - messe(s, i, i) - (deute(t, buch)?.w.id ? 0 : 0.05)]; }); jetzt = wort ? 0.03 : -0.12; }
      wert.sort((p, r) => r[1] - p[1]);
      if (wert[0][1] < jetzt || (u.length && wert[0][1] < 0.3)) continue;
      w.text = vorn + wert[0][0] + hinten; neu = true; if (wert[0][0].length > 1 && (!u.length || wert[0][1] > 0.45)) brauchbar = 40;      // bleibt stehen, notfalls als „bitte prüfen“
      w.confidence = wert[0][1] > (u.length ? 0.5 : 0) && wert[0][1] - (wert[1]?.[1] ?? 0) > 0.04 ? 85 : 35;
    }
    if (!neu) continue;
    z.text = worte.map((w) => w.text).join(' '); z.words = worte; const ko = worte.filter((w) => HANGUL.test(w.text)); z.confidence = Math.max(z.confidence, brauchbar, ko.reduce((s, w) => s + w.confidence, 0) / ko.length);
  }
}
