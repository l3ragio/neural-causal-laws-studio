import {routes,bits} from '../demos/engine'
import {classSizes,fingerprint,HYPOTHESES,LAWS,TieRule,projectionPatch} from './recoveryFingerprint'
export function compute(world:number,merged:boolean){
 if(!Number.isInteger(world)||world<0||world>63)throw Error('World outside 0–63')
 const w=bits(world,6)
 const tokens=[[...w.slice(0,3),0,1,0,0,0,0],[...w.slice(3),0,0,1,0,0,0,0],[0,0,0,1,0,0,0,0,0]]
 for(const v of tokens)v[6]=Math.max(0,v[0]+v[1]+v[2]-2)
 const query=tokens[2]
 const heads=(merged?[[1,1]]:[[1,0],[0,1]]).map(([a,b],i)=>{
    const score=tokens.map(t=>20*query[3]*(a*t[4]+b*t[5]))
    const numerator=score.map(t=>Math.exp(t-Math.max(...score)))
    const weights=numerator.map(k=>k/numerator.reduce((a,b)=>a+b))
    const value=weights.reduce((v,w,h)=>v+w*tokens[h][6],0)
    query[i+7]+=value
    return {score,weights,value}
 })
 const logit=(merged?2*query[7]:query[7]+query[8])-.5
 return {tokens,heads,logit,access:logit>=0,reference:routes(world).some(Boolean)}
}
export function recover(id:string,tie:TieRule,slope=1000,shear=0,eps=10){
 const ctx={law:LAWS[0],sizes:classSizes(3,3),route:'A' as const}
 const custom=projectionPatch(slope,shear,eps,{thresholdMilli:500,quantisationBits:0,noiseMilli:0})
 const model=id==='custom'?custom.hypothesis:HYPOTHESES.find(t=>t.id===id)!
 return {...fingerprint(ctx,model,tie),matrix:custom.matrix}
}
