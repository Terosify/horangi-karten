// Der Kern der Spracherkennung: Moonshine (Korean) über onnxruntime-web.
// Er schreibt nicht nur auf, was er hört, sondern misst auch, wie gut bestimmte Wörter zum Ton passen.

const ANFANG = 1, ENDE = 2;
const enc8 = new TextEncoder();
const roh = (s) => String.fromCharCode(...enc8.encode(s));          // UTF-8-Bytes als Zeichenkette, so lassen sie sich als Schlüssel nutzen

/** Zerlegt Text in die Wortteile des Modells: immer das Paar mit der kleinsten Nummer zuerst verbinden. */
export class Wortteile {
  constructor(datei) {
    this.nach = []; this.nr = new Map();
    for (const [i, z] of datei.split('\n').entries()) {
      const p = z.lastIndexOf(' '); if (p < 0) continue;
      const t = atob(z.slice(0, p)); this.nach[i] = t; if (i > 2 && !this.nr.has(t)) this.nr.set(t, i);
    }
  }
  zerlegen(text) {
    const t = [];
    for (const c of '▁' + text.trim().replace(/\s+/g, '▁')) { const r = roh(c); if (this.nr.has(r)) t.push(r); else t.push(...r); }
    for (;;) {
      let best = Infinity, stelle = -1;
      for (let i = 0; i + 1 < t.length; i++) { const n = this.nr.get(t[i] + t[i + 1]); if (n !== undefined && n < best) { best = n; stelle = i; } }
      if (stelle < 0) return t.map((x) => this.nr.get(x) ?? 0);
      t.splice(stelle, 2, t[stelle] + t[stelle + 1]);
    }
  }
  text(nummern) {
    const s = nummern.map((n) => this.nach[n] ?? '').join('');
    return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0))).replace(/▁/g, ' ').trim();
  }
}

const lnSumme = (d, a, n) => { let m = -Infinity; for (let i = 0; i < n; i++) if (d[a + i] > m) m = d[a + i]; let s = 0; for (let i = 0; i < n; i++) s += Math.exp(d[a + i] - m); return m + Math.log(s); };

export class Kern {
  constructor(ort, codierer, schreiber, teile) { Object.assign(this, { ort, codierer, schreiber, teile }); }
  static async laden(ort, { codierer, schreiber, teile }) {
    const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    return new Kern(ort, await ort.InferenceSession.create(codierer, o), await ort.InferenceSession.create(schreiber, o), new Wortteile(teile));
  }
  tensor(art, daten, form) { return new this.ort.Tensor(art, daten, form); }

