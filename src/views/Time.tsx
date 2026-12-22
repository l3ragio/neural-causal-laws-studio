import {useEffect,useState} from 'react'
import {useParam,fmt} from '../params'
import {describe,pattern,modes,circuit,range,word,minimal,y,effects} from '../platform/temporalAtlas'
import {Net} from './Net'
import {BooleanSearch} from './BooleanSearch'
import {RecurrentPixels,temporalPixelChanges} from './MnistPixels'
import stats from '../counts.json'
function Evidence(){
 const [info,set]=useState<any>()
 useEffect(()=>{
  fetch('./observations.json').then(r=>r.ok?r.json():null).then(d=>{
   if(d?.schema!=='laws-observations/1'||d.events!==5||d.replacements!==34659||d.lags?.[1]!==3||d.lags?.[3]!==2||d.g3!==2396||d.g3Witnesses!==0)throw Error()
   set(d)
  }).catch(()=>set(null))
 },[])
 return <section className="card"><small>Stored empirical observation · Paper A</small>
 {info===undefined?'Loading historical summary…':info===null?<p role="status">Evidence unavailable. Constructed results remain usable.</p>:<>
 <h2>{info.events} events in {fmt(info.replacements)} replacements</h2>
 <p>In the same-class donor comparison all local decisions and the final current digit stayed correct in these five cases. Recall failed in both arithmetic settings. Under S32 the first changed decision was at the final step. The substitution preceded the required digit by one step twice and followed it by one step three times.</p>
 <p>These are different contexts. There was no independent semantic judge. The stricter G3 search found {info.g3Witnesses} witnesses in {fmt(info.g3)} cells with incomplete verification. A two-image interaction in trained networks remains an untested hypothesis.</p>
 <a href="https://doi.org/10.5281/zenodo.25522579">Table 5 in report R, v2</a> · BLIND_INTEGRITY_PENDING</>}
 </section>
}
export function Time({atlas}:{atlas:boolean}){
 const [n,setN]=useParam('n',atlas?4:2,[2,3,4])
 const [aa,setA]=useParam('cut',atlas?2:1,[1,2,3]),a=aa<n?aa:1,b=n-a,m=2**a,r=2**b
 const [f0,setF]=useParam('law',atlas?pattern(n,a,0):10,65535)
 const f=f0<2**(2**n)?f0:pattern(n,a,0)
 const [p0,setP]=useParam('A',0,7),[u0,setU]=useParam('B',m-1,7),[v0,setV]=useParam('v',atlas?0:r-1,7)
 const p=p0%m,u=u0%m,v=v0%r
 const [label,setL]=useParam('read','digit',['digit','error'])
 const [history,chooseHistory]=useParam('trace','B',['A','B'])
 const [representation,setRepresentation]=useParam('rnnview','relu',['relu','boolean'])
 const [ii,setI]=useParam('context',0,3),[jj,setJ]=useParam('factor',a,3)
 const i=ii%n,j=jj%n===i?(i+1)%n:jj%n
 const multi=label==='digit',d=describe(f,n,a,multi)
 const x=u*r+v,cut=(stats as any)[n].cuts[a]
 const sep=range(r).filter(h=>d.sig[p][h]!==d.sig[u][h])
 const activeB=2**(n-i-1),activeJ=2**(n-j-1),lo=x&~(activeB|activeJ)
 const face=[lo,lo+activeJ,lo+activeB,lo+activeB+activeJ].map(t=>y(f,t))
 const d0=face[1]-face[0],d1=face[3]-face[2]
 const show=(l:string,val:number,size:number,width:number,action:(t:number)=>void)=><label>{l}<select value={val} onChange={e=>action(+e.target.value)}>{range(size).map(t=><option key={t} value={t}>{word(t,width)}</option>)}</select></label>
 function reset(n:number,a:number){setN(n);setA(a);setF(pattern(n,a,0));setP(0);setU(2**a-1);setV(0);setI(0);setJ(a)}
 const sig=range(n).map(h=>'abcd'[h])
 const neg=minimal(f,n,false),pos=minimal(f,n,true)
 const preset=modes.findIndex((_,k)=>pattern(n,a,k)===f)
 const temporalResult = (input:number) => circuit(f,n,a,input,true)
 const matrix=<section className="card"><small>Finite enumeration · {fmt(2**(2**n))} laws</small><h2>Which cells cause an error?</h2>
 <p>Rows encode attributes of 4 ({sig.slice(0,a).join(', ')}). Columns encode attributes of 7 ({sig.slice(a).join(', ')}). Toggle any cell. A 1 means incorrect recall.</p>
 <div className="overflow"><table><thead><tr><th>4 ↓ 7 →</th>{range(r).map(q=><th key={q}>{word(q,b)}</th>)}<th>Profile</th></tr></thead>
 <tbody>{range(m).map(t=><tr key={t}><th>{t===p?'A ':''}{t===u?'B ':''}{word(t,a)}</th>{range(r).map(q=><td key={q}><button aria-label={'Flip '+word(t*r+q,n)} aria-pressed={!!y(f,t*r+q)} className={q===v&&(t===p||t===u)?'marked':''} onClick={()=>setF(f^(1<<(t*r+q)))}>{y(f,t*r+q)}</button></td>)}<td>P{d.cls.indexOf(d.sig[t])+1}</td></tr>)}</tbody></table></div>
 <p>Binary organisation <strong>{({left:'first only',right:'second only',and:'proper AND',or:'proper OR',other:'other',constant:'constant'} as Record<string,string>)[d.kind]}</strong> · {fmt(cut.organizations[d.kind])} tables.</p></section>
 const runs=<section className="card"><small>Executable construction · exact arithmetic</small><h2>Read the last and third-last digits</h2>
 <div className="controls">{show('Prefix A',p,m,a,setP)}{show('Prefix B',u,m,a,setU)}{show('Common suffix',v,r,b,setV)}</div>
 {[p,u].map((h,l)=>{const run=circuit(f,n,a,h*r+v,true)
 return <div className="strip" key={l}><b>{'AB'[l]}</b>{run.local.map((digit,t)=><span key={t}>{digit}<em>{t===0?word(h,a):t===1?word(v,b):'✓'}</em></span>)}<strong className={run.error?'rust':''}>(9, {run.final})</strong></div>})}
 <p>All five local labels are supplied correctly. Expected final pair <b>(9, 2)</b>. An error returns 8 if a = 1 and 7 otherwise.</p>
 <label>Protected response<select value={label} onChange={e=>setL(e.target.value as typeof label)}><option value="digit">Recalled digit</option><option value="error">Error indicator</option></select></label>
 <div className="callout" aria-live="polite"><b data-result="states">{d.cls.length} {d.cls.length===1?'state':'states'} required at this cut</b><p>{sep.length?sep.includes(v)?'The selected responses diverge.':'A different suffix separates these prefixes.':'Every suffix agrees for this readout.'}</p>{sep.length>0&&<button onClick={()=>setV(sep[0])}>Show first separation · {word(sep[0],b)}</button>}</div></section>
 return <>
 <div className="controls ribbon">
 <label>Properties<select value={n} onChange={e=>reset(+e.target.value,+e.target.value===4?2:1)}>{[2,3,4].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>Time cut<select value={a} onChange={e=>reset(n,+e.target.value)}>{range(n-1).map(t=><option key={t} value={t+1}>{t+1} + {n-t-1}</option>)}</select></label>
 <label>Construction<select value={preset} onChange={e=>setF(pattern(n,a,+e.target.value))}>{preset<0&&<option value={-1}>Custom</option>}{modes.map((l,i)=><option value={i} key={i}>{l}</option>)}</select></label>
 <label>Law ID<input type="number" value={f} min="0" max={2**(2**n)-1} onChange={e=>setF(Math.min(2**(2**n)-1,Math.max(0,Math.trunc(+e.target.value))))}/></label>
 <button onClick={()=>{reset(2,1);setF(10);setL('digit');setV(1)}}>Paper A · S7 example</button></div>
 <RecurrentPixels width={n} cut={a} prefixA={p} prefixB={u} suffix={v} onA={setP} onB={setU} onSuffix={setV}
   recalls={[temporalResult(p*r+v).final,temporalResult(x).final]}/>
 <div className="grid">{atlas?matrix:runs}{atlas?runs:matrix}
 <section className="card"><small>Prime conditions · full Boolean domain</small><h2>What is sufficient?</h2>
 <p>{pos.length?pos.map(x=><code key={x}>{x}</code>):'The event is impossible.'}</p><h3>What is necessary?</h3>
 <p>{f?neg.length?neg.map(x=><code key={x}>{x}</code>):'No nontrivial clause.':'No positive instances. Necessity is vacuous.'}</p>
 <p>Each term above suffices on its own. Every necessary clause must hold. Minimality is by deletion. ¬ means absence, ⊤ always holds. Different sufficient routes can overlap.</p></section>
 <section className="card"><small>Conditional influence · binary output</small><h2>When does the effect change?</h2>
 <div className="controls">{[i,j].map((value,k)=><label key={k}>{k?'Factor':'Context'}<select value={value} onChange={e=>(k?setJ:setI)(+e.target.value)}>{sig.map((s,h)=><option key={s} disabled={h===(k?i:j)} value={h}>{s} · digit {h<a?4:7}</option>)}</select></label>)}</div>
 <p>Hold the other properties as in B. Vary {sig[j]} from 0 to 1.</p>
 {[0,1].map(t=><code key={t}>{sig[i]}={t} &nbsp; {face[2*t]} → {face[2*t+1]} &nbsp; δ={t?d1:d0}</code>)}
 <p><b>Δ = {d1-d0} · </b>{d1===d0?'Unchanged effect':d1*d0<0?'Sign reversal':d0===0?'Context enables an effect':face[2]?'Saturation at one':'Blocked at zero'}</p>
 <p>Positive / negative contrasts per property</p>{effects(f,n).map(([up,dn],i)=><code key={i}>{sig[i]} ↑{up} ↓{dn}</code>)}</section>
 </div>
 <section className="card"><small>Executable ReLU construction</small><h2>Where the distinction survives</h2>
 <Net {...{n,a,f,active:x,baseline:p*r+v,history,choose:chooseHistory,representation,setRepresentation}}/>
 <BooleanSearch key={n+'-'+a+'-'+f} base={x}
   groups={[{label:'Properties of digit 4',width:a},{label:'Properties of digit 7',width:b}]} groupLabel="Images"
   description="Search the declared Boolean properties of the first two images in this constructed recurrent example. The browser evaluates the recurrent state and final recall for each candidate. The local digits 4, 7, 2, 5 and 9 stay fixed. Open the Paper A S7 example above for the published recall contrast."
   criteria={[
     {id:'different-recall',label:'Same local labels, different recalled digit',match:(input,base)=>temporalResult(input).final!==temporalResult(base).final},
     {id:'same-error-type',label:'Same error indicator, different recalled digit',match:(input,base)=>{
       const first=temporalResult(input),second=temporalResult(base)
       return first.error===second.error && first.final!==second.final
     }},
   ]}
   summary={input=>{const run=temporalResult(input);return `Final pair (9, ${run.final}) · ${run.error?'recall error':'correct recall'}`}}
   changes={(before,after)=>temporalPixelChanges(before,after,n,a)}
   openLabel="Show in MNIST sequence"
   open={input=>{setU(input>>>b);setV(input&(r-1));chooseHistory('B');setRepresentation('boolean');document.getElementById('mnist-sequence')?.scrollIntoView()}}/>
 <div><h3>Response profiles</h3>{d.cls.map((s,t)=><p key={t}><b>P{t+1}</b> · {range(m).filter(h=>d.sig[h]===s).map(h=>word(h,a)).join(', ')} → <code>{s}</code></p>)}
 <h3>Binary laws by minimum number of states</h3>{Object.entries(cut.profiles).map(([k,v])=><div className="bar" key={k}>k={k}<progress max={2**(2**n)} value={Number(v)}/>{fmt(Number(v))}</div>)}</div>
 <details><summary>Weights, biases and scope</summary><p>Each prefix unit computes ReLU(matches − {a} + 1). Each pair unit computes ReLU(prefix unit + suffix matches − {b}). A positive literal contributes x and a negative literal contributes 1−x. Exactly one pair unit is active. The error e sums the units with a positive error label. The subtype s sums positive error units whose first bit is 1. Both registers hold for three steps with unit self-weight. Recall is 2 + 5e + s. The network stores {m} possible prefix codes, which can exceed the minimum. The ideal local channel copies the supplied digits.</p></details>
 </section><Evidence/></>
}
