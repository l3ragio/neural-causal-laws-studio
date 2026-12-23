import { useEffect, useRef, useState } from 'react'
import './mnist.css'

const side = 28
const scale = 255
const corner = [26,27,54]
const sequence = [4,0,1,8,7]
const palette = ['#ffc76e','#5fe3df','#fd90c8']
type Sample = { label: number, rows: string[] }
type Samples = Record<string,{label: number, pixels: Uint8Array}>
type Mark = { index: number, color: string }

let inputData: Promise<Samples> | undefined
function readSamples() {
  if (!inputData) {
    inputData = fetch('./mnist-samples.json').then(async response => {
      if (!response.ok) throw Error('MNIST samples unavailable')
      const { samples, size, split } = await response.json() as {samples:Record<string,Sample>,size:number,split:string}
      if (size !== side || split !== 'test') throw Error('Unexpected image data')
      const loaded = Object.fromEntries(Object.entries(samples).map(([id,sample]) => {
        if (sample.rows.length !== side || !sample.rows.every(row => /^[0-9a-f]{56}$/.test(row))) throw Error('Invalid image shape')
        const pixels = Uint8Array.from(sample.rows.join('').match(/../g)!, byte => parseInt(byte,16))
        return [id,{ label:sample.label,pixels }]
      }))
      if (loaded['2450']?.label !== 3 || !sequence.every((index,i)=>loaded[index]?.label === [4,7,2,5,9][i])) throw Error('Unexpected sample label')
      return loaded
    }).catch(error => {inputData = undefined; throw error})
  }
  return inputData
}

export function useSamples() {
  const [images, setImages] = useState<Samples | null>()
  useEffect(() => {
    let active = true
    readSamples().then(result => {if (active) setImages(result)}, () => {if (active) setImages(null)})
    return () => {active = false}
  }, [])
  return images
}

export function coordinates(index:number) {
  return { row:Math.floor(index/side), col:index%side }
}

export function put(pixels:Uint8Array, values: readonly {index:number,value:number}[]) {
  if (!values.length) return pixels
  const image = pixels.slice()
  for (const {index,value} of values) image[index] = value
  return image
}

function frameValues(bits:number,width:number) {
  return corner.slice(0,width).map((index,j)=>({index,value:scale*((bits >>> (width-1-j)) & 1)}))
}

export function temporalPixelChanges(before:number,after:number,width:number,cut:number) {
  const suffixWidth=width-cut
  const bits=(input:number)=>[input>>>suffixWidth,input&(2**suffixWidth-1)]
  const reference=bits(before),modified=bits(after)
  return [cut,suffixWidth].flatMap((size,frame)=>{
    const a=frameValues(reference[frame],size)
    return frameValues(modified[frame],size).flatMap(({index,value},i)=>{
      if (a[i].value===value) return []
      const {row,col}=coordinates(index)
      return [`Frame ${frame+1} · pixel ${index} (r${row}, c${col}) · ${a[i].value} → ${value}`]
    })
  }).join(' / ')
}

export function DigitImage({ pixels, marks, label, onPixel, selected }: {
  pixels: Uint8Array, marks: Mark[], label: string, onPixel?: (value:number)=>void, selected?:number,
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const frame = ctx.createImageData(side,side)
    for (let i=0;i<pixels.length;i++) {
      frame.data.set([pixels[i],pixels[i],pixels[i],255],4*i)
    }
    ctx.putImageData(frame,0,0)
  },[pixels])
  return <div className="mnist-digit">
    <canvas ref={ref} width={side} height={side} role="img" aria-label={label}
      data-mnist-image
      tabIndex={onPixel ? 0 : undefined}
      onKeyDown={onPixel ? event=>{
        const index=selected??0
        const {row,col}=coordinates(index)
        const offset=event.key==='ArrowLeft' && col>0?-1:event.key==='ArrowRight' && col<side-1?1:
          event.key==='ArrowUp' && row>0?-side:event.key==='ArrowDown' && row<side-1?side:0
        if (event.key.startsWith('Arrow')) {event.preventDefault();onPixel(index+offset)}
      } : undefined}
      onClick={onPixel ? event=>{
        const rect=event.currentTarget.getBoundingClientRect()
        const row=Math.min(side-1,Math.floor((event.clientY-rect.top)*side/rect.height))
        const col=Math.min(side-1,Math.floor((event.clientX-rect.left)*side/rect.width))
        onPixel(row*side+col)
      } : undefined}/>
    {marks.map(({index,color})=>{
      const {row,col}=coordinates(index)
      return <i key={index} aria-hidden="true" className={index===selected?'pixel-mark selected':'pixel-mark'}
        style={{top:(100*row/side)+'%',left:(100*col/side)+'%',color}}/>
    })}
  </div>
}

