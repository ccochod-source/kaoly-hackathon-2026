import {existsSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
const modules = readdirSync('src/modules').filter(name=>name!=='qa' && name!=='voicebackup' && existsSync('src/modules/'+name+'/index.ts'))
const spec = JSON.parse(readFileSync('implementation/shared/API-SPECIFICATION.yaml','utf8'))
const routes = Object.entries(spec.paths).flatMap(([path,methods])=>Object.entries(methods).map(([method,op])=>{
 const params = op.parameters.filter(p=>p.in==='query')
 const input = op.requestBody?.content['application/json'].schema ?? {type:'object',properties:Object.fromEntries(params.map(p=>[p.name,p.schema])),required:params.filter(p=>p.required).map(p=>p.name)}
 return [method.toUpperCase()+' '+path.slice(1),{input:{...input,additionalProperties:false},output:op.responses[200].content['application/json'].schema,tag:op.tags[0]}]
}))
const customers=structuredClone(routes.find(([name])=>name==="GET search")[1])
customers.input.properties.site={type:'string',enum:['idf','lyon']}
routes.push(['GET customers',customers])
writeFileSync('src/server/generated.ts',[
 "import type {Handlers,Context,Row} from '../lib/bo'",
 ...modules.map((m,i)=>"import {handlers as h"+i+"} from '../modules/"+m+"'"),
 'export const handlers:Handlers = Object.assign({},'+modules.map((_,i)=>'h'+i).join(',')+')',
 'export const specs='+JSON.stringify(Object.fromEntries(routes)),
 existsSync('src/server/store/index.ts')?"export {sessionContext,dbReady} from './store'":`export async function dbReady(){return false}
 export async function sessionContext(req:Request,route:string,input:Row,key:string,setCookie:(cookie:string)=>void):Promise<Omit<Context,'invoke'|'requestId'>>{throw new Error()}`
].join('\n'))

import {mkdirSync,copyFileSync} from "node:fs"
mkdirSync("public",{recursive:true})
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs","public/brevan-worker.mjs")
