import { useEffect, useRef, useState } from 'react'
import { booleanPair } from '../platform/booleanPair'
import { paper0Evidence } from '../platform/paper0'
import { useParam } from '../params'
import { CircuitGraph, type Connection, type Unit } from './CircuitGraph'

const dims = paper0Evidence.domain.layers
const layerLabels = ['Input pixel', 'Hidden ReLU', 'Output logit']
const canvasWidth = 900, canvasHeight = 394
const sites = dims.map((count, layer) => Array.from({ length: count }, (_, i) => layer === 0
  ? [44 + i % 28 * 10, 58 + Math.floor(i / 28) * 10]
  : layer === 1 ? [540 + Math.floor(i / 32) * 17, 40 + i % 32 * 10]
    : [819, 46 + i * 33]))

function Topology({ x, y }: { x: number, y: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [layer, setLayer] = useState(1), [index, setIndex] = useState(0)
  const size = dims[layer], links = (dims[layer - 1] ?? 0) + (dims[layer + 1] ?? 0)
  function choose(l: number, i: number) { setLayer(l); setIndex(i) }
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvasWidth, canvasHeight)
    ctx.strokeStyle = '#42747708'
    ctx.lineWidth = .55
    for (let l = 0; l < 2; l++) {
      ctx.beginPath()
      for (const [a, b] of sites[l]) for (const [c, d] of sites[l + 1]) {
        ctx.moveTo(a, b)
        ctx.lineTo(c, d)
      }
      ctx.stroke()
    }
    const [sx, sy] = sites[layer][index]
    for (const [neighbors, color] of [[sites[layer - 1], '#76549f'], [sites[layer + 1], '#16766c']] as const) {
      if (!neighbors) continue
      ctx.beginPath()
      ctx.strokeStyle = color + (neighbors.length > 200 ? '52' : '90')
      ctx.lineWidth = .85
      for (const [tx, ty] of neighbors) {
        ctx.moveTo(sx, sy)
        ctx.lineTo(tx, ty)
      }
      ctx.stroke()
    }
    sites.forEach((list, l) => list.forEach(([px, py], i) => {
      ctx.beginPath()
      ctx.fillStyle = l === 0 && i < 2 ? '#ad4d29' : '#467584'
      ctx.arc(px, py, l === 2 ? 5 : 2.2, 0, 2 * Math.PI)
      ctx.fill()
    }))
    ctx.strokeStyle = '#183b4a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(sx, sy, 7, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.font = 'bold 15px system-ui'
    ctx.fillStyle = '#183b4a'
    ctx.fillText('784 pixels', 43, 26)
    ctx.fillText('128 ReLUs', 518, 26)
    ctx.fillText('10 logits', 786, 26)
  }, [layer, index])
  return <div data-testid="ffnn-topology">
    <div className="circuit-tools">
      <label>Layer <select aria-label="Layer" value={layer} onChange={event => choose(+event.target.value, 0)}>{layerLabels.map((s, i) => <option key={s} value={i}>{s}</option>)}</select></label>
      <label>Unit <input type="number" min="0" max={size - 1} value={index} onChange={event => setIndex(Math.max(0, Math.min(size - 1, Math.trunc(+event.target.value))))}/></label>
      <output>{layerLabels[layer]} {index} · {links} incident weights{layer === 0 && index < 2 && ` · intensity ${index ? y : x}`}</output>
    </div>
    <div className="circuit-scroll" tabIndex={0} role="region" aria-label="Full feedforward layers · scroll to see more"><canvas className="circuit-canvas" ref={ref} width={canvasWidth} height={canvasHeight}
      role="img" aria-label="Published dense topology with 784 inputs, 128 hidden ReLUs and 10 logits. Use Layer and Unit to inspect the connections."
      onClick={event => {
        const bounds = event.currentTarget.getBoundingClientRect()
        const px = (event.clientX - bounds.left) * canvasWidth / bounds.width
        const py = (event.clientY - bounds.top) * canvasHeight / bounds.height
        let distance = 144
        sites.forEach((list, l) => list.forEach(([tx, ty], i) => {
          const d = (px - tx) ** 2 + (py - ty) ** 2
          if (d < distance) { distance = d; choose(l, i) }
        }))
      }}/></div>
    <p className="small">All {(dims[0] * dims[1] + dims[1] * dims[2]).toLocaleString('en-US')} dense weight positions are shown. Select a unit to highlight its incoming and outgoing connections. This view shows the published architecture. Values of the saved weights and activations are unavailable here.</p>
  </div>
}

