import {createHandler} from './lib/handler.js'
import {Buffer} from 'node:buffer'
const day=()=>Math.floor(Date.now()/86400000)
export function connect(db,stats){
 const record=r=>{stats.reads+=r.meta?.rows_read||0;stats.writes+=r.meta?.rows_written||0;return r}
 const DB={
  prepare(sql){
   const make=q=>({stmt:q,bind:(...args)=>make(q.bind(...args)),all:async()=>record(await q.all()),run:async()=>record(await q.run()),first:async()=>record(await q.all()).results[0]??null})
   return make(db.prepare(sql))
  },
  batch:async items=>(await db.batch(items.map(x=>x.stmt))).map(record)
 }
 const query=async(sql,args=[])=>{
  const stmt=DB.prepare(sql)
  return {rows:(await (args.length?stmt.bind(...args):stmt).all()).results}
 }
 const BUCKET={
  put:(key,bytes,options)=>DB.prepare('INSERT INTO photos VALUES(?,?,?)').bind(key,options.httpMetadata.contentType,bytes).run(),
  async get(key){
   const row=await DB.prepare('SELECT mime,data FROM photos WHERE id=?').bind(key).first()
   return row?{body:Buffer.from(row.data),httpMetadata:{contentType:row.mime}}:null
  },
  delete:key=>DB.prepare('DELETE FROM photos WHERE id=?').bind(key).run()
 }
 return {DB,BUCKET,query}
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(!['/admin','/admin/','/api/mama'].includes(url.pathname))return env.ASSETS.fetch(req)
 const stats={reads:0,writes:0}
 const handler=createHandler(async()=>connect(env.DB,stats),env)
 const response=await handler(req)
 const h=new Headers(response.headers)
 if(url.pathname.startsWith('/admin')||url.searchParams.get('route')==='desk')h.set('X-Robots-Tag','noindex, nofollow')
 h.set('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; base-uri 'self'; form-action 'self'")
 h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 if(Math.random()<0.05)ctx.waitUntil(env.DB.prepare('INSERT INTO counts VALUES(?,?,?,?) ON CONFLICT(day) DO UPDATE SET requests=requests+20,reads=reads+excluded.reads,writes=writes+excluded.writes').bind(day(),20,stats.reads*20+1,stats.writes*20+1).run().catch(()=>{}))
 return new Response(response.body,{status:response.status,headers:h})
}}
