// Versioned evidence-record schema (v1).  A record is identified by recordId@recordVersion; a correction is a new version.
export const SCHEMA_ID = 'becenr-evidence-record-v1';
export const EVIDENCE_TYPES = ['historical', 'constructed', 'predicted', 'measured', 'pending'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPES)[number];
export const UNKNOWN = 'PENDING-AUTHOR';

export interface Metric { name: string; convention: string; count: number | null; n: number | null; value?: number | string | null }
export interface Provenance { path: string; sha256?: string; pointer?: string; note?: string }

export interface EvidenceSemantics {
  provenance: 'constructed' | 'induced' | 'inherited' | 'naturally observed' | 'unknown';
  basis: 'analytical proof' | 'exhaustive enumeration' | 'finite measurement' | 'prediction' | 'unknown';
  verification: 'independently verified' | 'internally checked' | 'pending' | 'failed';
  disposition: 'positive' | 'negative' | 'inconclusive' | 'censored' | 'not evaluable' | 'not executed' | 'not applicable' | 'unknown';
  temporal: 'historical' | 'current' | 'superseded';
  blindness: 'BLIND_INTEGRITY_PENDING' | 'independently certified' | 'not applicable' | 'unknown';
}

export interface EvidenceRecord {
  recordId: string;
  recordVersion: number;
  title: string;
  architecture: string;
  model: string;
  causalLaw: string;
  interventionClass: string;
  evaluationDomain: string;
  configuration: { [k: string]: string | number };
  seed: number | string;
  metrics: Metric[];
  provenance: Provenance[];
  certification: { status: string; note: string };
  evidenceType: EvidenceType;
  semantics?: EvidenceSemantics;
  site?: string;
  arithmetic?: string;
  snapshotRefs?: { valueId: string; metric: string }[];
}

export interface EvidenceRegistry { schema: string; registryVersion: number; records: EvidenceRecord[] }

export const key = (r: EvidenceRecord) => `${r.recordId}@${r.recordVersion}`;

const REQUIRED = ['recordId', 'recordVersion', 'title', 'architecture', 'model', 'causalLaw', 'interventionClass', 'evaluationDomain',
  'configuration', 'seed', 'metrics', 'provenance', 'certification', 'evidenceType'] as const;

/** Structural problems of a registry; empty list = valid. */
export function validate(reg: any): string[] {
  const bad: string[] = [];
  if (reg?.schema !== SCHEMA_ID) bad.push(`schema is ${reg?.schema}, expected ${SCHEMA_ID}`);
  if (!Array.isArray(reg?.records)) return [...bad, 'records must be an array'];
  const seen = new Set<string>();
  for (const r of reg.records) {
    if (!r || typeof r !== 'object') { bad.push('record must be an object'); continue; }
    const k = key(r);
    for (const f of REQUIRED) if (r[f] === undefined || r[f] === null || r[f] === '') bad.push(`${k}: missing ${f}`);
    if (seen.has(k)) bad.push(`${k}: duplicate`);
    seen.add(k);
    if (!Number.isSafeInteger(r.recordVersion) || r.recordVersion < 1) bad.push(`${k}: invalid record version`);
    if (!EVIDENCE_TYPES.includes(r.evidenceType)) bad.push(`${k}: unknown evidenceType ${r.evidenceType}`);
    if (!Array.isArray(r.provenance) || !r.provenance.length) bad.push(`${k}: no provenance`);
    else for (const p of r.provenance) if (!p?.path || (p.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(p.sha256))) bad.push(`${k}: invalid source or SHA-256`);
    if (!Array.isArray(r.metrics)) { bad.push(`${k}: metrics must be an array`); continue; }
    for (const m of r.metrics) {
      if (!m?.name || !m?.convention) { bad.push(`${k}: incomplete metric`); continue; }
      if ((m.n !== null && (!Number.isSafeInteger(m.n) || m.n < 0))
        || (m.count !== null && (!Number.isSafeInteger(m.count) || m.count < 0 || m.n === null || m.count > m.n))) bad.push(`${k}: ${m.name} count outside 0..n`);
      if (r.evidenceType === 'pending' && m.count !== null) bad.push(`${k}: pending record carries a count`);
    }
  }
  return bad;
}

/** Fields that make two records' metrics not directly comparable. */
export function comparabilityGaps(a: EvidenceRecord, b: EvidenceRecord): string[] {
  const fields: string[] = (['architecture', 'model', 'causalLaw', 'site', 'interventionClass', 'evaluationDomain', 'seed', 'arithmetic'] as const).filter(f => a[f] !== b[f]);
  for (const f of new Set([...Object.keys(a.configuration), ...Object.keys(b.configuration)])) {
    if (a.configuration[f] !== b.configuration[f]) fields.push(f);
  }
  for (const m of a.metrics) {
    const other = b.metrics.find(x => x.name === m.name);
    if (!other || m.convention !== other.convention || m.n !== other.n) fields.push(`${m.name} definition`);
  }
  if (!b.metrics.every(m => a.metrics.some(x => x.name === m.name))) fields.push('metric set');
  return [...new Set(fields)];
}
