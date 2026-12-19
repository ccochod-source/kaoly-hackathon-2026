const upstream='https://delegation-pen-evening-blink.trycloudflare.com'
const site='https://brevan-os-cc26.vercel.app'
export const config={api:{bodyParser:false}}
export default async function handle(req,res){
 res.setHeader('Cache-Control','private, no-store')
 const u=new URL(req.url,site),write=!['GET','HEAD'].includes(req.method)
 if(u.origin!==site||!/^\/api\/(v1\/[a-zA-Z0-9._/-]+|desk|terrain)$/.test(u.pathname))return res.status(404).end()
 if((write||req.headers.origin)&&req.headers.origin!==site)return res.status(403).end()
 const headers=new Headers({accept:'application/json'})
 for(const k of ['content-type','idempotency-key','x-session-id','x-request-id'])if(req.headers[k])headers.set(k,req.headers[k])
 const cookies=(req.headers.cookie||'').split(/;\s*/).filter(x=>/^(bo_|br_)/.test(x))
 if(cookies.length)headers.set('cookie',cookies.join('; '))
 if(write){headers.set('origin',upstream);headers.set('referer',upstream+'/')}
 const chunks=[]
 if(write)for await(const chunk of req)chunks.push(Buffer.from(chunk))
 const response=await fetch(upstream+u.pathname+u.search,{method:req.method,headers,body:write?Buffer.concat(chunks):undefined,redirect:'manual'})
 const sc=response.headers.getSetCookie()
 if(sc.length)res.setHeader('Set-Cookie',sc)
 res.setHeader('Content-Type',response.headers.get('content-type')||'application/json')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.statusCode=response.status
 res.end(Buffer.from(await response.arrayBuffer()))
}
