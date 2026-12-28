'use strict'
const studio=$('#studio'),scene=$('#scene'),stack=$('#stack')
const readyPhoto=new Image()
readyPhoto.id='readyPhoto'
readyPhoto.decoding='async'
readyPhoto.hidden=true
scene.append(readyPhoto)
const sections=[
 ['لحمة وفراخ',['beef','chicken']],
 ['الحشوة',['lettuce','onion','pickle','mozz','jalapeno','cheetos','mushrooms','brisket','turkey']],
 ['الصوصات',['cheese','mama','ranch','bbq','chili']],
 ['إضافات',extras.map(x=>x.id)]
]
const labels={beef:'سماش 100 جم',chicken:'تشيكن 100 جم'}
const priceExtra=k=>extras.find(x=>x.id===k)?.price
const canRepeat=k=>isProtein(k)||priceExtra(k)!=null
let draft=null,mode,category,expanded,readyId,customSeq=[],review
const currentLayers=()=>mode==='ready'?fullLayers(findItem(readyId)):[...customSeq,...(review?['top']:[])]
const orderFromStack=()=>mode==='ready'?{...blankOrder(readyId),qty:draft.qty}:{id:'custom',qty:draft.qty,layers:[...customSeq,'top'],addons:[]}
const countOf=id=>customSeq.filter(k=>k===id).length
function openBuilder(id,initial){
 if(!burgers.length)return pop('البرجر مش متاح دلوقتي')
 const item=findItem(id)
 draft={qty:initial?.qty||1}
 category=0;expanded=false;review=false
 readyId=item&&id!=='custom'?id:burgers[0].id
 const modified=initial&&(id==='custom'||initial.addons.length||initial.layers.join()!==fullLayers(item).join())
 mode=!item||modified?'free':'ready'
 customSeq=modified?[...initial.layers.filter(k=>k!=='top'),...initial.addons]:[]
 stack.replaceChildren()
 painted=[]
 showDialog(studio)
 drawBuild(true)
}
function toolsBar(){
 const canExpand=currentLayers().length>1
 if(!canExpand)expanded=false
 $('#viewTools').innerHTML=`<button class="inline" data-expand aria-pressed="${expanded}" ${canExpand?'':'disabled'}>${icon('layer')} ${expanded?'لمّ الطبقات':'فكّ الطبقات'}</button>`
}
function stageNote(){
 if(mode==='ready')return findItem(readyId).name+' · '+priceText(findItem(readyId).price)
 if(!customSeq.length)return 'ابدأ بعيش البرجر'
 if(review)return 'برجرك جاهز'
 if(expanded)return 'الطبقات بترتيب اختيارك'
 if(customSeq.length===1)return 'اختار أي مكوّن عشان ينزل على العيش'
 return 'آخر طبقة · '+ingredients[customSeq.at(-1)]
}
function tile(k){
 const n=countOf(k),paid=!!priceExtra(k),amount=priceExtra(k)
 const title=labels[k]||ingredients[k]
 const repeat=canRepeat(k)
 const cost=paid?'+ '+money(amount):''
 return `<div class="part ${n?'picked':''}">
 <button class="tile" data-put="${k}" aria-label="${n&&!repeat?'شيل':'ضيف'} ${title}" aria-pressed="${!!n}">
 <span>${picture(k)}</span><b>${title}</b>${cost?'<small>'+cost+'</small>':''}
 <i>${n&&repeat?'×'+n:icon(n?'tick':'plus')}</i></button>
 ${n&&repeat?`<button class="take" data-take="${k}" aria-label="شيل طبقة ${title}">${icon('minus')}</button>`:''}</div>`
}
function menuChoices(){
 const b=findItem(readyId)
 return `<div class="readySummary">
 <div class="line"><h3>${safeText(b.name)}</h3><button data-adapt>عدّل المكونات</button></div>
 <p>${burgerCopy(b)}${b.withFries?'، ومعاه 100 جم بطاطس':''}.</p></div>
 <div class="recipes">${[b,...burgers.filter(x=>x!==b)].map(x=>`<button data-recipe="${x.id}" aria-pressed="${readyId===x.id}">${picture(x.id,true)}<span>${safeText(x.name)}<small>${safeText(x.desc||delicious(x.protein))}</small></span>${money(x.price)}</button>`).join('')}</div>`
}
function showReview(){
 const p=quote(customSeq)
 const message=p?`سعر ${safeText(p.item.name)} · ${money(p.item.price)}${p.item.withFries?' مع 100 جم بطاطس':''}${p.addons.length?'<br>إضافات — '+delicious(p.addons)+' · '+money(addonCost(p.addons)):''}`:'التركيبة دي مالهاش سعر محدد في المنيو. اتأكد من السعر مع الكاشير.'
 return `<div class="line tip"><strong>طبقاتك من تحت لفوق</strong><button data-back>كمّل تركيب</button></div>
 <div class="quote">${message}</div>
 <ol class="orderLayers">${customSeq.map((id,i)=>`<li>${picture(id)}<span>${ingredients[id]}</span>${i===0?'':`<div>
 ${i>1?`<button data-move="${i}" data-by="-1" aria-label="نزّل ${ingredients[id]}">نزّل</button>`:''}
 ${i<customSeq.length-1?`<button data-move="${i}" data-by="1" aria-label="ارفع ${ingredients[id]}">ارفع</button>`:''}
 <button data-cut="${i}" aria-label="حذف ${ingredients[id]}">${icon('bin')}</button></div>`}</li>`).join('')}
 <li>${picture('top')}وش العيش</li></ol>`
}
function priceGuide(){
 const rows=new Map()
 for(const b of burgers){
  const k=[...b.protein].sort().join(',')
  const name=delicious(b.protein)
  if(!rows.has(k)||rows.get(k).price>b.price)rows.set(k,{name,price:b.price})
 }
 return Array.from(rows.values(),x=>'<div><span>'+x.name+'</span><bdi>من '+money(x.price)+'</bdi></div>').join('')
}
function customChoices(){
 if(!customSeq.length)return `<div class="begin">
 <h3>نبدأ بالعيش؟</h3><p>حطّ كل طبقة بإيدك، بالترتيب اللي تحبه.</p>
 <button data-bread class="bread">${picture('top')}${picture('bun')}<strong>عيش برجر بالسمسم</strong><span>الوش هنضيفه في الآخر</span></button></div>`
 if(review)return showReview()
 const tip=category===0?'دوس مرة لكل قطعة، أو اختار الحشوة الأول.':category===3?'سعر الإضافة بيتحسب لو مش ضمن الوصفة.':'دوس على المكوّن عشان تضيفه أو تشيله.'
 return `<div class="line tip"><p>${tip}</p><button data-undo aria-label="تراجع عن آخر طبقة">تراجع</button></div>
 <div class="tiles ${category===0?'proteins':''}">${sections[category][1].map(tile).join('')}</div>
 ${category===0?`<div class="guide">
 ${priceGuide()}
 </div>`:''}
 <p class="note">الحساب حسب وصفات المنيو والإضافات. الكاشير بيحدّد سعر أي تركيبة تانية.</p>`
}
function drawBuild(reset=false){
 const ready=mode==='ready'
 const starting=!ready&&!customSeq.length
 const choices=$('#choices'), y=reset?0:choices.scrollTop
 const focused=studio.contains(document.activeElement)?document.activeElement:null
 const action=focused&&Object.entries(focused.dataset).find(([key])=>['mode','recipe','put','take','tab','undo','reset'].includes(key))
 $('#buildHead').innerHTML=`<div class="line"><h2>${ready?'اختار برجرك':review?'راجع برجرك':'ركّب برجرك'}</h2>
 ${ready?'':`<button class="inline reset" data-reset>${icon('undo')}من الأول</button>`}</div>
 <div class="switcher"><button data-mode="free" aria-pressed="${!ready}">${icon('layer')}من الصفر</button><button data-mode="ready" aria-pressed="${ready}">${icon('book')}جاهز من المنيو</button></div>`
 $('.tabs').hidden=ready||starting||review
 $('.tabs').innerHTML=$('.tabs').hidden?'':sections.map(([title],i)=>`<button data-tab="${i}" aria-pressed="${category===i}">${title}</button>`).join('')
 choices.innerHTML=ready?menuChoices():customChoices()
 $('#startBun').hidden=!starting
 toolsBar();buildFooter();paint()
 choices.scrollTop=y
 if(action&&!focused.isConnected){
  const [key,value]=action
  const match=Array.from(studio.querySelectorAll('button[data-'+key+']')).find(b=>b.dataset[key]===value)
  match?.focus({preventScroll:true})
 }
}
function buildFooter(){
 const ready=mode==='ready'
 const priced=ready||customSeq.length>1
 const p=ready?{item:findItem(readyId),price:findItem(readyId).price}:quote(customSeq)
 const total=p?p.price*draft.qty:null
 const finish=ready||review
 const text=finish?(editAt>=0?'حفظ التعديل':'أضف للسلة'):customSeq.length?'اقفل البرجر':'ضيف العيش'
 const detail=(!p&&priced)?'تركيبة خاصة':(p?p.item.name+(p.addons?.length?' + إضافات':''):'اختار المكونات')
 $('#buildFoot').innerHTML=`<div class="line">
 ${finish?qtyControl(draft.qty,'builder'):`<div class="total"><strong>${priced?money(total):'من '+money(Math.min(...burgers.map(b=>b.price)))}</strong><small>${safeText(detail)}</small></div>`}
 <button class="pill black" data-next ${!ready&&customSeq.length===1?'disabled':''}>${icon(finish?'bag':'bunicon')} ${text}${finish&&p?' · '+money(total):''}</button></div>`
}
function putBread(){
 if(customSeq.length)return
 customSeq=['bun'];category=0;drawBuild(true)
}
function undoAt(i){
 if(i<0)return
 customSeq.splice(i,1)
 if(customSeq.length<2)review=false
}
studio.addEventListener('click',e=>{
 const button=e.target.closest('button')
 if(!button)return
 const d=button.dataset
 if('mode'in d){
   if(d.mode===mode)return
   mode=d.mode;expanded=false;drawBuild(true)
   return
 }
 if('reset'in d){customSeq=[];review=false;category=0;draft.qty=1;expanded=false;return drawBuild(true)}
 if('expand'in d){expanded=!expanded;toolsBar();return paint()}
 if('bread'in d)return putBread()
 if('tab'in d){category=+d.tab;return drawBuild(true)}
 if('recipe'in d){readyId=d.recipe;return drawBuild(true)}
 if('adapt'in d){
  customSeq=fullLayers(findItem(readyId)).slice(0,-1)
  category=1;mode='free';review=false;return drawBuild(true)
 }
 if('next'in d){
  if(mode==='ready'||review)return add(orderFromStack())
  if(!customSeq.length)return putBread()
  if(customSeq.length===1)return
  review=true;expanded=false;return drawBuild(true)
 }
 if('back'in d){review=false;return drawBuild(true)}
 if('put'in d){
  const id=d.put
  if(!canRepeat(id)&&customSeq.includes(id))undoAt(customSeq.lastIndexOf(id))
  else customSeq.push(id)
 }else if('take'in d)undoAt(customSeq.lastIndexOf(d.take))
 else if('undo'in d)undoAt(customSeq.length-1)
 else if('cut'in d)undoAt(+d.cut)
 else if('move'in d){
  const i=+d.move,j=i+(+d.by)
  ;[customSeq[i],customSeq[j]]=[customSeq[j],customSeq[i]]
 }else return
 drawBuild()
})

