import { useMemo, useState } from 'react'
import { searchBooleanDomain } from '../platform/booleanSearch'
import { useParam, fmt } from '../params'
import './circuits.css'

interface Group {
  label: string
  width: number
  decoded?: boolean
}
interface Criterion {
  id: string
  label: string
  match: (input: number, reference: number) => boolean
}

function Bits({ groups, value, base }: { groups: readonly Group[], value: number, base: number }) {
  const width = groups.reduce((sum, group) => sum + group.width, 0)
  const shown = value.toString(2).padStart(width, '0')
  const original = base.toString(2).padStart(width, '0')
  let end = 0
  return <div className="search-bits">
    {groups.map(group => {
      const start = end
      end += group.width
      const digits = shown.slice(start, end)
      return <div key={group.label}>
        <span>{group.label}{group.decoded && <> · {Number.parseInt(digits,2)}</>}</span>
        <div className="search-bit-row" aria-label={digits}>
          {[...digits].map((bit,i) => <span key={i} className={original[start+i] === bit ? '' : 'changed'} title={original[start+i] === bit ? 'Unchanged bit' : 'Changed bit'}>{bit}</span>)}
        </div>
      </div>
    })}
  </div>
}

export function BooleanSearch({ base, groups, criteria, summary, open, description, groupLabel, openLabel='Open in graph', changes }: {
  base: number
  groups: readonly Group[]
  criteria: readonly Criterion[]
  summary: (input: number) => string
  open: (input: number) => void
  description: string
  groupLabel?: string
  openLabel?: string
  changes?: (reference:number,input:number)=>string
}) {
  const [criterion, setCriterion] = useParam('criterion', criteria[0].id, criteria.map(item => item.id))
  const [metric, setMetric] = useParam('distanceBy', 'bits', groupLabel ? ['bits','groups'] : ['bits'])
  const [rawDistance, setDistance] = useParam('distance', 1, 16)
  const [offset, setOffset] = useState(0)
  const [searchRun, runAgain] = useState(0)
  const maxInput = 2 ** groups.reduce((sum,group)=>sum+group.width,0) - 1
  const [reference, setReference] = useParam('searchReference',-1,maxInput)
  const anchor = reference < 0 ? base : reference
  const active = criteria.find(item => item.id === criterion) ?? criteria[0]
  const rows = useMemo(() => searchBooleanDomain(anchor, groups.map(group => group.width), metric === 'groups', input => active.match(input,anchor)),
    [anchor, groups, metric, active, searchRun])
  const distance = Math.min(rows.length - 1, Math.max(1, rawDistance))
  const bucket = rows[distance]
  const pageSize = 5
  const first = Math.max(0, Math.min(offset, Math.ceil(bucket.matches.length / pageSize) - 1)) * pageSize
  const min = rows.findIndex(row => row.matches.length)
  return <section className="search-panel" id="boolean-search" aria-labelledby="boolean-search-heading">
    <h3 id="boolean-search-heading">Search the Boolean inputs</h3>
    <p>{description}</p>
    <div className="circuit-tools search-controls">
      <label>Find <select aria-label="Find" value={active.id} onChange={event => {setCriterion(event.target.value); setOffset(0)}}>
        {criteria.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}
      </select></label>
      {groupLabel && <label>Measure changes in <select aria-label="Measure changes in" value={metric}
        onChange={event => {setMetric(event.target.value as typeof metric); setDistance(1); setOffset(0)}}>
        <option value="bits">Bits</option><option value="groups">{groupLabel}</option>
      </select></label>}
      <label>Exact distance <select aria-label="Exact distance" value={distance} onChange={event => {setDistance(+event.target.value);setOffset(0)}}>
        {rows.slice(1).map((_, i) => <option key={i}>{i + 1}</option>)}
      </select></label>
      <button type="button" onClick={()=>{runAgain(n=>n+1);setOffset(0)}}>Run Boolean search</button>
    </div>
    <div className="search-baseline">
      <b>Reference input</b><Bits groups={groups} value={anchor} base={anchor}/><output>{summary(anchor)}</output>
      {reference >= 0 && <button type="button" onClick={() => {setReference(-1);setOffset(0)}}>Use current input as reference</button>}
    </div>
    <div className="search-distances" role="group" aria-label="Matches at each exact distance">
      {rows.slice(1).map((row, i) => <button key={i} type="button" aria-pressed={i+1===distance} onClick={() => {setDistance(i+1);setOffset(0)}}
        aria-label={`Distance ${i+1}, ${row.matches.length} matches of ${row.evaluated}`}>
        <span>{i+1}</span><b>{fmt(row.matches.length)}</b>
      </button>)}
    </div>
    <p data-result="boolean-search" aria-live="polite">
      <b>{fmt(bucket.matches.length)} / {fmt(bucket.evaluated)} matches</b> at distance {distance}.
      {min > 0 ? <> First matches at distance {min}.</> : ' No match in the declared input domain.'}
      {searchRun>0 && <> Search run {searchRun} completed.</>}
    </p>
    {bucket.matches.length>0 && <div className="search-list">
      {bucket.matches.slice(first,first+pageSize).map(value => <article key={value}>
        <Bits groups={groups} value={value} base={anchor}/><output>{summary(value)}</output>
        <button type="button" onClick={() => {setReference(anchor);open(value)}}>{openLabel}</button>
        {changes && <p className="small search-pixel-changes">{changes(anchor,value)}</p>}
      </article>)}
      {bucket.matches.length > pageSize && <div className="circuit-tools">
        <button type="button" disabled={first===0} onClick={() => setOffset(first/pageSize-1)}>Previous matches</button>
        <span>{fmt(first+1)}–{fmt(Math.min(first+pageSize,bucket.matches.length))} of {fmt(bucket.matches.length)}</span>
        <button type="button" disabled={first+pageSize>=bucket.matches.length} onClick={() => setOffset(first/pageSize+1)}>Next matches</button>
      </div>}
    </div>}
  </section>
}
