import {useEffect,useState} from 'react'
export function useParam(key:string,fallback:number,valid:number|readonly number[]):[number,(x:number)=>void]
export function useParam<T extends string>(key:string,fallback:T,valid:readonly T[]):[T,(x:T)=>void]
export function useParam<T extends string|number>(key:string,fallback:T,valid:number|readonly T[]):[T,(x:T)=>void]{
 const parse=()=>{
  const text=new URL(location.href).searchParams.get(key)
  if(text===null||text==='')return fallback
  const val=(typeof fallback==='number'?Number(text):text) as T
  return (typeof valid==='number'?Number.isInteger(val)&&+val>=0&&+val<=valid:valid.includes(val))?val:fallback
 }
 const [value,set]=useState<T>(parse)
 useEffect(()=>{
  const url=new URL(location.href)
  url.searchParams.set(key,String(value))
  history.replaceState(null,'',url)
 },[key,value])
 return [value,set]
}
export const fmt=(n:number)=>n.toLocaleString('en-US')
