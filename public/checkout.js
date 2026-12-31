'use strict'
const Checkout=(()=>{
 const {api,esc,fmt,time,stamp,image,lineDetails}=TicketUI
 const demo=location.protocol==='file:'
 const keyName='mama-tickets-v2',retryName='mama-submitting-v2'
 const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
 const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
 const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
 let history=read(keyName,[]),info=read('mama-choices',{service:'here',table:'',note:''})
 let viewing='',sending=false,open=false,checking=false,busy=false,blobUrl,renderId=0,notice='',lastCheck=0
 const active=o=>['pending','approved','ready'].includes(o.status)
 const picker=$('#myTickets')
 const heading=(title,sub='')=>'<div class="cartTop line"><div><h2>'+title+'</h2>'+(sub?'<small>'+sub+'</small>':'')+'</div>'+closeBtn+'</div>'
 const label=o=>o.demo?'تجربة محلية':orderStates[o.status]
 function updateBadge(){
  const first=history.find(x=>active(x.order))
  picker.hidden=!first
  $('#gateHistory').hidden=!!first||!history.length
  if(!first){picker.replaceChildren();return}
  picker.innerHTML=icon('ticket')+' طلباتي <bdi>#'+orderNo(first.order.id)+'</bdi><span>'+label(first.order)+'</span>'
 }
 function save(key,o){
  const list=read(keyName,history)
  const i=list.findIndex(x=>x.key===key)
  if(o.cleared&&i>=0)o={...list[i].order,status:o.status,updated:o.updated}
  if(i<0)list.unshift({key,order:o})
  else if(list[i].order.updated<=o.updated)list[i].order=o
  history=list.filter((x,i)=>i<12||active(x.order))
  write(keyName,history)
  updateBadge()
 }
 function render(mode,html,scroll=0){
  viewing=mode
  renderId++
  if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}
  cart.dataset.view=mode
  cart.innerHTML=html
  cart.setAttribute('aria-label',cart.querySelector('h2')?.textContent||'طلباتي')
  showDialog(cart)
  const body=cart.querySelector('.cartBody')
  if(body)body.scrollTop=scroll
 }
 function list(review){
  return orders.map((o,i)=>{
   const l=itemInfo(o)
   return '<article class="cartLine">'+(review?'<b class="mult">'+o.qty+'×</b>':o.id==='custom'?previewBurger(o.layers):picture(o.id))+
    '<div><div class="line"><strong>'+esc(l.name)+'</strong>'+money(linePrice(o))+'</div>'+
    lineDetails(l).map(d=>'<p>'+esc(d)+'</p>').join('')+
    (l.unit===null?'<p>الكاشير هيحدّد السعر قبل الموافقة.</p>':'')+
    (review?'':'<div class="cartTools">'+qtyControl(o.qty,i)+'<button data-edit="'+i+'">تعديل</button><button data-remove="'+i+'" aria-label="حذف '+esc(l.name)+'">'+icon('bin')+'</button></div>')+'</div></article>'
  }).join('')
 }
 function sum(){
  return '<div class="line grand"><strong>الإجمالي</strong><strong>'+fmt(totalOf(orders))+'</strong></div>'
 }
 const oldOrders=()=>history.length?'<button class="past" data-history>'+icon('ticket')+' فواتيري السابقة</button>':''
 function showCart(){
  if(!open)return
  if(!demo&&Date.now()-lastCheck>12000)shop()
  editAt=-1
  const saved=read(retryName,null)
  if(saved)return recovery()
  const pos=cart.open&&viewing==='cart'?$('.cartBody')?.scrollTop:0
  const top=heading('سلة الطلبات',orders.length?'عدد القطع '+orders.reduce((s,i)=>s+i.qty,0)+' · الدفع عند الكاشير':'')
  const empty='<div class="empty">'+icon('bag')+'<h3>السلة لسه فاضية</h3><a href="#menu" data-close class="pill gold">شوف المنيو</a>'+oldOrders()+'</div>'
  const mode=(v,t,ic)=>'<button data-service="'+v+'" aria-pressed="'+(info.service===v)+'">'+icon(ic)+t+'</button>'
  const choices='<div class="service"><h3>هتاكل فين؟</h3><div>'+mode('here','في المحل','table')+mode('away','تيك أواي','bag')+'</div></div>'+
   '<label class="field" id="tableField" '+(info.service==='here'?'':'hidden')+'>رقم الترابيزة <small>اختياري</small><input inputmode="numeric" maxlength="4" id="placeNo" value="'+esc(info.table)+'" placeholder="مثال ١٢"></label>'+
   '<label class="field">ملاحظات للمطبخ <small>اختياري</small><textarea maxlength="180" id="kitchen" rows="2" placeholder="مثلاً، الصوص على الجنب">'+esc(info.note)+'</textarea></label>'
  render('cart',top+(orders.length?'<div class="cartBody">'+oldOrders()+list(false)+choices+'</div><div class="cartBottom">'+sum()+'<button class="pill black" data-review>مراجعة الطلب '+icon('ticket')+'</button><button class="sub" data-close>كمّل اختيارك</button></div>':empty),pos)
 }
 function ticketData(){
  return {...info,table:info.service==='here'?info.table:'',orders:structuredClone(orders),expected:totalOf(orders),revision:menuVersion}
 }
 function reviewCart(){
  const data=ticketData()
  if(!demo&&(!open||Date.now()-lastCheck>5000))shop()
  let msg=open?'':'استقبال الطلبات متوقف حاليًا. سلتك محفوظة.'
  try{validateTicket(data)}catch(err){msg=err.message}
  render('review',heading('راجع طلبك','الدفع عند الكاشير')+
  '<div class="cartBody"><div class="serviceReview">'+icon(info.service==='here'?'table':'bag')+esc(serviceText(data))+'</div>'+
  list(true)+(info.note?'<p class="customerNote"><b>ملاحظاتك</b><br>'+esc(info.note)+'</p>':'')+
  '<p class="helper">'+(demo?'معاينة على الجهاز فقط. الطلب مش هيوصل للمحل.':data.expected==null?'الطلب فيه تركيبة خاصة. هتشوف السعر لما الكاشير يحدّده ويوافق على الطلب.':'هنبعت طلبك للمحل وهتقدر تتابع الموافقة برقم الطلب.')+'</p></div>'+
  '<div class="cartBottom">'+sum()+'<div role="alert" class="warn">'+esc(msg)+'</div><button class="pill black" data-submit '+(msg?'disabled':'')+'>'+icon('tick')+(demo?'تجربة الفاتورة':'تأكيد وإرسال الطلب')+'</button><button class="sub" data-cart>تعديل الطلب</button></div>')
 }
 function recovery(msg=''){
  render('retry',heading('متابعة الإرسال')+'<div class="empty retry">'+icon('clock')+'<p>'+esc(msg||'لسه محتاجين نتأكد إن الطلب وصل. جرّب تاني بنفس رقم العملية عشان الطلب ما يتكررش.')+'</p><button class="pill black" data-submit '+(sending?'disabled':'')+'>متابعة الإرسال</button><button data-check>التحقق من وصول الطلب</button></div>')
 }
 function received(key,o,ticket){
  save(key,o)
  if(read(retryName,null)?.key===key)localStorage.removeItem(retryName)
  if(JSON.stringify(menuVersion<0?read('mama-order-1',[]):orders)===JSON.stringify(ticket.orders)){
   if(menuVersion<0)write('mama-order-1',[])
   orders=[];updateCount()
   info={service:'here',table:'',note:''}
   write('mama-choices',info)
  }
  if(cart.open&&['review','retry'].includes(viewing))receipt(key)
  else pop('وصل طلبك رقم '+orderNo(o.id))
 }
 async function send(checkOnly=false){
  if(sending||!open&&!checkOnly)return
  const prior=read(retryName,null)
  const pending=prior||{ticket:ticketData(),key:newKey()}
  const {key,ticket}=pending
  if(!write(retryName,pending)){
   const w=$('#cart .warn')
   if(w)w.textContent='فعّل تخزين المتصفح عشان نقدر نحفظ فاتورتك.'
   return
  }
  sending=true
  for(const btn of cart.querySelectorAll('button'))btn.disabled=true
  const btn=cart.querySelector('[data-submit]')
  if(btn)btn.textContent='بنتأكد من طلبك…'
  try{
   const now=Date.now()
   const o=demo?{...validateTicket(ticket),id:(history[0]?.order.id||0)+1,status:'pending',created:now,updated:now,demo:true}:
    await api(checkOnly?'status':'order',{key,ticket})
   if(!o.id)throw Error()
   received(key,o,ticket)
  }catch(e){
   sending=false
   if([400,403,409,413,423,429].includes(e.status)||checkOnly&&e.status===404){
    localStorage.removeItem(retryName)
    if(cart.open){
     reviewCart()
     $('.warn').textContent=e.status===404?'مفيش طلب مسجّل. تقدر تبعته دلوقتي.':e.message
    }
    if(e.status===423)setClosed(true)
    if(e.status===423||e.status===409)shop(true)
   }else if(cart.open)recovery('مش قادرين نأكد وصول الطلب. لما الاتصال يرجع، كمّل بنفس الطلب من غير ما يتكرر.')
  }finally{sending=false}
 }
 function historyList(){
  if(history.length===1)return receipt(history[0].key)
  render('history',heading('طلباتي','الفواتير المحفوظة على الجهاز ده')+'<div class="cartBody">'+history.map(({key,order:o})=>'<button class="record" data-order="'+esc(key)+'"><bdi>#'+orderNo(o.id)+'</bdi><span>'+label(o)+'<small>'+stamp(o.created)+' · '+time(o.created)+'</small></span><strong>'+fmt(o.total)+'</strong></button>').join('')+'</div>')
 }
 function receipt(key,keep=false){
  const o=history.find(x=>x.key===key)?.order
  if(!o)return
  if(o.cleared){
   render(key,heading('طلب رقم <bdi>#'+orderNo(o.id)+'</bdi>')+'<div class="empty"><p>'+esc(label(o))+'</p><p>تفاصيل الفاتورة مبقتش متاحة.</p><button data-close>إغلاق</button></div>')
   return
  }
  const msg={pending:'طلبك وصل للمحل. هنحدّث الحالة هنا تلقائيًا.',approved:'المحل وافق على طلبك وبدأ تحضيره.',ready:'ورّي رقم الطلب للكاشير عشان تستلمه.',done:'بالهنا والشفا!',rejected:o.reason}
  const prev=keep?$('.cartBody')?.scrollTop:0
  const description=o.lines.map(l=>l.qty+' × '+l.name+' '+fmt(l.unit==null?null:l.unit*l.qty)+' '+lineDetails(l).join(' · ')).join('، ')+' · الإجمالي '+fmt(o.total)
  render(key,heading('فاتورة الطلب <bdi>#'+orderNo(o.id)+'</bdi>')+
   '<div class="cartBody billBody"><div role="status" class="billStatus '+o.status+'">'+icon(o.status==='pending'?'clock':o.status==='rejected'?'close':'tick')+'<div><strong>'+label(o)+'</strong><p>'+esc(o.demo?'الطلب ده للتجربة فقط ومش هيوصل للمحل.':msg[o.status])+'</p></div></div>'+
   '<p class="connect">'+esc(notice)+'</p><div class="paper"><p>بنجهّز صورة الفاتورة…</p></div></div>'+
   '<div class="cartBottom billFoot"><a class="pill black" id="saveReceipt" hidden download="MAMA-'+orderNo(o.id)+'.png">'+icon('download')+'حفظ صورة الفاتورة</a>'+
   (history.length>1?'<button data-history>كل طلباتي</button>':'<button data-close>إغلاق</button>')+'</div>',prev)
  const generation=renderId
  image(o).then(blob=>{
   if(generation!==renderId)return
   blobUrl=URL.createObjectURL(blob)
   const img=new Image()
   img.alt=description
   img.src=blobUrl
   $('.paper').replaceChildren(img)
   const a=$('#saveReceipt')
   a.href=blobUrl;a.hidden=false
   if(keep)img.onload=()=>{if(generation===renderId)$('.cartBody').scrollTop=prev}
  }).catch(()=>{
   if(generation===renderId)$('.paper').innerHTML='<p>'+esc(description)+'</p><button data-refresh>إعادة تجهيز الصورة</button>'
  })
 }
 async function refresh(){
  if(busy||demo||document.hidden)return
  busy=true
  try{
   const pending=read(retryName,null)
   if(pending&&!sending){
    try{const o=await api('status',{key:pending.key});received(pending.key,o,pending.ticket)}catch{}
   }
   const current=history.filter(x=>active(x.order)&&!x.order.demo)
   for(const entry of current){
    try{
     const o=await api('status',{key:entry.key})
     notice=''
     if(o.updated>entry.order.updated||o.status!==entry.order.status){
      save(entry.key,o)
      if(cart.open&&viewing===entry.key)receipt(entry.key,true)
      else if(cart.open&&viewing==='history')historyList()
      else if(!cart.open&&o.status!=='done')pop('طلب رقم '+orderNo(o.id)+' · '+orderStates[o.status])
     }
    }catch{notice='الاتصال اتقطع. دي آخر حالة محفوظة، وهنحاول تاني تلقائيًا.'}
   }
   if($('.connect'))$('.connect').textContent=notice
  }finally{busy=false}
 }
 function setClosed(value,reason=''){
  const changed=open===value
  open=!value
  $('#shopGate').hidden=open
  for(const el of $$('body>header,body>main,body>footer'))el.hidden=value
  if(open){
   if(changed)requestAnimationFrame(alignHeader)
   return
  }
  const gate=$('#shopGate')
  if(gate.dataset.reason!==reason){
   gate.dataset.reason=reason
   $('#gateTitle').textContent=reason==='network'?'بنعيد الاتصال بالمحل':reason==='interrupted'?'الاستقبال متوقف مؤقتًا':'المحل مغلق'
   $('#gateMessage').textContent=reason==='network'?'هنتأكد من حالة المحل تلقائيًا لما الاتصال يرجع.':'المنيو هيفتح تلقائيًا أول ما نبدأ نستقبل طلبات.'
  }
  if(!changed)return
  if(header.classList.contains('open'))mobileMenu(false)
  const modal=$('dialog[open]')
  if(modal&&(modal!==cart||['cart','review','retry'].includes(viewing)))closeCurrent(false)
  clearTimeout(toastTimer)
  $('#toast').classList.remove('on')
  $('#toast').replaceChildren()
 }
 let alarm,checkAgain=false
 function menuChanged(snapshot){
  const before=orders.length,former=orders.map(o=>findItem(o.id)?.name)
  const focus=document.activeElement?.id
  applyCatalog(snapshot)
  const removed=former.filter((_,i)=>!findItem(orders[i].id))
  orders=orders.filter(o=>findItem(o.id)).map(restoreOrder)
  updateCount()
  renderMenu(currentGroup)
  $('#friesProducts').innerHTML=fries.map(productCard).join('')||emptyGroup
  if(studio.open||show.open){
   if(editAt>=0||studio.open&&(!burgers.length||mode==='ready'&&!findItem(readyId))||show.open&&!findItem(side.id)){
    closeCurrent(false)
    showCart()
   }else if(studio.open){
    if(!findItem(readyId))readyId=burgers[0].id
    readyPhoto.dataset.item=''
    drawBuild()
   }else drawSide(true)
  }
  const msg=removed.length?'شيلنا من السلة أصناف مبقتش متاحة · '+removed.join('، '):'المنيو اتحدّث. راجع المكونات والأسعار قبل ما تأكد.'
  if(cart.open&&['cart','review'].includes(viewing)){
   showCart()
   const tip=document.createElement('p')
   tip.className='menuNotice';tip.setAttribute('role','status');tip.textContent=msg
   $('.cartTop').after(tip)
   if(['kitchen','placeNo'].includes(focus))document.getElementById(focus)?.focus()
  }else if(before&&!$('dialog[open]'))pop(msg,true)
 }
 // A stale browser timer isn't proof the cashier closed. Always ask the
 // server again, and leave the server's atomic admission check in charge.
 async function shop(force=false){
  if(demo)return
  if(checking){if(force)checkAgain=true;return}
  checking=true
  $('[data-retryshop]').disabled=true
  clearTimeout(alarm)
  let delay=8000
  try{
   const s=await api('shop',{revision:menuVersion})
   if(checkAgain)return
   lastCheck=Date.now()
   if(s.remaining>0){
    if(menuVersion<0){
     if(!s.catalog)throw Error()
     applyCatalog(s.catalog)
     orders=restore()
     updateCount()
     renderMenu(currentGroup)
     $('#friesProducts').innerHTML=fries.map(productCard).join('')||emptyGroup
    }else if(s.catalog&&s.catalog.revision!==menuVersion&&!sending&&!read(retryName,null))menuChanged(s.catalog)
    if(!open)setClosed(false)
    delay=Math.min(delay,Math.max(1500,s.remaining))
   }else{
    setClosed(true,s.interrupted?'interrupted':'')
    delay=s.interrupted?5000:12000
   }
  }catch{
   if(!open||Date.now()-lastCheck>16000)setClosed(true,'network')
   delay=4000
  }finally{
   checking=false
   $('[data-retryshop]').disabled=false
   alarm=setTimeout(()=>{if(!document.hidden)shop()},checkAgain?0:delay)
   checkAgain=false
  }
 }
 cart.addEventListener('input',e=>{
  if(e.target.id==='kitchen')info.note=e.target.value
  if(e.target.id==='placeNo'){
   info.table=e.target.value.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[^0-9]/g,'')
   e.target.value=info.table
  }
  write('mama-choices',info)
 })
 document.addEventListener('click',e=>{
  const el=e.target.closest('button,a')
  if(!el)return
  const d=el.dataset
  if(d.service){
   info.service=d.service;write('mama-choices',info)
   for(const b of $$('.service button'))b.setAttribute('aria-pressed',b===el)
   $('#tableField').hidden=info.service!=='here'
  }
  if('review'in d)reviewCart()
  if('submit'in d)send()
  if('check'in d)send(true)
  if('history'in d){historyList();refresh()}
  if(d.order)receipt(d.order)
  if('refresh'in d)receipt(viewing)
  if('retryshop'in d){shop(true);refresh()}
 })
 addEventListener('storage',e=>{
  if(e.key===keyName){history=read(keyName,[]);updateBadge();if(cart.open&&history.some(x=>x.key===viewing))receipt(viewing,true)}
  if(e.key==='mama-shift-notice')shop(true)
  if(e.key==='mama-order-1'&&!sending&&menuVersion>=0){orders=restore();$('#count').textContent=orders.reduce((s,i)=>s+i.qty,0);if(cart.open&&['cart','review'].includes(viewing))showCart()}
 })
 updateBadge()
 if(!demo){
  shop();refresh()
  addEventListener('pageshow',e=>{if(e.persisted){shop();refresh()}})
  setInterval(()=>{if(!document.hidden&&(history.some(x=>active(x.order)&&!x.order.demo)||read(retryName,null)))refresh()},6500)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){shop();refresh()}})
  addEventListener('online',()=>{shop();refresh()})
 }else setClosed(false)
 return {cart:showCart}
})()