export function Credits() {
  return <p className="small mnist-credits">MNIST test images by Yann LeCun, Corinna Cortes and Christopher J. C. Burges.
    {' '}<a href="https://github.com/cvdfoundation/mnist">Source</a>
    {' · '}<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
}

function Magnifier({ before, after, row, col, marks, onPixel }: {
  before:Uint8Array,after:Uint8Array,row:number,col:number,marks:Mark[],onPixel?:(index:number)=>void,
}) {
  const cells=Array.from({length:20},(_,i)=>(row+Math.floor(i/5))*side+col+i%5)
  return <div className="mnist-zoom" role="group" aria-label="Magnified pixel values">
    {cells.map(index=>{
      const mark=marks.find(m=>m.index===index)
      const {row,col}=coordinates(index)
      const Cell = mark && onPixel ? 'button' : 'div'
      return <Cell key={index} title={`Pixel ${index}, row ${row}, column ${col}: ${before[index]} → ${after[index]}`}
        type={Cell==='button'?'button':undefined}
        onClick={Cell==='button'?()=>onPixel?.(index):undefined}
        aria-label={Cell==='button'?`Pixel ${index} · intensity ${after[index]}`:undefined}
        style={{background:`rgb(${after[index]} ${after[index]} ${after[index]})`,
          color:after[index]>147?'#171717':'#fff',outlineColor:mark?.color}}
        className={mark?'marked-pixel':''}>
        {mark?<><b>{index}</b><span>{before[index]} → {after[index]}</span></>:<span>{after[index]}</span>}
      </Cell>
    })}
  </div>
}

export function FeedforwardPixels({ x,y,onX,onY,target,threshold }: {
  x:number,y:number,onX:(value:number)=>void,onY:(value:number)=>void,target:number,threshold:number,
}) {
  const images=useSamples()
  const [selected,select] = useState(0)
  const controls = <div className="mnist-intensities">
    <label>Pixel 0 intensity <output>{x}</output><input aria-label="Pixel 0 intensity" type="range" min="0" max="255" value={x} onChange={event=>{onX(+event.target.value);select(0)}}/></label>
    <label>Pixel 1 intensity <output>{y}</output><input aria-label="Pixel 1 intensity" type="range" min="0" max="255" value={y} onChange={event=>{onY(+event.target.value);select(1)}}/></label>
  </div>
  if (!images) return <section id="mnist-pixels"><p role="status">{images===null ? 'MNIST previews are unavailable. The pair law remains interactive.' : 'Loading the published MNIST anchor…'}</p>{controls}</section>
  const anchor=images[2450].pixels
  const marks=[{index:0,color:palette[0]},{index:1,color:palette[1]}]
  const after=put(anchor,[{index:0,value:x},{index:1,value:y}])
  const {row,col}=coordinates(selected)
  const selectedColor=marks.find(m=>m.index===selected)?.color ?? '#fff'
  const displayMarks=marks.some(m=>m.index===selected)? marks : [...marks,{index:selected,color:selectedColor}]
  return <section className="mnist-panel" id="mnist-pixels" aria-labelledby="anchor-heading">
    <h3 id="anchor-heading">The MNIST anchor and its two edited pixels</h3>
    <p>Paper 0 uses test image 2,450, a handwritten 3. The controls below modify only the first two cells of the top row. Select a pixel to compare its grayscale intensity.</p>
    <div className="mnist-pair-grid">
      <figure><DigitImage pixels={anchor} marks={displayMarks} label="Original MNIST digit 3, test index 2450" onPixel={select} selected={selected}/>
        <figcaption>Original · test image 2,450</figcaption></figure>
      <figure><DigitImage pixels={after} marks={displayMarks} label="Current MNIST image with pixel 0 and pixel 1 replaced" onPixel={select} selected={selected}/>
        <figcaption>Current input · intensities {x}, {y}</figcaption></figure>
      <div className="mnist-inspect">
        <div className="pixel-choices" role="group" aria-label="Pixels in the two-pixel law">
          {marks.map(mark=><button type="button" key={mark.index} aria-pressed={mark.index===selected} onClick={()=>select(mark.index)}
            style={{borderColor:mark.color}}>Pixel {mark.index}</button>)}
        </div>
        <h4>Top-left corner · rows 0–3, columns 0–4</h4>
        <Magnifier before={anchor} after={after} row={0} col={0} marks={marks} onPixel={select}/>
        <p data-result="mnist-pixel" aria-live="polite">Pixel <b>{selected}</b> · row {row}, column {col} · intensity <b>{anchor[selected]} → {after[selected]}</b></p>
        {controls}
        <p data-result="mnist-target" aria-live="polite"><b>Target {target} {x-y>=threshold?'present':'absent'}</b> · {x} − {y} {x-y>=threshold?'≥':'<'} {threshold}</p>
      </div>
    </div>
    <Credits/>
  </section>
}

