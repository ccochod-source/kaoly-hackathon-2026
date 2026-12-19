import type {specs} from '../../server/generated'
import type {Row} from './index'
export async function api<T extends Row=Row>(route:keyof typeof specs,input:Row={},key:string=crypto.randomUUID()):Promise<T>{
 const [method,path]=route.split(' ')
 const query=new URLSearchParams(Object.entries(input).map(([k,v])=>[k,String(v)]))
 const response=await fetch('/api/v1/'+path+(method==='GET'?'?'+query:''),method==='GET'?{}:{
  method,headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(input)
 })
 const data=await response.json()
 if(!response.ok) throw Object.assign(new Error(data.message),{status:response.status,code:data.code,requestId:data.requestId})
 return data
}
