// Causal Recovery Fingerprint, v1 (2026-12-21).
// Exact per-block outcomes of an interchange intervention on one route of a two-route law.
// Everything is computed from the declared definitions with integer arithmetic.  Nothing here is a stored record,
// and agreement of a measured fingerprint with one of these is compatibility, not identification of a mechanism.
import type { EvidenceType } from './evidence';

export type Cls = 'N' | 'A' | 'B' | 'AB';
export const CLASSES: Cls[] = ['N', 'A', 'B', 'AB'];
export const CLASS_LABEL: Record<Cls, string> = { N: 'none', A: 'A only', B: 'B only', AB: 'both' };
const RA: Record<Cls, number> = { N: 0, A: 1, B: 0, AB: 1 };
const RB: Record<Cls, number> = { N: 0, A: 0, B: 1, AB: 1 };

export interface Law { id: string; label: string; f: (a: number, b: number) => number }
export const LAWS: Law[] = [
  { id: 'or', label: 'E = A or B', f: (a, b) => a | b },
  { id: 'and', label: 'E = A and B', f: (a, b) => a & b },
  { id: 'xor', label: 'E = A xor B', f: (a, b) => a ^ b },
];

/** Class sizes when route A is an AND of kA bits and route B an AND of kB bits, all inputs weighted equally. */
export function classSizes(kA: number, kB: number): Record<Cls, number> {
  const offA = 2 ** kA - 1, offB = 2 ** kB - 1; // inputs of a route on which it does not fire
  return { N: offA * offB, A: offB, B: offA, AB: 1 };
}

export interface Ctx { law: Law; sizes: Record<Cls, number>; route: 'A' | 'B' }
export const lawOf = (ctx: Ctx, c: Cls) => ctx.law.f(RA[c], RB[c]);
/** Reference counterfactual of the interchange on the chosen route: that route from the source, the other from the base. */
export const target = (ctx: Ctx, b: Cls, s: Cls) => (ctx.route === 'A' ? ctx.law.f(RA[s], RB[b]) : ctx.law.f(RA[b], RB[s]));

export type Out = 0 | 1 | 'tie';
/** margin: signed distance of the decision variable from its threshold, positive when the output is correct; null if discrete. */
export interface CellOutcome { out: Out; margin: number | null; perturbedOutput?: Out }
export interface Hypothesis {
  id: string;
  label: string;
  organisation: string;
  interventionClass: string;
  evidenceType: EvidenceType;
  status: string;
  /** Defined for the OR law only. */
  orOnly?: boolean;
  build(ctx: Ctx): (b: Cls, s: Cls) => CellOutcome;
}

const bit = (x: number): Out => (x ? 1 : 0);
const discrete = (g: (ctx: Ctx, b: Cls, s: Cls) => number) => (ctx: Ctx) => (b: Cls, s: Cls): CellOutcome => ({ out: bit(g(ctx, b, s)), margin: null });

/** Best intervention that sees only (sigma(base), sigma(source)) and sets the site to one value; the output is readout(value).
 *  Per cell of (sigma(b), sigma(s)) it takes the value with the largest correct mass. On equal masses it prefers output 0. */
export function bayes(ctx: Ctx, sigma: (c: Cls) => number, readout: (v: number) => number) {
  const values = Array.from(new Set(CLASSES.map(sigma))).sort((a, b) => readout(a) - readout(b) || a - b);
  const choice = new Map<string, number>();
  for (const u of values) for (const w of values) {
    let best = u, bestMass = -1;
    for (const v of values) {
      let mass = 0;
      for (const b of CLASSES) for (const s of CLASSES)
        if (sigma(b) === u && sigma(s) === w && readout(v) === target(ctx, b, s)) mass += ctx.sizes[b] * ctx.sizes[s];
      if (mass > bestMass) { best = v; bestMass = mass; }
    }
    choice.set(`${u},${w}`, best);
  }
  return (b: Cls, s: Cls): CellOutcome => ({ out: bit(readout(choice.get(`${sigma(b)},${sigma(s)}`)!)), margin: null });
}