  async codieren(ton) {
    const n = ton.length, r = await this.codierer.run({ input_values: this.tensor('float32', ton, [1, n]), attention_mask: this.tensor('int64', new BigInt64Array(n).fill(1n), [1, n]) });
    return Object.values(r)[0];
  }
  /** Ein Durchlauf des Schreibers. `alt` ist der Zwischenspeicher aus dem Schritt davor. */
  async schritt(h, reihen, laenge, nummern, alt) {
    const [, T, B] = h.dims, f = {
      input_ids: this.tensor('int64', BigInt64Array.from(nummern, BigInt), [reihen, laenge]),
      encoder_attention_mask: this.tensor('int64', new BigInt64Array(reihen * T).fill(1n), [reihen, T]),
      use_cache_branch: this.tensor('bool', Uint8Array.of(alt ? 1 : 0), [1]),
    };
    if (reihen === 1) f.encoder_hidden_states = h;
    else { const d = new Float32Array(reihen * T * B); for (let i = 0; i < reihen; i++) d.set(h.data, i * T * B); f.encoder_hidden_states = this.tensor('float32', d, [reihen, T, B]); }
    for (const n of this.schreiber.inputNames) if (n.startsWith('past')) {
      const l = n.includes('.decoder.') ? 0 : T;
      f[n] = alt?.[n] ?? this.tensor('float32', new Float32Array(reihen * 8 * l * 36), [reihen, 8, l, 36]);
    }
    const r = await this.schreiber.run(f), neu = {};
    for (const [n, t] of Object.entries(r)) if (n.startsWith('present')) { const p = n.replace('present', 'past_key_values'); neu[p] = alt && p.includes('.encoder.') ? alt[p] : t; }
    return { logits: r.logits ?? r[this.schreiber.outputNames[0]], neu };
  }
  /** Freies Mitschreiben. */
  async schreiben(h, hoechstens = 24) {
    const ids = [ANFANG]; let alt = null, summe = 0;
    for (let i = 0; i < hoechstens; i++) {
      const { logits, neu } = await this.schritt(h, 1, 1, [ids[ids.length - 1]], alt); alt = neu;
      const V = logits.dims[2], d = logits.data; let b = 0; for (let j = 1; j < V; j++) if (d[j] > d[b]) b = j;
      summe += d[b] - lnSumme(d, 0, V); if (b === ENDE) break; ids.push(b);
    }
    return { text: this.teile.text(ids.slice(1)), wert: summe };
  }
  /** Wie wahrscheinlich ist jeder der Texte bei diesem Ton? Natürliche Logarithmen. */
  async messen(h, texte) {
    if (!texte.length) return [];
    const T = texte.map((t) => this.teile.zerlegen(t)), l = Math.max(...T.map((t) => t.length)) + 1, ids = new Array(T.length * l).fill(0);
    T.forEach((t, i) => [ANFANG, ...t].forEach((x, j) => { ids[i * l + j] = x; }));
    const { logits } = await this.schritt(h, T.length, l, ids, null), V = logits.dims[2], d = logits.data;
    return T.map((t, i) => [...t, ENDE].reduce((s, x, j) => { const a = (i * l + j) * V; return s + d[a + x] - lnSumme(d, a, V); }, 0));
  }
  async auswerten(ton, { ziel = [], gegner = [] } = {}) {
    const h = await this.codieren(ton), frei = await this.schreiben(h), alle = [];
    for (let i = 0, l = [...ziel, ...gegner]; i < l.length; i += 12) alle.push(...await this.messen(h, l.slice(i, i + 12)));
    return { text: frei.text, frei: frei.wert, ziel: alle.slice(0, ziel.length), gegner: alle.slice(ziel.length) };
  }
}

/** Findet Anfang und Ende eines gesprochenen Wortes (Silero VAD, Fenster von 32 ms bei 16 kHz). */
export class Lauscher {
  constructor(ort, sitzung, ruhe = 0.55) { Object.assign(this, { ort, sitzung, ruhe: Math.round(ruhe * 16000) }); this.neu(); }
  static async laden(ort, datei) { return new Lauscher(ort, await ort.InferenceSession.create(datei, { executionProviders: ['wasm'] })); }
  neu(satz = false) { this.satz = satz; this.ton = []; this.n = 0; this.fertig = 0; this.von = -1; this.bis = -1; this.rest = new Float32Array(0); this.h = new Float32Array(128); this.c = new Float32Array(128); }
  /** Nimmt Ton an; wahr, sobald nach dem Sprechen genug Ruhe war. */
  async dazu(x) {
    this.ton.push(x); this.n += x.length;
    const p = new Float32Array(this.rest.length + x.length); p.set(this.rest); p.set(x, this.rest.length);
    let i = 0;
    for (; i + 512 <= p.length; i += 512) {
      const t = (d, f) => new this.ort.Tensor('float32', d, f), r = await this.sitzung.run({ x: t(p.slice(i, i + 512), [1, 512]), h: t(this.h, [2, 1, 64]), c: t(this.c, [2, 1, 64]) });
      this.h = Float32Array.from(r.new_h.data); this.c = Float32Array.from(r.new_c.data); this.fertig += 512;
      const w = r.prob.data[0];
      if (w > 0.45) { if (this.von < 0) this.von = this.fertig - 512; this.bis = this.fertig; }
    }
    this.rest = p.slice(i);
    return this.von >= 0 && this.fertig - this.bis >= this.ruhe * (this.satz ? 1.9 : 1);      // in Sätzen darf man kurz Luft holen
  }
  /** Das Gesprochene mit etwas Luft davor und danach, oder null. */
  wort() {
    if (this.von < 0) return null;
    const g = new Float32Array(this.n); let i = 0; for (const x of this.ton) { g.set(x, i); i += x.length; }
    const w = g.slice(Math.max(0, this.von - (this.satz ? 9600 : 4800)), Math.min(this.n, this.bis + 4800));
    let m = 0; for (const v of w) m = Math.max(m, Math.abs(v)); const f = m > 0.01 ? Math.min(12, 0.4 / m) : 1; for (let j = 0; j < w.length; j++) w[j] *= f;
    return w;
  }
}
