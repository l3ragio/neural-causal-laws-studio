import { compute } from '../platform/routes'
import { CircuitGraph, formatValue, type Connection, type Unit } from './CircuitGraph'
import { useParam } from '../params'

const tokens = ['A','B','Q']
const labels = ['Key','Lock','Inside']
const columns = ['Token facts','Q / K / V','Query · key','Softmax','Value products','Head sum','Residual write','Logit','Access']

export function RouteGates({ world, merged }: { world: number, merged: boolean }) {
  const {tokens: values, access} = compute(world, merged)
  const units: Unit[] = []
  const edges: Connection[] = []
  for (let i=0;i<2;i++) {
    const route = tokens[i]
    labels.forEach((label,j) => {
      const id = route+j
      units.push({id,label:route+' '+label,column:0,value:values[i][j]})
      edges.push({from:id,to:route,kind:'logic'})
    })
    units.push({id:route,label:'AND '+route,column:1,value:values[i][6],formula:'AND of the three facts; the route ReLU gives this bit on binary inputs.'})
    edges.push({from:route,to:'out',kind:'logic'})
  }
  units.push({id:'out',label:'OR verdict',column:2,value:Number(access),formula:'Access is open if either route is open.'})
  return <>
    <p className="small">The gates reproduce the door verdict on all 64 Boolean worlds, with either head organisation. Switch to attention computation for softmax weights, residual writes and their differences.</p>
    <CircuitGraph name="Boolean equivalent of the Transformer verdict" columns={['Token facts','Route AND gates','Access OR gate']} units={units} edges={edges} initial="out"/>
  </>
}

export function AttentionCircuit({ world, merged }: { world: number, merged: boolean }) {
  const d = compute(world, merged)
  const [picked, set] = useParam('head', 0, [0,1])
  const h = merged ? 0 : picked
  const units: Unit[] = []
  const edges: Connection[] = []
  function node(id: string, label: string, column: number, value: number, formula?: string) {
    units.push({ id, label, column, value, formula })
  }
  node('q', 'Q(query)', 1, 20, 'The query flag is 1, so the scalar query is β = 20.')
  tokens.forEach((token, i) => {
    d.tokens[i].slice(0,3).forEach((value, j) => {
      const id = 'x'+i+j
      node(id, token + ' ' + labels[j], 0, value)
      edges.push({ from: id, to: 'v'+i, weight: 1 })
    })
    node('pos'+i, 'Pos. '+token, 0, i < 2 ? 1 : 0, 'Position A or B is present on a route token. The query token has neither position flag.')
    node('k'+i, 'K('+token+')', 1, d.heads[h].score[i]/20,
      merged ? 'Sum of the two position indicators.' : `Position indicator for route ${tokens[h]}.`)
    edges.push({ from: 'pos'+i, to: 'k'+i, weight: Number(i < 2 && (merged || i === h)) })
    node('v'+i, 'V('+token+')', 1, d.tokens[i][6], 'The shared ReLU computes max(0, key + lock + inside − 2). The query supplies zero facts.')
    const head = d.heads[h]
    node('score'+i, 'Score '+token, 2, head.score[i], 'Query times key, before normalisation.')
    edges.push({ from: 'q', to: 'score'+i, label: 'Multiply by key' }, { from: 'k'+i, to: 'score'+i, label: 'Multiply by query' })
    node('weight'+i, 'α '+token, 3, head.weights[i], 'Softmax over all three scores, including the query attending to itself.')
    tokens.forEach((_, j) => edges.push({ from: 'score'+j, to: 'weight'+i, kind: 'attention', label: i === j ? 'Numerator and denominator' : 'Denominator' }))
    node('prod'+i, 'αV '+token, 4, head.weights[i]*d.tokens[i][6], 'Attention weight times the detector value.')
    edges.push({ from: 'weight'+i, to: 'prod'+i, kind: 'attention' }, { from: 'v'+i, to: 'prod'+i, kind: 'attention', weight: head.weights[i] },
      { from: 'prod'+i, to: 'sum', weight: 1 })
  })
  node('sum', 'Head '+(h+1), 5, d.heads[h].value, 'Sum of the three weighted values.')
  d.heads.forEach((head, i) => {
    node('write'+i, 'Write '+(i+1), 6, head.value, `Query residual coordinate ${i+7}. Its initial value is zero.`)
    if (i === h) edges.push({ from: 'sum', to: 'write'+i, weight: 1 })
    edges.push({ from: 'write'+i, to: 'logit', weight: merged ? 2 : 1 })
  })
  node('bias', 'Bias', 6, -.5)
  node('logit', 'Logit', 7, d.logit, merged ? '2 × write 1 − ½' : 'Write 1 + write 2 − ½')
  node('door', 'Open?', 8, Number(d.access), '1 when the logit is greater than or equal to zero.')
  edges.push({ from: 'bias', to: 'logit', weight: 1 }, { from: 'logit', to: 'door', kind: 'logic' })
  return <>
    <div className="circuit-tools">
      <label>Inspect head <select value={h} disabled={merged} onChange={event => set(+event.target.value)}>
        {d.heads.map((_, i) => <option key={i} value={i}>{merged ? 'Symmetric head' : `Head ${i+1} · route ${tokens[i]}`}</option>)}
      </select></label>
      <output>{merged ? 'Both routes contribute to one write.' : 'The verdict uses both residual writes.'}</output>
    </div>
    <CircuitGraph name="Transformer attention computation" columns={columns} units={units} edges={edges} initial="sum"/>
    <div className="overflow"><table className="circuit-matrix" aria-label="Query attention weights and values">
      <thead><tr><th scope="col">Key token</th><th scope="col">Q·K</th><th scope="col">Attention α</th><th scope="col">Value V</th><th scope="col">Contribution αV</th></tr></thead>
      <tbody>{tokens.map((token, i) => {
        const head = d.heads[h], contribution = head.weights[i]*d.tokens[i][6]
        return <tr key={token}><th scope="row">{token}</th><td>{head.score[i]}</td><td>{formatValue(head.weights[i])}</td><td>{d.tokens[i][6]}</td><td className={contribution > .01 ? 'strong' : undefined}>{formatValue(contribution)}</td></tr>
      })}</tbody>
      <tfoot><tr><th scope="row" colSpan={4}>Weighted sum</th><td>{formatValue(d.heads[h].value)}</td></tr></tfoot>
    </table></div>
  </>
}
