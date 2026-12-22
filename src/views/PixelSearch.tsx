import { useEffect, useMemo, useState } from 'react'
import { fmt } from '../params'
import { directTarget } from '../platform/paper0'
import { enumeratePixelSweep, parseLevels, prototypePixels, scorePrototypes, type SweepRow } from '../platform/pixelSweep'
import { coordinates, Credits, DigitImage, put, useSamples } from './MnistPixels'
import './pixel-search.css'

const palette = ['#ffc76e','#5fe3df','#fd90c8','#a7a5ff','#b4e17c','#fcae91']
const publishedPixels = [0,1]
const prototypeIds = [1,2450,4,8,0,7]
const allLevels = Array.from({length:256},(_,i)=>i)
const multiclassExamples = [
  [255,82,172,213,0,255],
  [255,0,172,213,0,255],
  [128,0,0,213,0,255],
]
type Mode = 'prototypes'|'paper0'
type Setup = {
  mode: Mode
  pixels: number[]
  enabled: boolean[]
  reference: number[]
  levels: string
  fullRange: boolean
  distance: number | 'all'
}
type SearchRun = { rows: SweepRow[], baseline: string, totals: Map<string,number[]> }

function readSetup(defaults: (mode:Mode)=>Setup): Setup {
  const saved = new URL(location.href).searchParams.get('pixelSetup')
  if (!saved) return defaults('prototypes')
  const [mode, mask, changed, reference, levels, fullRange, extra] = saved.split(';')
  if ((mode!=='paper0' && mode!=='prototypes') || extra!==undefined) return defaults('prototypes')
  const start = defaults(mode)
  const width = start.pixels.length
  const values = reference?.split(',') ?? []
  if (mask?.length!==width || !/^[01]+$/.test(mask) || values.length!==width ||
      values.some(v=>!/^\d{1,3}$/.test(v) || +v>255) || !levels || !parseLevels(levels) ||
      !['0','1'].includes(fullRange)) return start
  const distance = changed==='all' ? changed : Number(changed)
  if (distance!=='all' && (!Number.isInteger(distance) || distance<1 || distance>width)) return start
  return {...start,enabled:[...mask].map(v=>v==='1'),reference:values.map(Number),
    levels,fullRange:fullRange==='1',distance}
}

export function PixelSearch({ paperValues,target,threshold,onPaperResult }: {
  paperValues: readonly [number,number], target: number, threshold: number, onPaperResult:(x:number,y:number)=>void,
}) {
  const samples = useSamples()
  useEffect(()=>{
    if(samples && location.hash==='#pixel-search-setup') document.getElementById('pixel-search-setup')?.scrollIntoView()
  },[samples])
  return <section id="pixel-search-setup" aria-labelledby="pixel-search-title">
    <h3 id="pixel-search-title">Set up a pixel search</h3>
    {samples ? <PixelSearchControls samples={samples} paperValues={paperValues} target={target} threshold={threshold} onPaperResult={onPaperResult}/> :
      <p role="status">{samples===null?'Pixel search needs the six display images.': 'Loading the search images…'}</p>}
  </section>
}

