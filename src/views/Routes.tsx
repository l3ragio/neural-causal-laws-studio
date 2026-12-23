import {useParam,fmt} from '../params'
import {compute,recover} from '../platform/routes'
import {CLASSES,TieRule} from '../platform/recoveryFingerprint'
import {AttentionCircuit,RouteGates} from './AttentionCircuit'
import {BooleanSearch} from './BooleanSearch'
import {routes} from '../demos/engine'
const routeGroups = [{label:'Route A facts',width:3},{label:'Route B facts',width:3}]
const routeCode = (world:number) => {const [a,b]=routes(world);return 2*a+b}
const configs:Record<string,string>={sep:'Separate · replace A',whole:'Separate · replace both',rep:'Verdict · replace',best:'Verdict · best decoder',count:'Count · best decoder',nf45:'Near fusion · 45°',nfwin:'Orthogonal · no ties',nfobl:'Oblique · no ties',custom:'Choose projection'}
export function Routes(){
 const [w,setW]=useParam('world',56,63),[mode,setM]=useParam('heads','separate',['separate','merged'])
 const [id,setId]=useParam<string>('patch','nf45',Object.keys(configs)),[tie,setT]=useParam<TieRule>('tie','ge',['ge','gt','fail'])
 const [slope,setSlope]=useParam('slope',1000,2000),[shear,setShear]=useParam('shear',0,1000),[eps,setEps]=useParam('eps',10,500)
 const [cell,pick]=useParam('cell',1,15)
 const [view,setView]=useParam('txview','attention',['attention','boolean'])
 const d=compute(w,mode==='merged'),fp=recover(id,tie,slope,shear,eps),s=fp.cells[cell]
 const available=routes(w)
 const slider=(name:string,x:number,set:(n:number)=>void,max:number)=><label>{name} · {x/1000}<input type="range" min="0" max={max} value={x} onChange={e=>set(+e.target.value)}/></label>
 return <>
 <section className="card"><small>Executable Transformer · Paper B, Fig. 6</small><h2>Can Alice enter the room?</h2>
 <p>Each route requires a key, a matching lock and a door to the room. Switch facts independently. The answer records access. The route actually taken would need another observation.</p>
 <div className="bits" role="group" aria-label="Route examples">
 {[[0,'Neither route'],[56,'Only route A'],[7,'Only route B'],[63,'Both routes']].map(([world,name])=>
 <button key={world} type="button" aria-pressed={w===world} onClick={()=>setW(Number(world))}>{name}</button>)}
 <a href="#boolean-search">Search route alternatives</a>
 </div>
 <div className="grid">{['Route A · K / P','Route B · J / Q'].map((l,i)=><div key={i}><h3>{l}</h3>
 <output className="small">{available[i]?'Route available':'Route blocked'}</output>
 <div className="bits">{['Has key','Opens door','Leads inside'].map((name,h)=>{const b=1<<(5-i*3-h);return <button key={h} aria-pressed={!!(w&b)} onClick={()=>setW(w^b)}>{name} · {Number(!!(w&b))}</button>})}</div></div>)}</div>
 <div className="controls ribbon"><label>Query organisation<select value={mode} onChange={e=>setM(e.target.value as typeof mode)}><option value="separate">Two position-selective heads</option><option value="merged">One symmetric head</option></select></label>
 <b data-result="decision">World {w.toString(2).padStart(6,'0')} · {d.access?'Open':'Closed'}</b></div>
 <div id="transformer-computation">
 <label>Transformer view <select aria-label="Transformer view" value={view} onChange={event=>setView(event.target.value as typeof view)}>
   <option value="attention">Attention computation</option><option value="boolean">Boolean route gates</option>
 </select></label>
 {view==='boolean'? <RouteGates world={w} merged={mode==='merged'}/> : <AttentionCircuit world={w} merged={mode==='merged'}/>}
 </div>
 <BooleanSearch base={w} groups={routeGroups}
   description="Search the 64 Boolean worlds of the constructed Transformer. Each route has three facts. The Boolean readout is the OR of the two completed routes."
   criteria={[
     {id:'same-access',label:'Same verdict, different open routes',match:(input,base)=>{
       const a=routeCode(input),b=routeCode(base)
       return a!==b && Boolean(a)===Boolean(b)
     }},
     {id:'different-access',label:'Opposite door verdict',match:(input,base)=>Boolean(routeCode(input))!==Boolean(routeCode(base))},
   ]}
   summary={input=>{const code=routeCode(input);return `${code?'Open':'Closed'} · routes ${['neither','B','A','A and B'][code]}`}}
   open={input=>{setW(input);setView('boolean');document.getElementById('transformer-computation')?.scrollIntoView()}}/>
 <details><summary>Inspect the width-nine residual stream</summary><p>Rows encode the two routes and the query. Columns are three facts, query flag, two position indicators, detector and two writes. The query also attends to itself with zero detector value.</p>
 {d.tokens.map((t,i)=><p key={i}><code>{t.map(x=>+x.toPrecision(8)).join(' · ')}</code></p>)}{d.heads.map((h,i)=><p key={i}>Head {i+1} weights <code>{h.weights.map(x=>x.toPrecision(8)).join(' · ')}</code></p>)}</details>
 </section>
 <section className="card"><small>Exact enumeration · all 64 × 64 ordered pairs</small><h2>Can an intervention replace one route?</h2>
 <p>Copy A from the source and keep B from the base. The target is their OR. This second experiment changes the comparison site independently of the diagram above. A symmetric count can distinguish one route from two. A verdict alone cannot. Neither tells you which single route was open.</p>
 <div className="controls"><label>Site and operation<select value={id} onChange={e=>setId(e.target.value)}>{Object.entries(configs).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>At a threshold tie<select value={tie} onChange={e=>setT(e.target.value as TieRule)}><option value="ge">Open · ≥</option><option value="gt">Closed · &gt;</option><option value="fail">Count as failure</option></select></label></div>
 {id==='custom'&&<><div className="controls">{slider('Direction slope',slope,setSlope,2000)}{slider('Shear',shear,setShear,1000)}{slider('ε',eps,setEps,500)}</div><p>Projection {fp.matrix.map((row,i)=><code key={i}>{row.map(x=>x.toFixed(4)).join(' ')}</code>)}</p></>}
 <div className="grid"><div><div className="big" data-result="recovered">{fmt(fp.correct)} <span>/ 4,096</span></div><p>{fp.ties} ties · {fmt(fp.incorrect)} failures · {fp.effect.correct} / {fp.effect.n} required changes recovered.</p>
 <p>Each cell shows correct outcomes over all ordered worlds in that block. N means neither route, AB both. Choose a cell to inspect the target.</p><div className="callout"><b>{s.base} → {s.source} · base and source</b><p>Target {s.target} · observed {s.out} · {s.incorrect} missed</p></div></div>
 <div className="overflow"><table><thead><tr><th>Base ↓</th>{CLASSES.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{CLASSES.map((b,h)=><tr key={b}><th>{b}</th>{fp.cells.slice(4*h,4*h+4).map((c,j)=><td key={j}><button className={h*4+j===cell?'marked':''} aria-pressed={!!c.incorrect} onClick={()=>pick(h*4+j)}>{c.correct}/{c.size}</button></td>)}</tr>)}</tbody></table></div></div>
 <p>On the near-fused site z = (A ∨ B, ε(A − B)), compare the 45° inclusive and oblique settings. Both achieve 4,047 correct pairs with different error locations. The 45° case has 98 ties. The orthogonal tie-free example gives 3,998. The preset 45° and orthogonal examples use ε = ¼. The custom control starts at 0.01 and applies z + P(z′ − z) before thresholding at ½.</p>
 <p>Selective edits also require an identifiable target. A nonempty set of compatible heads must agree on every verification case. Behavioural agreement alone leaves the edit undetermined.</p></section></>
}