function BooleanCircuit({ x, y, threshold }: { x: number, y: number, threshold: number }) {
  const [view, setBit] = useParam('bit', 8, 8)
  const whole = view === 8
  const bit = whole ? 0 : view
  const { stages, target } = booleanPair(x, y, threshold)
  const s = stages[bit]
  const units: Unit[] = [
    { id: 'b', label: 'Pixel 1 bit', column: 0, value: s.b },
    { id: 'k', label: 'Threshold bit', column: 0, value: s.k },
    { id: 'ci', label: 'Carry in', column: 0, value: s.carryIn, formula: 'Carry out from the preceding bit, starting at 0.' },
    { id: 'a', label: 'Pixel 0 bit', column: 1, value: s.a },
    { id: 'sum', label: 'Sum bit', column: 1, value: s.sum, formula: 'XOR(pixel 1 bit, threshold bit, carry in)' },
    { id: 'carry', label: 'Carry out', column: 1, value: s.carry, formula: 'MAJORITY(pixel 1 bit, threshold bit, carry in)' },
    { id: 'lower', label: 'Lower ≥', column: 1, value: s.lowerAtLeast, formula: 'Comparison from the preceding bit, starting at 1 for two empty prefixes.' },
    { id: 'ge', label: 'Prefix ≥', column: 2, value: s.atLeast, formula: 'Pixel 0 bit wins, or the bits tie and the lower comparison holds.' },
  ]
  const edges: Connection[] = ['b','k','ci'].flatMap(from => ['sum','carry'].map(to => ({ from, to, kind: 'logic' as const })))
  edges.push(...['a','sum','lower'].map(from => ({ from, to: 'ge', kind: 'logic' as const })))
  if (bit === 7) {
    units.push({ id: 'out', label: 'Target event', column: 3, value: target, formula: 'Prefix ≥ AND NOT carry out. The final carry detects overflow beyond 255.' })
    edges.push({ from: 'ge', to: 'out', kind: 'logic' }, { from: 'carry', to: 'out', kind: 'logic', label: 'Overflow veto' })
  }
  const overview: Unit[] = [
    { id: 'initcarry', label: 'Carry in', column: 0, value: 0 },
    { id: 'initcompare', label: 'Lower ≥', column: 0, value: 1 },
  ]
  const propagation: Connection[] = []
  stages.forEach((stage, i) => {
    const column = i + 1
    overview.push(
      { id: 'c'+i, label: 'Carry '+i, column, value: stage.carry, formula: 'MAJORITY(pixel 1 bit, threshold bit, carry in)' },
      { id: 's'+i, label: 'Sum '+i, column, value: stage.sum, formula: 'XOR(pixel 1 bit, threshold bit, carry in)' },
      { id: 'g'+i, label: 'Prefix ≥ '+i, column, value: stage.atLeast, formula: 'Compare this bit. If equal, keep the comparison of the lower bits.' },
    )
    propagation.push(
      { from: i ? 'c'+(i-1) : 'initcarry', to: 'c'+i, kind: 'logic', label: 'Carry in' },
      { from: i ? 'c'+(i-1) : 'initcarry', to: 's'+i, kind: 'logic', label: 'Carry in' },
      { from: i ? 'g'+(i-1) : 'initcompare', to: 'g'+i, kind: 'logic', label: 'Lower comparison' },
      { from: 's'+i, to: 'g'+i, kind: 'logic', label: 'Sum bit' },
    )
  })
  overview.push({ id: 'target', label: 'Target event', column: 9, value: target, formula: 'Prefix ≥ AND NOT carry out.' })
  propagation.push({ from: 'c7', to: 'target', label: 'Overflow veto' }, { from: 'g7', to: 'target' })
  return <>
    <p className="small">This Boolean circuit computes the same two-pixel target event as the ReLU reference. Each stage adds one bit of the threshold to pixel 1 and compares the resulting bits with pixel 0. Bit 7 includes the overflow veto.</p>
    <div className="circuit-tabs" role="group" aria-label="Bit stage">
      <button type="button" aria-pressed={whole} onClick={() => setBit(8)}>All bits</button>
      {stages.map((_, i) => <button type="button" key={i} aria-pressed={!whole && i === bit} onClick={() => setBit(i)}>Bit {i}</button>)}
      <output data-result="boolean-pair">Target event {target} · pixel 0 ≥ pixel 1 + {threshold}</output>
    </div>
    {whole ? <CircuitGraph key="all" name="Boolean circuit across all eight bits"
      columns={['Initial', ...stages.map((_, i) => 'Bit '+i), 'Readout']} units={overview} edges={propagation} initial="c0"/>
      : <CircuitGraph key="bit" name={`Boolean circuit · bit ${bit}`} columns={bit === 7 ? ['Inputs','Add','Compare','Readout'] : ['Inputs','Add','Compare']} units={units} edges={edges} initial="ge"/>}
    <div className="overflow"><table className="circuit-matrix"><caption>Values propagated from bit 0 to bit 7</caption>
      <thead><tr><th scope="col">Bit</th>{stages.map((_, i) => <th scope="col" key={i}>{i}</th>)}</tr></thead>
      <tbody>{(['b','k','a','sum','carry','atLeast'] as const).map((field, j) => <tr key={field}><th scope="row">{['Pixel 1','Threshold','Pixel 0','Sum','Carry out','Prefix ≥'][j]}</th>
        {stages.map((stage, i) => <td key={i} className={!whole && i === bit ? 'strong' : undefined}>{stage[field]}</td>)}</tr>)}</tbody>
    </table></div>
  </>
}

