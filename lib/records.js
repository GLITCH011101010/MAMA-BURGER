import {Buffer} from 'node:buffer'
import {readMenu} from './orders.js'
// Each cashier view owns its own copy. Only discard the receipt contents
// once both have been cleared. Keep the order key and final state so that
// a late retry cannot create a duplicate or leave a guest waiting.
export async function clearRecords(db,scope,version){
 const history=scope==='history'
 const flag=history?'historyCleared':'archiveCleared'
 const other=history?'archiveCleared':'historyCleared'
 const target="status IN ('done','rejected') AND json_extract(snapshot,'$."+flag+"') IS NULL"
 if(version===undefined){
  return db.prepare("SELECT (SELECT v FROM version WHERE id=1) AS version,COUNT(*) AS count,"+
   "COALESCE(SUM(CASE WHEN status='done' THEN json_extract(snapshot,'$.total') ELSE 0 END),0) AS amount "+
   "FROM tickets WHERE "+target).first()
 }
 // Select the complete set against the preview version in the same write.
 // The change_ticket trigger invalidates list caches and other previews.
 const already="json_extract(snapshot,'$."+other+"')=1"
 const result=await db.prepare("UPDATE tickets SET "+
  "snapshot=CASE WHEN "+already+" THEN json_object('finalStatus',status) ELSE json_set(snapshot,'$."+flag+"',1) END, "+
  "status=CASE WHEN "+already+" THEN 'cleared' ELSE status END "+
  "WHERE id IN (SELECT id FROM tickets WHERE "+target+" AND (SELECT v FROM version WHERE id=1)=?)").bind(version).run()
 return result.meta.changes>0
}
export async function records(db,route,b){
 const q=async(sql,...args)=>(await db.prepare(sql).bind(...args).all()).results
 if(route==='admin/usage'){
  const u=await db.prepare('SELECT requests,reads,writes FROM counts WHERE day=?').bind(Math.floor(Date.now()/86400000)).all()
  return {...u.results[0],bytes:u.meta.size_after||0}
 }
 if(route==='admin/archive'){
  const before=Number.isSafeInteger(b.before)?b.before:Number.MAX_SAFE_INTEGER
  const rows=await q("SELECT id,status,created,updated,snapshot FROM tickets WHERE id<? AND status!='cleared' AND json_extract(snapshot,'$.archiveCleared') IS NULL ORDER BY id DESC LIMIT 101",before)
  return {more:rows.length>100,orders:rows.slice(0,100).map(({snapshot,...rest})=>({...JSON.parse(snapshot),...rest}))}
 }
 if(route==='backup'){
  if(b.photo){
   if(!/^menu\/photo-[a-f0-9-]{36}$/.test(b.photo))return null
   const p=await db.prepare('SELECT * FROM photos WHERE id=?').bind(b.photo).first()
   return p?{...p,data:Buffer.from(p.data).toString('base64')}:null
  }
  if(Number.isSafeInteger(b.after))return {tickets:await q('SELECT * FROM tickets WHERE id>? AND id<=? ORDER BY id LIMIT 100',b.after,b.last)}
  const [t,m,v]=await db.batch([db.prepare('SELECT MAX(id) last, COUNT(*) n FROM tickets'),db.prepare('SELECT * FROM product_menu'),db.prepare('SELECT v FROM version WHERE id=1')])
  const menu=m.results.length?m.results[0]:{id:1,revision:0,products:JSON.stringify((await readMenu(db)).products)}
  return {...t.results[0],menu,v:v.results[0].v}
 }
}