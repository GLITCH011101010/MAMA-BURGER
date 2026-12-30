'use strict'
const $=s=>document.querySelector(s)
const $$=s=>Array.from(document.querySelectorAll(s))
const icon=id=>`<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`
const picture=(id,lazy=false)=>`<img src="${imgSrc(id)}" alt="" decoding="async" ${lazy?'loading="lazy"':''}>`
const closeBtn=`<button class="round" data-close aria-label="إغلاق">${icon('close')}</button>`
const systemMotion=matchMedia('(prefers-reduced-motion:reduce)')
const reduced={get matches(){
 const preference=document.documentElement.dataset.motion
 return preference==='off'||(preference!=='on'&&systemMotion.matches)
}}
const delicious=(arr)=>arr.map(id=>ingredients[id]).join('، ')
function decorate(){
 const path=Array.from({length:44},(_,i)=>{
   const a=i*Math.PI/22,r=i%2?72:79
   return [80+r*Math.cos(a),80+r*Math.sin(a)]
 })
 $('.scallop').setAttribute('d','M'+path.map(p=>p.join(' ')).join('L')+'Z')
 const dots=[[21,4,50],[4,33,-62],[1,55,70],[14,67,37],[6,63,-28],[13,30,30],[74,8,48],[78,17,-43],[97,35,54],[93,46,-34],[97,66,74],[85,88,-43],[26,91,15],[75,93,70],[9,40,-9],[86,32,-17],[62,2,-32]]
 $('.dust').innerHTML=dots.map(([x,y,r],i)=>`<i style="left:${x}%;top:${y}%;rotate:${r}deg;scale:${.65+i%4*.21};animation-delay:-${i*.32}s"></i>`).join('')
 const band=`<span>NO BURGER, NO LIFE ${icon('bunicon')} <i>MAMA IS EVERYTHING</i> ${icon('layer')}</span>`
 $('.tape div').innerHTML=band.repeat(8)
 const food=$('.food')
 // Coalesce pointer events on high-refresh displays. Never invalidate the rest of the page.
 let move=0,x=0,y=0
 function drift(){
   move=0
   if(reduced.matches)return
   const b=food.getBoundingClientRect()
   if(!b.width||!b.height)return
   food.style.setProperty('--px',((x-b.left)/b.width-.5)*22+'px')
   food.style.setProperty('--py',((y-b.top)/b.height-.5)*19+'px')
 }
 food.onpointermove=e=>{
   if(e.pointerType==='touch'||reduced.matches)return
   x=e.clientX;y=e.clientY
   if(!move)move=requestAnimationFrame(drift)
 }
 food.onpointerleave=food.onpointercancel=()=>{
   cancelAnimationFrame(move);move=0
   food.style.removeProperty('--px');food.style.removeProperty('--py')
 }
 if('IntersectionObserver' in window){
   const observer=new IntersectionObserver(entries=>{
     for(const entry of entries)entry.target.classList.toggle('paused',!entry.isIntersecting)
   },{rootMargin:'64px'})
   observer.observe(food)
   observer.observe($('.tape'))
 }
}
decorate()
const header=$('header'),root=document.documentElement
const themeToggle=$('#themeToggle')
function applyTheme(dark){
 root.dataset.theme=dark?'dark':'light'
 themeToggle.setAttribute('aria-pressed',String(dark))
 themeToggle.title=dark?'تفعيل الوضع النهاري':'تفعيل الوضع الليلي'
 $('meta[name="theme-color"]').content=dark?'#171511':'#ffb719'
}
applyTheme(root.dataset.theme==='dark')
themeToggle.addEventListener('click',()=>{
 applyTheme(root.dataset.theme!=='dark')
 try{localStorage.setItem('mama-theme',root.dataset.theme)}catch{}
})
addEventListener('storage',e=>{if(e.key==='mama-theme')applyTheme(e.newValue==='dark')})

