import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const code=buildSync({stdin:{contents:"export * from './src/platform/routes';export * from './src/platform/paper0';export * from './src/platform/booleanPair';export * from './src/platform/temporalAtlas';export * from './src/platform/causalKnowledge'",resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false}).outputFiles[0]
const t=await import('data:text/javascript;base64,'+Buffer.from(code.text).toString('base64'))
const json=f=>JSON.parse(readFileSync(f))
const stats=json('src/counts.json'),obs=json('public/observations.json')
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
