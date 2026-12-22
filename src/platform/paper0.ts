import type { ArchitectureAdapter, CausalLaw, Sequence } from './adapter';
import type { EvidenceRecord, EvidenceSemantics, Metric } from './evidence';
import paper0 from './paper0_evidence_v1.json';

export const paper0Evidence = paper0;
export const PAPER0_ADAPTER = 'paper0-ffnn';
export const PAPER0_KEYS = {
  direct: 'paper0.ffnn.direct@1',
  training: 'paper0.ffnn.training@1',
  sameLaw: 'paper0.ffnn.same-target-law@1',
};

const levels = paper0.domain.intensityLevels;
const pairCount = paper0.domain.pairEvaluations;
const defaultCase = paper0.direct.find(row => row.target === 1)!;
export const editCase = (target: number) => paper0.direct.find(row => row.target === target) ?? defaultCase;
export const encodePair = (v0: number, v1: number) => v0 * levels + v1;
const decodePair = (frame: number) => [Math.floor(frame / levels), frame % levels] as const;
const inDomain = (frame: number) => Number.isInteger(frame) && frame >= 0 && frame < pairCount;

/** Closed-form description of the published direct-edit target-class event on the two-pixel slice. */
export const directTarget = (v0: number, v1: number, a: number) => Number(v0 - v1 >= a);

/** Exact staircase in pixel-cell coordinates. The vertical SVG axis runs opposite to pixel 1 intensity. */
export function directRegionPath(a: number, c: number) {
  let d = `M${a} ${levels}H${levels}V${levels - c}H${levels - 1}`;
  for (let v1 = c - 1; v1 > 0; v1--) d += `V${levels - v1}H${a + v1 - 1}`;
  return `${d}Z`;
}

const declaredPairLaw = (target: number): CausalLaw => {
  const { antecedent: a } = editCase(target);
  return {
    id: 'direct-pair-target',
    statement: `Class ${target} occurs on the published direct-edit slice iff v0 − v1 ≥ ${a}.`,
    evaluate: frames => frames.map(frame => directTarget(...decodePair(frame), a)),
  };
};

type ReferenceParams = { target: number };

/** A transparent reference for the recorded output law. This is a new scalar witness, not a reconstruction of any saved weights. */
export const paper0Adapter: ArchitectureAdapter<ReferenceParams> = {
  id: PAPER0_ADAPTER,
  label: 'FFNN/MNIST (Paper 0)',
  family: 'MLP',
  role: 'reference',
  scope: 'Stored publication records and a scalar constructed readout over the direct-edit pair law.',
  implementationRefs: ['Paper 0 MERGED_P042, §II, §III, Tables II–V', 'src/platform/paper0_evidence_v1.json'],
  laws: [declaredPairLaw(defaultCase.target)],
  realisation: { description: 'Integer readout from a single ReLU on the recorded pair geometry', defaults: { target: defaultCase.target }, lawId: 'direct-pair-target' },
  domain: { name: '65,536 ordered intensity pairs on pixels 0 and 1 of the declared anchor', size: pairCount, sequences: () => Array.from({ length: pairCount }, (_, n): Sequence => [n]) },
  view: (params, seq) => {
    if (!seq.every(inDomain)) return null;
    const a = editCase(params.target).antecedent;
    const pairs = seq.map(decodePair);
    const signed = pairs.map(([v0, v1]) => v0 - v1 - a);
    const h = signed.map(s => Math.max(s + 1, 0));
    return {
      weights: [{ name: 'Integer affine weights and bias', shape: [3], values: [1, -1, 1 - a] }],
      activations: [{ name: 'Integer decision margin', shape: [seq.length], values: signed }, { name: 'Scalar reference ReLU', shape: [seq.length], values: h }],
      output: h.map(score => Number(score > 0)),
    };
  },
  interventions: [],
  intervene: () => null,
  evidence: Object.values(PAPER0_KEYS),
};

