// Sammelt Mikrofonton in Häppchen von einer Zehntelsekunde.
class Mikro extends AudioWorkletProcessor {
  constructor() { super(); this.puffer = new Float32Array(Math.round(sampleRate / 10)); this.n = 0; }
  process([ein]) {
    const x = ein[0]; if (!x) return true;
    for (let i = 0; i < x.length; i++) {
      this.puffer[this.n++] = x[i];
      if (this.n === this.puffer.length) { this.port.postMessage(this.puffer.slice()); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('mikro', Mikro);
