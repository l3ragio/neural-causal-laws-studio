// Pure computations for the browser demos (no backend, no DOM). Everything is a hand-CONSTRUCTED mechanism; nothing is measured.
export const bits = (i: number, n: number) => Array.from({ length: n }, (_, k) => (i >> (n - 1 - k)) & 1);
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clip = (v: number) => Math.min(1, Math.max(0, v));

// ---------------------------------------------------------------- near fusion: site z = (E, eps (rA - rB)), head [z1 >= theta]
export const routes = (w: number) => { const b = bits(w, 6); return [b[0] & b[1] & b[2], b[3] & b[4] & b[5]]; };

/** Projector v v^T for angle in degrees; multiples of 45 are written exactly so ties stay ties. */
export function projector(deg: number): [number, number, number] {
  const exact: Record<number, [number, number, number]> = { 0: [1, 0, 0], 45: [0.5, 0.5, 0.5], 90: [0, 0, 1], 135: [0.5, -0.5, 0.5], 180: [1, 0, 0] };
  if (exact[deg]) return exact[deg];
  const a = (deg * Math.PI) / 180;
  return [Math.cos(a) ** 2, Math.cos(a) * Math.sin(a), Math.sin(a) ** 2];
}

export function patched(t: number, s: number, eps: number, deg: number) {
  const [ta, tb] = routes(t), [sa, sb] = routes(s);
  const et = ta | tb, es = sa | sb;
  const [p11, p12] = projector(deg);
  const z1 = et + p11 * (es - et) + p12 * eps * ((sa - sb) - (ta - tb));
  return { z1, label: sa | tb, et, es };
}

/** z1 - theta for all ordered pairs. The floating-point display groups values within 1e-12 of zero. */
function gaps(eps: number, deg: number, theta: number): { g: number; label: number }[] {
  const out: { g: number; label: number }[] = [];
  for (let t = 0; t < 64; t++) for (let s = 0; s < 64; s++) {
    const p = patched(t, s, eps, deg);
    const g = p.z1 - theta;
    out.push({ g: Math.abs(g) < 1e-12 ? 0 : g, label: p.label });
  }
  return out;
}

/** Inclusive, strict-head and tie-fail threshold conventions for the floating-point display. */
export function recovery(eps: number, deg: number, theta: number, mu: number) {
  const G = gaps(eps, deg, theta);
  let up = 0, strict = 0, strictHead = 0, margin = 0, ties = 0;
  for (const { g, label } of G) {
    const ok = (g >= 0 ? 1 : 0) === label;
    if (g === 0) ties++;
    if (ok) up++;
    if ((g > 0 ? 1 : 0) === label) strictHead++;
    if (ok && g !== 0) strict++;
    if (ok && g !== 0 && Math.abs(g) >= mu - 1e-12) margin++;
  }
  return { up, strict, strictHead, margin, ties, pairs: G.length };
}

export function marginCurve(eps: number, deg: number, theta: number, mus: number[]) {
  const G = gaps(eps, deg, theta);
  return mus.map(mu => G.reduce((n, { g, label }) => n + ((g >= 0 ? 1 : 0) === label && g !== 0 && Math.abs(g) >= mu - 1e-12 ? 1 : 0), 0));
}

// ---------------------------------------------------------------- rank-one multi-threshold detector: y = [lo <= w.x < hi]
export function band(w: number[], lo: number, hi: number, x: number[]) {
  const s = w.reduce((a, v, i) => a + v * x[i], 0);
  const h1 = s >= lo ? 1 : 0, h2 = s >= hi ? 1 : 0;
  return { s, h1, h2, y: h1 - h2 > 0 ? 1 : 0 };
}

// ---------------------------------------------------------------- dead unit vs clean-null direction
/** h = (relu(a+b-1), relu(-a-b+dead), a, copy*a); y = [r.h >= 0.5]; patch adds alpha * v to h. */
export function nullNet(x: number[], r: number[], deadBias: number, copy: number, v: number[], alpha: number) {
  const [a, b] = x;
  const h = [Math.max(0, a + b - 1), Math.max(0, -a - b + deadBias), a, copy * a];
  const hp = h.map((u, i) => u + alpha * v[i]);
  const out = (z: number[]) => (z.reduce((s, u, i) => s + u * r[i], 0) >= 0.5 ? 1 : 0);
  return { h, hp, y: out(h), yp: out(hp), logit: r.reduce((s, c, i) => s + c * h[i], 0) - 0.5, logitP: r.reduce((s, c, i) => s + c * hp[i], 0) - 0.5 };
}

export function nullStats(r: number[], deadBias: number, copy: number, v: number[], alpha: number) {
  const runs = range(4).map(i => nullNet(bits(i, 2), r, deadBias, copy, v, alpha));
  return { dead: range(4).map(j => runs.every(u => u.h[j] === 0)), cleanCoord: runs.map(u => u.h.reduce((s, c, j) => s + c * v[j], 0)), changed: runs.filter(u => u.y !== u.yp).length };
}

