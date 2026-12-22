import { circuit, lbl, range, word, y } from '../platform/temporalAtlas'
import { useParam } from '../params'
import { CircuitGraph, type Connection, type Unit } from './CircuitGraph'

const columns = ['Digit 4 · t1', 'State · t1', 'Digit 7 · t2', 'Pair units · t2', 'Write · t2', 'Digit 2 · t3', 'Digit 5 · t4', 'Digit 9 · t5', 'Final readout']

export function Net({ n, a, f, active, baseline, history, choose, representation, setRepresentation }: {
  n: number, a: number, f: number, active: number, baseline: number,
  history: 'A'|'B', choose: (h:'A'|'B')=>void,
  representation: 'relu'|'boolean', setRepresentation: (v:'relu'|'boolean')=>void,
}) {
  const [step, setStep] = useParam('step', 5, [1,2,3,4,5])
  const logic = representation === 'boolean'
  const input = history === 'A' ? baseline : active
  const run = circuit(f, n, a, input, true)
  const b = n - a
  const units: Unit[] = []
  const edges: Connection[] = []
  for (let j = 0; j < n; j++) {
    units.push({ id: 'x'+j, label: 'abcd'[j] + ' · input', column: j < a ? 0 : 2, value: (input >>> (n - 1 - j)) & 1 })
  }
  run.h.forEach((value, i) => {
    units.push({ id: 'h'+i, label: (logic ? 'Match ' : 'h ') + word(i, a), column: 1, value,
      formula: logic ? `AND of the input literals matching ${word(i, a)}.` : `ReLU(matches with ${word(i, a)} − ${a} + 1)` })
    for (let j = 0; j < a; j++) {
      const positive = (i >>> (a - 1 - j)) & 1
      edges.push({ from: 'x'+j, to: 'h'+i, weight: logic ? undefined : positive ? 1 : -1, label: positive ? 'x' : '1 − x' })
    }
  })
  run.z.forEach((value, i) => {
    const id = 'z'+i
    units.push({ id, label: (logic ? 'AND ' : 'z ') + word(i, n), column: 3, value,
      formula: logic ? 'AND of prefix match and all suffix literals.' : `ReLU(h ${word(i >>> b, a)} + suffix matches − ${b})` })
    edges.push({ from: 'h'+(i >>> b), to: id, weight: 1, kind: 'recurrent', label: 'State from t1' })
    for (let j = a; j < n; j++) {
      const positive = (i >>> (n - 1 - j)) & 1
      edges.push({ from: 'x'+j, to: id, weight: logic ? undefined : positive ? 1 : -1, label: positive ? 'x' : '1 − x' })
    }
    if (y(f,i)) edges.push({ from: id, to: 'e0', weight: 1 })
    if (lbl(f,i,n,true) === 8) edges.push({ from: id, to: 's0', weight: 1 })
  })
  const registers = [
    { id: 'e', name: 'Error', values: run.traces, outgoing: 5, formula: 'Sum of pair units with a positive error label.' },
    { id: 's', name: 'Subtype', values: run.subtype, outgoing: 1, formula: 'Sum of positive error units whose first bit is 1.' },
  ]
  registers.forEach(r => r.values.forEach((value, i) => {
    units.push({ id: r.id+i, label: r.name + ' · ' + (i+2), column: i+4, value,
      formula: logic ? (i ? 'Copy the previous register bit.' : 'OR of the connected pair units.')
        : i ? 'ReLU(previous register). The shared recurrent weight is 1.' : r.formula })
    edges.push(i ? { from: r.id+(i-1), to: r.id+i, weight: 1, kind: 'recurrent', label: 'Shared recurrent weight' }
      : { from: r.id+3, to: 'recall', weight: r.outgoing })
  }))
  units.push({ id: 'recall', label: 'Recalled digit', column: 8, value: run.final, formula: '2 + 5 × error + subtype' })
  return <div id="recurrent-computation">
    <div className="circuit-tools">
      <label>History <select aria-label="History" value={history} onChange={event => choose(event.target.value as typeof history)}><option>A</option><option>B</option></select></label>
      <label>Recurrent view <select aria-label="Recurrent view" value={representation} onChange={event=>setRepresentation(event.target.value as typeof representation)}>
        <option value="relu">ReLU and recurrent weights</option><option value="boolean">Boolean gates and state bits</option>
      </select></label>
      <label>Reveal through time <output>t{step} · digit {run.local[step-1]}</output>
        <input type="range" min="1" max="5" value={step} onChange={event => setStep(+event.target.value)}/>
      </label>
    </div>
    <CircuitGraph name={logic ? 'Unrolled recurrent Boolean circuit' : 'Unrolled recurrent ReLU circuit'} columns={columns} units={units} edges={edges} initial="e0" reveal={[1,4,5,6,8][step-1]}/>
    <div className="overflow"><table className="circuit-matrix" aria-label="State persistence over time"><thead>
      <tr><th scope="col">State</th>{range(5).map(i => <th key={i} scope="col">t{i + 1}</th>)}</tr></thead><tbody>
      <tr><th scope="row">Local label</th>{run.local.map((digit,i) => <td key={i}>{i < step ? digit : '…'}</td>)}</tr>
      {registers.map(r => <tr key={r.id}><th scope="row">{r.name} register</th><td>—</td>{r.values.map((v,i) =>
        <td key={i} className={v && i + 1 < step ? 'strong' : undefined}>{i + 1 < step ? v : '…'}</td>)}</tr>)}
      </tbody></table></div>
  </div>
}
