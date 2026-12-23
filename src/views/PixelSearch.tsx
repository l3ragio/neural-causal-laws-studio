import { useEffect, useMemo, useState } from 'react'
import { fmt } from '../params'
import { directTarget, paper0Evidence } from '../platform/paper0'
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
  sample: number
  pixels: number[]
  enabled: boolean[]
  reference: number[]
  levels: string
  pixelLevels: string[]
  fullRange: boolean
  distance: number | 'all'
}
type SearchRun = { rows: SweepRow[], baseline: string, totals: Map<string,number[]> }

function readSetup(defaults: (mode:Mode,sample?:number)=>Setup): Setup {
  const saved = new URL(location.href).searchParams.get('pixelSetup')
  if (!saved) return defaults('prototypes')
  const [mode, mask, changed, reference, levels, fullRange, sample, pixelLevels, extra] = saved.split(';')
  if ((mode!=='paper0' && mode!=='prototypes') || extra!==undefined) return defaults('prototypes')
  const start = defaults(mode,Number(sample))
  const width = start.pixels.length
  const values = reference?.split(',') ?? []
  if (mask?.length!==width || !/^[01]+$/.test(mask) || values.length!==width ||
      values.some(v=>!/^\d{1,3}$/.test(v) || +v>255) || !levels || !parseLevels(levels) ||
      !['0','1'].includes(fullRange)) return start
  const distance = changed==='all' ? changed : Number(changed)
  if (distance!=='all' && (!Number.isInteger(distance) || distance<1 || distance>width)) return start
  const overrides = pixelLevels?.split('|') ?? start.pixelLevels
  if (overrides.length!==width || overrides.some(v=>v && !parseLevels(v))) return start
  return {...start,enabled:[...mask].map(v=>v==='1'),reference:values.map(Number),
    levels,pixelLevels:overrides,fullRange:fullRange==='1',distance}
}

export function PixelSearch({ paperValues,target,threshold,onPaperResult,onTarget }: {
  paperValues: readonly [number,number], target: number, threshold: number, onPaperResult:(x:number,y:number)=>void,
  onTarget:(target:number)=>void,
}) {
  const samples = useSamples()
  useEffect(()=>{
    const hash=location.hash
    if(samples && (hash==='#pixel-search-setup'||hash==='#pixel-run')) document.getElementById(hash.slice(1))?.scrollIntoView()
  },[samples])
  return <section id="pixel-search-setup" aria-labelledby="pixel-search-title">
    <h3 id="pixel-search-title">Set up a pixel search</h3>
    {samples ? <PixelSearchControls samples={samples} paperValues={paperValues} target={target} threshold={threshold} onPaperResult={onPaperResult} onTarget={onTarget}/> :
      <p role="status">{samples===null?'Pixel search needs the six display images.': 'Loading the search images…'}</p>}
  </section>
}

