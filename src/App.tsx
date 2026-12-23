import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Paper0StudyView} from './views/Paper0StudyView'
import {Time} from './views/Time'
import {Routes} from './views/Routes'
import {useParam} from './params'
import {modelFibres,siteFibres,Contract,Site} from './platform/causalKnowledge'
import './styles.css'
import './site-theme.css'
const papers=[
 ['Paper 0 · Feedforward','25538045','neural-causal-law-synthesis'],
 ['Paper A · Recurrent','25538111','what-a-causal-law-does-not-fix'],
 ['Paper B · Transformers','25538174','what-interventions-can-recover'],
 ['Closure of Causal Antecedents','24538897','closure-of-causal-antecedents'],
 ['Closure of Causal Consequents','25256752','closure-of-causal-consequents'],
 ['Understanding Causal Laws','25215254',''],
 ['Temporal Causal Antecedents','25121703','temporal-causal-antecedents'],
 ['Meaning, Opacity, and Function','22016203','']]
const labs=[
 ['ffnn','FFNN / MNIST','When does a pixel suffice?','Vary two intensities on a fixed image. Compare the exact target boundary with a trained model that reached the same target law.',0],
 ['rnn','Recurrent','Correct now, wrong later','The stream reads 4, 7, 2, 5, 9. Two histories can preserve every local classification and still produce different memories. Change what the observer records.',1],
 ['transformer','Transformer','Two routes, one answer','Alice has two ways into a room. Watch how the same decision can survive a change in the organisation of attention.',2],
 ['atlas','Atlas','A map of possible laws','Build a truth table across two images. See how each change alters minimal conditions, contextual influence and the number of distinguishable states.',1],
 ['foundations','Foundations','What can an observer know?','Hold the mechanisms fixed. Choose which experiments an observer can perform and which readings they can see.',3]
] as const
function Foundations(){
 const [c,change]=useParam<Contract>('contract','baseline',['baseline','factorial','state'])
 const [s,choose]=useParam<Site>('site','verdict',['verdict','count','separate','near'])
 const groups=modelFibres(c),fibres=siteFibres(s)
 const max=[...fibres.values()].reduce((z,p)=>z+Math.max(...p),0)
 return <>
 <div className="grid"><section className="card"><small>Executable constructions · seven mechanisms</small><h2>Which list of causes is complete?</h2>
 <p>The context arrives before the target bit. Under baseline testing the context stays off. A full table adds the other two inputs. A state probe also reads the first carrier.</p>
 <label>Observation policy<select value={c} onChange={e=>change(e.target.value as Contract)}><option value="baseline">Context off only</option><option value="factorial">All four outputs</option><option value="state">Full table and carrier</option></select></label>
 <div className="big" data-result="fibres">{groups.size}<span> distinguishable groups</span></div>
 {[...groups].map(([key,v])=><p key={key}><code>{key}</code> {v.map(x=>x.label).join(' · ')}</p>)}
 <p>Inputs are ordered 00, 01, 10, 11. In the last view each output is followed by the carrier bit. Claims are certified only when the compatible set is nonempty and unanimous.</p></section>
 <section className="card"><small>Finite enumeration · four route classes</small><h2>Can these readings support a route swap?</h2>
 <label>Observed site<select value={s} onChange={e=>choose(e.target.value as Site)}><option value="verdict">Verdict only</option><option value="count">Route count</option><option value="separate">Separated routes</option><option value="near">Verdict and signed difference</option></select></label>
 <div className="big" data-result="capacity">{max.toLocaleString('en-US')}<span> / 4,096</span></div>
 <p>Best possible decoder of the desired counterfactual from the base and source site values alone. Each row groups all pairs with identical observations. A mixed row forces errors.</p>
 <table><thead><tr><th>Base / source</th><th>Closed</th><th>Open</th></tr></thead><tbody>{[...fibres].map(([k,v])=><tr key={k}><th>{k}</th><td>{v[0]}</td><td>{v[1]}</td></tr>)}</tbody></table>
 <p>Even a perfect decoder may lie outside a permitted intervention family.</p></section></div>
 <section className="card"><small>Interpretation · scope of the observer</small><h2>From the verdict to the mechanism</h2>
 <p>The antecedent question asks whether an omitted condition can change the answer. The consequent question asks whether another effect escaped the chosen readout. A residual state can turn that effect into a condition of the next computation. Reset and timing therefore matter.</p>
 <p>In MCK an observer may use a system as a known function (K), give a constructive material account (M) of one component and still face unresolved complexity (C) elsewhere. The object, questions and resources must be specified. A score alone assigns no region.</p>
 <p>See <a href="https://doi.org/10.5281/zenodo.24538897">antecedents, §2</a>, <a href="https://doi.org/10.5281/zenodo.25256752">consequents, Propositions 1–2</a>, <a href="https://doi.org/10.5281/zenodo.25215254">understanding, §3</a> and <a href="https://doi.org/10.5281/zenodo.25121703">temporal tests, Definitions 1–2 and Theorem 10</a>.</p></section></>
}
const params = new URL(location.href)
const allowed = new Set('lab n cut law A B v read context factor world heads patch tie cell slope shear eps contract site target x y ffview bit trace step head criterion distanceBy distance searchReference rnnview txview pixelSetup'.split(' '))
for (const name of [...params.searchParams.keys()]) if (!allowed.has(name)) params.searchParams.delete(name)
const anchor = ['#pixel-search-setup','#pixel-run','#boolean-search','#mnist-pixels','#mnist-sequence','#papers'].includes(params.hash) ? params.hash : ''
params.hash=anchor
history.replaceState(null,'',params)
const home='https://l3ragio.github.io/'
const research=home+'research/'
function App(){
 const key=new URL(location.href).searchParams.get('lab')||'rnn'
 const lab=labs.find(l=>l[0]===key)
 const [status,set]=useState('')
 const [theme,setTheme]=useState(()=>{
  try{return localStorage.getItem('studio-theme')==='light'?'light':'dark'}catch{return 'dark'}
 })
 useEffect(()=>{
  document.documentElement.dataset.studioTheme=theme
  try{localStorage.setItem('studio-theme',theme)}catch{/* The page still renders with storage disabled. */}
 },[theme])
 useEffect(()=>{
  if(anchor)document.getElementById(anchor.slice(1))?.scrollIntoView()
 },[key])
 function share(){
  navigator.clipboard?.writeText(location.href).then(()=>set('Link copied')).catch(()=>set(location.href))
  if(!navigator.clipboard)set(location.href)
 }
 function download(){
  const link=document.createElement('a')
  const result={version:'1.0.0',configuration:location.href,lab:lab?.[0],evidence:'See individual panel labels',results:document.querySelector<HTMLElement>('#experiment')?.innerText.trim(),summary:[...document.querySelectorAll('[data-result], [data-testid="paper0-decision"]')].map(e=>e.textContent)}
  link.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}))
  link.download='laws-'+key+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 return <><header className="mast">
 <div className="studio-site-bar">
  <nav aria-label="Main site"><a className="site-owner" href={home}>Davide Bragetti</a><a href={research}>Research</a><span aria-current="location">Studio</span></nav>
  <button type="button" className="theme-control" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?'Light mode':'Dark mode'}</button>
 </div>
 <div className="studio-lab-bar"><a className="brand" href="?lab=rnn">Neural Causal Laws Studio</a>
 <nav aria-label="Laboratories">{labs.map(([id,n])=><a key={id} href={'?lab='+id} aria-current={key===id?'page':undefined}>{n}</a>)}</nav></div></header>
 {lab?<main>
 <div className="hero"><div><small>Lab 0{labs.indexOf(lab)+1} &nbsp; / &nbsp; {lab[1]}</small><h1>{lab[2]}</h1><p>{lab[3]}</p></div>
 <aside><div className="bits"><button onClick={share}>Copy link</button><button onClick={download}>Save results</button><a href={'?lab='+key}>Reset</a></div>
 <span role="status">{status}</span>
 <a href={'https://doi.org/10.5281/zenodo.'+papers[lab[4]][1]}>{papers[lab[4]][0]} ↗</a></aside></div>
 <div id="experiment">{key==='ffnn'?<Paper0StudyView/>:key==='transformer'?<Routes/>:key==='foundations'?<Foundations/>:<Time atlas={key==='atlas'}/>}</div>
 <details className="card" id="papers"><summary>Read the preprints and foundations</summary>
 {papers.map(([title,doi,slug])=><p key={doi}>{title} · <a href={'https://doi.org/10.5281/zenodo.'+doi}>10.5281/zenodo.{doi}</a> {slug&&<a href={'https://l3ragio.github.io/research/papers/'+slug+'/'}> · Research page</a>}</p>)}</details>
 </main>:<main><h1>Unknown laboratory</h1><a href="?lab=rnn">Open the recurrent example</a></main>}
 <footer><a href={home}>Davide Bragetti</a> · <a href={research}>Research</a> · <a href="https://github.com/l3ragio/neural-causal-laws-studio">Source</a> · <a href="https://github.com/l3ragio/neural-causal-laws-studio/releases/tag/v1.0.0">v1.0.0</a> · <a href="https://l3ragio.github.io/posts/when-causes-become-consequences/">Read the story</a> · <a href="./NOTICE.txt">Licences and data credits</a></footer></>
}
createRoot(document.getElementById('root')!).render(<App/>)