/** Linear patch at the site z = (E, eps d), d = rA - rB, head on z1 at threshold 1/2:
 *  w1 = E_b + P00 (E_s - E_b) + P01 eps (d_s - d_b), with eta = P00 - 1/2 = hn/hd and delta = P01 eps = dn/dd (hd, dd > 0).
 *  The sign of w1 - 1/2 is computed with integers, so ties are exact. */
export function linearPatch(id: string, label: string, hn: number, hd: number, dn: number, dd: number,
  meta: { interventionClass: string; evidenceType: EvidenceType; status: string }, settings?: { thresholdMilli: number; quantisationBits: number; noiseMilli: number }): Hypothesis {
  return {
    id, label, organisation: 'near-fused site z = (E, eps d), head on z1', orOnly: true, ...meta,
    build: ctx => (b, s) => {
      const Eb = lawOf(ctx, b), dE = lawOf(ctx, s) - Eb, dD = (RA[s] - RB[s]) - (RA[b] - RB[b]);
      const y = target(ctx, b, s);
      const H = BigInt(hd), D = BigInt(dd);
      let denominator = 2n * H * D;
      let score = BigInt(Eb) * denominator + (H + 2n * BigInt(hn)) * D * BigInt(dE) + 2n * BigInt(dn) * H * BigInt(dD);
      if (settings?.quantisationBits) {
        const grid = 2n ** BigInt(settings.quantisationBits);
        const top = 2n * score * grid + denominator;
        const bottom = 2n * denominator;
        score = top / bottom - (top % bottom < 0n ? 1n : 0n); // mathematical floor, including negative values
        denominator = grid;
      }
      const gap = 1000n * score - BigInt(settings?.thresholdMilli ?? 500) * denominator;
      const direction = BigInt(2 * y - 1);
      const decision = (g: bigint): Out => g > 0n ? 1 : g < 0n ? 0 : 'tie';
      const perturbedOutput = settings ? decision(gap - direction * BigInt(settings.noiseMilli) * denominator) : undefined;
      return { out: decision(gap), margin: Number(direction * gap) / (1000 * Number(denominator)), perturbedOutput };
    },
  };
}

/** Image direction (1, r); the shear k tilts the measurement covector while preserving wᵀv = 1. */
export function projectionPatch(directionMilli: number, shearMilli: number, epsilonMilli: number,
  settings: { thresholdMilli: number; quantisationBits: number; noiseMilli: number }) {
  const scale = 1000;
  const q = scale * scale + directionMilli * directionMilli;
  const p00 = scale * scale - directionMilli * shearMilli;
  const p01 = scale * (directionMilli + shearMilli);
  const orthogonal = shearMilli === 0;
  return {
    hypothesis: linearPatch('custom', orthogonal ? 'Near-fused orthogonal projection' : 'Near-fused oblique projection', 2 * p00 - q, 2 * q, p01 * epsilonMilli, q * scale,
      { interventionClass: orthogonal ? 'orthogonal rank-one projection' : 'oblique rank-one idempotent', evidenceType: 'predicted', status: 'constructed parameter study with exact rational threshold decisions' }, settings),
    angle: Math.atan(directionMilli / scale) * 180 / Math.PI,
    operatorNorm: Math.hypot(1, shearMilli / scale),
    matrix: [[p00 / q, p01 / q], [(directionMilli * p00) / (scale * q), (directionMilli * p01) / (scale * q)]],
  };
}

const HAND = 'Finite construction, see Paper B and the included enumeration';
const PROVED = 'Finite construction, see Paper B and the included enumeration';

