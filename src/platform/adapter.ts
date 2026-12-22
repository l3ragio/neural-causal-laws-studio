// Architecture adapter contract, v2.  An adapter binds: causal laws, a neural realisation, a weights/activations view,
// interventions and evidence-record ids.  See studio/EXTENDING.md.

export type AdapterRole = 'reference' | 'demo' | 'stub';

/** Frames are indices into the adapter's input alphabet (reference adapters: 0..7 = bits a b c). */
export type Sequence = number[];

export interface CausalLaw {
  id: string;
  statement: string;
  /** Intended output per frame.  This is the specification; it is independent of any network. */
  evaluate(seq: Sequence): number[];
}

export interface Tensor { name: string; shape: number[]; values: number[] }

export interface Forward {
  weights: Tensor[];
  activations: Tensor[];
  /** Output per frame. */
  output: number[];
}

/** Pinned constructed executable in the common Circuit explorer. */
export interface CircuitReference {
  id: string;
  label: string;
}

export interface InterventionSpec {
  id: string;
  /** Intervention class, as written in evidence records.  Results of different classes are not comparable. */
  interventionClass: 'state-patch' | 'parameter-edit';
  description: string;
  /** Accessible variable of this operation, at the step supplied by the caller when applicable. */
  site?: string;
  constraints?: string;
}

export interface InterventionArgs { step?: number; value?: number }

export interface EvaluationDomain { name: string; size: number; sequences(): Sequence[] }

export interface ArchitectureAdapter<P = unknown> {
  id: string;
  label: string;
  family: string;
  role: AdapterRole;
  /** Honesty line shown in the view: what the realisation is and is not. */
  scope: string;
  implementationRefs: string[];
  /** The specification and final decision domain of each executable witness are displayed by the explorer. */
  circuits?: readonly CircuitReference[];
  /** Optional constructed temporal study in the existing renderer. */
  temporalCircuitId?: string;
  laws: CausalLaw[];
  realisation: { description: string; defaults: P; lawId: string };
  domain: EvaluationDomain;
  /** Parameters for law variants other than the declared default. Absent entries are untested. */
  conformanceParameters?: Partial<Record<string, P>>;
  /** Weights and activations of one forward run; null when not implemented. */
  view(params: P, seq: Sequence): Forward | null;
  interventions: InterventionSpec[];
  /** Null when the intervention is not implemented. */
  intervene(params: P, seq: Sequence, id: string, args: InterventionArgs): Forward | null;
  /** Versioned evidence record keys (recordId@recordVersion). Empty means no stored evidence. */
  evidence: string[];
}

/** Exact agreement of a realisation with a law over the whole declared domain (frames counted). */
export function conformance<P>(a: ArchitectureAdapter<P>, params: P, law: CausalLaw): { count: number; n: number } | null {
  let count = 0, n = 0;
  for (const seq of a.domain.sequences()) {
    const run = a.view(params, seq);
    if (!run) return null;
    const expected = law.evaluate(seq);
    if (expected.length !== run.output.length) throw new RangeError(`${a.id}: output length differs from ${law.id}`);
    expected.forEach((y, t) => { n++; if (run.output[t] === y) count++; });
  }
  return { count, n };
}
