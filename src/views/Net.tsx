import {circuit,range,y,word} from '../platform/temporalAtlas'
export function Net({n,a,f,active}:{n:number,a:number,f:number,active:number}){
 const c=1<<(n-a), net=circuit(f,n,a,active,true), left=active>>>(n-a)
 const u=range(1<<a),v=range(1<<n)
 const yc=(i:number,l:number)=>52+(i+.5)*274/l
 const end=net.error?'#af5026':'#08615e'
 const node=(x:number,y:number,r:number,on:boolean,col='#076663')=><circle cx={x} cy={y} r={r} fill={on?col:'#fff'} stroke={on?'#122c3d':'#9aafb6'} strokeWidth={on?1.8:1.1}/>
 return <div>
 <div className="ta-scroll"><svg viewBox="0 0 640 358" role="img" aria-label="Constructed ReLU circuit with active path and terminal memory" className="ta-net">
 {['4 · bits','State h','7 · bits','Cells z','Error','Recall'].map((t,i)=><text key={t} y="24" x={[54,156,247,343,462,575][i]} textAnchor="middle" fontWeight="bold">{t}</text>)}
 {v.map(i=><g key={i}>
  <path d={'M165 '+yc(i>>>(n-a),u.length)+' L334 '+yc(i,v.length)} stroke={i===active?'#087571':'#ccd9dc'} strokeWidth={i===active?3:1.1}/>
  {y(f,i)===1&&<path d={'M352 '+yc(i,v.length)+' L454 177'} stroke={i===active?'#ad5220':'#b7c8cd'} strokeWidth={i===active?3:1.2}/>}
 </g>)}
 {u.map(i=><g key={i}>
 <path d={'M82 176 L147 '+yc(i,u.length)} stroke={i===left?'#087571':'#bbcdd1'} strokeWidth={i===left?3:1.2}/>
 {node(156,yc(i,u.length),8,!!net.h[i])}
 <text x="156" y={yc(i,u.length)-11} stroke="#f7fafb" strokeWidth="4" paintOrder="stroke" textAnchor="middle">{word(i,a)}</text></g>)}
 <rect x="22" y="156" width="60" height="40" rx="8" fill="#d2f0eb"/><text x="52" y="181" textAnchor="middle">{word(left,a)}</text>
 {v.map(i=><g key={'cell'+i}>
 <path d={'M276 177 L334 '+yc(i,v.length)} stroke={i===active?'#087571':'#c3d2d9'} strokeWidth={i===active?3:1}/>
 {node(343,yc(i,v.length),6,!!net.z[i])}</g>)}
 <rect x="217" y="157" width="59" height="40" fill="#d2f0eb" rx="8"/><text x="247" y="181" textAnchor="middle">{word(active%c,n-a)}</text>
 <path d="M460 164 C416 83 508 83 467 164 M476 177 L545 177" fill="none" stroke={end} strokeWidth="2.5"/>
 <text x="462" y="92" textAnchor="middle">×1 · 3 steps</text>
 {node(462,177,14,true,end)}<text x="462" y="182" textAnchor="middle" style={{fill:'white'}}>{net.error}</text>
 <rect x="545" y="148" width="62" height="58" rx="10" fill={end}/><text x="576" y="185" textAnchor="middle" style={{fontWeight:700,fontSize:24,fill:'white'}}>{net.final}</text>
 <text x="596" y="230" textAnchor="middle">goal 2</text>
 {<>{v.filter(t=>y(f,t)&&t>=(1<<(n-1))).map(t=><path key={'e'+t} d={'M352 '+yc(t,v.length)+' L450 287'} stroke={t===active?'#904321':'#c5a18e'} strokeWidth={t===active?2.5:1} strokeDasharray="4 3" fill="none"/>)}
 <path d="M458 274 C420 220 508 220 470 274 M479 287 L516 287 L554 206" stroke="#984c28" strokeDasharray="4 4" fill="none"/>
 {node(464,287,14,true,net.final===8?'#984c28':'#08615e')}
 <text x="464" y="292" textAnchor="middle" style={{fill:'white'}}>{net.final===8?1:0}</text>
 <text x="494" y="332" textAnchor="middle">+1 if error and a=1</text></>}
 <text x="156" y="345" textAnchor="middle">t = 1</text><text x="343" y="345" textAnchor="middle">t = 2</text>
 </svg></div>
 </div> }
