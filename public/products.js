'use strict'
;(()=>{
 const dialog=$('#productForm'),confirmBox=$('#removeProduct'),form=$('#editProduct')
 const fieldError=$('#productError'),status=$('#stockAlert'),search=$('#productQuery')
 const panel=$('#catalogPane'),all=s=>Array.from(document.querySelectorAll(s))
 const icon=id=>'<svg class="ico" aria-hidden="true"><use href="#'+id+'"/></svg>'
 const label={all:'الكل',burger:'البرجر',fries:'الفرايز',off:'متوقفة',trash:'المحذوفة'}
 const matches=(p,k)=>k==='trash'?p.archived:!p.archived&&(k==='all'||(k==='off'?!p.available:p.type===k))
 const picture=key=>key.startsWith('photo-')?'/api/mama?route=photos/'+key:'assets/'+key+'.webp'
 const button=(op,id,name,content)=>'<button type="button" data-op="'+op+'" data-id="'+id+'" aria-label="'+esc(name)+'" title="'+esc(name)+'">'+content+'</button>'
 let section='all',data,loading=false,saving=false,draft,deleting,upload='',resizing=false,job=0
 function showSection(){
  const products=location.hash==='#products'
  panel.hidden=!products
  $('#orderPane').hidden=products
  for(const link of all('.deskTabs a'))link.setAttribute('aria-current',link.id===(products?'productDesk':'orderDesk')?'page':'false')
  $('.shift h1').textContent=products?'إدارة المنتجات':'طلبات المحل'
  $('#guide').hidden=products
  if(products)load()
 }
 function alertStock(msg='',error=false){
  status.textContent=msg
  status.classList.toggle('isError',error)
 }
 async function load(){
  if(loading||saving||dialog.open||confirmBox.open)return
  loading=true
  if(!data)alertStock('بنحمّل المنتجات…')
  try{
   data=await api('admin/menu')
   alertStock();drawTable()
  }catch(e){
   alertStock(e.message+' ',true)
   const btn=document.createElement('button')
   btn.textContent='حاول تاني';btn.onclick=load;status.append(btn)
  }finally{loading=false}
 }
 function renderRow(p){
  const state=p.archived?'محذوف':p.available?'متاح':'متوقف'
  const type=p.type==='fries'?'فرايز':p.group==='beef'?'برجر لحمة':p.protein.includes('beef')?'برجر ميكس':'برجر فراخ'
  const image='<img decoding="async" loading="lazy" alt="" src="'+picture(p.image)+'">'
  const operations=p.archived?button('restore',p.id,'استرجاع '+p.name,icon('undo')+'استرجاع'):
    button('edit',p.id,'تعديل '+p.name,icon('edit')+'تعديل')+button('delete',p.id,'حذف '+p.name,icon('bin'))
  const toggle=p.archived?'<span>محذوف</span>':'<button role="switch" aria-checked="'+p.available+'" aria-label="'+esc('متاح للطلب · '+p.name)+'" data-id="'+p.id+'" data-op="toggle" title="'+(p.available?'وقف مؤقتًا':'إتاحة للطلب')+'"><i></i>'+state+'</button>'
  return '<li class="stockRow '+(p.available?'':'outStock')+'"><div class="stockProduct">'+image+'<div><strong>'+esc(p.name)+'</strong><small>'+type+(p.en?' · <bdi>'+esc(p.en)+'</bdi>':'')+'</small></div></div>'+
   '<strong class="unitPrice">'+fmt(p.price)+'</strong><div class="stockState">'+toggle+'</div><div class="stockActions">'+operations+'</div></li>'
 }
 function drawTable(){
  if(!data)return
  const norm=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').trim()
  const query=norm(search.value)
  const shown=data.products.filter(p=>matches(p,section)&&norm(p.name+' '+p.en).includes(query))
  $('#stockTabs').innerHTML=Object.entries(label).map(([k,v])=>'<button type="button" data-section="'+k+'" aria-pressed="'+(k===section)+'">'+v+' <b>'+data.products.filter(p=>matches(p,k)).length+'</b></button>').join('')
  const empty=query?'مفيش منتج بالاسم ده':section==='off'?'كل الأصناف متاحة':section==='trash'?'مفيش منتجات محذوفة':'لسه مفيش منتجات في القسم ده'
  $('#productsTable').innerHTML=shown.length?'<div class="stockRow stockHead"><span>المنتج</span><span>السعر</span><span>متاح للطلب</span><span>إجراءات</span></div><ul>'+shown.map(renderRow).join('')+'</ul>':
   '<div class="noOrders">'+icon('box')+'<h2>'+empty+'</h2></div>'
  $('#newProduct').disabled=false
 }
 function gallery(){
  $('#gallery').innerHTML=data.pictures.filter(i=>i.type===draft.type).map(i=>'<button type="button" data-photo="'+i.id+'" title="'+esc(i.name)+'" aria-label="'+esc(i.name)+'" aria-pressed="'+(!upload&&i.id===draft.image)+'"><img alt="" src="'+picture(i.id)+'"></button>').join('')
 }
 function showGallery(on){
  $('#gallery').hidden=!on
  $('#pickPicture').setAttribute('aria-expanded',on)
  if(on)gallery()
 }
 function clearUpload(){
  job++
  resizing=false
  upload=''
  $('#uploadInput').value=''
  $('#photoHint').textContent='اختار صورة من جهازك أو من صور المنيو.'
  $('#saveProduct').disabled=saving
 }
 function selectPhoto(id){
  clearUpload()
  draft.image=id
  $('#photoImage').src=picture(id)
  showGallery(false)
 }
 function updateType(){
  const burger=draft.type==='burger'
  for(const b of all('[data-kind]')){
   b.setAttribute('aria-pressed',b.dataset.kind===draft.type)
   b.disabled=!!draft.id&&draft.type!==b.dataset.kind
  }
  $('#pName').placeholder=burger?'مثلاً ماما أوريجينال':'مثلاً فرايز شيدر'
  $('#pEn').placeholder=burger?'Mama Original':'Cheddar'
  $('#descTitle').textContent=burger?'وصف الساندوتش':'وصف الفرايز ومكوناتها'
  $('#pDesc').placeholder=burger?'مثلاً قطعتين سماش 200 جم. الحشوة بتظهر تلقائيًا.':'مثلاً بطاطس مقرمشة بصوص الشيدر'
  $('#burgerOptions').hidden=!burger
  if(!upload)selectPhoto(draft.image)
  else showGallery(false)
 }
 function counts(){
  for(const k of ['beef','chicken']){
   const count=draft.protein.filter(id=>id===k).length
   $('#n-'+k).textContent=count
   $('[data-cut-meat="'+k+'"]').disabled=count===0
   $('[data-add-meat="'+k+'"]').disabled=draft.protein.length>=6
  }
 }
 function initForm(p){
  clearUpload()
  const type=section==='fries'?'fries':'burger'
  draft=p?structuredClone(p):{type,image:type==='burger'?'original':'cheddar',name:'',price:'',desc:'',en:'',available:true,protein:['beef'],filling:[],withFries:true}
  if(!draft.protein){draft.protein=[];draft.filling=[]}
  draft.revision=data.revision
  $('#formTitle').textContent=p?'تعديل المنتج':'إضافة منتج'
  $('#saveProduct').textContent=p?'حفظ التعديلات':'إضافة للمنيو'
  $('#pName').value=draft.name
  $('#pEn').value=draft.en
  $('#pPrice').value=draft.price
  $('#pDesc').value=draft.desc
  $('#pFries').checked=!!draft.withFries
  $('#pAvailable').checked=draft.available
  fieldError.textContent=''
  $('.proteinCounters').innerHTML=[['beef','سماش لحمة'],['chicken','تشيكن']].map(([id,name])=>
   '<div><span>'+name+'</span><div dir="ltr"><button type="button" aria-label="تقليل '+name+'" data-cut-meat="'+id+'">'+icon('minus')+'</button><b id="n-'+id+'"></b><button type="button" aria-label="زيادة '+name+'" data-add-meat="'+id+'">'+icon('plus')+'</button></div></div>').join('')
  $('#chooseLayers').innerHTML=Object.entries(data.fillings).map(([k,v])=>'<button type="button" data-layer="'+k+'" aria-pressed="'+draft.filling.includes(k)+'">'+v+'</button>').join('')
  counts()
  updateType()
  dialog.showModal()
  $('.editorBody').scrollTop=0
 }
 // Decode, scale down and re-encode on the cashier device. Never submit the original file.
 async function preparePhoto(file){
  if(!file||saving)return
  const id=++job
  resizing=true
  fieldError.textContent=''
  $('#saveProduct').disabled=true
  $('#photoHint').textContent='بنجهّز الصورة…'
  const src=URL.createObjectURL(file)
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('اختار صورة JPG أو PNG أو WebP.')
   if(file.size>16*1024*1024)throw Error('اختار صورة أصغر من 16 ميجابايت.')
   const img=new Image()
   img.src=src
   await img.decode()
   if(job!==id)return
   const canvas=document.createElement('canvas')
   const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight))
   const ctx=canvas.getContext('2d')
   let url
   for(const s of [1,.83,.66,.5]){
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale*s))
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale*s))
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    url=canvas.toDataURL('image/webp',.87)
    if(url.length<898000)break
   }
   if(!url.startsWith('data:image/')||url.length>=898000)throw Error('اختار صورة بحجم أصغر.')
   upload=url.split(',')[1]
   $('#photoImage').src=url
   $('#photoHint').textContent='الصورة جاهزة للحفظ.'
   showGallery(false)
  }catch(err){
   if(id!==job)return
   fieldError.textContent=err.name==='Error'?err.message:'مقدرناش نفتح الصورة. جرّب صورة تانية.'
   $('#photoHint').textContent='الصورة السابقة لسه موجودة.'
  }finally{
   URL.revokeObjectURL(src)
   if(id===job){$('#uploadInput').value='';resizing=false;$('#saveProduct').disabled=saving}
  }
 }
 async function commit(action,p,extra={}){
  if(saving)return
  const output=dialog.open?fieldError:confirmBox.open?$('#deleteError'):status
  output.textContent=''
  saving=true
  const revision=p.revision??data.revision
  const region=dialog.open?form:confirmBox.open?confirmBox:panel
  region.inert=true
  region.setAttribute('aria-busy','true')
  try{
   data=await api('admin/product',{action,revision,id:p.id,...extra})
   if(dialog.open)dialog.close()
   if(confirmBox.open)confirmBox.close()
   if(action==='create'||action==='restore'){
    section=action==='restore'?'off':p.type
    search.value=''
   }
   drawTable()
   const messages={create:'تمت إضافة المنتج.',edit:'اتحفظت التعديلات.',available:extra.available?'المنتج متاح للطلب.':'تم إيقاف المنتج مؤقتًا.',archive:'اتنقل المنتج للمحذوفة.',restore:'رجّعنا المنتج للقائمة المتوقفة. فعّله لما يبقى جاهز.'}
   alertStock(messages[action])
   if(action==='create')$('#productsTable li:last-child')?.scrollIntoView({block:'nearest'})
  }catch(e){
   output.textContent=e.message
   if(output===status)status.classList.add('isError')
   if(e.status===409||!e.status){
    const retry=document.createElement('button')
    retry.type='button';retry.textContent='تحديث المنتجات'
    retry.onclick=()=>{dialog.close();confirmBox.close();load()}
    output.append(' ',retry)
   }
  }finally{region.inert=false;region.removeAttribute('aria-busy');saving=false}
 }
 form.onsubmit=e=>{
  e.preventDefault()
  if(resizing||saving)return
  if(draft.type==='burger'&&!draft.protein.length){fieldError.textContent='ضيف قطعة لحمة أو فراخ على الأقل.';return}
  const product={type:draft.type,image:draft.image,name:$('#pName').value.trim(),en:$('#pEn').value.trim(),desc:$('#pDesc').value.trim(),price:Number($('#pPrice').value),available:$('#pAvailable').checked}
  if(product.type==='burger')Object.assign(product,{protein:draft.protein,filling:draft.filling,withFries:$('#pFries').checked})
  commit(draft.id?'edit':'create',draft,{product,upload})
 }
 panel.onclick=e=>{
  const el=e.target.closest('button')
  if(!el||saving)return
  const d=el.dataset
  if(d.section){section=d.section;alertStock();drawTable();return}
  if(el.id==='newProduct'){initForm();return}
  if(!d.op)return
  const product=data.products.find(p=>p.id===d.id)
  if(d.op==='edit')initForm(product)
  if(d.op==='toggle')commit('available',product,{available:!product.available})
  if(d.op==='restore')commit('restore',product)
  if(d.op==='delete'){
   deleting={...product,revision:data.revision}
   $('#deleteNote').textContent='هنشيل «'+product.name+'» من المنيو. تقدر ترجّعه من المحذوفة، والفواتير القديمة هتفضل زي ما هي.'
   $('#deleteError').textContent=''
   confirmBox.showModal()
   $('#keepProduct').focus()
  }
 }
 form.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||saving)return
  const d=b.dataset
  if('dismiss'in d)dialog.close()
  if(d.kind&&!draft.id&&draft.type!==d.kind){
   draft.type=d.kind
   draft.image=d.kind==='fries'?'cheddar':'original'
   updateType()
  }
  if(d.layer){
   if(draft.filling.includes(d.layer))draft.filling=draft.filling.filter(k=>k!==d.layer)
   else draft.filling.push(d.layer)
   b.setAttribute('aria-pressed',draft.filling.includes(d.layer))
  }
  if(d.addMeat||d.cutMeat){
   if(d.addMeat)draft.protein.push(d.addMeat)
   else draft.protein.splice(draft.protein.lastIndexOf(d.cutMeat),1)
   counts()
  }
  if(b.id==='photoPreview'||b.id==='choosePhoto')$('#uploadInput').click()
  if(b.id==='pickPicture')showGallery($('#gallery').hidden)
  if(d.photo)selectPhoto(d.photo)
 })
 $('#uploadInput').onchange=e=>preparePhoto(e.target.files[0])
 $('#confirmDelete').onclick=()=>commit('archive',deleting)
 $('#keepProduct').onclick=()=>confirmBox.close()
 search.oninput=()=>drawTable()
 for(const d of [dialog,confirmBox])d.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
 dialog.onclose=()=>{if(!dialog.open){clearUpload();draft=null}}
 document.addEventListener('menu-revision',e=>{
  if(!panel.hidden&&data&&e.detail>data.revision&&!saving&&!loading){
   if(!dialog.open&&!confirmBox.open)load()
  }
 })
 addEventListener('hashchange',showSection)
 showSection()
})()
