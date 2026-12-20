import { getDatabase } from '@netlify/database'
import { verifyRequestOrigin } from '@netlify/identity'
import { createRemoteJWKSet, jwtVerify } from 'jose'

const project='pinset-mushroom-empire'
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))
let database
export const response=(status,body)=>new Response(body?JSON.stringify(body):null,{
  status,headers:{'Cache-Control':'private, no-store','Content-Type':'application/json'}
})
export async function identify(token,verifyKeys=keys){
  const {payload}=await jwtVerify(token,verifyKeys,{
    algorithms:['RS256'],issuer:'https://securetoken.google.com/'+project,audience:project,
    requiredClaims:['sub','iat','exp','auth_time']
  })
  const now=Date.now()/1000
  if(typeof payload.sub!=='string'|| !payload.sub || payload.sub.length>128 ||
    !Number.isFinite(payload.auth_time)||payload.iat>now+5||payload.auth_time>now+5)throw Error('Invalid token')
  return payload
}
export function protect(methods,handler,{verifyKeys,connect=()=>database??=getDatabase(),probe,limit=1024}={}){
  return async request=>{
    if(!methods.includes(request.method))return response(405)
    const token=/^Bearer ([\w.-]{1,8192})$/.exec(request.headers.get('authorization')||'')?.[1]
    if(!token)return response(401)
    let body={}
    if(request.method!=='GET'){
      try{ verifyRequestOrigin(request) }catch{return response(403)}
      if(!request.headers.get('content-type')?.startsWith('application/json'))return response(415)
      if(+request.headers.get('content-length')>limit)return response(413)
      try{
        const raw=await request.text()
        if(raw.length>limit)return response(413)
        body=JSON.parse(raw)
        if(!body||typeof body!=='object'||Array.isArray(body))return response(400)
      }catch{return response(400)}
    }
    let user
    try{user=await identify(token,verifyKeys)}catch{return response(401)}
    try{
      return await handler(connect().sql,user,request.method,body,probe?()=>probe(user.sub,token):null,request)
    }catch(error){console.error("Panel unavailable",error.name,error.code);return response(503)}
  }
}
