// Soundtrack for the brag video: 120 BPM, D major, I-vi-IV-V per bar, effects on the same grid.
// node synth.mjs <out.wav>
import { writeFileSync } from "node:fs";

const SR = 44100, DUR = 21.0, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const BEAT = 0.5, BAR = 2;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// Chord tones as MIDI notes (D, Bm, G, A), root first.
const CHORDS = [[50, 54, 57], [47, 50, 54], [43, 47, 50], [45, 49, 52]];
const chordAt = (t) => CHORDS[Math.floor(t / BAR) % 4];

function add(t0, len, fn, gain = 1, pan = 0) {
  const s0 = Math.round(t0 * SR), n = Math.round(len * SR);
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const v = fn(i / SR);
    L[k] += v * gl;
    R[k] += v * gr;
  }
}
let seed = 7;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

// Pad: soft stacked sines with a slow attack; opens up (more upper partials) in the map scene.
for (let bar = 0; bar * BAR < DUR; bar++) {
  const t0 = bar * BAR, ch = CHORDS[bar % 4];
  const open = t0 >= 16 ? 1 : 0.35;
  for (const [j, m] of [...ch, ch[0] + 12].entries()) {
    const f = hz(m + 12);
    add(t0, BAR + 0.6, (t) => {
      const env = Math.min(1, t / 0.35) * Math.min(1, Math.max(0, (BAR + 0.6 - t) / 0.6));
      return env * (Math.sin(2 * Math.PI * f * t) + 0.3 * open * Math.sin(2 * Math.PI * 2.003 * f * t) + 0.12 * open * Math.sin(2 * Math.PI * 3.01 * f * t));
    }, 0.035, (j - 1.5) * 0.4);
  }
}

// Pluck arpeggio, eighth notes, until the final chord.
for (let i = 0; i * 0.25 < 20; i++) {
  const t0 = i * 0.25, ch = chordAt(t0);
  const m = ch[[0, 1, 2, 1, 2, 0, 1, 2][i % 8]] + 24 + (i % 8 === 5 ? 12 : 0);
  const f = hz(m);
  add(t0, 0.5, (t) => Math.exp(-t * 9) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)), 0.06, i % 2 ? 0.3 : -0.3);
}

// Kick on every beat and bass on beats 1 and 3, from the reveal to the last button press.
for (let t0 = 3.5; t0 <= 20.0; t0 += BEAT) {
  add(t0, 0.35, (t) => {
    const ph = 2 * Math.PI * (45 * t + (75 / 30) * (1 - Math.exp(-30 * t)));
    return Math.sin(ph) * Math.exp(-t * 11);
  }, 0.42);
  if (Math.round((t0 % BAR) / BEAT) % 2 === 0 && t0 < 20) {
    const f = hz(chordAt(t0)[0] - 12 + (chordAt(t0)[0] < 45 ? 12 : 0));
    add(t0, 0.95, (t) => Math.min(1, t / 0.01) * Math.exp(-t * 2.2) * (Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(4 * Math.PI * f * t)), 0.22);
  }
}
// Shaker on the off-beat eighths.
for (let t0 = 3.75; t0 < 20; t0 += BEAT) {
  let hp = 0, prev = 0;
  add(t0, 0.08, (t) => {
    const x = noise();
    hp = 0.6 * (hp + x - prev);
    prev = x;
    return hp * Math.exp(-t * 60);
  }, 0.05, 0.25);
}

// --- Effects, all pitched in D major and on the grid ---
const blip = (t0, m, gain = 0.12, len = 0.25, pan = 0) =>
  add(t0, len, (t) => Math.exp(-t * 22) * Math.sin(2 * Math.PI * hz(m) * t), gain, pan);
// Hook lines.
blip(0.5, 81, 0.14);
blip(1.5, 86, 0.14);
// Whoosh into the reveal (filtered noise swell up to the cut).
{
  let lp = 0;
  add(3.0, 0.65, (t) => {
    const k = t / 0.5;
    lp += (0.02 + 0.25 * Math.min(1, k)) * (noise() - lp);
    return lp * (t < 0.5 ? k * k : Math.exp(-(t - 0.5) * 30));
  }, 0.5);
}
// Slider ticks climbing the D major scale while the deductible slides (8.5 to 10.5).
const SCALE = [74, 76, 78, 79, 81, 83, 85, 86];
for (let i = 0; i < 8; i++) blip(8.5 + i * 0.25, SCALE[i], 0.06, 0.12, 0.2);
// Swipe as "$250" is struck through.
{
  let lp = 0;
  add(9.6, 0.4, (t) => {
    lp += (0.05 + 0.6 * (t / 0.4)) * (noise() - lp);
    return lp * Math.sin((Math.PI * t) / 0.4);
  }, 0.25, 0.3);
}
// Chime when the answer lands.
add(10.5, 2.0, (t) => {
  const f = hz(86);
  return Math.exp(-t * 2.2) * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * 1.5 * f * t) + 0.18 * Math.sin(2 * Math.PI * 2.76 * f * t));
}, 0.12);
// One soft tick per reason row: Likely higher, Possible mid, Ruled out low.
[81, 78, 78, 78, 74, 74, 74, 74].forEach((m, i) => blip(12.75 + i * 0.25, m, 0.07, 0.15, -0.2));
// Button press: a click, then the final D chord rings out.
add(20.0, 0.03, (t) => noise() * Math.exp(-t * 200), 0.2);
for (const m of [62, 66, 69, 74]) add(20.0, 1.0, (t) => Math.min(1, t / 0.02) * Math.exp(-t * 1.6) * Math.sin(2 * Math.PI * hz(m) * t), 0.07);

// Master: gentle fade in/out, soft limit, normalise to -1 dBFS.
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = Math.min(1, t / 0.05) * Math.min(1, (DUR - t) / 0.6);
  L[i] = Math.tanh(L[i] * g * 1.2);
  R[i] = Math.tanh(R[i] * g * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const norm = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4);
}
writeFileSync(process.argv[2] ?? "music.wav", buf);
console.log("wrote", process.argv[2], "peak", peak.toFixed(2));