function PixelSearchControls({ samples,paperValues,target,threshold,onPaperResult }: {
  samples: NonNullable<ReturnType<typeof useSamples>>,paperValues: readonly [number,number],target: number,threshold: number,
  onPaperResult:(x:number,y:number)=>void,
}) {
  const anchor = samples[2450].pixels
  const referenceSets = useMemo(()=>prototypeIds.map(id=>({
    label:samples[id].label,values:prototypePixels.map(i=>samples[id].pixels[i]),
  })),[samples])
  function initial(mode:Mode):Setup {
    const pixels = mode==='paper0' ? publishedPixels : prototypePixels
    return {mode,pixels,enabled:pixels.map(()=>true),reference:mode==='paper0'?[...paperValues]:pixels.map(i=>anchor[i]),
      levels:'0, 64, 128, 192, 255',fullRange:mode==='paper0',distance:1}
  }
  const [setup,setSetup] = useState(()=>readSetup(initial))
  const [run,setRun] = useState<SearchRun|null>(null)
  const [outcome,setOutcome] = useState('')
  const [page,setPage] = useState(0)
  const [preview,setPreview] = useState<SweepRow|null>(null)
  const [example,setExample] = useState('')
  const isPublished = setup.mode==='paper0'
  const labels = isPublished ? [`Target ${target}`,'Outside target'] : referenceSets.map(p=>`Class ${p.label}`)
  const selected = setup.enabled.filter(Boolean).length
  const levels = isPublished && setup.fullRange ? allLevels : parseLevels(setup.levels)
  const distance = setup.distance==='all' ? 'all' : Math.max(1,Math.min(setup.distance,selected))
  const pageSize = 8
  useEffect(()=>{
    const url=new URL(location.href)
    if(parseLevels(setup.levels)) url.searchParams.set('pixelSetup',
      [setup.mode,setup.enabled.map(Number).join(''),distance,setup.reference.join(','),setup.levels.trim(),Number(setup.fullRange)].join(';'))
    else url.searchParams.delete('pixelSetup')
    history.replaceState(null,'',url)
  },[setup,distance])
  const targetClass = (values:readonly number[]) => isPublished
    ? directTarget(values[0],values[1],threshold) ? labels[0] : labels[1]
    : `Class ${scorePrototypes(values,referenceSets).label}`
  function update(partial:Partial<Setup>) {
    setSetup(previous=>({...previous,...partial}))
    setRun(null)
    setOutcome('')
    setPreview(null)
    setExample('')
    setPage(0)
  }
  function calculate() {
    if (!selected || !levels) return
    const baseline = targetClass(setup.reference)
    const rows = enumeratePixelSweep(setup.reference,setup.enabled,levels,distance,targetClass)
    const totals = new Map(labels.map(label=>[label,Array(selected+1).fill(0) as number[]]))
    for (const row of rows) totals.get(row.label)![row.distance]++
    setRun({rows,baseline,totals})
    setOutcome('')
    setPage(0)
    setExample('')
    setPreview(rows.find(row=>row.label!==baseline)??rows[0]??null)
  }
  function loadPublishedExample() {
    update({...initial('paper0'),reference:[threshold,0],distance:1})
    setPreview({values:[threshold,1],distance:1,label:'Outside target'})
    setExample('Published pair law · Paper 0, Table II. The reference is on the target boundary. Raising pixel 1 by one moves the input outside it.')
  }
  function loadMulticlassExample(i:number) {
    const values=multiclassExamples[i]
    const baseline=initial('prototypes')
    update({...baseline,levels:'0, 128, 255',distance:i+1})
    setPreview({ values, distance:i+1,label:`Class ${scorePrototypes(values,referenceSets).label}` })
    setExample('Verified example of the six-pixel classifier in this Studio. Run the search to compare it with the other inputs at this distance.')
  }
  const shown = preview?.values ?? setup.reference
  const referenceScores = isPublished ? [] : scorePrototypes(setup.reference,referenceSets).scores
  const shownScores = isPublished ? [] : scorePrototypes(shown,referenceSets).scores
  const marks = setup.pixels.map((index,i)=>({index,color:palette[i]}))
  const image = (values:readonly number[]) => put(anchor,setup.pixels.map((index,i)=>({index,value:values[i]})))
  const shownRows = run ? outcome ? run.rows.filter(row=>row.label===outcome) : run.rows : []
  const affected = setup.pixels.flatMap((index,i)=>shown[i]!==setup.reference[i]?[{index,before:setup.reference[i],after:shown[i]}]:[])
  return <>
    <div className="pixel-sweep-actions" aria-label="Ready-to-open examples" role="group">
      <button type="button" onClick={loadPublishedExample}>Paper 0 · boundary witness</button>
      {multiclassExamples.map((_,i)=><button type="button" key={i} onClick={()=>loadMulticlassExample(i)}>
        {i+1} {i===0?'pixel':'pixels'} · multiclass example
      </button>)}
      <a href="https://doi.org/10.5281/zenodo.25538045">Paper 0</a>
    </div>
    <div className="pixel-sweep-controls">
      <label>Classifier or law
        <select aria-label="Classifier or law" value={setup.mode} onChange={event=>update(initial(event.target.value as Mode))}>
          <option value="prototypes">Constructed six-pixel classifier</option>
          <option value="paper0">Published two-pixel law</option>
        </select>
      </label>
      <label>Exact pixels changed
        <select aria-label="Exact pixels changed" value={distance} disabled={!selected} onChange={event=>update({distance:event.target.value==='all'?'all':+event.target.value})}>
          {Array.from({length:Math.max(selected,1)},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
          <option value="all">All counts</option>
        </select>
      </label>
      {isPublished && <label>Intensity range
        <select aria-label="Intensity range" value={setup.fullRange?'full':'levels'} onChange={event=>update({fullRange:event.target.value==='full'})}>
          <option value="full">Every value from 0 to 255</option>
          <option value="levels">Selected levels</option>
        </select>
      </label>}
      {(!isPublished || !setup.fullRange) && <label>Intensities to try
        <input aria-label="Intensities to try" type="text" maxLength={70} value={setup.levels}
          onChange={event=>update({levels:event.target.value})} aria-invalid={!levels} aria-describedby="pixel-levels-help"/>
      </label>}
    </div>
    {(!isPublished || !setup.fullRange) && <p className="small" id="pixel-levels-help">Enter up to six distinct integers from 0 to 255, separated by commas or spaces.</p>}
    <p>{isPublished
      ? `Paper 0 certifies the class-${target} event on pixels 0 and 1. “Outside target” gives the event’s complement. The full class is unspecified by this law.`
      : 'This classifier compares six grayscale values with the corresponding values in six MNIST reference images. It reports the label of the closest reference by squared distance. Equal distances favour the lower digit.'}</p>
    <div className="pixel-sweep-config">
      {setup.pixels.map((index,i)=>{
        const {row,col} = coordinates(index)
        return <div key={index} style={{borderInlineStartColor:palette[i]}}>
          <label className="sweep-check"><input aria-label={`Vary pixel ${index}`} type="checkbox" checked={setup.enabled[i]}
            onChange={event=>update({enabled:setup.enabled.map((on,j)=>j===i?event.target.checked:on)})}/> Pixel {index}</label>
          <span className="small">Row {row}, column {col}</span>
          <label>Reference <input aria-label={`Reference intensity for pixel ${index}`} type="number" min="0" max="255" step="1" value={setup.reference[i]}
            onChange={event=>update({reference:setup.reference.map((v,j)=>j===i?Math.max(0,Math.min(255,Math.trunc(+event.target.value))):v)})}/></label>
        </div>
      })}
    </div>
    <div className="pixel-sweep-actions">
      <button type="button" className="sweep-run" disabled={!selected||!levels} onClick={calculate}>Run pixel search</button>
      <button type="button" onClick={()=>update(initial(setup.mode))}>{isPublished?'Use current Paper 0 settings':'Restore MNIST reference'}</button>
      {!selected && <span role="status">Select a pixel to vary.</span>}
      <span className="small">Unselected pixels retain their reference values.</span>
    </div>
    <p className="small">Copy link keeps this setup. Open the link and press Run pixel search to repeat it.</p>
    {example && <p className="small" role="status">{example}</p>}
    <div className="pixel-sweep-compare" id="pixel-sweep-comparison">
      <figure><DigitImage pixels={image(setup.reference)} marks={marks} label="Pixel search reference image"/>
        <figcaption>Reference · <b>{targetClass(setup.reference)}</b></figcaption></figure>
      <figure><DigitImage pixels={image(shown)} marks={affected.map(a=>marks.find(m=>m.index===a.index)!)} label="Pixel search result image"/>
        <figcaption>{preview ? `Result · ${preview.distance} changed · ${preview.label}` : 'Selected result appears here'}</figcaption></figure>
      <div>
        <h4>Changed pixels</h4>
        {affected.length ? <ul className="pixel-sweep-changes">{affected.map(({index,before,after})=>{
          const {row,col}=coordinates(index)
          return <li key={index}>Pixel {index} (r{row}, c{col}) · <b>{before} → {after}</b></li>
        })}</ul> : <p className="small">Run a search and choose an example.</p>}
        {!isPublished && <table className="pixel-sweep-scores"><caption>Squared distance by class</caption>
          <thead><tr><th scope="col">Digit</th><th scope="col">Reference</th><th scope="col">Result</th></tr></thead>
          <tbody>{shownScores.map((score,i)=><tr key={score.label}>
            <th scope="row">{score.label}</th><td>{fmt(referenceScores[i].distance)}</td><td>{preview?fmt(score.distance):'—'}</td>
          </tr>)}</tbody>
        </table>}
        {preview && <button type="button" onClick={()=>isPublished
          ? onPaperResult(preview.values[0],preview.values[1])
          : update({reference:preview.values.slice()})}>
          {isPublished?'Open in Paper 0 sliders':'Use result as reference'}
        </button>}
      </div>
    </div>
    {run && <>
      <p data-result="pixel-sweep" aria-live="polite">
        <b>{fmt(run.rows.length)} variants evaluated.</b> Reference outcome {run.baseline}.
        {' '}{fmt(run.rows.filter(row=>row.label!==run.baseline).length)} variants change the outcome.
      </p>
      <div className="overflow"><table aria-label="Counts by pixel distance and outcome">
        <thead><tr><th scope="col">Pixels changed</th>{labels.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{(distance==='all'?Array.from({length:selected},(_,i)=>i+1):[distance]).map(k=><tr key={k}>
          <th scope="row">{k}</th>{labels.map(label=><td key={label}>{fmt(run.totals.get(label)![k])}</td>)}
        </tr>)}</tbody>
      </table></div>
      <div className="pixel-sweep-actions"><label>Show examples
        <select aria-label="Show examples" value={outcome} onChange={event=>{setOutcome(event.target.value);setPage(0)}}>
          <option value="">All outcomes</option>{labels.map(label=><option key={label}>{label}</option>)}
        </select>
      </label></div>
      {shownRows.length?<div className="pixel-sweep-examples">
        {shownRows.slice(page*pageSize,page*pageSize+pageSize).map((row,i)=><button type="button" key={page*pageSize+i}
          aria-pressed={row===preview} onClick={()=>{setPreview(row);document.getElementById('pixel-sweep-comparison')?.scrollIntoView()}}>
          <span>{row.values.map((value,j)=>value!==setup.reference[j]?`${setup.pixels[j]}→${value}`:'').filter(Boolean).join(' · ')}</span>
          <b>{row.label}</b>
        </button>)}
        <div className="pixel-sweep-actions">
          <button type="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous examples</button>
          <span>{fmt(page*pageSize+1)}–{fmt(Math.min((page+1)*pageSize,shownRows.length))} of {fmt(shownRows.length)}</span>
          <button type="button" disabled={(page+1)*pageSize>=shownRows.length} onClick={()=>setPage(page+1)}>Next examples</button>
        </div>
      </div>:<p>No variants with this outcome at the selected distances.</p>}
    </>}
    <Credits/>
  </>
}
