import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const code=buildSync({stdin:{contents:"export * from './src/platform/routes';export * from './src/platform/paper0';export * from './src/platform/booleanPair';export * from './src/platform/booleanSearch';export * from './src/platform/pixelSweep';export * from './src/platform/temporalAtlas';export * from './src/platform/causalKnowledge'",resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false}).outputFiles[0]
const t=await import('data:text/javascript;base64,'+Buffer.from(code.text).toString('base64'))
const json=f=>JSON.parse(readFileSync(f))
const stats=json('src/counts.json'),obs=json('public/observations.json')
const mnist=json('public/mnist-samples.json')
const proofs=Object.values(mnist.samples).map(sample=>{
 const pixels=Buffer.from(sample.rows.join(''),'hex')
 return {label:sample.label,values:t.prototypePixels.map(i=>pixels[i])}
})
const baseline=proofs.find(p=>p.label===3).values
for(const p of proofs) assert.equal(t.scorePrototypes(p.values,proofs).label,p.label)
const levels=t.parseLevels('255, 0, 128, 128')
assert.deepEqual(levels,[0,128,255])
assert.equal(t.parseLevels('-1,256'),null)
const brute=[]
const kValues=baseline.map(value=>[...new Set([value,...levels])])
for(let i=0;i<kValues.reduce((m,a)=>m*a.length,1);i++){
 let code=i
 const v=kValues.map(a=>{const x=a[code%a.length];code=Math.floor(code/a.length);return x})
 const distance=v.filter((value,j)=>value!==baseline[j]).length
 if(distance)brute.push({values:v,distance,label:String(t.scorePrototypes(v,proofs).label)})
}
const compareRows=rows=>rows.map(row=>JSON.stringify(row)).sort()
const on=baseline.map(()=>true), classify=v=>String(t.scorePrototypes(v,proofs).label)
assert.deepEqual(compareRows(t.enumeratePixelSweep(baseline,on,levels,'all',classify)),compareRows(brute))
for(let d=1;d<=6;d++){
 assert.deepEqual(compareRows(t.enumeratePixelSweep(baseline,on,levels,d,classify)),compareRows(brute.filter(row=>row.distance===d)))
}
const mask=[true,false,true,false,false,true]
assert.deepEqual(compareRows(t.enumeratePixelSweep(baseline,mask,levels,3,classify)),compareRows(brute.filter(row=>row.distance===3 && row.values.every((v,i)=>mask[i]||v===baseline[i]))))
assert.deepEqual(t.enumeratePixelSweep(baseline,[true,false,false,false,false,false],levels,1,classify,[[255]]),
 [{values:[255,...baseline.slice(1)],distance:1,label:'7'}])
const published=t.enumeratePixelSweep([0,0],[true,true],Array.from({length:256},(_,i)=>i),2,v=>String(t.directTarget(v[0],v[1],152)))
assert.equal(published.length,255**2)
assert.equal(published.filter(row=>row.label==='1').length,5460-104)
assert.equal(mnist.split,'test')
assert.equal(mnist.size,28)
assert.equal(Object.keys(mnist.samples).length,6)
for(const [id,label] of [[2450,3],[4,4],[0,7],[1,2],[8,5],[7,9]]){
 const {rows,label:actual,sha256}=mnist.samples[id]
 assert.equal(actual,label)
 assert.equal(rows.length,28)
 assert.ok(rows.every(row=>/^[0-9a-f]{56}$/.test(row)))
 const pixels=Buffer.from(rows.join(''),'hex')
 assert.equal(createHash('sha256').update(pixels).digest('hex'),sha256)
 assert.ok((id===2450?[0,1]:[26,27,54]).every(i=>pixels[i]===0))
}
const changed = (input,base) => t.directTarget(input>>>8,input&255,152)!==t.directTarget(base>>>8,base&255,152)
const byteBits = t.searchBooleanDomain(152<<8,[8,8],false,input=>changed(input,152<<8))
assert.equal(byteBits[1].evaluated,16)
assert.equal(byteBits[2].evaluated,120)
assert.ok(byteBits[1].matches.includes((152<<8)+1))
assert.equal(byteBits.reduce((total,row)=>total+row.evaluated,0),65535)
assert.equal(new Set(byteBits.flatMap(row=>row.matches)).size,65536-5460)
const pixels=t.searchBooleanDomain(152<<8,[8,8],true,input=>changed(input,152<<8))
assert.deepEqual(pixels.map(row=>row.evaluated),[0,510,65025])
assert.deepEqual(t.searchBooleanDomain(3,[1,1],false,value=>[1,3].includes(value))[1].matches,[1])
assert.equal(obs.events,obs.lags['1']+obs.lags['3'])
assert.equal(obs.replacements,34659)
for(const row of t.paper0Evidence.direct){
 let count=0
 for(let x=0;x<256;x++)for(let y=0;y<256;y++){
  const target=t.directTarget(x,y,row.antecedent)
  assert.equal(t.booleanPair(x,y,row.antecedent).target,target)
  count+=target
 }
 assert.equal(count,row.pairTargetCount)
}
for(let i=0;i<64;i++)for(const merged of [false,true]){
 const d=t.compute(i,merged)
 assert.equal(d.access,(i>>3)===7||(i&7)===7)
 assert.ok(Math.abs(d.logit)>.4999999)
 for(const h of d.heads)assert.ok(Math.abs(h.weights.reduce((a,b)=>a+b)-1)<1e-12)
}
for(const [id,tie,expected] of [['sep','ge',4096],['nf45','ge',4047],['nf45','gt',3949],['nfwin','ge',3998],['nfobl','ge',4047],['best','ge',3361],['custom','ge',4047]]){
 const q=t.recover(id,tie)
 assert.equal(q.correct,expected)
 assert.equal(q.n,4096)
 if(id==='nf45')assert.equal(q.ties,98)
}
assert.notDeepEqual(t.recover('nf45','ge').cells.map(x=>x.incorrect),t.recover('nfobl','ge').cells.map(x=>x.incorrect))
assert.equal(t.modelFibres('state').size,7)
assert.equal(t.describe(10,2,1,true).cls.length,2)
assert.equal(t.describe(10,2,1,false).cls.length,1)
let trials=0
for(let n=2;n<=4;n++)for(let cut=1;cut<n;cut++){
 const dist={},org={}
 for(let f=0;f<2**(2**n);f++){
  const d=t.describe(f,n,cut,false)
  dist[d.k]=(dist[d.k]||0)+1
  org[d.kind]=(org[d.kind]||0)+1
  for(let i=0;i<2**n;i++){
   const h=t.circuit(f,n,cut,i,true),e=(f>>>i)&1,sub=e*Number(i>=2**(n-1))
   assert.equal(h.final,2+5*e+sub)
   assert.ok(h.traces.every(x=>x===e)&&h.subtype.every(x=>x===sub))
   assert.equal(h.h[i>>>(n-cut)],1)
   assert.equal(h.z[i],1)
   assert.equal(h.z.reduce((x,y)=>x+y),1)
   assert.equal(h.local.join(''),'47259')
   trials++
  }
 }
 assert.deepEqual(dist,stats[n].cuts[cut].profiles)
 assert.deepEqual(org,stats[n].cuts[cut].organizations)
}
console.log('Verified all five labs, including',trials,'constructed ReLU trajectories')
