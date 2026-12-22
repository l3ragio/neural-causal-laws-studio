import type { ArchitectureAdapter } from './adapter';
import { CLASSES, classSizes } from './recoveryFingerprint';

type Bit = 0 | 1;
export const CELLS = [[0, 0], [0, 1], [1, 0], [1, 1]] as const;
export type Contract = 'baseline' | 'factorial' | 'state';
export type Site = 'verdict' | 'count' | 'separate' | 'near';
type Law = 'silent' | 'direct' | 'enable' | 'alternative' | 'veto' | 'interaction';
type Parameters = { law: Law; complement: boolean };

const laws = {
  silent: { statement: 'Y = 0', apply: (_c: Bit, _a: Bit) => 0 },
  direct: { statement: 'Y = A', apply: (_c: Bit, a: Bit) => a },
  enable: { statement: 'Y = C ∧ A', apply: (c: Bit, a: Bit) => c & a },
  alternative: { statement: 'Y = C ∨ A', apply: (c: Bit, a: Bit) => c | a },
  veto: { statement: 'Y = A ∧ ¬C', apply: (c: Bit, a: Bit) => a & (1 - c) },
  interaction: { statement: 'Y = C ⊕ A', apply: (c: Bit, a: Bit) => c ^ a },
};

export const FIXTURES: { id: string; label: string; params: Parameters }[] = [
  { id: 'silent', label: 'No target response', params: { law: 'silent', complement: false } },
  { id: 'direct', label: 'Direct response', params: { law: 'direct', complement: false } },
  { id: 'enable', label: 'Enabling context', params: { law: 'enable', complement: false } },
  { id: 'enable-complement', label: 'Enabling context, complemented carrier', params: { law: 'enable', complement: true } },
  { id: 'alternative', label: 'Alternative route', params: { law: 'alternative', complement: false } },
  { id: 'veto', label: 'Defeater', params: { law: 'veto', complement: false } },
  { id: 'interaction', label: 'Reversal (XOR)', params: { law: 'interaction', complement: false } },
];

export const twoFrameAdapter: ArchitectureAdapter<Parameters> = {
  id: 'context-two-frame-v1',
  label: 'Two-frame contextual laws',
  family: 'finite state machine',
  role: 'reference',
  scope: 'Constructed binary inputs, independent resets and a terminal read. No trained parameters.',
  implementationRefs: ['platform/causalKnowledge.ts'],
  domain: { name: 'Four ordered (context, target) inputs', size: 4, sequences: () => CELLS.map(cell => [...cell]) },
  realisation: { description: 'Store a context bit, then combine it with the target bit.',
    defaults: { law: 'enable', complement: false }, lawId: 'enable' },
  conformanceParameters: Object.fromEntries(FIXTURES.filter(m => !m.params.complement).map(m => [m.params.law, m.params])),
  laws: Object.entries(laws).map(([id, law]) => ({
    id, statement: law.statement, evaluate: seq => [0, law.apply(seq[0] as Bit, seq[1] as Bit)],
  })),
  view: (p, seq) => {
    if (seq.length !== 2 || seq.some(bit => bit !== 0 && bit !== 1)) return null;
    const c = seq[0] as Bit, a = seq[1] as Bit;
    const state = (p.complement ? 1 - c : c) as Bit;
    const decoded = (p.complement ? 1 - state : state) as Bit;
    const y = laws[p.law].apply(decoded, a);
    return { weights: [], activations: [{ name: 'Carrier after first frame', shape: [1], values: [state] }], output: [0, y] };
  },
  interventions: [],
  intervene: () => null,
  evidence: [],
};

export function temporalTable(params: Parameters) {
  return CELLS.map(([c, a]) => {
    const run = twoFrameAdapter.view(params, [c, a])!;
    return { c, a, y: run.output[1], carrier: run.activations[0].values[0] };
  });
}
export function contrast(rows: ReturnType<typeof temporalTable>) {
  const [y00, y01, y10, y11] = rows.map(r => r.y);
  return [y01 - y00, y11 - y10, y11 - y10 - y01 + y00] as const;
}
export function signature(rows: ReturnType<typeof temporalTable>, contract: Contract) {
  const observed = contract === 'baseline' ? rows.slice(0, 2) : rows;
  return observed.map(r => contract === 'state' ? [r.y, r.carrier] : [r.y]).flat().join('');
}
export function modelFibres(contract: Contract) {
  const groups = new Map<string, typeof FIXTURES>();
  for (const fixture of FIXTURES) {
    const key = signature(temporalTable(fixture.params), contract);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(fixture);
  }
  return groups;
}

const ROUTES = { N: [0, 0], A: [1, 0], B: [0, 1], AB: [1, 1] } as const;
export function siteFibres(site: Site) {
  const weight = classSizes(3, 3);
  const fibres = new Map<string, [number, number]>();
  const observe = (a: number, b: number) => {
    switch (site) {
      case 'verdict': return String(a | b);
      case 'count': return String(a + b);
      case 'separate': return [a, b].join(',');
      case 'near': return [a | b, a - b].join(',');
    }
  };
  for (const b of CLASSES) {
    for (const s of CLASSES) {
      const base = ROUTES[b], source = ROUTES[s];
      const id = observe(base[0], base[1]) + ' / ' + observe(source[0], source[1]);
      if (!fibres.has(id)) fibres.set(id, [0, 0]);
      const target = source[0] | base[1];
      fibres.get(id)![target] += weight[b] * weight[s];
    }
  }
  return fibres;
}
