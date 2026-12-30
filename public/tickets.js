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