// ---------------------------------------------------------------- recurrent writes: m_t = f(lambda m_{t-1} + w x_t)
export interface Write { m: number[]; y: number[] }
export function write(xs: number[], lambda: number, w: number, theta: number, saturate: boolean, patchT: number, patchV: number | null): Write {
  let m = 0;
  const M: number[] = [], Y: number[] = [];
  xs.forEach((x, t) => {
    m = lambda * m + w * x;
    if (saturate) m = clip(m);
    if (patchV !== null && t === patchT) m = patchV;
    M.push(m); Y.push(m >= theta ? 1 : 0);
  });
  return { m: M, y: Y };
}

// ---------------------------------------------------------------- separate vs fused causal memory (law: route A or route B seen so far)
/** frames take 0 none, 1 route A, 2 route B, 3 both.  A register patch at step k copies it from the source sequence. */
export function memory(form: 'separate' | 'fused', tgt: number[], src: number[] | null, k: number, reg: 'A' | 'B' | 'L') {
  const step = (s: number[], f: number) => (form === 'separate' ? [s[0] | (f & 1), s[1] | ((f >> 1) & 1)] : [s[0] | (f ? 1 : 0)]);
  const zero = form === 'separate' ? [0, 0] : [0];
  const states = (seq: number[]) => seq.reduce<number[][]>((acc, f) => [...acc, step(acc.length ? acc[acc.length - 1] : zero, f)], []);
  const S = src ? states(src) : null;
  const out: number[][] = [];
  let s = zero;
  tgt.forEach((f, t) => {
    s = step(s, f);
    const i = reg === 'B' ? 1 : 0;
    if (S && t === k) { s = [...s]; s[i] = S[t][i]; }
    out.push(s);
  });
  return { states: out, y: out.map(v => (v.some(Boolean) ? 1 : 0)) };
}

// ---------------------------------------------------------------- selective law modification, three architectures
export interface Unit { w: number[]; b: number }
export interface Edit3 { d: Unit; d2: Unit | null; shared: boolean; kappa: number; tau: number }
export const PATTERNS = range(8).map(i => bits(i, 3));
export const detect = (u: Unit, p: number[]) => (u.w.reduce((a, v, i) => a + v * p[i], u.b) > 0 ? 1 : 0);

/** MLP: one frame.  RNN: latch m = [m + D >= 1].  Transformer: one query attends to the frame tokens; key = value = detector output,
 *  a = softmax(kappa * key), head reads residual(0) + sum a v >= tau.  A separate new unit has its own latch / head. */
export function forward(arch: 'MLP' | 'RNN' | 'Transformer', e: Edit3, seq: number[]) {
  const d = seq.map(i => detect(e.d, PATTERNS[i])), d2 = seq.map(i => (e.d2 ? detect(e.d2, PATTERNS[i]) : 0));
  const lanes = e.d2 && !e.shared ? [d, d2] : [d.map((v, t) => Math.max(v, d2[t]))];
  const attn = (vals: number[]) => { const ex = vals.map(v => Math.exp(e.kappa * v)); const z = ex.reduce((a, b) => a + b, 0); return ex.map(v => v / z); };
  const state = lanes.map(vals => seq.map((_, t) => {
    if (arch === 'MLP') return vals[t];
    if (arch === 'RNN') return vals.slice(0, t + 1).some(Boolean) ? 1 : 0;
    const pre = vals.slice(0, t + 1), a = attn(pre);
    return pre.reduce((s, v, i) => s + a[i] * v, 0);
  }));
  const th = arch === 'Transformer' ? e.tau : 0.5;
  return { d, d2, state, y: seq.map((_, t) => (state.some(l => l[t] >= th) ? 1 : 0)), attention: arch === 'Transformer' ? attn(lanes[0]) : null };
}

/** Exhaustive scores against L (abc seen) and L' (abc or a-only seen): 8 inputs (MLP) or 512 sequences x 3 steps. */
export function scores(arch: 'MLP' | 'RNN' | 'Transformer', e: Edit3) {
  const seqs = arch === 'MLP' ? range(8).map(i => [i]) : range(512).map(i => [i >> 6, (i >> 3) & 7, i & 7]);
  const need = [0, 0], keep = [0, 0];
  for (const s of seqs) {
    const y = forward(arch, e, s).y;
    let o = false, n = false;
    s.forEach((i, t) => {
      o = (arch === 'MLP' ? false : o) || i === 7;
      n = (arch === 'MLP' ? false : n) || i === 7 || i === 4;
      const bucket = o === n ? keep : need;
      bucket[1]++; if ((y[t] === 1) === n) bucket[0]++;
    });
  }
  return { effect: need, preservation: keep };
}
