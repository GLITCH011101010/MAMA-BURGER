'use strict'
const {esc,api,fmt,stamp,time}=TicketUI
const $=s=>document.querySelector(s)
let station=localStorage.getItem('mama-station')
if(!station){
 station=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
 localStorage.setItem('mama-station',station)
}
let filter='live',tickets=[],open=false,mine=false,working=false,fetching=false,stampLast='',rejectId
const live=o=>['pending','approved','ready'].includes(o.status)
const filterOrder=(o,tab)=>tab==='live'?live(o):tab==='past'?!live(o):o.status===tab
function notifyGuests(){try{localStorage.setItem('mama-shift-notice',String(Date.now()))}catch{}}
const signal=(on,err='')=>{
 open=on
 $('#signal').textContent=err||(on?(mine?'مفتوح · الجهاز ده بيستقبل الطلبات':'مفتوح من جهاز تاني'):'مغلق · الطلبات الجديدة متوقفة')
 $('#signal').classList.toggle('online',on&&!err)
 $('#signal').classList.toggle('reconnecting',!!err)
 $('#toggle').textContent=on?'إغلاق الاستقبال':'فتح استقبال الطلبات'
 $('#toggle').disabled=!!err||working
 $('#guide').textContent=err?'سيب اللوحة مفتوحة. هنحاول تاني من غير ما تحتاج تحدّث الصفحة.':on?'سيب الكاشير مفتوح. زر الإغلاق بيوقف الطلبات فورًا وبيخفي المنيو، ولو الاتصال انقطع الاستقبال بيقف خلال دقيقتين ونص.':'العملاء شايفين «المحل مغلق». افتح الاستقبال عشان المنيو يظهر والطلبات تشتغل.'
}
function warn(message=''){$('#problem').textContent=message}
function card(o){
 const lines=o.lines.map((l,i)=>'<div class="row"><b>'+l.qty+'×</b><div><strong>'+esc(l.name)+'</strong>'+TicketUI.lineDetails(l).map(t=>'<p>'+esc(t)+'</p>').join('')+
 (l.unit===null&&o.status==='pending'?'<label>سعر الوحدة بالجنيه<input type="number" inputmode="numeric" min="1" max="99999" step="1" data-price="'+i+'" required></label>':'')+
 '</div><bdi>'+fmt(l.unit==null?null:l.qty*l.unit)+'</bdi></div>').join('')
 const action={pending:['approved','موافقة وبدء التحضير'],approved:['ready','جاهز للاستلام'],ready:['done','تأكيد الاستلام']}[o.status]
 return '<article class="order" data-id="'+o.id+'"><div class="head line"><bdi>#'+orderNo(o.id)+'</bdi><span class="stageName '+o.status+'">'+orderStates[o.status]+'</span></div>'+
 '<div class="meta">'+esc(serviceText(o))+' · '+stamp(o.created)+' · '+time(o.created)+'</div>'+lines+
 (o.note?'<p class="memo"><b>ملاحظات</b> '+esc(o.note)+'</p>':'')+
 (o.reason?'<p class="memo">سبب الرفض · '+esc(o.reason)+'</p>':'')+
 '<div class="total line"><strong>الإجمالي</strong><strong class="amount">'+fmt(o.total)+'</strong></div>'+
 (action?'<div class="line actionsAdmin"><button class="pill black" data-action="'+action[0]+'">'+action[1]+'</button>'+(o.status==='pending'?'<button class="reject" data-action="rejected">رفض</button>':'')+'</div>':'')+ReceiptPrint.controls(o)+'</article>'
}
function draw(force=false){
 $('#clearHistory').hidden=filter!=='past'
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
let seenVersion=-1
let localStopped=false,version=0,refreshQueued=false
let pulseTimer,pulsing=false,shiftEpoch=0,nextPulse=0,validUntil=0,uncertainShift=''
const wantsOrders=()=>mine&&localStorage.getItem('mama-open')==='yes'&&!localStopped
function signedOut(err){
 if(err.status!==401)return false
 localStopped=true
 clearTimeout(pulseTimer)
 location.replace('/admin')
 return true
}
function reconnect(){
 const stillValid=open&&Date.now()<validUntil
 signal(stillValid,stillValid?'بنعيد الاتصال تلقائيًا · الاستقبال كان مفتوح':'بنعيد الاتصال بالكاشير تلقائيًا…')
}
function schedulePulse(delay){
 clearTimeout(pulseTimer)
 nextPulse=Date.now()+delay
 if(wantsOrders())pulseTimer=setTimeout(pulse,delay)
}
// Heartbeats never lock order actions. A slow order, a suspended tab, or
// a missed tick cannot cancel the next attempt. Only the owner can renew.
async function pulse(){
 if(pulsing||!wantsOrders())return
 pulsing=true
 const epoch=shiftEpoch
 let delay=25000
 try{
  const result=await api('admin/shift',{action:'pulse',station})
  if(epoch!==shiftEpoch||!wantsOrders())return
  validUntil=Date.now()+result.remaining
  if(!open&&result.remaining>0)list()
 }catch(e){
  if(epoch!==shiftEpoch||signedOut(e))return
  if(e.status===409){
   mine=false
   localStorage.removeItem('mama-open')
   list()
  }else{
   delay=4000
   if(validUntil-Date.now()<30000)reconnect()
  }
 }finally{
  pulsing=false
  if(epoch===shiftEpoch)schedulePulse(delay)
 }
}
async function list(){
 if(localStopped||working)return
 if(fetching){refreshQueued=true;return}
 fetching=true
 const requestedVersion=version
 try{
  const result=await api('admin/list',{station,version:seenVersion})
  if(localStopped||working||version!==requestedVersion)return
  if(result.orders){tickets=result.orders;seenVersion=result.version}
  const pending=tickets.filter(o=>o.status==='pending').length
  $('#waiting').hidden=!pending
  $('#waiting').textContent=pending
  document.dispatchEvent(new CustomEvent('menu-revision',{detail:result.revision}))
  mine=result.mine
  if(uncertainShift){
   // A lost open response can be reconciled using this station's identity.
   if(uncertainShift==='open'&&mine&&result.remaining>0)localStorage.setItem('mama-open','yes')
   const applied=uncertainShift==='open'?mine&&result.remaining>0:!result.remaining
   warn(applied?'':'التغيير ماتأكدش. راجع حالة الاستقبال وجرب تاني.')
   uncertainShift=''
  }
  if(!mine){
   localStorage.removeItem('mama-open')
   clearTimeout(pulseTimer)
  }
  validUntil=Date.now()+result.remaining
  if(wantsOrders()&&(!result.remaining||Date.now()>=nextPulse))pulse()
  signal(result.remaining>0,wantsOrders()&&!result.remaining?'بنجدد اتصال الكاشير…':'')
  draw()
  $('#refreshed').textContent='آخر تحديث '+time(Date.now())+' · توقيت القاهرة'
 }catch(e){
  if(!signedOut(e)&&!localStopped&&!working&&version===requestedVersion)reconnect()
 }finally{fetching=false;if(refreshQueued){refreshQueued=false;list()}}
}
async function shift(action){
 if(localStopped||working)return
 version++
 shiftEpoch++
 clearTimeout(pulseTimer)
 working=true
 $('#toggle').disabled=true
 if(action==='close')localStorage.removeItem('mama-open')
 try{
  const v=await api('admin/shift',{action,station})
  mine=action==='open'
  if(mine)localStorage.setItem('mama-open','yes')
  validUntil=Date.now()+v.remaining
  signal(v.remaining>0)
  notifyGuests()
  warn()
 }catch(e){
  uncertainShift=action
  if(!signedOut(e))warn('ماقدرناش نأكد تغيير الاستقبال. هنراجع حالة المحل تلقائيًا.')
 }finally{
  working=false
  if(wantsOrders())schedulePulse(25000)
  $('#toggle').disabled=false
  list()
 }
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
 }catch(e){if(!signedOut(e))warn(e.message);if($('#reject').open)$('#reject').close()}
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
 if(b.dataset.print&&b.closest('#queue')){
  const o=tickets.find(t=>t.id===Number(b.closest('.order').dataset.id))
  if(o)ReceiptPrint.run(o,b.dataset.print)
  return
 }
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
 try{await api('logout',{station});notifyGuests();localStopped=true;localStorage.removeItem('mama-open');location.replace('/admin')}
 catch(err){warn(err.message);$('#logout').disabled=false}
}
function setupClearing(){
 const dialog=$('#clearRecords'),form=$('#clearForm'),confirmBtn=$('#confirmClear')
 const password=$('#clearPassword'),cancel=$('#cancelClear'),error=$('#clearError')
 const summary=$('#clearSummary'),auth=$('#clearAuth')
 let scope,preview,running=false,request=0
 async function show(scopeName){
  if(dialog.open||running)return
  const turn=++request
  scope=scopeName
  const archive=scope==='archive'
  preview=null
  confirmBtn.disabled=auth.hidden=true
  password.value=error.textContent=''
  $('#clearTitle').textContent=archive?'مسح الأرشيف والمبيعات؟':'مسح سجل الطلبات؟'
  $('#clearNote').textContent=archive?
   'هيتم مسح كل الطلبات المستلمة والمرفوضة من كل صفحات الأرشيف وتقارير Excel الجديدة. السجل هيفضل زي ما هو. لو محتاج نسخة، الغِ المسح ونزّل Excel الأول.':
   'هيتم مسح كل الطلبات المستلمة والمرفوضة من السجل على كل أجهزة الكاشير، حتى اللي مش ظاهرة في البحث. الأرشيف والمبيعات هيفضلوا زي ما هم.'
  summary.textContent='بنراجع الطلبات…'
  dialog.showModal()
  try{
   const data=await api('admin/clear-preview',{scope})
   if(turn!==request||!dialog.open)return
   if(!data.count){summary.textContent='مفيش طلبات منتهية للمسح.';return}
   preview=data
   summary.textContent='عدد الطلبات · '+data.count+(archive?'   |   المبيعات · '+fmt(data.amount):'')
   confirmBtn.disabled=auth.hidden=false
   password.focus()
  }catch(e){if(turn===request)summary.textContent=e.message}
 }
 cancel.onclick=()=>dialog.close()
 dialog.oncancel=e=>{if(running)e.preventDefault()}
 dialog.onclose=()=>{request++;password.value='';preview=null}
 for(const button of document.querySelectorAll('[data-clear]'))button.onclick=()=>show(button.dataset.clear)
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!preview||running||confirmBtn.disabled)return
  running=true
  error.textContent=''
  confirmBtn.disabled=cancel.disabled=password.disabled=true
  confirmBtn.textContent='جارٍ المسح…'
  const count=preview.count
  try{
   await api('admin/clear',{scope,confirm:'clear-'+scope,version:preview.version,password:password.value})
   dialog.close()
   const msg=scope==='archive'?$('#archiveCleared'):$('#historyCleared')
   msg.textContent='تم المسح · عدد الطلبات '+count
   setTimeout(()=>{msg.textContent=''},6000)
   if(scope==='history'){
    version++
    tickets=tickets.filter(live)
    seenVersion=-1
    draw(true)
   }else document.dispatchEvent(new Event('archive-cleared'))
   list()
  }catch(err){
   error.textContent=err.status?err.message:'الاتصال انقطع. راجع الطلبات قبل ما تحاول تاني.'
   if(err.status!==401){preview=null;auth.hidden=true}
   list()
  }finally{
   running=cancel.disabled=password.disabled=false
   password.value=''
   confirmBtn.disabled=!preview
   confirmBtn.textContent='تأكيد المسح'
   if(dialog.open&&preview)password.focus()
  }
 }
}
setupClearing()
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
setInterval(()=>{if(mine||!document.hidden)list()},6500)
function resumeDesk(){
 if(wantsOrders()&&(Date.now()>=nextPulse||validUntil-Date.now()<60000))pulse()
 list()
}
addEventListener('online',resumeDesk)
addEventListener('pageshow',e=>{if(e.persisted)resumeDesk()})
addEventListener('beforeprint',()=>{if(wantsOrders())pulse()})
addEventListener('afterprint',resumeDesk)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeDesk()})
