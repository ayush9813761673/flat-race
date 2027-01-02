// The sound of an engine, made one sample at a time. Runs in the sound thread. `Engine` has no page in it, so a test can listen to it too.
// A real engine was recorded at a few speeds (see tapes.js). The two recordings nearest to the speed of this engine are played
// faster or slower until they fit, and blended. Until they are loaded, every cylinder that fires sends a push of air into an exhaust that rings.

/** The recordings that are loaded: name -> { data, rate, loops: [[turns a minute, where it starts in the data, cycles]] }. */
export const loaded = {};
const between = (d, x) => {                                    // a smooth line through four samples
  const i = x | 0, u = x - i, a = d[i - 1], b = d[i], c = d[i + 1], e = d[i + 2];
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - e + u * (3 * (b - c) + e - a)));
};

export class Engine {
  /** voice: { tape: which recording, pitch: how much faster than the engine it turns, deep: more bass, fires: when each cylinder fires (0 to 1 of a cycle), pipe: Hz, rough, crackle, turbo, whine } */
  constructor(voice, rate) {
    this.v = voice; this.rate = rate; this.phase = 0; this.next = 0; this.air = [0, 0]; this.slow = 0; this.low = 0; this.low2 = 0; this.high = 0; this.last = 0;
    this.pipes = [1, 1.17].map((k) => ({ line: new Float32Array(4096), at: 0, long: Math.max(8, Math.round(rate / (voice.pipe * k) / 2)), low: 0 }));
    this.seed = 7; this.spool = 0; this.pop = 0; this.whine = 0; this.whine2 = 0; this.rpm = 0; this.load = 0; this.wasLoad = 0; this.blow = 0;
    this.at = []; this.bass = 0; this.ring = 0; this.ring2 = 0;
  }
  noise() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 2147483648 - 1; }
  /** Fills `out` with sound at this many turns a minute. load: 0 is foot off, 1 is full gas. */
  fill(out, rpm, load) {
    const { v, rate } = this, n = v.fires.length;
    if (!this.rpm) this.rpm = rpm;
    if (this.wasLoad - load > 0.5 && this.spool > 0.5) this.blow = 1;
    this.wasLoad = load;
    if (v.tape && loaded[v.tape]) return this.play(out, rpm, load, loaded[v.tape]);
    for (let i = 0; i < out.length; i++) {
      this.rpm += (rpm - this.rpm) * 0.0012; this.load += (load - this.load) * 0.0009;
      const L = this.load, hz = this.rpm / 60;
      let y = 0;
      if (n) {
        this.phase += hz / 2 / rate;                       // one cycle of four strokes is two turns
        if (this.phase >= 1) { this.phase -= 1; this.next = 0; }
        while (this.next < n && this.phase >= v.fires[this.next]) {
          const bank = this.next++ % 2;
          this.air[bank] += (0.32 + 0.68 * L) * (1 + v.rough * this.noise() * (1.4 - L));
          if (L < 0.12 && v.crackle && this.rpm > 3200 && this.noise() > 0.93 - 0.1 * v.crackle) this.pop = 0.7 + 0.5 * this.noise();
        }
        const fade = Math.exp(-hz * n / 2 * 2.6 / rate), hiss = this.noise();
        for (let b = 0; b < 2; b++) {
          const p = this.pipes[b], was = p.line[(p.at - p.long + 4096) & 4095];
          this.air[b] *= fade;
          // The far end of the pipe sends the push back upside down and a little duller.
          p.low += (was - p.low) * 0.42;
          const now = this.air[b] * (1 + 0.22 * hiss) + (b ? 0 : this.pop * hiss) - 0.62 * p.low;
          p.line[p.at] = now; p.at = (p.at + 1) & 4095;
          y += now;
        }
        this.pop *= 0.9965;
        this.slow += (y - this.slow) * 0.004; y -= this.slow;                               // no standing pressure
        const open = 0.05 + 0.24 * L + 0.1 * Math.min(this.rpm / 8000, 1.3);
        this.low += (y - this.low) * open; this.low2 += (this.low - this.low2) * Math.min(open * 1.9, 0.9);
        y = Math.tanh((this.low2 * 1.25 + (y - this.low) * 0.1 * L) * (0.9 + 0.9 * L));
        y += hiss * 0.02 * L * Math.min(this.rpm / 6000, 1);                                // air going in
        if (v.turbo) {
          this.spool += ((L * Math.min(this.rpm / 4200, 1)) - this.spool) * 0.00006;
          this.whine += (2600 + 5200 * this.spool) / rate;
          this.high += (hiss - this.high) * 0.45;
          y += v.turbo * (0.018 * this.spool * this.spool * Math.sin(this.whine * 6.2832) + this.blow * 0.22 * (hiss - this.high));
          this.blow *= 0.99985; if (this.blow < 0.01) this.blow = 0;
        }
      }
      if (v.whine) {                                         // electric motor and its gear
        this.phase += hz * v.whine / rate; this.whine += hz * v.whine * 2.02 / rate; this.whine2 += hz * v.whine * 0.25 / rate;
        const p = this.phase * 6.2832, up = Math.min(this.rpm / 2500, 1);
        y += up * (0.22 + 0.5 * L) * (Math.sin(p + 0.8 * L * Math.sin(p * 0.5)) * 0.42 + Math.sin(this.whine * 6.2832) * 0.18 + Math.sin(this.whine2 * 6.2832) * 0.34) + this.noise() * 0.03 * up;
      }
      out[i] = y * 0.55;
    }
  }
  /** The same with a recording. */
  play(out, rpm, load, { data, rate: was, loops }) {
    const { v, rate, at } = this, n = out.length, pitch = v.pitch ?? 1, last = loops.length - 1;
    for (let j = at.length; j <= last; j++) at[j] = 0;
    // Which two, and how much of each, at the start and at the end of this piece.
    const turns = this.rpm * pitch;
    let j = 0;
    while (j < last - 1 && turns > loops[j + 1][0]) j++;
    const [r0, s0, m0] = loops[j], [r1, s1, m1] = loops[j + 1], l0 = was * 120 / r0, l1 = was * 120 / r1, wide = Math.log(r1 / r0);
    const part = (r) => { const x = Math.min(1, Math.max(0, (Math.log(Math.max(r, 1) / r0) / wide - 0.2) / 0.6)); return x * x * (3 - 2 * x); };
    const then = this.rpm + (rpm - this.rpm) * (1 - (1 - 0.0012) ** n), x0 = part(turns), x1 = part(then * pitch);
    let a = at[j], b = at[j + 1], gone = 0;
    for (let i = 0; i < n; i++) {
      this.rpm += (rpm - this.rpm) * 0.0012; this.load += (load - this.load) * 0.0012;
      const L = this.load, R = this.rpm, step = R * pitch / 120 / rate, x = x0 + (x1 - x0) * i / n, hiss = this.noise();
      a += step; if (a >= m0) a -= m0;
      b += step; if (b >= m1) b -= m1;
      gone += step;
      let y = (x < 1 ? between(data, s0 + a * l0) * (1 - x) ** 0.7 : 0) + (x > 0 ? between(data, s1 + b * l1) * x ** 0.7 : 0);
      // Foot off the gas: quieter and duller, and now and then something burns in the exhaust.
      if (L < 0.12 && v.crackle && R > 3200 && Math.abs(hiss) > 1 - 0.00035 * v.crackle) this.pop = 0.5 + 0.5 * Math.abs(this.noise());
      y = y * (0.42 + 0.58 * L) * (0.5 + 0.5 * Math.min(R / 6500, 1.1)) + this.pop * hiss * 0.35;
      this.pop *= 0.9975;
      const open = Math.min(0.86, 0.09 + 0.1 * Math.min(R / 7000, 1) + 0.75 * L);
      this.low += (y - this.low) * open; this.low2 += (this.low - this.low2) * open;
      this.bass += (this.low2 - this.bass) * 0.016;              // below 120 Hz
      y = this.low2 + this.bass * (v.deep ?? 0.5);
      if (v.turbo) {
        // A whistle of air, not a clean tone: noise through a narrow filter that goes up with the turbo.
        this.spool += ((L * Math.min(R / 4200, 1)) - this.spool) * 0.00006;
        const f = 2 * Math.sin(Math.PI * (2400 + 4200 * this.spool) / rate);
        this.ring += f * this.ring2; this.ring2 += f * (hiss - this.ring - 0.09 * this.ring2);
        this.high += (hiss - this.high) * 0.45;
        y += v.turbo * (0.011 * this.spool * this.spool * this.ring2 + this.blow * 0.07 * (hiss - this.high));
        this.blow *= 0.99985; if (this.blow < 0.01) this.blow = 0;
      }
      out[i] = Math.tanh(y * 2.1) * 0.8;
    }
    for (let k = 0; k <= last; k++) at[k] = (at[k] + gone) % loops[k][2];
    at[j] = a; at[j + 1] = b;
  }
}

if (typeof registerProcessor === 'function') {
  registerProcessor('engine', class extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 30000, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }]; }
    constructor(o) { super(); this.voice = new Engine(o.processorOptions, sampleRate); this.port.onmessage = (e) => { if (e.data.tape && e.data.data) { loaded[e.data.tape] = e.data; return; } this.voice = e.data === 'stop' ? null : new Engine(e.data, sampleRate); }; }
    process(_, [out], p) { if (!this.voice) return false; this.voice.fill(out[0], p.rpm[0], p.load[0]); return true; }
  });
}
