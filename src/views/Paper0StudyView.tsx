import { useParam } from '../params'
import React, { useId, useRef, useState } from 'react';
import { directRegionPath, directTarget, editCase, encodePair, PAPER0_KEYS, paper0Adapter, paper0Evidence } from '../platform/paper0';
import './paper0.css';
import { FeedforwardCircuit } from './FeedforwardCircuit'
import { BooleanSearch } from './BooleanSearch'
import { FeedforwardPixels } from './MnistPixels'
import { PixelSearch } from './PixelSearch'

const fmt = new Intl.NumberFormat('en-US');
const NUM = paper0Evidence.domain;
const SOURCE = paper0Evidence.source;
const evidenceLink = (_key:string) => SOURCE.url;
const pixelGroups = [{ label: 'Pixel 0', width: 8, decoded: true },{ label: 'Pixel 1', width: 8, decoded: true }]

interface SurfaceProps { target: number; v0: number; v1: number }

function Surface({ target, v0, v1 }: SurfaceProps) {
  const { antecedent: a, defeater: c, pairTargetCount } = editCase(target);
  const svg = useRef<SVGSVGElement>(null);
  const titleId = useId(), pattern = useId();
  function download() {
    if (!svg.current) return;
    const markup = new XMLSerializer().serializeToString(svg.current);
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `paper0-direct-pair-target-${target}.svg`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <figure className="p0-surface">
    <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 450 344" fontFamily="system-ui, sans-serif" fontSize="12"
      role="img" aria-labelledby={titleId} data-testid="paper0-pair-surface">
      <title id={titleId}>Direct-edit target region for class {target}</title>
      <desc>Exact integer cell geometry from Paper 0, {SOURCE.edition}, Table II, DOI {SOURCE.doi}. Pixel 0 minus pixel 1 is at least {a} in the target region. {pairTargetCount} of {NUM.pairEvaluations} cells are target-positive. The current cell is ({v0}, {v1}).</desc>
      <defs><pattern id={pattern} patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(40)">
        <rect width="7" height="7" fill="#fff1dc" /><line x1="0" y1="0" x2="0" y2="7" stroke="#b86a15" strokeWidth="1.5" />
      </pattern></defs>
      <rect width="450" height="344" rx="8" fill="#fff" />
      <text x="52" y="23" fill="#142a40" fontWeight="700" fontSize="15">Direct-edit pair law · target {target}</text>
      <g transform="translate(52 38)">
        <rect width="256" height="256" fill="#ebf0f5" />
        <rect x={a} width={256 - a} height={256 - c} fill={`url(#${pattern})`} />
        <path d={directRegionPath(a, c)} fill="#147f7a" />
        <path d={`M${a} 0V256 M0 ${256 - c}H256`} fill="none" stroke="#35516d" strokeWidth="1.1" strokeDasharray="4 3" />
        <rect width="256" height="256" fill="none" stroke="#6b7b8b" />
        <circle cx={v0 + .5} cy={255.5 - v1} r="5" fill="none" stroke="#101828" strokeWidth="4" />
        <circle cx={v0 + .5} cy={255.5 - v1} r="5" fill="none" stroke="#fff" strokeWidth="2" />
        <g fill="#142a40">
          <text x="0" y="272" textAnchor="middle">0</text>
          <text x={a} y="272" textAnchor="middle">{a}</text>
          <text x="256" y="272" textAnchor="middle">255</text>
          <text x="128" y="292" textAnchor="middle" fontWeight="600">Pixel 0 intensity</text>
          <text x="-8" y="4" textAnchor="end">255</text>
          <text x="-8" y={260 - c} textAnchor="end">{c}</text>
          <text x="-8" y="260" textAnchor="end">0</text>
          <text x="-36" y="128" transform="rotate(-90 -36 128)" textAnchor="middle" fontWeight="600">Pixel 1 intensity</text>
          <rect x="272" y="20" width="12" height="12" fill="#147f7a" /><text x="290" y="30">Target region</text>
          <rect x="272" y="42" width="12" height="12" fill={`url(#${pattern})`} /><text x="290" y="52">Strong defeat</text>
          <rect x="272" y="64" width="12" height="12" fill="#ebf0f5" stroke="#6b7b8b" /><text x="290" y="74">Other cells</text>
          <text x="272" y="108">{fmt.format(pairTargetCount)} / {fmt.format(NUM.pairEvaluations)}</text>
          <text x="272" y="126">target cells</text>
          <text x="272" y="154" fontWeight="600">v₀ − v₁ ≥ {a}</text>
        </g>
      </g>
    </svg>
    <figcaption className="small">The dashed lines delimit the antecedent and strong-defeat thresholds. The staircase draws each integer decision cell from the verified Table II formula.</figcaption>
    <button type="button" className="p0-export" data-testid="paper0-download" onClick={download}>Download vector figure</button>
  </figure>;
}

function OnePixel({ target }: { target: number }) {
  const { antecedent: a } = editCase(target);
  const train = paper0Evidence.training.find(row => row.target === target);
  const rows = [
    { name: 'Original', start: 256, statement: 'No target event' },
    { name: 'Direct edit', start: a, statement: `[${a}, 255]` },
    { name: 'Trained treatment', start: train?.antecedent, statement: train ? `[${train.antecedent}, 255]` : 'No certified treatment' },
  ];
  return <section aria-label="One-pixel law comparison" className="p0-polarity">
    <h3>One-pixel law at the anchor</h3>
    <p className="small">Pixel 0 varies from 0 to 255. Every other pixel stays fixed.</p>
    {rows.map(row => <div key={row.name} className="p0-strip"><span>{row.name}</span>
      {row.start === undefined ? <span className="p0-strip-missing" aria-hidden="true">—</span>
        : <div className="p0-strip-track" aria-hidden="true"><div className="p0-strip-target" style={{ left: `${100 * row.start / 256}%` }} /></div>}
      <span>{row.statement}</span>
    </div>)}
    <p className="small">The full one-pixel horizon comprises {fmt.format(NUM.onePixelEvaluations)} indexed evaluations of {fmt.format(NUM.distinctOnePixelImages)} distinct images. The unchanged anchor occurs once per pixel.</p>
  </section>;
}

function StoredComparison({ target }: { target: number }) {
  const training = paper0Evidence.training;
  const t = training.find(row => row.target === target);
  const paired = paper0Evidence.sameLaw.find(row => row.target === target);
  const shamRemoved = training.filter(row => row.shamRemoved).length;
  return <section className="p0-stored" aria-label="Published outcome and preservation">
    <h3>Published outcome and preservation</h3>
    <table className="sa-def-table p0-results"><thead><tr><th scope="col">Criterion</th><th scope="col">Direct edit</th><th scope="col">Trained treatment</th></tr></thead><tbody>
      <tr><th scope="row">Target structure introduced</th><td>{paper0Evidence.direct.length}/{paper0Evidence.direct.length} target classes</td><td>{training.length}/{paper0Evidence.direct.length} target classes</td></tr>
      <tr><th scope="row">Strong defeater for target {target}</th><td>Pixel 1 ≥ {editCase(target).defeater}</td><td>{t ? `Selected second pixel ≥ ${t.defeater}` : 'No certified treatment'}</td></tr>
      <tr><th scope="row">Predictions changed for target {target}</th><td>0/{fmt.format(NUM.ordinaryDatasetSize)} train + test</td><td>{t ? `${t.testChanged}/${fmt.format(NUM.testDatasetSize)} test` : 'Unavailable'}</td></tr>
      <tr><th scope="row">Test accuracy</th><td>{NUM.baselineTestAccuracyPercent}%</td><td>{t ? `${t.testAccuracyPercent.toFixed(2)}%` : 'Unavailable'}</td></tr>
    </tbody></table>
    <p className="small">The matched control reproduced the baseline bit for bit. Replacing the measured column with its sham counterpart removed strong defeat in {shamRemoved}/{training.length} certified treatment cases and weakened it in the other {training.length - shamRemoved}.</p>
    {paired && <p className="p0-insight" data-testid="paper0-law-match">For target {target}, the separate LP-fitted direct edit and trained model had equal target-event laws on the declared one-pixel and pair domains. They changed {fmt.format(paired.directParametersChanged)} and {fmt.format(paired.trainedParametersChanged)} parameters respectively.
      {paired.onePixelClassLawDifferences > 0 ? ` The full class predictions differed on ${fmt.format(paired.onePixelClassLawDifferences)} indexed one-pixel evaluations.` : ' The full class law also agreed on the evaluated domains.'} <a href={evidenceLink(PAPER0_KEYS.sameLaw)}>Target-law record</a>.</p>}
    <p className="small"><a href={evidenceLink(PAPER0_KEYS.direct)}>Direct-edit record</a> · <a href={evidenceLink(PAPER0_KEYS.training)}>Training and control record</a></p>
  </section>;
}

export function Paper0StudyView() {
  const [target, setTarget] = useParam('target',5,[0,1,2,4,5,6,7,8,9]);
  const [v0, setV0] = useParam('x',249,255);
  const [v1, setV1] = useParam('y',8,255);
  const [view, setView] = useParam('ffview','topology',['topology','relu','boolean']);
  const row = editCase(target);
  const margin = v0 - v1 - row.antecedent;
  const reference = paper0Adapter.view({ target }, [encodePair(v0, v1)])!;
  const event = directTarget(v0, v1, row.antecedent);
  const pairMargin = (input: number) => (input >>> 8) - (input & 255) - row.antecedent
  const pairEvent = (input: number) => Number(pairMargin(input) >= 0)
  return <div className="p0-study" data-testid="paper0-study">
    <header className="p0-intro"><h2>Paper 0 · FFNN/MNIST</h2>
      <p>Antecedent, defeat and preservation on a fixed MNIST anchor. The published results concern one baseline network, one anchor and the declared intervention domains.</p>
      <a href="#mnist-pixels">View the MNIST pixels</a>{' · '}<a href="#pixel-search-setup">Set up a pixel search</a>{' · '}<a href="#boolean-search">Search the Boolean pair</a>{' · '}
      <a href={SOURCE.url}>Published evidence · {SOURCE.edition}</a>
    </header>
    <FeedforwardPixels x={v0} y={v1} onX={setV0} onY={setV1} target={target} threshold={row.antecedent}/>
    <PixelSearch key={`pixel-setup-${target}`} paperValues={[v0,v1]} target={target} threshold={row.antecedent} onTarget={setTarget}
      onPaperResult={(x,y)=>{setV0(x);setV1(y);document.getElementById('mnist-pixels')?.scrollIntoView()}}/>
    <section aria-label="Published network architecture" className="p0-architecture">
      <h3>Published classifier</h3>
      <ol aria-label="Feedforward computation">
        <li><b>{NUM.layers[0]}</b><span>Normalised input pixels</span></li>
        <li><b>{NUM.layers[1]}</b><span>Affine → ReLU activations</span></li>
        <li><b>{NUM.layers[2]}</b><span>Affine logits → first argmax</span></li>
      </ol>
      <p className="small">The saved-model certificates fix binary32 operation order and rounding. Each intervention replaces selected 8-bit intensities while holding the other values and classifier parameters fixed.</p>
    </section>
    <section className="p0-panel" aria-label="Exact pair surface and constructed readout">
      <div className="p0-controls">
        <h3>Antecedent and defeat</h3>
        <label>Target class <select value={target} onChange={event => setTarget(Number(event.target.value))} data-testid="paper0-target">
          {paper0Evidence.direct.map(view => <option key={view.target}>{view.target}</option>)}
        </select></label>
        <dl data-testid="paper0-decision">
          <div><dt>Antecedent on pixel 0 ≥ {row.antecedent}</dt><dd>{v0 >= row.antecedent ? 'Holds' : 'Absent'}</dd></div>
          <div><dt>Strong-defeat condition on pixel 1 ≥ {row.defeater}</dt><dd>{v1 >= row.defeater ? 'Holds' : 'Absent'}</dd></div>
          <div><dt>Integer decision margin</dt><dd>{margin}</dd></div>
          <div><dt>Target event on the pair slice</dt><dd>{event ? 'Present' : 'Absent'}</dd></div>
        </dl>
        <details>
          <summary>Constructed ReLU reference</summary>
          <p className="small">A scalar reference implements the observed pair law on integer inputs. Its affine coefficients are ({reference.weights[0].values.join(', ')}), followed by ReLU and a positive-output decision. It supplies a visual reference for the published decision geometry. The historical classifier has separate saved weights.</p>
        </details>
      </div>
      <Surface target={target} v0={v0} v1={v1} />
    </section>
    <FeedforwardCircuit x={v0} y={v1} threshold={row.antecedent} relu={reference.activations[1].values[0]} view={view} set={setView}/>
    <BooleanSearch key={`pair-search-${target}`} base={encodePair(v0,v1)} groups={pixelGroups} groupLabel="Pixels"
      description="Search all 65,536 pairs of byte intensities on the two published pixel positions. All other pixels stay fixed. Distance in bits counts changes to their byte encodings. Distance in pixels counts how many intensity values change."
      criteria={[
        { id: 'target-flip', label: 'Opposite target-class event', match: (input,base) => pairEvent(input) !== pairEvent(base) },
        { id: 'same-target', label: 'Same target-class event, different margin', match: (input,base) => pairEvent(input) === pairEvent(base) && pairMargin(input) !== pairMargin(base) },
      ]}
      summary={input => `Target ${target} ${pairEvent(input) ? 'present' : 'absent'} · integer margin ${pairMargin(input)}`}
      changes={(before,after)=>[before>>>8,before&255].flatMap((old,i)=>{
        const value=i?after&255:after>>>8
        return old===value?[]:[`Pixel ${i} (r0, c${i}) · ${old} → ${value}`]
      }).join(' / ')}
      openLabel="Show on MNIST image"
      open={input => {setV0(input >>> 8);setV1(input & 255);setView('boolean');document.getElementById('mnist-pixels')?.scrollIntoView()}}/>
    <OnePixel target={target} />
    <StoredComparison target={target} />
  </div>;
}
