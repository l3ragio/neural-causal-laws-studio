import { useId, useRef, useState } from 'react'
import './circuits.css'

export interface Unit {
  id: string
  label: string
  column: number
  value: number
  formula?: string
}

export interface Connection {
  from: string
  to: string
  weight?: number
  kind?: 'attention' | 'recurrent' | 'logic'
  label?: string
}

export const formatValue = (n: number) => Number(n.toPrecision(9)).toString()

export function CircuitGraph({ name, columns, units, edges, initial, reveal = columns.length - 1 }: {
  name: string
  columns: readonly string[]
  units: Unit[]
  edges: Connection[]
  initial: string
  reveal?: number
}) {
  const marker = useId()
  const scroll = useRef<HTMLDivElement>(null)
  const [picked, pick] = useState(initial)
  const [mode, setMode] = useState('all')
  const selected = units.find(unit => unit.id === picked && unit.column <= reveal)
  const groups = columns.map((_, column) => units.filter(unit => unit.column === column))
  const columnWidth = 133
  const width = columns.length * columnWidth
  const height = Math.max(246, 105 + 38 * Math.max(...groups.map(group => group.length)))
  const positions = new Map(groups.flatMap((group, column) => group.map((unit, row) => [
    unit.id, { unit, x: (column + .5) * columnWidth, y: 48 + (row + .5) * (height - 86) / group.length },
  ] as const)))
  const selectedEdges = selected ? edges.filter(edge => edge.from === selected.id || edge.to === selected.id) : []
  const visible = (edge: Connection) => positions.get(edge.to)!.unit.column <= reveal
  return <div className="circuit-workbench" data-testid="circuit-workbench">
    <div className="circuit-toolbar">
      <label>Connections <select aria-label="Connections" value={mode} onChange={event => setMode(event.target.value)}><option value="all">Show all</option><option value="unit">Selected unit</option></select></label>
      <label>Go to layer <select aria-label="Go to layer" value="" onChange={event => {
        if (event.target.value === '' || !scroll.current) return
        const col = Number(event.target.value)
        const node = groups[col][0]
        if (node) pick(node.id)
        scroll.current.scrollLeft = col * columnWidth
      }}><option value="">Choose a layer</option>
        {columns.map((column, i) => <option key={i} value={i} disabled={i > reveal}>{column}</option>)}
      </select></label>
      <div className="circuit-legend"><span>Positive or logical</span><span>Negative</span><span>Attention / recurrence</span></div>
    </div>
    <div ref={scroll} className="circuit-scroll" tabIndex={0} role="region" aria-label={name + ' · scroll to see more'}>
      <svg className="circuit-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={name}>
        <defs><marker id={marker} markerWidth="7" markerHeight="7" orient="auto" refX="6" refY="3">
          <path d="M0 0L6 3L0 6Z" fill="#52727c" />
        </marker></defs>
        {columns.map((column, i) => <g key={i} opacity={i <= reveal ? 1 : .35}>
          <rect x={i * columnWidth + 4} y="8" width={columnWidth - 8} height={height - 16} rx="10" className="circuit-column" />
          <text x={(i + .5) * columnWidth} y="29" className="circuit-heading">{column}</text>
        </g>)}
        {edges.map((edge, i) => {
          const a = positions.get(edge.from)!, b = positions.get(edge.to)!
          const related = selectedEdges.includes(edge)
          if (mode === 'unit' && !related) return null
          const start = a.x + 39, end = b.x - 39, bend = (start + end) / 2
          const carry = b.unit.column - a.unit.column > 1
          const path = a.unit.column === b.unit.column
            ? `M${start} ${a.y} H${a.x + 54} V${b.y} H${b.x + 39}`
            : carry
            ? `M${start} ${a.y} H${a.x + 51} V${height - 8 - (i % 5) * 4} H${b.x - 51} V${b.y} H${end}`
            : `M${start} ${a.y} C${bend} ${a.y} ${bend} ${b.y} ${end} ${b.y}`
          const active = a.unit.value !== 0 && edge.weight !== 0
          return <path key={i} d={path} className={`circuit-edge ${edge.kind ?? ''} ${(edge.weight ?? 0) < 0 ? 'negative' : ''}`}
            strokeWidth={related ? 2.8 : active ? 1.65 : 1}
            opacity={!visible(edge) ? .06 : related ? 1 : active ? .65 : .26}
            markerEnd={related ? `url(#${marker})` : undefined}>
            <title>{a.unit.label} → {b.unit.label}{edge.weight !== undefined ? ` · weight ${formatValue(edge.weight)}` : ''}{edge.label ? ` · ${edge.label}` : ''}</title>
          </path>
        })}
        {[...positions.values()].map(({unit, x, y}) => {
          const ready = unit.column <= reveal
          const pressed = selected?.id === unit.id
          return <g key={unit.id} transform={`translate(${x} ${y})`}
            className={`circuit-unit ${pressed ? 'selected' : ''} ${ready && unit.value !== 0 ? 'active' : ''}`}
            opacity={ready ? 1 : .33} tabIndex={ready ? 0 : -1} role="button"
            aria-label={unit.label + (ready ? ' = ' + formatValue(unit.value) : ' · later stage')}
            aria-pressed={pressed} aria-disabled={!ready}
            onClick={() => ready && pick(unit.id)}
            onKeyDown={event => {
              if (ready && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault()
                pick(unit.id)
              }
            }}>
            <title>{unit.formula ?? unit.label}</title>
            <rect x="-40" y="-16" width="80" height="32" rx="8" />
            <text y="-2">{unit.label}</text><text className="circuit-value" y="11">{ready ? formatValue(unit.value) : '…'}</text>
          </g>
        })}
      </svg>
    </div>
    <div className="circuit-inspector">
      {selected ? <>
        <div><h3>{selected.label} <span>{formatValue(selected.value)}</span></h3>{selected.formula && <p>{selected.formula}</p>}</div>
        <details open={selectedEdges.length <= 8}>
          <summary>{selectedEdges.length} incident connections</summary>
          <ul>{selectedEdges.filter(visible).map((edge, i) => <li key={i}>
            {positions.get(edge.from)!.unit.label} → {positions.get(edge.to)!.unit.label}
            {edge.weight !== undefined && <> · {formatValue(edge.weight)}</>}
            {edge.label && <> · {edge.label}</>}
          </li>)}</ul>
        </details>
      </> : <p>Select a visible unit to inspect its value and connections.</p>}
    </div>
  </div>
}
