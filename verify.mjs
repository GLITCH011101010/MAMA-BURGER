import assert from 'node:assert/strict'

import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {createHandler} from './lib/handler.js'

import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {connect} from './worker.js'
import {snapshot,seal,unseal,sql} from './test/backup.mjs'
const sqlite=new DatabaseSync(':memory:')
sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
const db={
 prepare(q){
  const make=(...args)=>({bind:make,all(){const s=sqlite.prepare(q);const results=s.all(...args);return {results,meta:{changes:sqlite.prepare('SELECT changes() c').get().c}}},run(){return this.all()}})
  return make()
 },
 batch:async arr=>arr.map(q=>q.all()),close(){sqlite.close()}
}
const password=randomBytes(22).toString('hex')
const root='https://mama.test'
const config={},station='c'.repeat(64),key='a'.repeat(64)
let cookie=''
const handler=createHandler(async()=>connect(db,{reads:0,writes:0}),config)
async function call(route,body,expected=200,auth=true,origin=root){
 const headers={origin,'Content-Type':'application/json','sec-fetch-site':'same-origin'}
 if(auth&&cookie)headers.cookie=cookie
 const r=await handler(new Request(root+(route==='desk'?'/admin':'/api/mama?route='+encodeURIComponent(route)),{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}))
 if(r.status!==expected)throw Error(route+' '+r.status+' '+(await r.text()).slice(0,150))
 if(r.headers.has('set-cookie')){
  const value=r.headers.get('set-cookie')
  assert.match(value,/HttpOnly; Secure/)
  cookie=value.split(';')[0]
 }
 if(route.startsWith('photos/'))return Buffer.from(await r.arrayBuffer())
 return body?r.json():r.text()
}
try{
 
 assert.match(await call('desk'),/تجهيز/)
 assert.equal((await call('shop',{})).remaining,0)
 assert.match(await call('catalog'),/null/)
 await call('admin/list',{},503)
 config.DB=db;config.CASHIER_DIGEST=createHash('sha256').update(password).digest('hex')
 assert.match(await call('desk'),/<form/)
 await call('admin/menu',{},401)
 await call('login',{password:'bad'},401)
 await call('login',{password})
 assert.match(await call('desk'),/id="queue"/)
 assert.ok((await call('admin/qr',{})).qr.length)
 await call('admin/shift',{station,action:'open'},403,true,'https://bad.test')
 await call('admin/shift',{station,action:'open'},401,false)
 const catalog=await call('admin/menu',{})
 assert.equal(catalog.products.length,15)
 const menuSource=readFileSync(new URL('./public/menu.js',import.meta.url),'utf8')
 const {findItem,fullLayers}=vm.runInNewContext(await call('catalog')+menuSource+'\n;({findItem,fullLayers})')
 const ticket={revision:0,orders:[{id:'original',qty:2,layers:fullLayers(findItem('original')),addons:[]}],table:'1',note:'',service:'here',expected:230}
 await call('order',{ticket,key},423,false)
 await call('admin/shift',{station,action:'open'})
 await call('admin/shift',{station,action:'pulse'})
 assert.ok((await call('shop',{},200,false)).remaining>0)
 const first=await call('order',{ticket,key},200,false)
 assert.equal(first.id,1)
 assert.equal((await call('order',{ticket,key},200,false)).id,1)
 assert.equal((await call('admin/list',{station})).orders.length,1)
 for(const action of ['approved','ready','done'])await call('admin/change',{action,id:1,prices:{}})
 const saved=await call('status',{key},200,false)
 assert.equal(saved.status,'done')
 assert.equal(typeof saved.created,'number')
 const bytes=readFileSync(new URL('./public/assets/twins.webp',import.meta.url))
 const update={action:'edit',id:'original',revision:0,product:{...catalog.products[0],price:125},upload:bytes.toString('base64')}
 await call('admin/product',update,401,false)
 const changed=await call('admin/product',update)
 assert.equal(changed.revision,1)
 assert.deepEqual(await call('photos/'+changed.products[0].image),bytes)
 assert.equal((await call('shop',{revision:0})).catalog.products[0].price,125)
 await call('admin/product',update,409)
 await call('admin/product',{action:'available',id:'original',revision:1,available:false})
 const {token:backupToken}=await call('admin/backup-key',{})
 await call('backup',{},403,false)
 assert.equal((await call('admin/archive',{})).orders.length,1)
 const curr=await call('admin/list',{station})
 assert.ok(!('orders' in await call('admin/list',{station,version:curr.version})))
 const snap=await snapshot(async b=>{
 const r=await handler(new Request(root+'/api/mama?route=backup',{method:'POST',headers:{origin:root,'Content-Type':'application/json',authorization:'Bearer '+backupToken},body:JSON.stringify(b)}))
 assert.equal(r.status,200);return r.json()})
 const blob=seal(snap,password)
 assert.throws(()=>unseal(blob,password+'X'))
 const restore=new DatabaseSync(':memory:')
 restore.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
 restore.exec(sql(unseal(blob,password)))
 assert.equal(restore.prepare('SELECT status FROM tickets').get().status,'done')
 assert.deepEqual(Buffer.from(restore.prepare('SELECT data FROM photos').get().data),bytes)
 restore.close()
 console.log('PASS restore, encrypted backup, archive, delta, access')
 const token=cookie
 await call('logout',{station})
 cookie=token
 await call('admin/list',{station},401)
 assert.equal((await call('shop',{})).remaining,0)
 for(let i=0;i<8;i++)await call('login',{password:'wrong'},401)
 await call('login',{password:'wrong'},429)
 console.log('PASS: SQLite schema, login/logout, throttle, access checks, QR, create/order/deduplicate/deliver, product edits and photos')
}finally{await db.close()}