export function RecurrentPixels({ width, cut, prefixA, prefixB, suffix, recalls, onA, onB, onSuffix }: {
  width:number,cut:number,prefixA:number,prefixB:number,suffix:number,recalls:readonly [number,number],
  onA:(bits:number)=>void,onB:(bits:number)=>void,onSuffix:(bits:number)=>void,
}) {
  const images=useSamples()
  const [focus,setFocus]=useState(0)
  if (!images) return <p role="status">{images===null ? 'MNIST previews are unavailable. The recurrent construction remains interactive.' : 'Loading the MNIST digit sequence…'}</p>
  const histories = [{ name:'A',bits:prefixA,recall:recalls[0],update:onA },{ name:'B',bits:prefixB,recall:recalls[1],update:onB }]
  const count = focus===0 ? cut : focus===1 ? width-cut : 0
  const active = corner.slice(0,count).map((index,j)=>({index,color:palette[j]}))
  const original = images[sequence[focus]].pixels
  return <section className="card mnist-panel" id="mnist-sequence" aria-labelledby="sequence-heading">
    <h3 id="sequence-heading">The five MNIST frames in both histories</h3>
    <p>Select a frame and click a highlighted cell in its magnified corner to switch its intensity between 0 and 255. Frame 2 is shared by both histories. These test images illustrate Paper A, §S7. The construction supplies the local digit labels and computes the final readout from recurrent state.</p>
    <div className="mnist-histories">
      {histories.map(h=><div key={h.name} className="mnist-history" aria-label={`MNIST history ${h.name}`} role="group">
        <b>{h.name}</b>
        {sequence.map((id,i)=>{
          const sample=images[id]
          const props=i===0?frameValues(h.bits,cut):i===1?frameValues(suffix,width-cut):[]
          const marks=props.map(({index},j)=>({index,color:palette[j]}))
          return <button type="button" key={id} className="mnist-frame" aria-pressed={focus===i}
            aria-label={`History ${h.name}, frame ${i+1}, digit ${sample.label}`} onClick={()=>setFocus(i)}>
            <DigitImage pixels={put(sample.pixels,props)} marks={marks} label={`MNIST digit ${sample.label} at step ${i+1}`}/>
            <span>t{i+1} · {sample.label}</span>
          </button>
        })}
        <output className="mnist-recall" aria-label={`History ${h.name} final readout`}>(9, {h.recall})</output>
      </div>)}
    </div>
    <div className="mnist-frame-info" aria-live="polite">
      <h4>Frame {focus+1} · digit {images[sequence[focus]].label} · MNIST test image {sequence[focus]}</h4>
      {count ? <div className="mnist-zoom-pair">{histories.map(h=>{
        const values=frameValues(focus===0?h.bits:suffix,count)
        const after=put(original,values)
        return <div key={h.name}><p>History {h.name} · magnified corner</p>
          <div role="group" aria-label={`Edit the marked pixels in history ${h.name}`}>
            <Magnifier before={original} after={after} row={0} col={23} marks={active} onPixel={index=>{
              const mask=1<<(count-1-corner.indexOf(index))
              if (focus===0) h.update(h.bits^mask)
              else onSuffix(suffix^mask)
            }}/>
          </div>
          <p className="small">{values.map(({index,value},i)=>{
            const {row,col}=coordinates(index)
            return `${'abcd'[(focus===0?0:cut)+i]}: pixel ${index} (r${row}, c${col}) ${original[index]} → ${value}`
          }).join(' · ')}</p>
        </div>
      })}</div> : <p>This frame is held fixed in both histories.</p>}
    </div>
    <Credits/>
  </section>
}