export function FeedforwardCircuit({ x, y, threshold, relu, view, set }: {
  x: number, y: number, threshold: number, relu: number,
  view: 'topology'|'relu'|'boolean', set: (view:'topology'|'relu'|'boolean')=>void,
}) {
  const names = { topology: 'Full FFNN', relu: 'ReLU reference', boolean: 'Boolean circuit' }
  return <section id="feedforward-computation" aria-label="Feedforward computation and Boolean circuit">
    <h3>Follow the computation</h3>
    <p className="small">The full graph shows the published classifier. The ReLU and Boolean circuits implement its target-class event on the specified two-pixel slice.</p>
    <div className="circuit-tabs" role="group" aria-label="Feedforward view">
      {(Object.keys(names) as (keyof typeof names)[]).map(key => <button key={key} type="button" aria-pressed={key === view} onClick={() => set(key)}>{names[key]}</button>)}
    </div>
    {view === 'topology' ? <Topology x={x} y={y}/> : view === 'boolean' ? <BooleanCircuit x={x} y={y} threshold={threshold}/> :
      <CircuitGraph name="Integer feedforward reference" columns={['Inputs','Affine + ReLU','Target event']} initial="h"
        units={[
          { id: 'x', label: 'Pixel 0', column: 0, value: x },
          { id: 'y', label: 'Pixel 1', column: 0, value: y },
          { id: 'b', label: 'Bias', column: 0, value: 1 - threshold },
          { id: 'h', label: 'ReLU', column: 1, value: relu, formula: `max(0, ${x} − ${y} + 1 − ${threshold})` },
          { id: 'event', label: 'Decision', column: 2, value: Number(relu > 0), formula: '1 if the activation is strictly positive.' },
        ]}
        edges={[{ from: 'x', to: 'h', weight: 1 }, { from: 'y', to: 'h', weight: -1 }, { from: 'b', to: 'h', weight: 1 }, { from: 'h', to: 'event', kind: 'logic' }]}/>}
  </section>
}
