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
 assert.match(await call('catalog'),/activeCatalog=null/)
 assert.ok(!('catalog' in await call('shop',{revision:-1},200,false)))
 const menuSource=readFileSync(new URL('./public/menu.js',import.meta.url),'utf8')
 const {findItem,fullLayers}=vm.runInNewContext('const activeCatalog='+JSON.stringify(catalog)+';'+menuSource+'\n;({findItem,fullLayers})')
 const ticket={revision:0,orders:[{id:'original',qty:2,layers:fullLayers(findItem('original')),addons:[]}],table:'1',note:'',service:'here',expected:230}
 await call('order',{ticket,key},423,false)
 await call('admin/shift',{station,action:'open'})
 await call('admin/shift',{station,action:'pulse'})
 assert.ok((await call('shop',{},200,false)).remaining>0)
 assert.match(await call('catalog'),/original/)
 assert.equal((await call('shop',{revision:-1},200,false)).catalog.products.length,15)
 const first=await call('order',{ticket,key},200,false)
 assert.equal(first.id,1)
 assert.equal((await call('order',{ticket,key},200,false)).id,1)
 assert.equal((await call('admin/list',{station})).orders.length,1)
 for(const action of ['approved','ready','done'])await call('admin/change',{action,id:1,prices:{}})
 const saved=await call('status',{key},200,false)
 assert.equal(saved.status,'done')
 assert.equal(typeof saved.created,'number')
 // Finish a second, different order on the same shift. The menu may
 // change afterwards but its recorded recipes must not change.
 const secondKey=randomBytes(32).toString('hex')
 const second={...ticket,expected:320,orders:[
  {id:'original',qty:1,layers:fullLayers(findItem('original')),addons:['mozz']},
  {id:'chick',qty:1,layers:fullLayers(findItem('chick')),addons:[]},
  {id:'cheddar',qty:1,layers:[],addons:[]}
 ]}
 const next=await call('order',{key:secondKey,ticket:second},200,false)
 assert.equal(next.id,2)
 assert.match(next.lines[0].recipe,/سماش لحم.*موتزاريلا/)
 assert.match(next.lines[1].recipe,/تشيكن/)
 assert.match(next.lines[2].recipe,/جبنة شيدر/)
 const ui=vm.runInNewContext(readFileSync(new URL('./public/ticket-ui.js',import.meta.url),'utf8')+'\n;TicketUI',{document:{documentElement:{lang:'ar'}}})
 const rendered=next.lines.map(l=>ui.lineDetails(l).join(' / '))
 assert.match(rendered[0],/سماش لحم/)
 assert.equal(rendered[0].split('موتزاريلا').length,2)
 assert.match(rendered[1],/تشيكن/)
 assert.match(rendered[2],/شيدر/)
 for(const action of ['approved','ready','done']){
  const change={action,id:2,prices:{}}
  const updated=await call('admin/change',change)
  const retried=await call('admin/change',change)
  assert.deepEqual(retried,updated)
  assert.equal(updated.status,action)
  assert.deepEqual(updated.lines,next.lines)
 }
 await call('admin/change',{action:'approved',id:2,prices:{}},409)
 assert.ok((await call('shop',{},200,false)).remaining>0)
 assert.equal((await call('admin/list',{station})).orders.length,2)
 // A sleeping owner can renew; a different station or stale tab can't
 // revive an explicitly closed shift. No change to the earlier tickets.
 sqlite.prepare('UPDATE shop SET until_ms=? WHERE id=1').run(Date.now()-1)
 const lost=await call('shop',{revision:-1},200,false)
 assert.ok(!('catalog' in lost))
 assert.equal(lost.remaining,0)
 assert.equal(lost.interrupted,true)
 const thirdKey=randomBytes(32).toString('hex')
 const interrupted=await call('order',{key:thirdKey,ticket},423,false)
 assert.match(interrupted.error,/مؤقتًا/)
 await call('admin/shift',{action:'pulse',station:'e'.repeat(64)},409)
 assert.ok((await call('admin/shift',{action:'pulse',station})).remaining>120000)
 await call('admin/shift',{action:'close',station})
 await call('admin/shift',{action:'pulse',station},409)
 assert.equal((await call('shop',{},200,false)).interrupted,false)
 assert.match(await call('catalog'),/activeCatalog=null/)
 assert.ok(!('catalog' in await call('shop',{revision:-1},200,false)))
 assert.equal((await call('status',{key},200,false)).status,'done')
 await call('order',{key:thirdKey,ticket},423,false)
 await call('admin/shift',{action:'open',station})
 console.log('PASS consecutive orders, saved recipes, lost replies, shift timeout and close')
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
 assert.equal((await call('admin/archive',{})).orders.length,2)
 assert.deepEqual((await call('status',{key:secondKey},200,false)).lines,next.lines)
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
 // Reset each cashier view separately. A clear must never include a
 // new or unfinished ticket, even if it changes while the dialog is open.
 const preview=scope=>call('admin/clear-preview',{scope})
 const clear=(scope,version,code=200,pass=password)=>call('admin/clear',{scope,version,password:pass,confirm:'clear-'+scope},code)
 await call('admin/clear-preview',{scope:'history'},401,false)
 await call('admin/clear',{scope:'archive'},401,false)
 await call('admin/clear-preview',{scope:'all'},400)
 await call('admin/clear',{scope:'history',version:0,password},400)
 const summary=await preview('history')
 assert.equal(summary.count,2)
 assert.equal(summary.amount,550)
 await clear('history',summary.version,401,'invalid')
 const side={...ticket,revision:2,orders:[{id:'cheddar',qty:1,layers:[],addons:[]}],expected:60}
 const third=await call('order',{key:thirdKey,ticket:side},200,false)
 await clear('history',summary.version,409)
 assert.equal((await preview('history')).count,2)
 await clear('history',(await preview('history')).version)
 assert.deepEqual((await call('admin/list',{station})).orders.map(o=>o.id),[third.id])
 assert.equal((await call('admin/archive',{})).orders.length,3)
 assert.equal((await preview('archive')).amount,550)
 await clear('archive',(await preview('archive')).version)
 assert.equal((await preview('archive')).count,0)
 assert.deepEqual((await call('admin/archive',{})).orders.map(o=>o.id),[third.id])
 assert.equal((await call('status',{key:thirdKey},200,false)).status,'pending')
 const cleared=await call('order',{key,ticket},200,false)
 assert.equal(cleared.id,1)
 assert.equal(cleared.status,'done')
 assert.equal(cleared.cleared,true)
 assert.ok(!sqlite.prepare('SELECT snapshot FROM tickets WHERE id=1').get().snapshot.includes('lines'))
 await call('admin/change',{id:third.id,action:'rejected',reason:'test'})
 const last=await preview('archive')
 assert.equal(last.count,1)
 assert.equal(last.amount,0)
 await clear('archive',last.version)
 assert.equal((await call('admin/archive',{})).orders.length,0)
 assert.equal((await call('admin/list',{station})).orders[0].reason,'test')
 await clear('history',(await preview('history')).version)
 assert.equal((await call('admin/list',{station})).orders.length,0)
 assert.equal((await call('status',{key:thirdKey},200,false)).status,'rejected')
 // Clearing covers all pages, not just the 50 recent cards or one ledger page.
 const sample=JSON.stringify({lines:[],total:10,note:'test'})
 const insert=sqlite.prepare("INSERT INTO tickets(lookup,fingerprint,created,updated,status,snapshot,source) VALUES(?,?,?,?,?,?,?)")
 for(let i=1;i<=110;i++)insert.run('demo'+i,'demo',i,i,'done',sample,'fixture')
 assert.equal((await call('admin/list',{station})).orders.length,50)
 assert.equal((await call('admin/archive',{})).more,true)
 const historyPage=await preview('history')
 assert.equal(historyPage.count,110)
 await clear('history',historyPage.version)
 const ledgerPage=await preview('archive')
 assert.equal(ledgerPage.amount,1100)
 await clear('archive',ledgerPage.version)
 assert.equal((await preview('archive')).count,0)
 assert.equal((await preview('history')).count,0)
 console.log('PASS separate history and archive clearing, authentication, stale previews, active orders, deduplication')
 const token=cookie
 await call('logout',{station})
 cookie=token
 await call('admin/list',{station},401)
 assert.equal((await call('shop',{})).remaining,0)
 for(let i=0;i<8;i++)await call('login',{password:'wrong'},401)
 await call('login',{password:'wrong'},429)
 console.log('PASS: SQLite schema, login/logout, throttle, access checks, QR, create/order/deduplicate/deliver, product edits and photos')
}finally{await db.close()}