const observation = (name: string, count: number, n: number, convention: string): Metric => ({ name, count, n, convention });
const base: Pick<EvidenceRecord, 'recordVersion' | 'architecture' | 'causalLaw' | 'seed' | 'arithmetic' | 'evidenceType'> = {
  recordVersion: 1, architecture: 'MLP', causalLaw: 'Paper 0 fixed-anchor target-class intervention law', seed: 'one declared baseline and seed',
  arithmetic: 'Published binary32 semantics S', evidenceType: 'historical',
};
const provenance = (pointer: string) => [{ path: paper0.source.url, sha256: paper0.source.sha256, pointer, note: `Deposited edition ${paper0.source.edition}, ${paper0.source.licence}` }];
const published = (kind: EvidenceSemantics['provenance']): EvidenceSemantics => ({
  provenance: kind, basis: 'exhaustive enumeration', verification: 'internally checked', disposition: 'positive', temporal: 'historical', blindness: 'not applicable',
});

export const paper0Records: EvidenceRecord[] = [
  {
    ...base, recordId: 'paper0.ffnn.direct', title: 'Paper 0 direct constructions', model: 'Published direct E1 edits',
    interventionClass: 'parameter-edit', site: 'one hidden unit in the saved FFNN',
    evaluationDomain: 'Indexed one-pixel horizon and two-input slices of the fixed MNIST anchor. Separate ordinary-image check.',
    configuration: { support: '{0, 1}', anchorClass: paper0.domain.anchorClass },
    metrics: [
      observation('target classes introduced', paper0.direct.length, paper0.domain.layers[2] - 1, 'non-anchor targets, Table II'),
      observation('ordinary predictions changed', 0, paper0.domain.ordinaryDatasetSize, 'per direct edit, all MNIST images, Table II'),
    ],
    provenance: provenance('§III and Table II'), semantics: published('constructed'),
    certification: { status: 'Published previously verified witnesses', note: 'One fixed baseline and anchor. The on-screen pair geometry derives from the reported closed form.' },
  },
  {
    ...base, recordId: 'paper0.ffnn.training', title: 'Paper 0 training and attribution', model: 'Published Table III treatment and controls',
    interventionClass: 'training and matched-control column restoration', site: 'first-layer input columns in the saved FFNN',
    evaluationDomain: 'Indexed one-pixel horizon and case-specific two-input slices of the fixed MNIST anchor. Separate test-set check.',
    configuration: { branch: 'Table III attribution certificates', anchorClass: paper0.domain.anchorClass },
    metrics: [
      observation('target classes introduced and attributable', paper0.training.length, paper0.direct.length, 'T-R1 and T-R2, Tables I and III'),
      observation('sham substitutions that removed defeat', paper0.training.filter(row => row.shamRemoved).length, paper0.training.length, 'among certified treatment cases, Table III'),
    ],
    provenance: provenance('§VI–VII and Tables I and III'), semantics: published('induced'),
    certification: { status: 'Published matched-control certificates', note: 'Reports the outcome under the declared search and control. No population rate or training protocol is provided in Studio.' },
  },
  {
    ...base, recordId: 'paper0.ffnn.same-target-law', title: 'Paper 0 target-law equality', model: 'Published LP-fitted direct edits and trained models',
    interventionClass: 'target-event comparison across two realised models',
    evaluationDomain: 'Indexed one-pixel horizon plus each evaluated target’s declared pair domain.',
    configuration: { successfulTargets: paper0.sameLaw.map(row => row.target).join(', ') },
    metrics: [
      observation('matched target laws', paper0.sameLaw.length, paper0.training.length, 'declared one-unit family, Table V and §IX'),
      ...paper0.sameLaw.map(row => observation(`full class disagreement for target ${row.target}`, row.onePixelClassLawDifferences, paper0.domain.onePixelEvaluations, 'indexed one-pixel evaluations, Table V')),
    ],
    provenance: provenance('§IX and Table V'), semantics: published('unknown'),
    certification: { status: 'Published target-law comparison', note: 'The record compares a constructed edit with an induced realisation. It establishes target-event agreement on the tested slices.' },
  },
];
