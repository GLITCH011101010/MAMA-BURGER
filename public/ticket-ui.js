'use strict'
const TicketUI=(()=>{
 const english=document.documentElement.lang==='en'
 const locale=english?'en-GB':'ar-EG-u-nu-latn'
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 const fmt=(num)=>num==null?(english?'Price pending':'بانتظار التسعير'):num.toLocaleString('en-US')+(english?' EGP':' ج.م')
 let dayFormat,timeFormat
 const stamp=ts=>(dayFormat??=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'})).format(ts)
 const time=ts=>(timeFormat??=new Intl.DateTimeFormat(locale,{hour:'numeric',minute:'2-digit',timeZone:'Africa/Cairo'})).format(ts)
 // Every surface reads the saved recipe, even if the menu has since changed.
 function lineDetails(line){
  const details=line.details||[]
  if(!line.recipe||details.some(s=>s.startsWith('من تحت لفوق · ')))return details
  // The stored recipe includes any extras. List them once, as extras.
  const extras=details.find(s=>s.startsWith('إضافات · '))?.slice('إضافات · '.length)
  const suffix=extras?'، '+extras:''
  const base=suffix&&line.recipe.endsWith(suffix)?line.recipe.slice(0,-suffix.length):line.recipe
  return ['المكونات · '+base,...details]
 }
 async function request(path,data){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),path==='admin/product'?25000:12000)
  try{
   const r=await fetch('/api/mama?route='+encodeURIComponent(path),{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal})
   const result=await r.json().catch(()=>null)
   if(!r.ok||!result)throw Object.assign(Error(result?.error||'تعذّر الاتصال بالمحل. حاول تاني.'),{status:r.ok?502:r.status})
   return result
  }catch(e){
   if(e.status)throw e
   throw Error('تعذّر الاتصال بالمحل. حاول تاني.')
  }finally{clearTimeout(timer)}
 }
 async function api(path,data={}){
  try{return await request(path,data)}
  catch(err){
   // Never blindly replay order creation, product edits, or shift changes.
   if(!['admin/list','shop','status','admin/menu','admin/change'].includes(path)
     ||(err.status&&err.status<500)||navigator.onLine===false)throw err
   await new Promise(resolve=>setTimeout(resolve,650))
   return request(path,data)
  }
 }
 let mark
 async function logo(){
  if(mark)return mark
  const svg=document.querySelector('.brand svg').cloneNode(true)
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
  svg.setAttribute('width','858')
  svg.setAttribute('height','294')
  svg.setAttribute('color','#161511')
  for(const id of ['word','logo'])svg.prepend(document.getElementById(id).cloneNode(true))
  const im=new Image()
  im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await im.decode()
  mark=im
  return im
 }
 // Code 39, numeric order ID with start and stop markers.
 function barcode(ctx,number,center,y){
  const bars=['nnnwwnwnn','wnnwnnnnw','nnwwnnnnw','wnwwnnnnn','nnnwwnnnw','wnnwwnnnn','nnwwwnnnn','nnnwnnwnw','wnnwnnwnn','nnwwnnwnn']
  const seq=['nwnnwnwnn',...Array.from(number,d=>bars[Number(d)]),'nwnnwnwnn']
  const unit=Math.min(2,244/(seq.length*16-1))
  let x=center-(seq.length*16-1)*unit/2
  ctx.fillStyle='#171510'
  for(const char of seq){
   for(let n=0;n<char.length;n++){
    const w=unit*(char[n]==='w'?3:1)
    if(n%2===0)ctx.fillRect(x,y,w,29)
    x+=w
   }
   x+=unit
  }
 }
 async function renderReceipt(o){
  const [brand]=await Promise.all([logo(),document.fonts.load('700 16px Alex','ماما برجر'),document.fonts.load('800 22px Alex','123'),document.fonts.load('400 14px Alex','الطلب'),document.fonts.load('48px Tall','0123')])
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  const ink='#191814',soft='#554f44',gold='#ffbe23',width=380
  const ops=[],cuts=[]
  const localize=english&&window.mamaReceiptText||String
  function font(size,weight=500,family='Alex'){return weight+' '+size+'px '+family+', Tahoma, sans-serif'}
  function text(s,x,y,size,align='right',weight=500,color=ink,max=332,family='Alex',direction='rtl',verbatim=false){
   if(english){
    if(!verbatim)s=localize(s)
    direction='ltr'
    x=width-x
    align=align==='left'?'right':align==='right'?'left':align
   }
   ops.push(()=>{
    ctx.direction=direction
    ctx.textAlign=align
    ctx.textBaseline='middle'
    ctx.fillStyle=color
    ctx.font=font(size,weight,family)
    ctx.fillText(String(s),x,y,max)
   })
  }
  function box(x,y,w,h,color,r=0){
   ops.push(()=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()})
  }
  function dashed(y){
   ops.push(()=>{ctx.save();ctx.setLineDash([4,4]);ctx.strokeStyle='#938e83';ctx.beginPath();ctx.moveTo(22,y);ctx.lineTo(358,y);ctx.stroke();ctx.restore()})
  }
  function wrap(s,startY,limit=332,size=13,weight=450,color=soft,x=357,verbatim=false){
   if(!verbatim)s=localize(s)
   ctx.font=font(size,weight)
   let line='',y=startY
   function flush(){if(line){text(line,x,y,size,'right',weight,color,limit,'Alex','rtl',true);y+=size+8;line=''}}
   for(const word of s.split(/\s+/)){
    const joined=line?line+' '+word:word
    if(ctx.measureText(joined).width>limit)flush()
    if(ctx.measureText(word).width>limit){
     for(const char of word){
      if(ctx.measureText(line+char).width>limit)flush()
      line+=char
     }
    }else line+= (line?' ':'')+word
   }
   flush()
   return y
  }
  const no=orderNo(o.id),status=o.demo?'تجربة فقط · لم يُرسل الطلب':orderStates[o.status]
  const colors={pending:'#ffca47',approved:'#d6efdc',ready:'#c1efd0',done:'#eae7e0',rejected:'#ffdad3'}
  ops.push(()=>ctx.drawImage(brand,108,22,164,56))
  text('بورسعيد  ·  طرح البحر  ·  مول الجراج',190,96,13,'center',550,soft)
  dashed(116)
  text('رقم الطلب',357,142,15,'right',700)
  text('#'+no,357,183,50,'right',400,ink,151,'Tall','ltr')
  box(english?194:22,136,164,31,colors[o.status],6)
  text(status,104,152,13,'center',750,ink,151)
  text(serviceText(o),104,189,14,'center',650,ink,168)
  text(stamp(o.created),357,227,13,'right',520,soft,220)
  text(time(o.created),23,227,13,'left',600,soft,106)
  box(22,246,336,1.6,ink)
  text('الصنف',357,266,13,'right',700)
  text('العدد',157,266,12,'center',700)
  text('السعر',105,266,12,'center',700)
  text('المجموع',23,266,12,'left',700)
  dashed(285)
  let y=307
  for(const line of o.lines){
   text(line.name,357,y,15,'right',750,ink,174)
   text(line.qty,157,y,15,'center',650,ink,35)
   text(line.unit??'—',105,y,14,'center',550,ink,46)
   text(line.unit==null?'—':line.unit*line.qty,23,y,15,'left',750,ink,53)
   y+=24
   for(const detail of lineDetails(line))y=wrap(detail,y)
   if(line.unit===null)y=wrap('سعر الوحدة عند الكاشير',y)
   else if(line.manual)y=wrap('سعر الوحدة بمعرفة الكاشير',y)
   dashed(y-2)
   cuts.push(y+3)
   y+=21
  }
  if(o.note){
   text('ملاحظات الطلب',357,y,14,'right',750)
   y=wrap(o.note,y+23,332,13,450,soft,357,true)
   dashed(y)
   cuts.push(y+3)
   y+=20
  }
  y+=4
  box(20,y-15,340,51,'#fff0c6',7)
  box(english?25:351,y-8,4,37,gold,2)
  text('الإجمالي',341,y+10,18,'right',800)
  text(fmt(o.total),32,y+10,20,'left',850,ink,203)
  y+=59
  text(o.demo?'نسخة تجريبية · غير صالحة للاستلام':o.status==='rejected'?'لم يتم قبول الطلب':'الدفع عند الكاشير · ليست إيصال دفع',190,y,13,'center',600,soft)
  if(o.reason)y=wrap((english?'Reason · ':'سبب الرفض · ')+o.reason,y+24,332,13,450,soft,357,true)
  y+=22
  dashed(y)
  ops.push(()=>barcode(ctx,no,190,y+18))
  text('MAMA  •  '+no,190,y+61,12,'center',700,ink,330,'monospace','ltr')
  text('بالهنا والشفا!',190,y+86,15,'center',800)
  text('01200930825',190,y+109,13,'center',550,soft)
  const height=Math.ceil(y+137)
  const scale=Math.min(3,Math.floor(15000/height))
  if(scale<1)throw Error('الفاتورة طويلة جدًا')
  c.width=width*scale;c.height=height*scale;ctx.scale(scale,scale)
  ctx.fillStyle='#fffefa'
  ctx.beginPath()
  for(let x=0;x<=width;x+=10){ctx.lineTo(x,5);ctx.lineTo(x+5,0)}
  for(let x=width;x>=0;x-=10){ctx.lineTo(x,height-5);ctx.lineTo(x-5,height)}
  ctx.closePath();ctx.fill()
  ops.forEach(draw=>draw())
  cuts.push(height)
  return {canvas:c,cuts:cuts.map(v=>v*scale)}
 }
 async function image(o){
  const {canvas}=await renderReceipt(o)
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG')),'image/png'))
 }
 return {esc,fmt,stamp,time,api,image,renderReceipt,lineDetails}
})()
