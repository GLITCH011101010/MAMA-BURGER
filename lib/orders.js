import {Buffer} from 'node:buffer'
function getMenu(activeCatalog){
// IDs are also the image filenames. Recipes are ordered from the bottom up.
const ingredients = {
  bun:'عيش البرجر', top:'وش العيش', beef:'سماش لحم', chicken:'تشيكن',
  lettuce:'خس', pickle:'خيار مخلل', onion:'بصل مكرمل', cheese:'صوص جبنة', mama:'صوص ماما',
  mozz:'موتزاريلا', mushrooms:'مشروم فريش', cheetos:'شيتوس', jalapeno:'هالبينو',
  chili:'سويت تشيلي', brisket:'بريسكت مدخن', bbq:'باربيكيو مدخن', turkey:'تركي مدخن',
  ranch:'صوص رانش', rings:'حلقات بصل', gravy:'صوص المشروم', sauce:'صوص'
}
const extras = [
  {id:'sauce',price:20}, {id:'jalapeno',price:20}, {id:'mozz',price:20},
  {id:'rings',price:20}, {id:'gravy',price:30}
].map(x=>({...x,name:ingredients[x.id],type:'extra'}))
const initialFries = [
  ['cheddar','فرايز جبنة شيدر',60,'CHEDDAR','جبنة شيدر سايحة على فرايز مقرمشة.','#ffbb19','#211608'],
  ['sauces','فرايز ميكس صوص',60,'MIX SAUCE','فرايز مقرمشة مع ميكس صوصات ماما.','#ff8159','#2c100b'],
  ['special','فرايز ماما',90,'MAMA','فرايز ماما بخلطتنا الخاصة.','#ac2723','#fff4d3'],
  ['salt','فرايز ملح',50,'CLASSIC','بطاطس مقرمشة مع رشة ملح.','#c8dc85','#182313']
].map(([id,name,price,en,desc,color,ink])=>({id,name,price,en,desc,color,ink,type:'fries'}))
const base='lettuce cheese onion pickle mama'
const initialBurgers = [
 ['original','أوريجينال','Original',115,'beef','قطعة سماش 100 جم',base],
 ['twins','توينز','Twins',140,'beef beef','قطعتين سماش 200 جم',base],
 ['supreme','سوبريم','Supreme',160,'beef beef','قطعتين سماش 200 جم',base+' mozz'],
 ['mushroom','مشروم','Mushroom',160,'beef beef','قطعتين سماش 200 جم',base+' mushrooms'],
 ['crunch','شيتوس','Cheetos',160,'beef beef','قطعتين سماش 200 جم',base+' cheetos'],
 ['chilies','تشيليز','Chilies',160,'beef beef','قطعتين سماش 200 جم',base+' jalapeno chili'],
 ['smoked','بريسكت','Brisket',180,'beef beef','قطعتين سماش','lettuce cheese brisket onion pickle bbq'],
 ['big','بيج','Big',190,'beef beef beef','٣ قطع سماش 300 جم',base],
 ['chick','تشيكن','Chicken',125,'chicken','قطعة تشيكن 100 جم','lettuce cheese turkey pickle ranch'],
 ['double','توينز تشيكن','Twins Chicken',125,'chicken chicken','قطعتين تشيكن 200 جم','lettuce cheese turkey pickle ranch'],
 ['mix','ميكس','Mix',160,'beef chicken','سماش 100 جم وتشيكن 100 جم',base]
].map(([id,ar,en,price,p,desc,t])=>({
  id,name:'ماما '+ar,en:'Mama '+en,price,protein:p.split(' '),desc,withFries:id!=='mix',
  filling:t.split(' '),type:'burger',group:p.includes('chicken')?'chicken':'beef'
}))
// Extra layers are available in the burger builder only.
const seedProducts=[...initialBurgers,...initialFries].map(item=>({...item,available:true,archived:false,image:item.id}))
const items=[],burgers=[],fries=[]
// Match the layers the guest chose, allowing any order. Never infer a price for
// an unlisted ingredient or assume it comes free with a different sandwich.
const custom={id:'custom',name:'برجر من الصفر',type:'burger'}
const allItems=[]
let menuVersion=0
function applyCatalog(snapshot){
 menuVersion=snapshot?.revision||0
 const visible=(snapshot?.products||seedProducts).filter(p=>p.available&&!p.archived)
 items.splice(0,items.length,...visible)
 burgers.splice(0,burgers.length,...visible.filter(p=>p.type==='burger'))
 fries.splice(0,fries.length,...visible.filter(p=>p.type==='fries'))
 allItems.splice(0,allItems.length,...visible,...(burgers.length?[custom]:[]))
}
applyCatalog(typeof activeCatalog==='undefined'?null:activeCatalog)
const findItem = id=>allItems.find(i=>i.id===id)
const imgSrc = id=>{
 const key=findItem(id)?.image||(id==='sauce'?'mama':id==='custom'?'hero':id)
 if(key.startsWith('photo-'))return '/photos/'+key
 return typeof offlineImages==='undefined'?'assets/'+key+'.webp':offlineImages[key]
}
function fullLayers(item){
 // Keep one entry per ingredient for pricing and editing, in the order served.
 const [first,...rest]=item.protein
 const fromRecipe=(...ids)=>ids.filter(k=>item.filling.includes(k))
 return ['bun',...fromRecipe('mama','lettuce','pickle'),first,...fromRecipe('cheese'),...rest,
   ...fromRecipe('mozz','onion','mushrooms','cheetos','jalapeno','chili','brisket','bbq','ranch','turkey','gravy','rings','sauce'),'top']
}
const isProtein=k=>k==='beef'||k==='chicken'
const addonCost = ids=>ids.reduce((sum,k)=>sum+extras.find(e=>e.id===k).price,0)
function quote(seq){
 const middle=seq.filter(k=>k!=='bun'&&k!=='top')
 const protein=middle.filter(isProtein).sort().join(',')
 const candidates=[]
 for(const item of burgers){
   if([...item.protein].sort().join(',')!==protein)continue
   const included=[...item.filling],addons=[]
   let fits=true
   for(const k of middle){
     if(isProtein(k))continue
     const index=included.indexOf(k)
     if(index>=0)included.splice(index,1)
     else if(extras.some(e=>e.id===k))addons.push(k)
     else { fits=false; break }
   }
   if(fits)candidates.push({item,addons,price:item.price+addonCost(addons)})
 }
 return candidates.sort((a,b)=>a.price-b.price||a.addons.length-b.addons.length)[0]||null
}
function priceOf(order){
 if(order.id==='custom')return quote(order.layers)?.price??null
 const item=findItem(order.id)
 return item.price+(item.type==='burger'?addonCost(order.addons):0)
}
function linePrice(order){
 const n=priceOf(order)
 return n==null?null:n*order.qty
}
const totalOf=orders=>orders.some(o=>linePrice(o)==null)?null:orders.reduce((sum,o)=>sum+linePrice(o),0)
const money=n=>n==null?'<bdi class="unlisted">السعر عند الكاشير</bdi>':'<bdi>'+n+' ج.م</bdi>'
const priceText=n=>n==null?'السعر عند الكاشير':n+' ج.م'

;
'use strict'
// The server and the cart both use the restaurant's menu. No client prices are accepted.
const orderStates={
 pending:'في انتظار الموافقة',approved:'قيد التحضير',ready:'جاهز للاستلام',
 done:'تم الاستلام',rejected:'الطلب مرفوض'
}
function orderNo(id){return String(id).padStart(4,'0')}
function serviceText(o){return o.service==='away'?'تيك أواي':o.table?'في المحل · ترابيزة '+o.table:'في المحل'}
function itemInfo(o){
 const item=findItem(o.id),parts=[]
 if(o.id==='custom'){
  const match=quote(o.layers)
  parts.push('من تحت لفوق · '+o.layers.slice(1,-1).map(k=>ingredients[k]).join('، '))
  if(match)parts.push('بحساب '+match.item.name+(match.item.withFries?' + 100 جم بطاطس':'')+(match.addons.length?' · إضافات مدفوعة '+match.addons.map(k=>ingredients[k]).join('، '):''))
 }else if(item.type==='burger'){
  const skipped=item.filling.filter(l=>!o.layers.includes(l))
  if(skipped.length)parts.push('من غير '+skipped.map(k=>ingredients[k]).join('، '))
  if(item.withFries)parts.push('معاه 100 جم بطاطس')
  if(o.layers.join()!==fullLayers(item).join())parts.push('من تحت لفوق · '+o.layers.slice(1,-1).map(k=>ingredients[k]).join('، '))
  if(o.addons.length)parts.push('إضافات · '+o.addons.map(k=>ingredients[k]).join('، '))
 }
 const recipe=item.type==='burger'?[...o.layers.slice(1,-1),...o.addons].map(k=>ingredients[k]).join('، '):item.desc||''
 return {name:item.name,qty:o.qty,unit:priceOf(o),details:parts,recipe}
}
function validateTicket(data){
 const check=(ok,message='في صنف محتاج تعديل. راجع السلة وحاول تاني.')=>{if(!ok)throw new Error(message)}
 check(data && Array.isArray(data.orders)&&data.orders.length>0&&data.orders.length<=24,'اختار من صنف واحد لـ 24 صنف في الطلب.')
 const {service,table,note}=data
 check(['here','away'].includes(service)&&typeof table==='string'&&/^[0-9]{0,4}$/.test(table)&&(!table||service==='here'),'راجع طريقة الاستلام ورقم الترابيزة.')
 check(typeof note==='string'&&note.length<=180&&!/[\u0000-\u0008\u000B-\u001F\u202A-\u202E\u2066-\u2069]/.test(note),'اكتب ملاحظة لحد 180 حرف.')
 let count=0
 const lines=data.orders.map(o=>{
  check(o&&Number.isInteger(o.qty)&&o.qty>=1&&o.qty<=99,'الكمية من 1 لـ 99 لكل صنف.')
  const item=findItem(o.id)
  check(item,'صنف من طلبك مبقاش متاح. راجع السلة.')
  check(Array.isArray(o.layers)&&Array.isArray(o.addons))
  const {layers,addons}=o
  check(layers.length<=32&&addons.length<=12,'في مكونات كتير في ساندوتش واحد. راجع التركيبة.')
  check(layers.every(k=>typeof k==='string'&&Object.hasOwn(ingredients,k))&&addons.every(k=>extras.some(x=>x.id===k)))
  if(item.type==='fries')check(!layers.length&&!addons.length)
  else{
   check(layers.length>=3&&layers[0]==='bun'&&layers.at(-1)==='top')
   const middle=layers.slice(1,-1)
   check(!middle.includes('bun')&&!middle.includes('top'))
   if(o.id==='custom')check(!addons.length)
   else{
    check(middle.filter(isProtein).sort().join()===item.protein.slice().sort().join())
    const rest=middle.filter(k=>!isProtein(k))
    check(rest.every(k=>item.filling.includes(k))&&new Set(rest).size===rest.length)
   }
  }
  count+=o.qty
  return itemInfo(o)
 })
 check(count<=150,'قسّم الكمية على طلبين لو أكتر من 150 قطعة.')
 return {service,table,note:note.trim().replace(/\s+/g,' '),lines,count,total:totalOf(data.orders)}
}
function transitionTicket(ticket,action,prices,reason){
 const allowed={pending:['approved','rejected'],approved:['ready'],ready:['done']}
 if(!allowed[ticket.status]?.includes(action))throw Error('حالة الطلب اتغيّرت على جهاز تاني. بنحدّث الطلبات تلقائيًا.')
 const next=structuredClone(ticket)
 if(action==='approved'){
  next.lines.forEach((line,i)=>{
   if(line.unit!==null)return
   const n=prices?.[i]
   if(!Number.isInteger(n)||n<1||n>99999)throw Error('حدّد سعر الوحدة لكل تركيبة خاصة.')
   line.unit=n
   line.manual=true
  })
  next.total=next.lines.reduce((sum,line)=>sum+line.unit*line.qty,0)
 }
 if(action==='rejected'){
  if(typeof reason!=='string'||!reason.trim()||reason.length>100)throw Error('اكتب سبب الرفض للعميل.')
  next.reason=reason.trim()
 }
 next.status=action
 return next
}

return {seedProducts,ingredients,validateTicket,transitionTicket}
}
// Catalog edits use one optimistic revision. Old tickets hold their own immutable line items.
const defaults=getMenu()
const defaultPictures=defaults.seedProducts.map(({id,name,type})=>({id,name,type}))
const fillings=Object.fromEntries(Object.entries(defaults.ingredients).filter(([k])=>!['top','bun','beef','chicken'].includes(k)))
const menuRevision='COALESCE((SELECT revision FROM product_menu WHERE id=1),0)'
async function readMenu(db){
 const row=await db.prepare('SELECT revision,products FROM product_menu WHERE id=1').first()
 return row?{revision:row.revision,products:JSON.parse(row.products)}:{revision:0,products:defaults.seedProducts.slice()}
}
function publicMenu(menu){
 return {revision:menu.revision,products:menu.products.filter(x=>x.available&&!x.archived)}
}
function adminMenu(menu){
 return json({...menu,fillings,pictures:defaultPictures})
}
function cleanText(value,max,required=false){
 assert(typeof value==='string'&&value.length<=max&&!/[<>\u0000-\u0008\u000B-\u001F\u202A-\u202E\u2066-\u2069]/.test(value),400,'راجع طول النص واحذف الأقواس الحادة.')
 const text=value.trim().replace(/\s+/g,' ')
 assert(!required||text,400,'اكتب اسم المنتج.')
 return text
}
function normalizeProduct(p,previous,uploading){
 assert(p&&['burger','fries'].includes(p.type)&&(!previous||p.type===previous.type),400,'اختار نوع المنتج.')
 assert(Number.isSafeInteger(p.price)&&p.price>0&&p.price<=99999,400,'السعر لازم يكون بالجنيه من 1 لـ 99999.')
 assert(typeof p.available==='boolean',400,'راجع حالة التوفر.')
 const burger=p.type==='burger'
 const item={
  id:previous?.id||'p_'+crypto.randomUUID().replaceAll('-',''),
  type:p.type,name:cleanText(p.name,48,true),desc:cleanText(p.desc,160),en:cleanText(p.en,36),
  price:p.price,available:p.available,archived:false,image:p.image
 }
 if(!uploading)assert((previous&&p.image===previous.image)||defaultPictures.some(x=>x.id===p.image&&x.type===p.type),400,'ارفع صورة أو اختار صورة من صور المنيو.')
 if(!burger)return {...item,color:previous?.color||'#ffbd2c',ink:previous?.ink||'#211608'}
 assert(Array.isArray(p.protein)&&p.protein.length>0&&p.protein.length<=6&&p.protein.every(k=>['beef','chicken'].includes(k)),400,'اختار من قطعة واحدة لحد 6 قطع لحمة أو فراخ.')
 assert(Array.isArray(p.filling)&&p.filling.every(k=>typeof k==='string'&&Object.hasOwn(fillings,k))&&new Set(p.filling).size===p.filling.length,400,'راجع المكونات المختارة.')
 assert(typeof p.withFries==='boolean',400,'راجع اختيار البطاطس.')
 return {...item,group:p.protein.includes('chicken')?'chicken':'beef',protein:p.protein,withFries:p.withFries,filling:p.filling}
}
async function uploadPhoto(bucket,encoded){
 assert(typeof encoded==='string'&&encoded.length<=900000&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),400,'الصورة أكبر من المسموح أو غير صالحة.')
 let bytes
 try{bytes=Buffer.from(encoded,'base64')}catch{assert(false,400,'الصورة غير صالحة.')}
 const sig=String.fromCharCode(...bytes.slice(0,16))
 const type=sig.startsWith('RIFF')&&sig.slice(8,14)==='WEBPVP'?'image/webp':
   bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'image/jpeg':
   sig.startsWith('\x89PNG\r\n\x1a\n')?'image/png':null
 assert(type&&bytes.length>=32,400,'اختار صورة JPG أو PNG أو WebP.')
 const name='photo-'+crypto.randomUUID()
 await bucket.put('menu/'+name,bytes,{httpMetadata:{contentType:type}})
 return name
}
async function productPhoto(env,path){
 const name=path.slice('/photos/'.length)
 if(!/^photo-[a-f0-9-]{36}$/.test(name))return new Response('',{status:404})
 const photo=await env.BUCKET.get('menu/'+name)
 if(!photo)return new Response('',{status:404})
 return new Response(photo.body,{headers:{'Content-Type':photo.httpMetadata.contentType,'Cache-Control':'public, max-age=86400, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}})
}
async function changeProduct(env,body){
 const menu=await readMenu(env.DB)
 const conflict='المنيو اتعدّل من شاشة تانية. حدّث المنتجات وراجع التعديل قبل الحفظ.'
 assert(menu.revision===body.revision,409,conflict)
 const {products,revision}=menu
 const index=products.findIndex(p=>p.id===body.id)
 const current=products[index]
 const add=body.action==='create'
 assert(add?body.id==null:!!current,400,'المنتج مش موجود.')
 let item,newFile
 if(add||body.action==='edit'){
  assert(add||!current.archived,400,'استرجع المنتج الأول.')
  item=normalizeProduct(body.product,current,!!body.upload)
  assert(!products.some(p=>p.id!==item.id&&!p.archived&&p.name.toLowerCase()===item.name.toLowerCase()),400,'الاسم موجود في المنيو. اختار اسم مختلف.')
  if(body.upload)item.image=newFile=await uploadPhoto(env.BUCKET,body.upload)
 }else if(body.action==='available'){
  assert(!current.archived&&typeof body.available==='boolean',400,'راجع حالة المنتج.')
  item={...current,available:body.available}
 }else if(body.action==='archive'){
  item={...current,available:false,archived:true}
 }else if(body.action==='restore'){
  assert(current.archived,400,'الصنف موجود بالفعل.')
  const name=products.some(p=>!p.archived&&p.name.toLowerCase()===current.name.toLowerCase())?current.name.slice(0,39)+' (مسترجع)':current.name
  item={...current,name,available:false,archived:false}
 }else assert(false,400,'عملية غير معروفة.')
 if(add)products.push(item)
 else products[index]=item
 const value=JSON.stringify(products)
 const result=revision===0?
  await env.DB.prepare('INSERT INTO product_menu(id,revision,products) VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET revision=1, products=excluded.products WHERE product_menu.revision=0').bind(value).run():
  await env.DB.prepare('UPDATE product_menu SET products=?,revision=revision+1 WHERE id=1 AND revision=?').bind(value,revision).run()
 if(result.meta.changes!==1){
  if(newFile)await env.BUCKET.delete('menu/'+newFile)
  assert(false,409,conflict)
 }
 if(current?.image.startsWith('photo-')&&current.image!==item.image){
  try{await env.BUCKET.delete('menu/'+current.image)}catch{}
 }
 return adminMenu({products,revision:revision+1})
}

;
// Built together with the exact menu and ticket rules served to guests.
// Allow for minute-spaced background timers and a missed heartbeat.
const millis=150000
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff'}})
const assert=(ok,status,error)=>{if(!ok)throw Object.assign(Error(error),{status})}
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('')
const owner=(req,env)=>env.authorized===true
const validKey=k=>typeof k==='string'&&/^[0-9a-f]{64}$/.test(k)
function pack(r){
 const {historyCleared,archiveCleared,finalStatus,...data}=JSON.parse(r.snapshot)
 const base={id:r.id,created:Number(r.created),updated:Number(r.updated)}
 if(r.status==='cleared')return {...base,status:finalStatus,cleared:true,lines:[],total:null}
 return {...data,...base,status:r.status}
}
const remaining=async(db,now=Date.now())=>Math.max(0,Number((await db.prepare('SELECT until_ms FROM shop WHERE id=1').first())?.until_ms||0)-now)
async function api(req,env,path){
 const db=env.DB
 assert(req.method==='POST'&&req.headers.get('content-type')?.split(';')[0]==='application/json'&&(!req.headers.has('sec-fetch-site')||req.headers.get('sec-fetch-site')==='same-origin'),403,'طلب غير مسموح.')
 if(path.startsWith('/api/admin/'))assert(owner(req,env),403,'سجّل دخولك من لوحة الكاشير.')
 if(path==='/api/admin/menu')return adminMenu(await readMenu(db))
 const limit=path==='/api/admin/product'?950000:32768
 assert(Number(req.headers.get('content-length')||0)<=limit,413,'الطلب كبير جدًا.')
 let body
 try{
  const reader=req.body.getReader(),decoder=new TextDecoder()
  let length=0,raw=''
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   length+=value.length
   if(length>limit){await reader.cancel();throw Error()}
   raw+=decoder.decode(value,{stream:true})
  }
  body=JSON.parse(raw+decoder.decode())
 }catch{assert(false,400,'بيانات الطلب غير صالحة.')}
 assert(body&&typeof body==='object',400,'طلب غير صالح.')
 const now=Date.now()
 if(path==='/api/admin/product')return changeProduct(env,body)
 if(path==='/api/shop'){
  const state=await db.prepare('SELECT (SELECT until_ms FROM shop WHERE id=1) AS until_ms,(SELECT length(station)>0 FROM shop WHERE id=1) AS staffed,'+menuRevision+' AS revision').first()
  const left=Math.max(0,(state?.until_ms||0)-now)
  const catalog=left>0&&typeof body.revision==='number'&&state.revision!==body.revision?publicMenu(await readMenu(db)):undefined
  return json({remaining:left,interrupted:left===0&&!!state?.staffed,catalog})
 }
 if(path==='/api/order'||path==='/api/status'){
  assert(validKey(body.key),400,'راجع رقم العملية.')
  const lookup=await sha(body.key)
  const find=()=>db.prepare('SELECT * FROM tickets WHERE lookup=?').bind(lookup).first()
  let row=await find()
  if(path==='/api/status'){
   assert(row,404,'الطلب مش مسجّل.')
   return json(pack(row))
  }
  assert(body.ticket,400,'السلة فاضية.')
  const fingerprint=await sha(JSON.stringify(body.ticket))
  if(!row){
   const menu=await readMenu(db)
   const changed='المنيو اتغيّر. راجع السلة والأسعار قبل التأكيد.'
   assert((body.ticket.revision??0)===menu.revision,409,changed)
   let ticket
   try{ticket=getMenu(menu).validateTicket(body.ticket)}catch(err){assert(false,400,err.message)}
   assert(ticket.total===body.ticket.expected,409,'الأسعار اتغيّرت. حدّث الصفحة وراجع الإجمالي.')
   const ip=env.address
   const source=await sha([ip,Math.floor(now/86400000),env.salt].join('|'))
   const recent=await db.prepare('SELECT count(*) AS n FROM tickets WHERE source=? AND created>?').bind(source,now-60000).first()
   assert(recent.n<(ip?40:150),429,'طلبات كتير في نفس الوقت. جرّب كمان دقيقة.')
   // Admission and the last heartbeat are checked in the same SQL statement.
   await db.prepare("INSERT INTO tickets(lookup,fingerprint,created,updated,status,snapshot,source) SELECT ?,?,?,?,'pending',?,? FROM shop WHERE id=1 AND until_ms>? AND "+menuRevision+"=? ON CONFLICT(lookup) DO NOTHING").bind(lookup,fingerprint,now,now,JSON.stringify(ticket),source,Date.now(),menu.revision).run()
   row=await find()
   if(!row)assert((await readMenu(db)).revision===menu.revision,409,changed)
   if(!row){
    const shop=await db.prepare('SELECT station FROM shop WHERE id=1').first()
    assert(row,423,shop?.station?'اتصال الكاشير متوقف مؤقتًا. سلتك محفوظة.':'المحل مغلق حاليًا. السلة محفوظة لحد ما يفتح.')
   }
  }
  assert(row.fingerprint===fingerprint,409,'رقم العملية مستخدم بالفعل. راجع طلباتك.')
  return json(pack(row))
 }
 if(path==='/api/admin/shift'){
  assert(validKey(body.station),400,'الجهاز غير معروف.')
  const station=await sha(body.station)
  if(body.action==='open'){
   await db.prepare('INSERT INTO shop(id,station,until_ms) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET station=excluded.station,until_ms=excluded.until_ms').bind(station,now+millis).run()
  }else if(body.action==='pulse'){
   const result=await db.prepare('UPDATE shop SET until_ms=MAX(until_ms,?) WHERE id=1 AND station=?').bind(now+millis,station).run()
   assert(result.meta.changes===1,409,'استقبال الطلبات اتقفل أو انتقل لجهاز تاني.')
  }else if(body.action==='close'){
   await db.prepare("UPDATE shop SET until_ms=0,station='' WHERE id=1").run()
  }else assert(false,400,'عملية غير معروفة.')
  return json({remaining:await remaining(db)})
 }
 if(path==='/api/admin/list'){
  const state=await db.prepare('SELECT (SELECT v FROM version WHERE id=1) AS v,'+menuRevision+' AS revision,(SELECT station FROM shop WHERE id=1) AS station,(SELECT until_ms FROM shop WHERE id=1) AS until_ms').first()
  const info={version:state.v,revision:state.revision,remaining:Math.max(0,(state.until_ms||0)-Date.now()),mine:validKey(body.station)&&state.station===await sha(body.station)}
  if(body.version===state.v)return json(info)
  const [live,past]=await db.batch([
   db.prepare("SELECT * FROM tickets WHERE status IN ('pending','approved','ready') ORDER BY id"),
   db.prepare("SELECT * FROM tickets WHERE status IN ('done','rejected') AND json_extract(snapshot,'$.historyCleared') IS NULL ORDER BY updated DESC LIMIT 50")
  ])
  return json({...info,orders:[...live.results,...past.results].map(pack)})
 }
 if(path==='/api/admin/change'){
  assert(Number.isSafeInteger(body.id),400,'رقم الطلب غير صالح.')
  const row=await db.prepare('SELECT * FROM tickets WHERE id=?').bind(body.id).first()
  assert(row&&row.status!=='cleared',404,'الطلب مش موجود.')
  // A retry after a lost response must not advance the ticket twice.
  if(row.status===body.action&&['approved','ready','done','rejected'].includes(body.action)){
   const saved=pack(row)
   assert(body.action!=='approved'||saved.lines.every((l,i)=>!l.manual||body.prices?.[i]===l.unit),409,'تمت الموافقة بسعر مختلف. راجع الطلب.')
   assert(body.action!=='rejected'||saved.reason===(typeof body.reason==='string'?body.reason.trim():''),409,'تم رفض الطلب بسبب مختلف.')
   return json(saved)
  }
  let next
  try{next=defaults.transitionTicket(pack(row),body.action,body.prices,body.reason)}catch(e){assert(false,409,e.message)}
  const {status,id,created,updated,...snapshot}=next
  const result=await db.prepare('UPDATE tickets SET status=?,snapshot=?,updated=? WHERE id=? AND status=?').bind(status,JSON.stringify(snapshot),now,id,row.status).run()
  assert(result.meta.changes===1,409,'حالة الطلب اتغيّرت على جهاز تاني. بنحدّث الطلبات تلقائيًا.')
  return json({...next,updated:now})
 }
 return json({error:'المسار غير موجود.'},404)
}

export {api,remaining,readMenu,publicMenu,productPhoto,sha}
