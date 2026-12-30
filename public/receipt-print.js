'use strict'
const ReceiptPrint=(()=>{
 const {esc,time,stamp,lineDetails}=TicketUI
 const eligible=o=>['approved','ready','done'].includes(o.status)
 const printer='<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1"/></svg>'
 const controls=o=>eligible(o)?
  '<div class="printActions" role="group" aria-label="طباعة طلب '+orderNo(o.id)+'">'+
  '<button type="button" data-print="both">'+printer+'طباعة النسختين</button>'+
  '<button type="button" data-print="guest">العميل</button>'+
  '<button type="button" data-print="kitchen">الشيف</button></div>':''
 // Use exactly the customer PNG artwork. Give the printer safe page
 // boundaries between whole products without shrinking long orders.
 async function guest(o){
  const {canvas,cuts}=await TicketUI.renderReceipt(o)
  const page=document.createElement('article')
  page.className='slip guest'
  page.setAttribute('aria-label','نسخة العميل · طلب '+orderNo(o.id))
  let top=0
  for(const bottom of cuts){
   const part=document.createElement('canvas')
   part.width=canvas.width
   part.height=bottom-top
   part.getContext('2d').drawImage(canvas,0,top,part.width,part.height,0,0,part.width,part.height)
   page.append(part)
   top=bottom
  }
  return page
 }
 function kitchen(o){
  const no=orderNo(o.id)
  const items=o.lines.map(l=>{
   const parts=lineDetails(l).map(s=>{
    // For a custom build the kitchen needs the layers, not the pricing rule.
    if(s.startsWith('بحساب ')){
     return s.includes(' + 100 جم بطاطس')?'<p>معاه 100 جم بطاطس</p>':''
    }
    return '<p'+(/^(من غير |إضافات · )/.test(s)?' class="modification"':'')+'>'+esc(s)+'</p>'
   }).join('')
   return '<section class="printItem"><div><bdi>'+l.qty+' ×</bdi><strong>'+esc(l.name)+'</strong></div>'+parts+'</section>'
  }).join('')
  const note=o.note?'<aside><strong>ملاحظات للمطبخ</strong><p>'+esc(o.note)+'</p></aside>':''
  const logo=document.querySelector('.identity svg').outerHTML
  return '<article class="slip chef" dir="rtl">'+
   '<div class="printHead">'+logo+'<h2>نسخة الشيف</h2>'+
   '<bdi class="printNumber">#'+no+'</bdi><b>'+esc(serviceText(o))+'</b>'+
   '<div class="printWhen"><span>'+stamp(o.created)+'</span><span>'+time(o.created)+'</span></div></div>'+
   note+items+'<div class="printEnd"><strong>عدد القطع · '+o.count+'</strong></div></article>'
 }
 let printing=false
 async function run(o,copy){
  if(printing||!eligible(o)||!['both','kitchen','guest'].includes(copy))return
  printing=true
  const host=document.createElement('div')
  host.id='orderPrint'
  const clear=()=>{host.remove();printing=false;window.removeEventListener('afterprint',clear)}
  try{
   if(copy!=='guest')host.innerHTML=kitchen(o)
   if(copy!=='kitchen')host.prepend(await guest(o))
   document.body.append(host)
   await document.fonts.ready
   window.addEventListener('afterprint',clear)
   window.print()
  }catch{
   clear()
   document.getElementById('problem').textContent='تعذّر فتح الطباعة. اتأكد من إعدادات الطابعة وجرّب تاني.'
  }
 }
 return {controls,run}
})()