// The logo follows the scroll position independently of the cart.
const logoSlot=$('.brandDock'),mark=$('.heroMark'),bagSlot=$('.bagDock'),tools=$('.utilities')
const brand=$('.brand'),bagButton=$('.bagBtn'),pitch=$('.pitch'),intro=$('.intro'),hero=$('.hero')
const mainNav=$$('nav a'),burgerSection=$('#menu'),friesSection=$('#fries')
let geometry,lastSection,lastProgress=-1,wasSolid
let headerFrame=0,previousTime=0,lead=0,goal=0,limit=0,headingEdge=0,pitchOffset=0
const ease=v=>{const x=Math.min(1,Math.max(0,v));return x*x*(3-2*x)}
// Round off the two ends of an otherwise linear scale, keeping a steady
// speed in the middle instead of shrinking twice as fast there.
function softScale(k){
 const edge=.16
 if(k<edge)return k*k/(2*edge*(1-edge))
 if(k>1-edge)return 1-(1-k)*(1-k)/(2*edge*(1-edge))
 return (k-edge/2)/(1-edge)
}
// Launch on a threshold, then let the compositor finish the trip even
// when scrolling stops. Reverse the same timeline if the user turns back.
const jet=bagButton.querySelector('.jet'),navRow=$('#nav')
let docked,flights=[],flightLayout=''
function flyCart(y,reset=false){
 const atRight=geometry.still||y>=(docked?3:12)
 if(!reset&&atRight===docked)return
 docked=atRight
 bagButton.classList.toggle('returnFlight',!atRight)
 for(const a of flights){
  const end=a.effect.getTiming().duration
  if(reset||(atRight?a.currentTime>=end:a.currentTime<=0)){
   a.pause()
   a.currentTime=atRight?end:0
  }else{
   a.playbackRate=atRight?1:-1
   a.play()
  }
 }
}
function measureFlight(bag,h,gap){
 // Only read the stationary slots. Animations on children don't affect them.
 const left=tools.offsetLeft
 const dx=left-bag.left,shift=bag.width+gap
 const navShift=navRow.offsetWidth?Math.max(0,left+tools.offsetWidth+shift+gap-navRow.offsetLeft):0
 const key=[dx,shift,navShift,h,bag.height,geometry.still].join()
 if(key===flightLayout)return
 flightLayout=key
 flights.forEach(a=>a.cancel())
 flights=[]
 if(!geometry.still&&bagButton.animate){
  const duration=Math.min(630,430+Math.abs(dx)*.17)
  const arc=(Math.max(tools.offsetHeight,innerWidth>900?navRow.offsetHeight:0)+bag.height)/2+9
  const bagFrames=[],toolsFrames=[],navFrames=[],flameFrames=[]
  const move=(x,y=0)=>x+'px '+y+'px'
  for(let i=0;i<=40;i++){
   const p=i/40,along=ease((p-.16)/.68)
   const dive=ease(p/.18)*ease((1-p)/.18)
   const angle=10*Math.sin(p*2*Math.PI)*dive
   const power=ease((p-.16)/.14)*ease((.84-p)/.18)
   bagFrames.push({translate:move(dx*(1-along),dive*(arc+9*Math.sin(Math.PI*p))),rotate:angle+'deg'})
   toolsFrames.push({translate:move(shift*(1-ease((p-.2)/.44)))})
   navFrames.push({translate:move(navShift*(1-ease((p-.28)/.46)))})
   flameFrames.push({opacity:power,scale:(.2+power*(.73+.12*Math.sin(i*1.6)))+' 1'})
  }
  for(const [el,frames] of [[bagButton,bagFrames],[tools,toolsFrames],[jet,flameFrames],[navRow,navFrames]]){
   if(el!==navRow||navShift)flights.push(el.animate(frames,{duration,fill:'both'}))
  }
 }
 flyCart(scrollY,true)
}
function alignHeader(){
 const logo=logoSlot.getBoundingClientRect(),target=mark.getBoundingClientRect()
 const bag=bagSlot.getBoundingClientRect()
 if(!target.width||!logo.width)return
 const gap=parseFloat(getComputedStyle($('.headrow')).columnGap)||0
 const rtl=getComputedStyle(header).direction==='rtl'
 const edge=rtl?'right':'left'
 const y=scrollY,h=header.clientHeight,bottom=target.bottom+y
 const span=Math.max(1,Math.floor(bottom-h-8)),travel=bottom-logo.bottom
 // Complete the resize before entering the row of controls. The bottom of
 // the logo always stays at or above the reserved space above the heading.
 const resizeEnd=Math.max(.1,Math.min(1,(bottom-h-logo.height-5)/Math.max(1,travel)))
 const menuAt=burgerSection.getBoundingClientRect().top+y-h-130
 const friesAt=friesSection.getBoundingClientRect().top+y-h-130
 const previous=geometry
 geometry={
   scale:logo.width/target.width,x:target[edge]-logo[edge],
   travel,span,resizeEnd,
   clearance:Math.max(0,parseFloat(getComputedStyle(mark).marginBottom)-6),
   roomBelow:Math.max(0,Math.min(72,hero.getBoundingClientRect().bottom-intro.getBoundingClientRect().bottom-8)),
   menuAt,friesAt,
   bottomAt:root.scrollHeight-innerHeight-40,still:reduced.matches
 }
 measureFlight(bag,h,gap)
 if(geometry.still&&!mark.firstElementChild)mark.append(brand.querySelector('svg').cloneNode(true))
 if(!geometry.still&&mark.firstElementChild)mark.replaceChildren()
 const changed=!previous||previous.still!==geometry.still||
   Math.abs(previous.travel-travel)>1||Math.abs(previous.scale-geometry.scale)>.001||
   Math.abs(previous.x-geometry.x)>1
 if(changed){
   brand.style.width=target.width+'px'
   lastProgress=-1
 }
 navState(changed)
}
function paintHeader(t){
 // The headline shares the last few pixels of travel on a coarse wheel
 // step. Only use the existing hero padding, never move the page itself.
 const offset=Math.max(0,headingEdge-t*geometry.travel)
 if(offset!==pitchOffset){
   pitch.style.transform=offset?'translate3d(0,'+offset+'px,0)':''
   pitchOffset=offset
 }
 if(t===lastProgress)return
 const g=geometry,k=Math.min(1,t/g.resizeEnd)
 const scale=1+(g.scale-1)*softScale(k)
 brand.style.transform='translate3d('+g.x*(1-ease(k))+'px,'+g.travel*(1-t)+'px,0) scale('+scale+')'
 lastProgress=t
}
function advanceHeader(now){
 headerFrame=0
 const g=geometry
 // Integrate two damped stages using elapsed time, including on 90/120 Hz
 // displays. Remove residual speed immediately on reversal.
 const dt=previousTime?Math.min(64,Math.max(0,now-previousTime)):1000/60
 previousTime=now
 const delta=goal-lastProgress
 if((lead-lastProgress)*delta<0)lead=lastProgress
 const speed=Math.min(1,Math.abs(delta)*g.travel/88)
 const step=dt/(26-10*speed),decay=Math.exp(-step)
 let next=goal+(-delta+(lead-goal)*step)*decay
 lead=goal+(lead-goal)*decay
 // Keep the moving bottom edge above the heading even on a single large
 // scroll event. No per-frame measurement of transformed elements.
 next=Math.max(limit,delta<0?Math.max(goal,next):Math.min(goal,next))
 if((lead-next)*(goal-next)<0)lead=next
 if(Math.abs(goal-next)<.000055){
   previousTime=0
   lead=goal
   paintHeader(goal)
   return
 }
 paintHeader(next)
 headerFrame=requestAnimationFrame(advanceHeader)
}
function navState(immediate=false){
 const g=geometry
 if(!g)return
 const y=Math.max(0,scrollY),solid=y>0
 flyCart(y)
 if(solid!==wasSolid){
   header.classList.toggle('solid',solid)
   wasSolid=solid
 }
 const link=y>=g.bottomAt?'#contact':y>g.friesAt?'#fries':y>g.menuAt?'#menu':'#home'
 if(lastSection!==link){
   for(const a of mainNav){
     a.classList.toggle('current',a.hash===link)
     if(a.hash===link)a.setAttribute('aria-current','location')
     else a.removeAttribute('aria-current')
   }
   lastSection=link
 }
 const progress=Math.min(1,y/g.span)
 // Ease into the dock. The initial slope leaves some space to absorb
 // coarsely stepped wheel events before the safety limit is reached.
 goal=g.still?1:progress<.8?progress/.9:1-(1-progress)**2/.36
 headingEdge=g.still?0:Math.min(g.travel,y-g.clearance)
 const free=g.roomBelow*(1-ease((progress-.72)/.28))
 limit=Math.max(0,Math.min(goal,(headingEdge-free)/Math.max(1,g.travel)))
 if(immediate===true||g.still||goal===lastProgress||limit===1){
   if(headerFrame)cancelAnimationFrame(headerFrame)
   headerFrame=previousTime=0
   lead=goal
   paintHeader(goal)
 }else if(!headerFrame){
   headerFrame=requestAnimationFrame(advanceHeader)
 }
}
systemMotion.addEventListener('change',alignHeader)
new MutationObserver(alignHeader).observe(root,{attributes:true,attributeFilter:['data-motion','dir']})
alignHeader()
const headerObserver=new ResizeObserver(alignHeader)
for(const el of [document.body,header,mark,intro,bagSlot,tools,burgerSection,friesSection])headerObserver.observe(el)
addEventListener('resize',alignHeader)
addEventListener('pageshow',alignHeader)
document.fonts?.ready.then(alignHeader)
addEventListener('scroll',navState,{passive:true})
function mobileMenu(on){
 header.classList.toggle('open',on)
 $('.mobileMenu').setAttribute('aria-expanded',on)
 $('.mobileMenu').innerHTML=icon(on?'close':'bars')
}
const groups={all:'الكل',beef:'لحمة',chicken:'فراخ وميكس'}
const safeText=TicketUI.esc
const burgerCopy=b=>safeText([b.desc||delicious(b.protein),delicious(b.filling)].filter(Boolean).join('، '))
const emptyGroup='<p class="emptyMenu">مفيش أصناف متاحة في القسم ده حاليًا.</p>'
let currentGroup='all'
$('.filters').innerHTML=Object.entries(groups).map(([k,t])=>`<button data-filter="${k}">${t}</button>`).join('')
function renderMenu(filter){
 currentGroup=filter
 $$('.filters button').forEach(button=>button.setAttribute('aria-pressed',button.dataset.filter===filter))
 $('#products').innerHTML=burgers.filter(i=>filter==='all'||i.group===filter).map(productCard).join('')||emptyGroup
}
function productCard(item,index){
   const {id,type,price}=item
   const name=safeText(item.name),en=safeText(item.en),desc=safeText(item.desc)
   const burger=type==='burger'
   const action=burger?'data-build="'+id+'"':'data-fries="'+id+'"'
   return `<article class="product" style="animation-delay:${Math.min(index,5)*.035}s">
   <button class="productImage ${type}" ${action} aria-label="اعرض ${name}">${picture(id,true)}</button>
   <h3>${name}</h3>
   ${burger?`<span dir="ltr" class="eng">${en}</span><p>${burgerCopy(item)}${item.withFries?'<small>معاه 100 جم بطاطس</small>':''}</p>`:`<p>${desc}</p>`}
   <div class="productFoot">${money(price)}
   <button class="inline" ${action}>${icon(burger?'bunicon':'chips')} ${burger?'زي المنيو':'اختارها'}</button>
   <button class="round" data-add="${id}" aria-label="أضف ${name} للسلة">${icon('plus')}</button></div>
   </article>`
}
renderMenu('all')
$('#friesProducts').innerHTML=fries.map(productCard).join('')||emptyGroup
function blankOrder(id){return {id,qty:1,layers:findItem(id).type==='burger'?fullLayers(findItem(id)):[],addons:[]}}
function blankWithQty(o){return {...blankOrder(o.id),qty:o.qty}}
function restoreOrder(o){
 const item=findItem(o.id)
 if(item.type!=='burger')return blankWithQty(o)
 if(o.id==='custom')return o
 // Edited sandwiches are custom orders. A ready recipe follows the latest menu.
 return {...o,layers:fullLayers(item)}
}
function restore(){
 try{
  const saved=JSON.parse(localStorage.getItem('mama-order-1')||'[]')
  return saved.filter(o=>findItem(o.id)&&Number.isSafeInteger(o.qty)&&o.qty>0&&Array.isArray(o.layers)&&o.layers.every(l=>Object.hasOwn(ingredients,l))&&Array.isArray(o.addons)&&o.addons.every(a=>extras.some(x=>x.id===a))).map(restoreOrder)
 }catch{return []}
}
let orders=restore(),editAt=-1,toastTimer
function updateCount(){
 try{localStorage.setItem('mama-order-1',JSON.stringify(orders))}catch{}
 $('#count').textContent=orders.reduce((t,i)=>t+i.qty,0)
}
updateCount()
function pop(text,link=false){
 const box=$('#toast')
 clearTimeout(toastTimer)
 box.innerHTML=icon('tick')+'<span>'+safeText(text)+'</span>'+(link?'<button data-cart>عرض السلة</button>':'')
 box.classList.add('on')
 toastTimer=setTimeout(()=>{box.classList.remove('on');box.replaceChildren()},3800)
}
function showDialog(dialog){
 $('#toast').classList.remove('on')
 $('#toast').replaceChildren()
 const current=$('dialog[open]')
 if(current&&current!==dialog)current.close()
 if(!dialog.open)dialog.showModal()
}
function closeCurrent(resume=true){
 const modal=$('dialog[open]')
 if(modal)modal.close()
 const editing=editAt>=0
 editAt=-1
 if(resume&&editing)openCart()
}
function add(o){
 const editing=editAt>=0
 if(editing)orders[editAt]=o
 else{
  const key=x=>JSON.stringify([x.id,x.layers,x.addons])
  const same=orders.find(x=>key(x)===key(o))
  if(same&&same.qty+o.qty<=99)same.qty+=o.qty
  else orders.push(o)
 }
 updateCount()
 closeCurrent(false)
 if(editing)openCart()
 else pop('ضفنا '+findItem(o.id).name+' للسلة',true)
}
const qtyControl=(qty,target)=>`<div class="qty" dir="ltr"><button data-qty="${target}" data-d="-1" aria-label="قلّل الكمية" ${qty===1?'disabled':''}>${icon('minus')}</button><b>${qty}</b><button data-qty="${target}" data-d="1" aria-label="زوّد الكمية" ${qty>=99?'disabled':''}>${icon('plus')}</button></div>`
const cart=$('#cart')
function openCart(){Checkout.cart()}
const show=$('#show')
let side,sideStart
function openFries(id,orig){
 side=orig?blankWithQty(orig):blankOrder(id)
 drawSide(true)
 showDialog(show)
}
function drawSide(transition){
 let item=findItem(side.id)
 show.style.setProperty('--fbg',item.color)
 show.style.setProperty('--fg',item.ink)
 if(transition){
 show.innerHTML=`<div class="friesWrap noise">
 <div class="showTop line"><strong>فرايز ماما</strong>${closeBtn}</div>
 <div class="showStage">
 <b class="bigWords" dir="ltr">${safeText(item.en||'FRIES')}</b>
 <img class="ff1" src="assets/fry.webp" alt=""><img class="ff2" src="assets/fry2.webp" alt="">
 <div class="tray">${picture(side.id)}</div></div>
 <div class="sideInfo"><h2>${safeText(item.name)}</h2><p>${safeText(item.desc)}</p></div>
 <div class="sideDock"></div></div>`
 }

 $('.sideDock').innerHTML=`<div class="variants" aria-label="اختار نوع الفرايز">${fries.map(f=>`<button data-switch="${f.id}" aria-pressed="${side.id===f.id}">${picture(f.id)}<span>${safeText(f.name.replace('فرايز ',''))}<small>${money(f.price)}</small></span></button>`).join('')}</div>
 <div class="sideAction">${qtyControl(side.qty,'side')}<button class="pill black" data-sideok>${icon('bag')} ${editAt>=0?'حفظ التعديل':'أضف للسلة'} · ${money(priceOf(side)*side.qty)}</button></div>`
 const selected=$('.variants [aria-pressed=true]')
 if(selected)selected.scrollIntoView({block:'nearest',inline:'nearest'})
}
function changeSide(i){
 side.id=fries[(i+fries.length)%fries.length].id
 drawSide(true)
}
function shiftSide(d){changeSide(fries.findIndex(f=>f.id===side.id)+(root.dir==='ltr'?-d:d))}
show.addEventListener('pointerdown',e=>sideStart=e.target.closest('.showStage')?[e.clientX,e.clientY]:null)
show.addEventListener('pointerup',e=>{
 if(!sideStart)return
 const dx=e.clientX-sideStart[0]
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(e.clientY-sideStart[1]))shiftSide(Math.sign(dx))
 sideStart=null
})
addEventListener('keydown',e=>{
 if(e.key==='Escape')mobileMenu(false)
 if(show.open&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();shiftSide(e.key==='ArrowRight'?-1:1)}
})
$$('dialog').forEach(d=>d.addEventListener('cancel',e=>{e.preventDefault();closeCurrent()}))
document.addEventListener('click',e=>{
 const el=e.target.closest('button,a')
 if(el?.classList.contains('mobileMenu'))return mobileMenu(!header.classList.contains('open'))
 if(header.classList.contains('open'))mobileMenu(false)
 if(e.target===cart&&e.clientX>cart.getBoundingClientRect().right)return closeCurrent()
 if(!el)return
 const d=el.dataset
 if('filter'in d)renderMenu(d.filter)
 if('cart'in d)openCart()
 if('close'in d)closeCurrent()
 if('build'in d)openBuilder(d.build)
 if('fries'in d)openFries(d.fries)
 if('add'in d&&items.some(item=>item.id===d.add))add(blankOrder(d.add))
 if('remove'in d){orders.splice(+d.remove,1);updateCount();openCart()}
 if('edit'in d){
  editAt=+d.edit
  const o=orders[editAt]
  if(findItem(o.id).type==='burger')openBuilder(o.id,o)
  else openFries(o.id,o)
 }
 if('qty'in d){
   const o=d.qty==='side'?side:d.qty==='builder'?draft:orders[+d.qty]
   o.qty=Math.min(99,Math.max(1,o.qty+Number(d.d)))
   if(o===side)drawSide(false)
   else if(o===draft)buildFooter()
   else{updateCount();openCart()}
 }
 if('switch'in d&&d.switch!==side.id)changeSide(fries.findIndex(f=>f.id===d.switch))
 if('sideok'in d)add(side)
})
