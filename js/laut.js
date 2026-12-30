// Koreanische Aussprache: zerlegt Hangul in Laute und wendet die Lautregeln an. Alles rechnet auf dem Gerät.

const L = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], V = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
const T = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
export const hatHangul = (s) => /[가-힣]/.test(s);
export const istHangul = (s) => /^[가-힣\s]+$/.test(s);
export const auf = (c) => { const n = c.charCodeAt(0) - 0xac00; return [L[Math.floor(n / 588)], V[Math.floor(n / 28) % 21], T[n % 28]]; };
export const zu = ([l, v, t = '']) => String.fromCharCode(0xac00 + (L.indexOf(l) * 21 + V.indexOf(v)) * 28 + T.indexOf(t));

const DOPPEL = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const ENDE = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄳ: 'ㄱ', ㄺ: 'ㄱ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㅍ: 'ㅂ', ㅄ: 'ㅂ', ㄿ: 'ㅂ', ㄵ: 'ㄴ', ㄶ: 'ㄴ', ㄻ: 'ㅁ', ㄼ: 'ㄹ', ㄽ: 'ㄹ', ㄾ: 'ㄹ', ㅀ: 'ㄹ' };
const HART = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' }, HAUCH = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const NASE = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };

/** So wird ein Wort gesprochen, wieder in Hangul: 한국말 → 한궁말. Ausnahmen stehen bei den Wörtern selbst. */
export function aussprache(text) {
  return text.split(/(\s+)/).map((w) => (istHangul(w) && w.trim() ? einWort(w) : w)).join('');
}
function einWort(w) {
  const s = [...w].map(auf);
  for (let i = 0; i < s.length; i++) {
    const a = s[i], b = s[i + 1]; let t = a[2];
    if (b && t) {
      const [x, y] = DOPPEL[t] ?? ['', t], o = b[0];
      if (o === 'ㅇ') {
        if (t === 'ㅇ') { /* bleibt */ }
        else if (y === 'ㅎ') { if (x) { b[0] = x; } t = ''; }
        else if (b[1] === 'ㅣ' && (y === 'ㄷ' || y === 'ㅌ')) { b[0] = y === 'ㄷ' ? 'ㅈ' : 'ㅊ'; t = x; }
        else { b[0] = x && y === 'ㅅ' ? 'ㅆ' : y; t = x; }
        a[2] = t; continue;
      }
      if (y === 'ㅎ' && HAUCH[o]) { b[0] = HAUCH[o]; a[2] = x; continue; }
      if (y === 'ㅎ' && o === 'ㅅ') { b[0] = 'ㅆ'; a[2] = x; continue; }
      if (y === 'ㅎ' && o === 'ㄴ') { a[2] = x || 'ㄴ'; if (x === 'ㄹ') b[0] = 'ㄹ'; continue; }
      if (o === 'ㅎ') {
        if (t === 'ㄷ' && b[1] === 'ㅣ') { b[0] = 'ㅊ'; a[2] = ''; continue; }
        const e = y === 'ㅈ' ? 'ㅈ' : ENDE[y] ?? y;
        if (HAUCH[e]) { b[0] = HAUCH[e]; a[2] = x; continue; }
      }
      t = ENDE[t] ?? t;
      if (NASE[t]) {
        if (HART[o]) b[0] = HART[o];
        else if (o === 'ㄴ' || o === 'ㅁ') t = NASE[t];
        else if (o === 'ㄹ') { t = NASE[t]; b[0] = 'ㄴ'; }
      } else if ((t === 'ㅁ' || t === 'ㅇ') && o === 'ㄹ') b[0] = 'ㄴ';
      else if (t === 'ㄴ' && o === 'ㄹ') t = 'ㄹ';
      else if (t === 'ㄹ' && o === 'ㄴ') b[0] = 'ㄹ';
      a[2] = t;
    } else if (t) a[2] = ENDE[t] ?? t;
  }
  for (const a of s) {
    if (a[1] === 'ㅢ' && a[0] !== 'ㅇ') a[1] = 'ㅣ';
    if (a[1] === 'ㅕ' && 'ㅈㅉㅊ'.includes(a[0])) a[1] = 'ㅓ';
  }
  return s.map(zu).join('');
}

// Was heute gleich klingt, zählt als gleich: ㅐ und ㅔ, ㅙ, ㅚ und ㅞ.
const GLEICH = { ㅐ: 'ㅔ', ㅒ: 'ㅖ', ㅙ: 'ㅞ', ㅚ: 'ㅞ' };
/** Lautfolge einer Aussprache; Endlaute bekommen eine eigene Kennung. */
export function laute(gesprochen) {
  const o = [];
  for (const c of gesprochen) {
    if (!hatHangul(c)) continue;
    const [l, v, t] = auf(c);
    if (l !== 'ㅇ') o.push(l);
    o.push(v === 'ㅖ' && l !== 'ㅇ' ? 'ㅔ' : GLEICH[v] ?? v);
    if (t) o.push(t + '.');
  }
  return o;
}
export const klangGleich = (a, b) => laute(a).join() === laute(b).join();

