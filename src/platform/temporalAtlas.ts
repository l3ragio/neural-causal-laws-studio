export function range(n:number) { return Array.from({length:n},(_,i)=>i) }
export const word=(x:number,n:number)=>x.toString(2).padStart(n,'0')
export const y=(f:number,i:number)=> (f>>>i)&1
export const lbl=(f:number,i:number,n:number,multi:boolean)=>!y(f,i)?2:multi && (i>>>(n-1))?8:7
export const modes=['Alternative routes','Enable','Veto','Mutual defeat','Second frame only','Always wrong','Always correct']
export function pattern(n:number,a:number,k:number){
  const m=1<<a,c=1<<(n-a)
  return range(m*c).reduce((f,i)=>{
    const l=Math.floor(i/c)===m-1,r=i%c===c-1
    return f+([l||r,l&&r,!l&&r,l!==r,r,true,false][k]?2**i:0)
  },0)
}
export function minimal(f:number,n:number,positive:boolean) {
  const valid=new Set<string>()
  const rows=range(1<<n).map(x=>word(x,n))
  const pats=range(3**n).map(x=>x.toString(3).padStart(n,'0'))
  function satisfies(p:string){return rows.every((r,i)=>Boolean(y(f,i))===positive ||
    [...p].some((v,j)=>v!=='2'&&r[j]!==v))}
  pats.forEach(p=>{if(satisfies(p))valid.add(p)})
  return [...valid].filter(p=>[...p].every((v,j)=>v==='2'||!valid.has(p.slice(0,j)+'2'+p.slice(j+1))))
    .map(p=>[...p].map((v,i)=>v==='2'?'':((v==='1')===positive?'':'¬')+'abcd'[i]).filter(Boolean)
         .join(positive?' ∧ ':' ∨ ')||(positive?'⊤':'⊥'))
}
export function describe(f:number,n:number,a:number,multi:boolean){
  const m=1<<a,c=1<<(n-a)
  const rows=range(m).map(i=>range(c).map(j=>y(f,i*c+j)).join(''))
  const digits=range(m).map(i=>range(c).map(j=>lbl(f,i*c+j,n,multi)).join(''))
  const sig=multi?digits:rows
  const cls=Array.from(new Set(sig)), unique=new Set(rows)
  const zero='0'.repeat(c),one='1'.repeat(c)
  let kind='other'
  if(unique.size===1)kind=rows[0]===one||rows[0]===zero?'constant':'right'
  else if(rows.every(x=>x===zero||x===one))kind='left'
  else if(unique.size===2) kind=unique.has(zero)?'and':unique.has(one)?'or':'other'
  return {rows,digits,cls,sig,kind,k:unique.size}
}
export function effects(f:number,n:number){
  return range(n).map(j=>{
    const b=2**(n-j-1)
    const pp=range(2**n).filter(i=>!(i&b)).map(i=>y(f,i+b)-y(f,i))
    return [pp.filter(z=>z===1).length,pp.filter(z=>z===-1).length]
  })
}
export function circuit(f:number,n:number,a:number,input:number,multi:boolean){
  // Exact integer ReLU dynamics. No use of the truth table lookup to predict the output.
  const m=1<<a,b=n-a,c=1<<b
  function match(x:number,i:number,width:number){return range(width).filter(j=>((x^i)&(1<<j))===0).length}
  const h=range(m).map(i=>Math.max(0,match(input>>b,i,a)-a+1))
  const z=range(m*c).map(i=>Math.max(0,h[i>>b]+match(input,i,b)-b))
  const error=z.reduce((r,v,i)=>r+v*y(f,i),0)
  const extra=z.reduce((r,v,i)=>r+v*(lbl(f,i,n,multi)===8?1:0),0)
  const source=[4,7,2,5,9]
  const local=source.slice()
  const traces=[error], subtype=[extra]
  for (let t=2;t<source.length;t++){
    traces.push(Math.max(0,traces[traces.length-1]))
    subtype.push(Math.max(0,subtype[subtype.length-1]))
  }
  return {h,z,error,local,traces,subtype,final:source[2]+5*traces[3]+subtype[3]}
}
