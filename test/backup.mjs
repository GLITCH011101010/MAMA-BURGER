import {scryptSync,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
export function seal(data,pass){
 if(!pass||pass.length<12)throw Error("Use at least 12 characters")
 const salt=randomBytes(16),iv=randomBytes(12)
 const c=createCipheriv('aes-256-gcm',scryptSync(pass,salt,32,{N:65536,maxmem:128*1024*1024}),iv)
 const bytes=Buffer.concat([c.update(gzipSync(JSON.stringify(data))),c.final()])
 return Buffer.concat([Buffer.from('MAMA1'),salt,iv,c.getAuthTag(),bytes])
}
export function unseal(blob,pass){
 if(blob.subarray(0,5).toString()!=='MAMA1')throw Error('Wrong file')
 const c=createDecipheriv('aes-256-gcm',scryptSync(pass,blob.subarray(5,21),32,{N:65536,maxmem:128*1024*1024}),blob.subarray(21,33))
 c.setAuthTag(blob.subarray(33,49))
 return JSON.parse(gunzipSync(Buffer.concat([c.update(blob.subarray(49)),c.final()])))
}
export function save(data,pass,filename){
 const blob=seal(data,pass)
 if(JSON.stringify(unseal(blob,pass))!==JSON.stringify(data))throw Error('Verify failed')
 fs.writeFileSync(filename,blob,{flag:'wx'})
 if(!blob.equals(fs.readFileSync(filename)))throw Error('Disk error')
}
export async function snapshot(post){
 for(let attempt=0;attempt<4;attempt++){
  const {n,last,v,menu}=await post({})
  const photos=[],tickets=[]
  const keys=[...new Set(JSON.parse(menu.products).map(p=>p.image).filter(k=>k.startsWith('photo-')))]
  for(const key of keys)photos.push(await post({photo:'menu/'+key}))
  while(tickets.length<n){
   const page=await post({after:tickets.at(-1)?.id||0,last})
   if(!page.tickets?.length)throw Error('Incomplete archive')
   tickets.push(...page.tickets)
  }
  const end=await post({})
  if(end.v===v&&end.menu.revision===menu.revision&&tickets.length===n)return {format:1,at:new Date().toISOString(),menu,photos,tickets}
 }
 throw Error('Orders changed, retry backup')
}
export function sql(data){
 if(data.format!==1||!Array.isArray(JSON.parse(data.menu.products)))throw Error('Invalid file')
 const str=v=>"'"+String(v).replaceAll("'","''")+"'"
 const num=v=>{if(!Number.isSafeInteger(+v)||v<0)throw Error('Invalid number');return Number(v)}
 const lines=['INSERT INTO product_menu VALUES (1,'+num(data.menu.revision)+','+str(data.menu.products)+');']
 for(const t of data.tickets){
  lines.push('INSERT INTO tickets(id,lookup,fingerprint,created,updated,status,snapshot,source) VALUES('+[num(t.id),str(t.lookup),str(t.fingerprint),num(t.created),num(t.updated),str(t.status),str(t.snapshot),str(t.source)].join(',')+');')
 }
 for(const p of data.photos){
  const chunks=Buffer.from(p.data,'base64').toString('hex').match(/.{1,64000}/g)
  lines.push('INSERT INTO photos VALUES('+str(p.id)+','+str(p.mime)+",X'"+chunks.shift()+"');")
  for(const chunk of chunks)lines.push("UPDATE photos SET data=CAST(data||X'"+chunk+"' AS BLOB) WHERE id="+str(p.id)+";")
 }
 return lines.join('\n')
}
export async function remote(base,token){
 if(!/^https:\/\/[a-z0-9.-]+\.workers\.dev$/.test(base))throw Error('Check address')
 async function post(body){
  const r=await fetch(base+'/api/mama?route=backup',{method:'POST',redirect:'error',headers:{'content-type':'application/json',origin:base,authorization:'Bearer '+token},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
  if(!r.ok)throw Error('HTTP '+r.status)
  return r.json()
 }
 return snapshot(post)
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const args=JSON.parse(fs.readFileSync(0,'utf8').replace(/^\uFEFF/,''))
  const {pass,file}=args
  const data=args.mode==='backup'?await remote(args.base,args.token):unseal(fs.readFileSync(file),pass)
  if(args.mode==='backup')save(data,pass,file)
  if(args.mode==='sql')fs.writeFileSync(args.output,sql(data),{flag:'wx'})
  console.log('OK | '+data.at+' | '+data.tickets.length+' orders | '+JSON.parse(data.menu.products).length+' products | '+data.photos.length+' photos')
 }catch(e){console.error('MAMA operation failed. Check password, backup, connection and free space.',e.code||e.name);process.exitCode=1}
}