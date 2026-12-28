'use strict'
const {esc,api,fmt,stamp,time}=TicketUI
const $=s=>document.querySelector(s)
let station=localStorage.getItem('mama-station')
if(!station){
 station=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
 localStorage.setItem('mama-station',station)
}
let filter='live',tickets=[],open=false,mine=false,working=false,fetching=false,stampLast='',rejectId,boot=true
const live=o=>['pending','approved','ready'].includes(o.status)
const filterOrder=(o,tab)=>tab==='live'?live(o):tab==='past'?!live(o):o.status===tab
const signal=(on,err='')=>{
 open=on
 $('#signal').textContent=err||(on?(mine?'مفتوح · الجهاز ده بيستقبل الطلبات':'مفتوح من جهاز تاني'):'مغلق · الطلبات الجديدة متوقفة')
 $('#signal').classList.toggle('online',on)
 $('#toggle').textContent=on?'إغلاق الاستقبال':'فتح استقبال الطلبات'
 $('#toggle').disabled=!!err||working
 $('#guide').textContent=on?'سيب اللوحة مفتوحة. لو الإشارة انقطعت، استقبال الطلبات هيقف خلال 50 ثانية.':'المنيو متاح للتصفّح من أي مكان. افتح الاستقبال لما تكون جاهز للطلبات.'
}
function warn(message=''){$('#problem').textContent=message}
function card(o){
 const lines=o.lines.map((l,i)=>'<div class="row"><b>'+l.qty+'×</b><div><strong>'+esc(l.name)+'</strong>'+l.details.map(t=>'<p>'+esc(t)+'</p>').join('')+(l.recipe?'<details class="savedRecipe"><summary>مكونات وقت الطلب</summary>'+esc(l.recipe)+'</details>':'')+
 (l.unit===null&&o.status==='pending'?'<label>سعر الوحدة بالجنيه<input type="number" inputmode="numeric" min="1" max="99999" step="1" data-price="'+i+'" required></label>':'')+
 '</div><bdi>'+fmt(l.unit==null?null:l.qty*l.unit)+'</bdi></div>').join('')
 const action={pending:['approved','موافقة وبدء التحضير'],approved:['ready','جاهز للاستلام'],ready:['done','تأكيد الاستلام']}[o.status]
 return '<article class="order" data-id="'+o.id+'"><div class="head line"><bdi>#'+orderNo(o.id)+'</bdi><span class="stageName '+o.status+'">'+orderStates[o.status]+'</span></div>'+
 '<div class="meta">'+esc(serviceText(o))+' · '+stamp(o.created)+' · '+time(o.created)+'</div>'+lines+
 (o.note?'<p class="memo"><b>ملاحظات</b> '+esc(o.note)+'</p>':'')+
 (o.reason?'<p class="memo">سبب الرفض · '+esc(o.reason)+'</p>':'')+
 '<div class="total line"><strong>الإجمالي</strong><strong class="amount">'+fmt(o.total)+'</strong></div>'+
 (action?'<div class="line actionsAdmin"><button class="pill black" data-action="'+action[0]+'">'+action[1]+'</button>'+(o.status==='pending'?'<button class="reject" data-action="rejected">رفض</button>':'')+'</div>':'')+'</article>'
}
function draw(force=false){
 const query=$('#search').value.trim().replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n)).replace(/^#/,'')
 const visible=tickets.filter(o=>filterOrder(o,filter)&&orderNo(o.id).includes(query))
 const hash=JSON.stringify([filter,query,tickets.map(o=>[o.id,o.updated,o.status])])
 if(!force&&stampLast===hash)return
 stampLast=hash
 for(const btn of document.querySelectorAll('[data-filter]')){
  btn.setAttribute('aria-pressed',btn.dataset.filter===filter)
  if(!btn.dataset.name)btn.dataset.name=btn.textContent
  btn.textContent=btn.dataset.name+'  '+tickets.filter(o=>filterOrder(o,btn.dataset.filter)).length
 }
 document.title=(tickets.some(o=>o.status==='pending')?'('+tickets.filter(o=>o.status==='pending').length+') ':'')+'الكاشير | ماما برجر'
 const q=$('#queue')
 const existing=new Map(Array.from(q.querySelectorAll('.order'),n=>[Number(n.dataset.id),n]))
 q.querySelector('.noOrders')?.remove()
 for(const o of visible){
  const old=existing.get(o.id)
  existing.delete(o.id)
  if(old&&old.dataset.version===String(o.updated))continue
  const temp=document.createElement('template')
  temp.innerHTML=card(o)
  const el=temp.content.firstElementChild
  el.dataset.version=o.updated
  if(old)old.replaceWith(el);else q.append(el)
 }
 existing.forEach(n=>n.remove())
 if(!visible.length)q.innerHTML='<div class="noOrders"><svg class="ico"><use href="#ticket"/></svg><h2>'+(query?'مفيش طلب بالرقم ده':'مفيش طلبات هنا حاليًا')+'</h2><p>'+(filter==='live'?'الطلبات الجديدة هتظهر هنا تلقائيًا.':filter==='past'?'هنا هتلاقي آخر 50 طلب اتسلّم أو اترفض.':'جرّب تختار حالة تانية.')+'</p></div>'
}
let localStopped=false,version=0,refreshQueued=false
async function list(){
 if(localStopped||working)return
 if(fetching){refreshQueued=true;return}
 fetching=true
 const requestedVersion=version
 try{
  const result=await api('admin/list',{station})
  if(localStopped||working||version!==requestedVersion)return
  tickets=result.orders
  const pending=tickets.filter(o=>o.status==='pending').length
  $('#waiting').hidden=!pending
  $('#waiting').textContent=pending
  document.dispatchEvent(new CustomEvent('menu-revision',{detail:result.revision}))
  mine=result.mine
  if(!mine)localStorage.removeItem('mama-open')
  signal(result.remaining>0)
  draw()
  $('#refreshed').textContent='آخر تحديث '+time(Date.now())+' · توقيت القاهرة'
  if(boot&&mine&&localStorage.getItem('mama-open')==='yes')setTimeout(()=>shift('pulse'),0)
  boot=false
 }catch(e){if(e.status===401){location.replace('/admin');return}if(!localStopped&&!working&&version===requestedVersion)signal(false,e.status===403?'اتأكد من تسجيل الدخول.':e.status===503?'خدمة الطلبات مش جاهزة. اتأكد من إعدادات قاعدة البيانات.':'الاتصال انقطع. راجع اتصالك بالإنترنت.')}
 finally{fetching=false;if(refreshQueued){refreshQueued=false;list()}}
}
async function shift(action){
 if(localStopped||working)return
 version++
 working=true
 $('#toggle').disabled=true
 if(action==='close')localStorage.removeItem('mama-open')
 try{
  const v=await api('admin/shift',{action,station})
  mine=action!=='close'
  if(mine)localStorage.setItem('mama-open','yes')
  signal(v.remaining>0)
  if(action!=='pulse')warn()
 }catch(e){
  if(e.status===409){mine=false;localStorage.removeItem('mama-open')}
  warn(e.message)
 }finally{working=false;$('#toggle').disabled=false;list()}
}
async function change(id,action,prices,reason){
 if(working||localStopped)return
 version++
 working=true;warn()
 const buttons=document.querySelectorAll('button[data-action],#toggle')
 buttons.forEach(b=>b.disabled=true)
 try{
  const updated=await api('admin/change',{id,action,prices,reason})
  tickets=tickets.map(order=>order.id===id?updated:order)
  draw(true)
  if(action==='rejected')$('#reject').close()
 }catch(e){warn(e.message);if($('#reject').open)$('#reject').close()}
 finally{buttons.forEach(b=>b.disabled=false);working=false;list()}
}
$('#queue').addEventListener('input',e=>{
 const el=e.target.closest('.order')
 if(!el)return
 const order=tickets.find(o=>o.id===+el.dataset.id)
 const units=order.lines.map((l,i)=>l.unit??Number(el.querySelector('[data-price="'+i+'"]').value))
 el.querySelector('.amount').textContent=fmt(units.every(n=>Number.isInteger(n)&&n>0&&n<100000)?units.reduce((s,n,i)=>s+n*order.lines[i].qty,0):null)
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.filter){filter=b.dataset.filter;draw(true)}
 if(b.dataset.action){
  const el=b.closest('.order'),id=+el.dataset.id,prices={}
  if(b.dataset.action==='rejected'){
   rejectId=id;$('#reason').value='';$('#reject h2').textContent='رفض طلب #'+orderNo(id);$('#reject').showModal();return
  }
  for(const i of el.querySelectorAll('[data-price]')){
   if(!i.reportValidity())return
   prices[i.dataset.price]=Number(i.value)
  }
  change(id,b.dataset.action,prices)
 }
})
$('#search').oninput=()=>draw()
$('#cancel').onclick=()=>$('#reject').close()
$('#reasonForm').onsubmit=e=>{e.preventDefault();if($('#reason').value.trim())change(rejectId,'rejected',{},$('#reason').value)}
$('#toggle').onclick=()=>shift(open?'close':'open')
document.querySelector('#logout').onclick=async e=>{
 if(!confirm('تسجّل خروج من الكاشير؟ لو الاستقبال مفتوح من هنا هنقفله.'))return
 e.currentTarget.disabled=true
 try{await api('logout',{station});localStopped=true;localStorage.removeItem('mama-open');location.replace('/admin')}
 catch(err){warn(err.message);$('#logout').disabled=false}
}
const publicUrl=location.origin+'/'
$('#wifiUrl').href=publicUrl;$('#wifiUrl').textContent=publicUrl
$('#localMenu').ontoggle=async()=>{
 if(!$('#localMenu').open||!$('#wifiQR').hidden)return
 try{ const {qr}=await api('admin/qr');const c=$('#wifiQR'),size=qr.length+8;c.width=c.height=size*6;c.hidden=false
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black'
 qr.forEach((line,y)=>[...line].forEach((v,x)=>{if(v==='1')ctx.fillRect(24+6*x,24+6*y,6,6)}))
 }catch{ $('#wifiState').textContent='استخدم الرابط المباشر.' }
}
list()
setInterval(list,5500)
setInterval(()=>{if(mine&&localStorage.getItem('mama-open')==='yes')shift('pulse')},12000)
addEventListener('online',list)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)list()})