export const HYPOTHESES: Hypothesis[] = [
  { id: 'sep', label: 'Separate site, route-aligned replacement', organisation: 'separate carriers (A, B)', interventionClass: 'route-aligned replacement',
    evidenceType: 'constructed', status: 'definitional: reproduces the reference counterfactual', build: discrete(target) },
  { id: 'whole', label: 'Separate site, whole-vector replacement', organisation: 'separate carriers (A, B)', interventionClass: 'whole-vector replacement',
    evidenceType: 'predicted', status: HAND, build: discrete((ctx, _b, s) => lawOf(ctx, s)) },
  { id: 'rep', label: 'Fused site, replacement', organisation: 'fused carrier L = E, no bypass', interventionClass: 'replacement',
    evidenceType: 'predicted', status: HAND, build: discrete((ctx, _b, s) => lawOf(ctx, s)) },
  { id: 'inj', label: 'Fused site, OR injection', organisation: 'fused carrier L = E, no bypass', interventionClass: 'injection L := L(base) or L(source)',
    evidenceType: 'predicted', status: HAND, build: discrete((ctx, b, s) => lawOf(ctx, b) | lawOf(ctx, s)) },
  { id: 'best', label: 'Fused site, best possible', organisation: 'fused carrier L = E, no bypass', interventionClass: 'any function of (L(base), L(source))',
    evidenceType: 'predicted', status: `${HAND}; for E = A or B with 3-bit routes the total 3361 has a hand proof on record`,
    build: ctx => bayes(ctx, c => lawOf(ctx, c), v => v) },
  { id: 'count', label: 'Count carrier, best possible', organisation: 'carrier A + B, readout by the law, no bypass', interventionClass: 'any function of (count(base), count(source))',
    evidenceType: 'predicted', status: `${HAND}; defined for symmetric laws`,
    build: ctx => bayes(ctx, c => RA[c] + RB[c], v => ctx.law.f(v >= 1 ? 1 : 0, v >= 2 ? 1 : 0)) },
  { id: 'byp', label: 'Fused site with bypass of the other route, replacement', organisation: 'fused carrier L = E; the other route also reaches the output', orOnly: true,
    interventionClass: 'replacement', evidenceType: 'predicted', status: HAND,
    build: discrete((ctx, b, s) => lawOf(ctx, s) | (ctx.route === 'A' ? RB[b] : RA[b])) },
  { id: 'id', label: 'No effect', organisation: 'any', interventionClass: 'identity', evidenceType: 'constructed', status: 'definitional', build: discrete((ctx, b) => lawOf(ctx, b)) },
  linearPatch('nf45', 'Near-fused, orthogonal at 45 degrees (eps = 1/4)', 0, 1, 1, 8, { interventionClass: 'orthogonal rank-one projection patch', evidenceType: 'constructed', status: PROVED }),
  linearPatch('nfwin', 'Near-fused, orthogonal inside the tie-free window (eps = 1/4)', 10, 101, 99, 808, { interventionClass: 'orthogonal rank-one projection patch', evidenceType: 'constructed', status: PROVED }),
  linearPatch('nfobl', 'Near-fused, oblique (eta = 1/100, delta = 3/10)', 1, 100, 3, 10, { interventionClass: 'oblique rank-one idempotent patch', evidenceType: 'constructed', status: PROVED }),
];

export type TieRule = 'ge' | 'gt' | 'fail';
export const TIE_LABEL: Record<TieRule, string> = { ge: 'head [>=]: a tie outputs 1', gt: 'head [>]: a tie outputs 0', fail: 'ties count as failures' };

export interface Cell {
  base: Cls; source: Cls; size: number; target: number; baseOutput: number; effectRequired: boolean;
  out: Out; actual: number | null; correct: number; incorrect: number; ties: number; margin: number | null;
  robust: number | null;
}
export interface Fingerprint { cells: Cell[]; n: number; correct: number; incorrect: number; ties: number; robust: number | null; effect: { n: number; correct: number }; noEffect: { n: number; correct: number } }