function PixelSearchControls({ samples,paperValues,target,threshold,onPaperResult,onTarget }: {
  samples: NonNullable<ReturnType<typeof useSamples>>,paperValues: readonly [number,number],target: number,threshold: number,
  onPaperResult:(x:number,y:number)=>void,
  onTarget:(target:number)=>void,
}) {
  const referenceSets = useMemo(()=>prototypeIds.map(id=>({
    label:samples[id].label,values:prototypePixels.map(i=>samples[id].pixels[i]),
  })),[samples])
  function initial(mode:Mode,requestedSample=2450):Setup {
    const sample = mode==='prototypes' && prototypeIds.includes(requestedSample) ? requestedSample : 2450
    const pixels = mode==='paper0' ? publishedPixels : prototypePixels
    return {mode,sample,pixels,enabled:pixels.map(()=>true),pixelLevels:pixels.map(()=>''),reference:mode==='paper0'?[...paperValues]:pixels.map(i=>samples[sample].pixels[i]),
      levels:'0, 64, 128, 192, 255',fullRange:mode==='paper0',distance:1}
  }
  const [setup,setSetup] = useState(()=>readSetup(initial))
  const [run,setRun] = useState<SearchRun|null>(null)
  const [outcome,setOutcome] = useState('')
  const [resultDistance,setResultDistance] = useState<number|null>(null)
  const [page,setPage] = useState(0)
  const [preview,setPreview] = useState<SweepRow|null>(null)
  const [example,setExample] = useState('')
  const [focus,setFocus] = useState<number|null>(null)
  const anchor = samples[setup.sample].pixels
  const focused = focus ?? setup.pixels[0]
  const activePixel = setup.pixels.indexOf(focused)
  const isPublished = setup.mode==='paper0'
  const labels = isPublished ? [`Target ${target}`,'Outside target'] : referenceSets.map(p=>`Class ${p.label}`)
  const selected = setup.enabled.filter(Boolean).length
  const levels = isPublished && setup.fullRange ? allLevels : parseLevels(setup.levels)
  const pixelLevels = setup.pixelLevels.map(v=>v.trim()?parseLevels(v)??null:undefined)
  const validLevels = !!levels && pixelLevels.every((v,i)=>!setup.enabled[i] || v!==null)
  const distance = setup.distance==='all' ? 'all' : Math.max(1,Math.min(setup.distance,selected))
  const pageSize = 8
  useEffect(()=>{
    const url=new URL(location.href)
    if(parseLevels(setup.levels) && setup.pixelLevels.every(v=>!v.trim()||parseLevels(v))) url.searchParams.set('pixelSetup',
      [setup.mode,setup.enabled.map(Number).join(''),distance,setup.reference.join(','),setup.levels.trim(),Number(setup.fullRange),setup.sample,setup.pixelLevels.map(v=>v.trim()).join('|')].join(';'))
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
    setResultDistance(null)
    setPreview(null)
    setExample('')
    setPage(0)
  }
  function calculate() {
    if (!selected || !levels || !validLevels) return
    const baseline = targetClass(setup.reference)
    const rows = enumeratePixelSweep(setup.reference,setup.enabled,levels,distance,targetClass,pixelLevels.map(v=>v??undefined))
    const totals = new Map(labels.map(label=>[label,Array(selected+1).fill(0) as number[]]))
    for (const row of rows) totals.get(row.label)![row.distance]++
    setRun({rows,baseline,totals})
    setOutcome('')
    setResultDistance(null)
    setPage(0)
    setExample('')
    setPreview(rows.find(row=>row.label!==baseline)??rows[0]??null)
  }
  function loadPublishedExample() {
    update({...initial('paper0'),reference:[threshold,0],distance:1})
    setFocus(1)
    setPreview({values:[threshold,1],distance:1,label:'Outside target'})
    setExample('Published pair law · Paper 0, Table II. The reference is on the target boundary. Raising pixel 1 by one moves the input outside it.')
  }
  function loadMulticlassExample(i:number) {
    const values=multiclassExamples[i]
    const baseline=initial('prototypes')
    update({...baseline,levels:'0, 128, 255',distance:i+1})
    setFocus(null)
    setPreview({ values, distance:i+1,label:`Class ${scorePrototypes(values,referenceSets).label}` })
    setExample('Verified example of the six-pixel classifier in this Studio. Run the search to compare it with the other inputs at this distance.')
  }
  const shown = preview?.values ?? setup.reference
  const referenceScores = isPublished ? [] : scorePrototypes(setup.reference,referenceSets).scores
  const shownScores = isPublished ? [] : scorePrototypes(shown,referenceSets).scores
  const marks = setup.pixels.map((index,i)=>({index,color:palette[i]}))
  const activeMark = marks[activePixel] ?? {index:focused,color:'#f2f1f0'}
  const referenceMarks = [...marks.filter((_,i)=>setup.enabled[i] && i!==activePixel),activeMark]
  const image = (values:readonly number[]) => put(anchor,setup.pixels.map((index,i)=>({index,value:values[i]})))
  const shownRows = useMemo(()=>run?.rows.filter(row=>(!outcome||row.label===outcome)&&(resultDistance===null||row.distance===resultDistance))??[],[run,outcome,resultDistance])
  const affected = setup.pixels.flatMap((index,i)=>shown[i]!==setup.reference[i]?[{index,before:setup.reference[i],after:shown[i]}]:[])
  const referenceImage = image(setup.reference)
  const resultImage = image(shown)
  const {row:focusRow,col:focusCol} = coordinates(focused)
  function tryIntensity(value:number) {
    const next = shown.map((v,i)=>i===activePixel?value:v)
    setPreview({values:next,distance:next.filter((v,i)=>v!==setup.reference[i]).length,label:targetClass(next)})
    setExample('Manual preview')
  }
  return <>
    <div className="pixel-sweep-actions sweep-presets" aria-label="Ready-to-open examples" role="group">
      <button type="button" onClick={loadPublishedExample}>Paper 0 · boundary witness</button>
      {multiclassExamples.map((_,i)=><button type="button" key={i} onClick={()=>loadMulticlassExample(i)}
        aria-label={`${i+1} ${i===0?'pixel':'pixels'} · multiclass example`}>
        {i+1} {i===0?'pixel':'pixels'}
      </button>)}
      <a href="https://doi.org/10.5281/zenodo.25538045">Paper 0</a>
    </div>
    <div className="pixel-sweep-controls">
      <label>Classifier or law
        <select aria-label="Classifier or law" value={setup.mode} onChange={event=>{setFocus(null);update(initial(event.target.value as Mode))}}>
          <option value="prototypes">Six-pixel classifier</option>
          <option value="paper0">Published pair law</option>
        </select>
      </label>
      {!isPublished && <label>Reference digit
        <select aria-label="Reference digit" value={setup.sample} onChange={event=>{
          const sample=Number(event.target.value)
          update({sample,reference:setup.pixels.map(index=>samples[sample].pixels[index])})
        }}>{prototypeIds.map(id=><option key={id} value={id}>Digit {samples[id].label}</option>)}</select>
      </label>}
      {isPublished && <label>Target digit
        <select aria-label="Paper 0 target digit" value={target} onChange={event=>onTarget(Number(event.target.value))}>
          {paper0Evidence.direct.map(row=><option key={row.target}>{row.target}</option>)}
        </select>
      </label>}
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
    <p className="small">{isPublished
      ? `Paper 0 certifies the class-${target} event on pixels 0 and 1. “Outside target” gives the event’s complement. The full class is unspecified by this law.`
      : 'This classifier compares six grayscale values with the corresponding values in six MNIST reference images. It reports the label of the closest reference by squared distance. Equal distances favour the lower digit.'}</p>
    <div id="pixel-run" className="pixel-sweep-actions">
      <button type="button" className="sweep-run" disabled={!selected||!validLevels} onClick={calculate}>Run pixel search</button>
      <button type="button" onClick={()=>update(initial(setup.mode,setup.sample))}>{isPublished?'Use current Paper 0 settings':'Restore MNIST reference'}</button>
      {!selected && <span role="status">Select a pixel to vary.</span>}
      <span className="small">Unselected pixels retain their reference values.</span>
    </div>
    <p className="small">Copy link keeps this setup. Open the link and press Run pixel search to repeat it.</p>
    {example && <p className="small" role="status">{example}</p>}
    <p className="small">Click a pixel on either image to inspect it. The marked positions are inputs to this calculation.</p>
    <div className="pixel-sweep-compare" id="pixel-sweep-comparison">
      <figure><DigitImage pixels={referenceImage} marks={referenceMarks} label="Pixel search reference image. Click a pixel or use arrow keys." onPixel={setFocus} selected={focused}/>
        <figcaption>Reference · <b>{targetClass(setup.reference)}</b></figcaption></figure>
      <figure><DigitImage pixels={resultImage} marks={[...affected.filter(a=>a.index!==focused).map(a=>marks.find(m=>m.index===a.index)!),activeMark]} label="Pixel search result image. Click a pixel or use arrow keys." onPixel={setFocus} selected={focused}/>
        <figcaption>{preview ? `Result · ${preview.distance} changed · ${preview.label}` : 'Selected result appears here'}</figcaption></figure>
      <div>
        <div className="sweep-pixel-editor">
          <h4 data-testid="sweep-active-pixel">Pixel {focused} · row {focusRow}, column {focusCol}</h4>
          <p>Intensity {referenceImage[focused]} → {resultImage[focused]}.</p>
          {activePixel>=0?<><label className="sweep-active-check">
            <input type="checkbox" checked={setup.enabled[activePixel]}
              onChange={event=>update({enabled:setup.enabled.map((on,i)=>i===activePixel?event.target.checked:on)})}/>
            Include this pixel in the search
          </label><div className="pixel-sweep-controls">
            <label>Reference intensity
              <input aria-label="Selected pixel reference intensity" type="number" min="0" max="255" step="1" value={setup.reference[activePixel]}
                onChange={event=>update({reference:setup.reference.map((v,i)=>i===activePixel?Math.max(0,Math.min(255,Math.trunc(+event.target.value))):v)})}/>
            </label>
            <label>Preview intensity <output>{shown[activePixel]}</output>
              <input aria-label="Selected pixel preview intensity" type="range" min="0" max="255" value={shown[activePixel]} onChange={event=>tryIntensity(+event.target.value)}/>
            </label>
            <label>Search levels for this pixel
              <input aria-label="Selected pixel search levels" type="text" maxLength={70} placeholder="Use shared levels" value={setup.pixelLevels[activePixel]}
                aria-invalid={pixelLevels[activePixel]===null} onChange={event=>update({pixelLevels:setup.pixelLevels.map((v,i)=>i===activePixel?event.target.value:v)})}/>
              {pixelLevels[activePixel]===null && <span className="small">Enter up to six integers from 0 to 255.</span>}
            </label>
          </div></>:<p className="small">This pixel is visible on the image. Choose a marked pixel to edit its intensity or include it in the search.</p>}
        </div>
        <h4>Changed pixels</h4>
        {affected.length ? <ul className="pixel-sweep-changes">{affected.map(({index,before,after})=>{
          const {row,col}=coordinates(index)
          return <li key={index}>Pixel {index} (r{row}, c{col}) · <b>{before} → {after}</b></li>
        })}</ul> : <p className="small">Run a search and choose an example.</p>}
        {!isPublished && <details><summary>Class scores</summary><table className="pixel-sweep-scores"><caption>Squared distance by class</caption>
          <thead><tr><th scope="col">Digit</th><th scope="col">Reference</th><th scope="col">Result</th></tr></thead>
          <tbody>{shownScores.map((score,i)=><tr key={score.label}>
            <th scope="row">{score.label}</th>
            <td className={targetClass(setup.reference)===`Class ${score.label}`?'best-score':undefined}>{fmt(referenceScores[i].distance)}</td>
            <td className={preview?.label===`Class ${score.label}`?'best-score':undefined}>{preview?fmt(score.distance):'—'}</td>
          </tr>)}</tbody>
        </table></details>}
        {preview && <button type="button" onClick={()=>isPublished
          ? onPaperResult(preview.values[0],preview.values[1])
          : update({reference:preview.values.slice()})}>
          {isPublished?'Open in Paper 0 sliders':'Use result as reference'}
        </button>}
      </div>
    </div>
    <p className="small"><a href="#pixel-run">Run the search with this setup</a></p>
    <div className="pixel-sweep-config" role="group" aria-label="Pixels used by the classifier">
      {setup.pixels.map((index,i)=>{
        const {row,col} = coordinates(index)
        return <div key={index} className={index===focused?'active-pixel':''} style={{borderInlineStartColor:palette[i]}}>
          <label className="sweep-check"><input aria-label={`Vary pixel ${index}`} type="checkbox" checked={setup.enabled[i]}
            onChange={event=>update({enabled:setup.enabled.map((on,j)=>j===i?event.target.checked:on)})}/> Pixel {index}</label>
          <span className="small">Row {row}, column {col}</span>
          <button type="button" className="sweep-inspect" aria-pressed={index===focused} onClick={()=>setFocus(index)}>Inspect pixel {index}</button>
        </div>
      })}
    </div>
    {run && <>
      <p data-result="pixel-sweep" aria-live="polite">
        <b>{fmt(run.rows.length)} {run.rows.length===1?'variant':'variants'} evaluated.</b> Reference outcome {run.baseline}.
        {' '}{fmt(run.rows.filter(row=>row.label!==run.baseline).length)} with a different outcome.
      </p>
      <div className="overflow"><table aria-label="Counts by pixel distance and outcome">
        <thead><tr><th scope="col">Pixels changed</th>{labels.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{(distance==='all'?Array.from({length:selected},(_,i)=>i+1):[distance]).map(k=><tr key={k}>
          <th scope="row">{k}</th>{labels.map(label=>{
            const count=run.totals.get(label)![k]
            return <td key={label}><button type="button" disabled={!count} aria-label={`Show ${label} with ${k} changed ${k===1?'pixel':'pixels'}`}
              aria-pressed={outcome===label&&resultDistance===k}
              onClick={()=>{setOutcome(label);setResultDistance(k);setPage(0);setPreview(run.rows.find(r=>r.label===label&&r.distance===k)??null)}}>
              {fmt(count)}</button></td>
          })}
        </tr>)}</tbody>
      </table></div>
      <div className="pixel-sweep-actions"><label>Show examples
        <select aria-label="Show examples" value={outcome} onChange={event=>{setOutcome(event.target.value);setResultDistance(null);setPage(0)}}>
          <option value="">All outcomes</option>{labels.map(label=><option key={label}>{label}</option>)}
        </select>
      </label></div>
      {resultDistance!==null && <p role="status">Showing {outcome} at exactly {resultDistance} changed {resultDistance===1?'pixel':'pixels'}.</p>}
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
