// Spracherkennung im Hintergrund, vollständig auf dem Gerät.
import * as ort from '../vendor/ort/ort.wasm.bundle.min.mjs';
import { Kern, Lauscher } from './hoerkern.js';

// Datei, Größe und Prüfsumme. Nur unveränderte Dateien werden benutzt.
const LAGER = 'horangi-modelle-1', DATEIEN = {
  codierer: ['../modelle/encoder_model.ort', 13238176, '947260d46252f48eada86a34986b3f70c01d68a343959949a77375b94debd055'],
  schreiber: ['../modelle/decoder_model_merged.ort', 58327336, '95aa9f2e764b80625d2889d6ec9f05c965808e540ac50c16abd10c7ea33fe44b'],
  teile: ['../modelle/tokens.txt', 549350, '2870d843e14c1e187bf1913a521562a63b53933814bd7f2145120468f494a049'],
  stille: ['../modelle/silero_vad.int8.onnx', 212860, 'c36d490aff5ab924ca6c7aeec4d8f6bd3d22db6fa17611b9c5b17eae58ac3a20'],
  wasm: ['../vendor/ort/ort-wasm-simd-threaded.wasm', 14848852, '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d'],
};
const ALLE = Object.values(DATEIEN).reduce((s, d) => s + d[1], 0);

async function holen(name, da) {
  const [pfad, groesse, summe] = DATEIEN[name], url = new URL(pfad, import.meta.url).href, lager = await caches.open(LAGER).catch(() => null);
  const pruefen = async (b) => b.byteLength === groesse && [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('') === summe;
  const alt = await lager?.match(url);
  if (alt) { const b = await alt.arrayBuffer(); if (await pruefen(b)) { da(groesse); return new Uint8Array(b); } await lager.delete(url); }
  const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const aus = new Uint8Array(groesse), l = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await l.read(); if (done) break; if (n + value.length > groesse) throw new Error(`${name} ist unerwartet groß.`); aus.set(value, n); n += value.length; da(value.length); }
  if (n !== groesse || !(await pruefen(aus.buffer))) throw new Error(`${name} ist unvollständig.`);
  await lager?.put(url, new Response(aus, { headers: { 'content-type': 'application/octet-stream', 'content-length': String(groesse) } })).catch(() => {});
  return aus;
}

let kern, ohr, lauf = 0, frage = null, kette = Promise.resolve(), laeuft = false;
async function laden() {
  if (kern) return;
  let n = 0, zuletzt = 0; const da = (x) => { n += x; if (n - zuletzt > 5e5 || n === ALLE) { zuletzt = n; postMessage({ typ: 'anteil', p: (0.98 * n) / ALLE }); } };
  const [wasm, codierer, schreiber, teile, stille] = await Promise.all(['wasm', 'codierer', 'schreiber', 'teile', 'stille'].map((x) => holen(x, da)));
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.logLevel = 'error';
  const k = await Kern.laden(ort, { codierer, schreiber, teile: new TextDecoder().decode(teile) });
  ohr = await Lauscher.laden(ort, stille);
  await k.auswerten(new Float32Array(8000), { ziel: ['네'], gegner: ['내일'] });                    // einmal warmlaufen
  kern = k;
}
async function auswerten(id) {
  if (!laeuft || id !== lauf) return; laeuft = false;
  const t = ohr.wort(); if (!t) return postMessage({ typ: 'gehoert', id, leer: true });
  postMessage({ typ: 'denkt', id });
  postMessage({ typ: 'gehoert', id, ...(await kern.auswerten(t, frage)) });
}
async function tun({ typ, id, ton, vergleich }) {
  if (typ === 'laden') { await laden(); postMessage({ typ: 'bereit' }); }
  else if (typ === 'start') { ohr.neu(vergleich?.satz); lauf = id; frage = vergleich; laeuft = true; }
  else if (typ === 'ton' && laeuft && id === lauf) { if (await ohr.dazu(ton)) await auswerten(id); }
  else if (typ === 'ende') await auswerten(id);
  else if (typ === 'weg') laeuft = false;
}
self.onmessage = ({ data }) => { kette = kette.then(() => tun(data)).catch((e) => postMessage({ typ: 'fehler', bei: data.typ, text: String(e?.message ?? e) })); };