export function fingerprint(ctx: Ctx, h: Hypothesis, tie: TieRule): Fingerprint {
  const g = h.build(ctx);
  const cells: Cell[] = [];
  const classify = (out: Out) => out === 'tie' ? (tie === 'ge' ? 1 : tie === 'gt' ? 0 : null) : out;
  for (const b of CLASSES) for (const s of CLASSES) {
    const size = ctx.sizes[b] * ctx.sizes[s], y = target(ctx, b, s), baseOutput = lawOf(ctx, b), o = g(b, s);
    const actual = classify(o.out);
    const ok = actual === y;
    cells.push({ base: b, source: s, size, target: y, baseOutput, effectRequired: y !== baseOutput, out: o.out, actual,
      correct: ok ? size : 0, incorrect: ok ? 0 : size, ties: o.out === 'tie' ? size : 0, margin: o.margin,
      robust: o.perturbedOutput === undefined ? null : classify(o.perturbedOutput) === y ? size : 0 });
  }
  const sum = (f: (c: Cell) => number, keep: (c: Cell) => boolean = () => true) => cells.filter(keep).reduce((a, c) => a + f(c), 0);
  return { cells, n: sum(c => c.size), correct: sum(c => c.correct), incorrect: sum(c => c.incorrect), ties: sum(c => c.ties),
    robust: cells.every(c => c.robust !== null) ? sum(c => c.robust!) : null,
    effect: { n: sum(c => c.size, c => c.effectRequired), correct: sum(c => c.correct, c => c.effectRequired) },
    noEffect: { n: sum(c => c.size, c => !c.effectRequired), correct: sum(c => c.correct, c => !c.effectRequired) } };
}

/** Closed form for the OR law at a fused site without bypass, interchange on route A (hand-derived; the view compares it with the enumeration). */
export function fusedClosedForm(sizes: Record<Cls, number>, route: 'A' | 'B') {
  const z = sizes.N, a = route === 'A' ? sizes.A : sizes.B, c = route === 'A' ? sizes.B : sizes.A, d = sizes.AB;
  const lost = z * Math.min(a + d, c) + z * Math.min(c + d, a) + a * c;
  const regime = a > c + d ? 'replacement is optimal (the patched route dominates)' : c > a + d ? 'no intervention is optimal (the other route dominates)'
    : 'OR injection is optimal (balanced routes)';
  return { lost, regime };
}

/** Hypotheses with the same output on every block cannot be separated by interchange outcomes.  For the groups that differ,
 *  a smallest set of blocks whose outputs separate them (the teaching set of the class of output functions on blocks). */
export function diagnostics(ctx: Ctx, hyps: Hypothesis[], tie: TieRule) {
  const vec = (h: Hypothesis) => fingerprint(ctx, h, tie).cells.map(c => (c.actual === null ? 't' : String(c.actual)));
  const groups: { ids: string[]; v: string[] }[] = [];
  for (const h of hyps) { const v = vec(h), g = groups.find(x => x.v.join('') === v.join('')); if (g) g.ids.push(h.id); else groups.push({ ids: [h.id], v }); }
  const blocks = CLASSES.flatMap(b => CLASSES.map(s => [b, s] as [Cls, Cls]));
  const separates = (idx: number[]) => new Set(groups.map(g => idx.map(i => g.v[i]).join(''))).size === groups.length;
  let found: number[] | null = groups.length <= 1 ? [] : null;
  const rec = (start: number, left: number, acc: number[]): boolean => {
    if (!left) { if (separates(acc)) { found = acc.slice(); return true; } return false; }
    for (let i = start; i <= blocks.length - left; i++) { acc.push(i); if (rec(i + 1, left - 1, acc)) return true; acc.pop(); }
    return false;
  };
  for (let k = 1; found === null && k <= blocks.length; k++) rec(0, k, []);
  const set: number[] = found ?? [];
  return { groups: groups.map(g => g.ids), blocks: set.map(i => blocks[i]), outputs: groups.map(g => set.map(i => g.v[i])) };
}

/** Measured pair outcomes (one row per evaluated pair), for a later comparison with trained-model records. */
export interface PairOutcome { base: Cls; source: Cls; output: number }
/** Pairs of the measurement on which a hypothesis gives the measured output.  Equal counts mean compatibility only. */
export function agreement(ctx: Ctx, h: Hypothesis, tie: TieRule, pairs: PairOutcome[]) {
  const fp = fingerprint(ctx, h, tie);
  const at = (b: Cls, s: Cls) => fp.cells.find(c => c.base === b && c.source === s)!;
  return { n: pairs.length, agree: pairs.filter(p => at(p.base, p.source).actual === p.output).length };
}