const NAH = ['ㄱㅋㄲ', 'ㄷㅌㄸ', 'ㅂㅍㅃ', 'ㅅㅆ', 'ㅈㅊㅉ', 'ㅈㅅ', 'ㅊㅅ', 'ㄴㄹ', 'ㄴㅁ', 'ㄴㄷ', 'ㅁㅂ', 'ㅓㅗ', 'ㅓㅏ', 'ㅗㅜ', 'ㅜㅡ', 'ㅡㅓ', 'ㅡㅣ', 'ㅣㅟ', 'ㅔㅣ', 'ㅔㅖ', 'ㅔㅞ', 'ㅏㅑ', 'ㅓㅕ', 'ㅕㅛ', 'ㅗㅛ', 'ㅜㅠ', 'ㅏㅘ', 'ㅓㅝ', 'ㅗㅝ', 'ㅢㅣ', 'ㅢㅡ', 'ㅟㅞ'];
const paarWert = new Map();
for (const g of NAH) for (const a of g) for (const b of g) for (const p of ['', '.']) paarWert.set(a + p + b + p, 0.5);
for (const g of ['ㄴㅇㅁ', 'ㄱㄷㅂ']) for (const a of g) for (const b of g) paarWert.set(a + '.' + b + '.', 0.5);
const tausch = (a, b) => (a === b ? 0 : paarWert.get(a + b) ?? 1);
const fehlt = (x) => (x.endsWith('.') || x === 'ㅎ' ? 0.6 : 0.8);
/** Abstand zweier Lautfolgen von 0 (gleich) bis 1. */
export function abstand(a, b) {
  let p = [0];
  for (const y of b) p.push(p[p.length - 1] + fehlt(y));
  for (const x of a) {
    const q = [p[0] + fehlt(x)];
    b.forEach((y, j) => q.push(Math.min(p[j] + tausch(x, y), p[j + 1] + fehlt(x), q[j] + fehlt(y))));
    p = q;
  }
  return p[b.length] / Math.max(a.length, b.length, 1);
}

/** Höfliche Alltagsform eines Verbs oder Adjektivs. Unregelmäßige Wörter tragen `u` (b, d, s, h, reu, reo). */
export function hoeflich(grund, u = '') {
  const st = [...grund.replace(/다$/, '')].map((c) => (hatHangul(c) ? auf(c) : [c])), n = st.length - 1, z = st[n], x = st.map((a) => a.slice());
  const bau = (a) => a.map((y) => (y.length > 1 ? zu(y) : y[0])).join('') + '요';
  const hell = (v) => v === 'ㅏ' || v === 'ㅗ' || v === 'ㅑ';
  if (grund.endsWith('하다')) { x[n] = ['ㅎ', 'ㅐ', '']; return bau(x); }
  if (u === 'ieyo') return grund.slice(0, -2) + (st[n - 1]?.[2] ? '이에요' : '예요');
  const [l, v, t] = z;
  if (u === 'b') { x[n] = [l, v, '']; x.push(grund === '돕다' || grund === '곱다' ? ['ㅇ', 'ㅘ', ''] : ['ㅇ', 'ㅝ', '']); return bau(x); }
  if (u === 'd') { x[n] = [l, v, 'ㄹ']; x.push(['ㅇ', hell(v) ? 'ㅏ' : 'ㅓ', '']); return bau(x); }
  if (u === 's') { x[n] = [l, v, '']; x.push(['ㅇ', hell(v) ? 'ㅏ' : 'ㅓ', '']); return bau(x); }
  if (u === 'h') { x[n] = [l, v === 'ㅑ' || v === 'ㅕ' ? 'ㅒ' : 'ㅐ', '']; return bau(x); }
  if (u === 'reo') { x.push(['ㄹ', 'ㅓ', '']); return bau(x); }
  if (t) { x.push(['ㅇ', hell(v) ? 'ㅏ' : 'ㅓ', '']); return bau(x); }
  if (v === 'ㅡ') {
    const vor = st[n - 1], a = vor && hell(vor[1]) ? 'ㅏ' : 'ㅓ';
    if (l === 'ㄹ' && vor && u !== 'eu') { x[n - 1][2] = 'ㄹ'; x[n] = ['ㄹ', a, '']; } else x[n] = [l, a, ''];
    return bau(x);
  }
  const zus = { ㅏ: 'ㅏ', ㅐ: 'ㅐ', ㅓ: 'ㅓ', ㅔ: 'ㅔ', ㅕ: 'ㅕ', ㅗ: 'ㅘ', ㅜ: 'ㅝ', ㅣ: 'ㅕ', ㅚ: 'ㅙ' }[v];
  if (zus) { x[n] = [l, zus, '']; return bau(x); }
  x.push(['ㅇ', 'ㅓ', '']); return bau(x);        // 쉬다 → 쉬어요, 띄다 → 띄어요
}

/** Förmliche Form: 가다 → 갑니다, 먹다 → 먹습니다, 살다 → 삽니다. */
export function foermlich(grund) {
  const st = [...grund.replace(/다$/, '')], c = st.pop(); if (!c || !hatHangul(c)) return '';
  const [l, v, t] = auf(c);
  return t && t !== 'ㄹ' ? grund.replace(/다$/, '습니다') : st.join('') + zu([l, v, 'ㅂ']) + '니다';
}
