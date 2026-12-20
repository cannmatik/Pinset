import {getDatabase} from '@netlify/database'
import {feed} from './_lib/content.mjs'
import {response} from './_lib/access.mjs'
export default async req=>{
  if(req.method!=='GET')return response(405)
  try{
    const params=new URL(req.url).searchParams
    const mode=params.get('bundle')==='1'?'bundle':params.get('social')==='1'?'social':null
    return await feed(getDatabase().sql,params.get('image'),mode)
  }catch{return response(503)}
}