// Coordinates use a single 500px reference width. Only the outer frame scales.
// Each new layer has an immutable destination and never moves below that height.
const thickness={bun:17,beef:17,chicken:19,lettuce:13,pickle:10,onion:11,cheese:10,mama:9,cheetos:14,brisket:12,mozz:10,turkey:15,rings:13,mushrooms:12}
const widthMap={top:96,bun:96,lettuce:107,pickle:95,onion:96,cheese:101,mozz:103,mama:96}
const heights={top:31.4,bun:25.8,beef:26.7,chicken:28.5,lettuce:28.1,pickle:22.8,onion:22.9,cheese:29.1,mozz:26.9,mama:26.6,turkey:28.7,cheetos:25.7}
let painted=[],lastSpread=false,fullHeight=0
function previewBurger(layers){
 let y=0,h=0
 const positions=layers.map(id=>{
  const layer={id,y,w:widthMap[id]||100}
  h=y+(heights[id]||25.5)
  y+=thickness[id]||10
  return layer
 })
 const fit=Math.min(.93,100/h)
 return `<span class="miniStack" aria-label="برجرك بالمكونات اللي اخترتها">${positions.map(({id,w,y})=>`<img src="${imgSrc(id)}" alt="" style="width:${w*fit}%;left:${50-w*fit/2}%;bottom:${50+(y-h/2)*fit}%">`).join('')}</span>`
}
function measureStack(instant){
 if(!studio.open)return
 const zoneWidth=scene.clientWidth,zoneHeight=scene.clientHeight
 if(zoneWidth<1||zoneHeight<1)return
 const plateWidth=Math.min(zoneWidth*.86,zoneHeight*1.23,785)
 const anchor=plateWidth*.128+zoneHeight*.056
 const maxFoodWidth=Math.min(plateWidth*.74,zoneWidth*.69,565)
 const width=Math.min(maxFoodWidth,(zoneHeight-anchor-12)*100/Math.max(45,fullHeight))
 const s=Math.max(.001,width/500)
 scene.style.setProperty('--plate',plateWidth+'px')
 scene.style.setProperty('--base',anchor+'px')
 stack.style.transition=instant||reduced.matches?'none':'transform 240ms cubic-bezier(.22,.62,.36,1)'
 stack.style.transform='scale('+s+')'
}
function paint(){
 const showPhoto=mode==='ready'&&!expanded
 if(showPhoto&&readyPhoto.dataset.item!==readyId){
   readyPhoto.getAnimations().forEach(a=>a.cancel())
   readyPhoto.dataset.item=readyId
   readyPhoto.alt=findItem(readyId).name
   readyPhoto.src=imgSrc(readyId)
   if(!reduced.matches)readyPhoto.animate([{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],{duration:210,easing:'ease-out'})
 }
 readyPhoto.hidden=!showPhoto
 stack.hidden=showPhoto
 // The real food photo is the complete preview until the user opens
 // the layer view. Avoid downloading and decoding a second hidden burger.
 if(showPhoto){
   $('#hint').textContent=stageNote()
   if(!scene.style.getPropertyValue('--plate'))measureStack(true)
   return
 }
 const seq=currentLayers()
 const same=painted.join()===seq.join()
 const spreadChanged=expanded!==lastSpread
 const appended=seq.length===painted.length+1&&painted.every((k,i)=>seq[i]===k)
 const fresh=stack.children.length===0
 let y=0
 const count={},used=new Set()
 // Finish any earlier landing before positioning a subsequent layer, even on quick taps.
 if(!same||spreadChanged)stack.getAnimations({subtree:true}).forEach(a=>a.finish())
 const existing=new Map()
 for(const child of stack.children)existing.set(child.dataset.key,child)
 seq.forEach((id,i)=>{
  const n=count[id]=(count[id]||0)+1,key=id+'-'+n
  let img=existing.get(key)
  const oldY=img?parseFloat(img.style.bottom):null
  if(!img){
   img=new Image()
   img.alt=ingredients[id]
   img.dataset.key=key
   img.decoding='async'
   img.src=imgSrc(id)
   stack.append(img)
  }
  const width=widthMap[id]||100
  const h=heights[id]||25.5
  used.add(key)
  img.style.width=width+'%'
  img.style.left=(100-width)/2+'%'
  img.style.bottom=y*5+'px'
  img.style.zIndex=i+1
  img.style.scale=(n%2?1:-1)+' 1'
  if(!reduced.matches){
    if(appended&&i===seq.length-1){
     img.animate([{transform:'translateY(-115%)',opacity:.05},{transform:'translateY(-69%)',opacity:1,offset:.32},{transform:'translateY(0)',opacity:1}],{duration:320,easing:'cubic-bezier(.36,0,.32,1)'})
    }else if(spreadChanged&&same&&oldY!==null){
     img.animate([{transform:'translateY('+(y*5-oldY)+'px)'},{transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.22,.62,.36,1)'})
    }
  }
  fullHeight=y+h
  y+=expanded?h+4.2:thickness[id]||10
 })
 Array.from(stack.children).forEach(img=>{if(!used.has(img.dataset.key))img.remove()})
 if(!seq.length)fullHeight=0
 if(!same||spreadChanged||fresh)measureStack(fresh||(!appended&&!spreadChanged))
 stack.classList.toggle('spread',expanded)
 painted=seq;lastSpread=expanded
 $('#hint').textContent=stageNote()
}
const reframe=()=>{if(studio.open)measureStack(true)}
new ResizeObserver(reframe).observe(scene)
addEventListener('resize',reframe)
document.addEventListener('fullscreenchange',()=>requestAnimationFrame(reframe))
