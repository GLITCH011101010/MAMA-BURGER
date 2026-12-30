'use strict';
(()=>{
 const html=document.documentElement,box=document.querySelector('#preferences')
 const trigger=document.querySelector('#openPrefs')
 const english=html.lang==='en'
 const system=matchMedia('(prefers-color-scheme:dark)')
 const defaults={lang:'ar',size:'normal',motion:'auto',theme:'light'}
 const groups=Array.from(box.querySelectorAll('[data-pref]'))
 const selected={...defaults}
 const error=box.querySelector('#prefError')
 function read(name){
  try{return localStorage.getItem('mama-'+name)}catch{return null}
 }
 function save(name,value){
  try{localStorage.setItem('mama-'+name,value);return true}
  catch{
   error.textContent=english?'Allow browser storage to save your settings.':'فعّل تخزين المتصفح عشان تحفظ إعداداتك.'
   error.hidden=false
   return false
  }
 }
 function mark(){
  for(const group of groups){
   const name=group.dataset.pref
   for(const b of group.querySelectorAll('[data-value]'))b.setAttribute('aria-pressed',String(b.dataset.value===selected[name]))
  }
 }
 function apply(name,value){
  if(name==='theme')applyTheme(value==='dark'||value==='auto'&&system.matches)
  if(name==='motion'||name==='size'){
   if(value===defaults[name])delete html.dataset[name]
   else html.dataset[name]=value
   window.dispatchEvent(new Event('resize'))
  }
 }
 function change(name,value){
  const saved=save(name,value)
  if(name==='lang'&&!saved)return
  selected[name]=value
  if(name==='lang'&&value!==(english?'en':'ar')){
   location.reload()
   return
  }
  apply(name,value)
  mark()
 }
 if(english){
  document.querySelectorAll('[data-en]').forEach(el=>el.textContent=el.dataset.en)
  trigger.title='Menu settings'
  trigger.setAttribute('aria-label',trigger.title)
  box.querySelector('[data-close]').setAttribute('aria-label','Close')
  document.querySelector('.footBrand').setAttribute('aria-label','MAMA Burger')
 }
 for(const group of groups){
  const name=group.dataset.pref,v=read(name)
  if([...group.querySelectorAll('[data-value]')].some(b=>b.dataset.value===v))selected[name]=v
 }
 mark()
 trigger.addEventListener('click',()=>{mark();showDialog(box)})
 box.addEventListener('click',event=>{
  if(event.target===box){
   const r=box.getBoundingClientRect()
   if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)box.close()
  }
  const b=event.target.closest('button[data-value]')
  if(b&&!b.matches('[aria-pressed=true]'))change(b.closest('[data-pref]').dataset.pref,b.dataset.value)
 })
 document.querySelector('#restorePrefs').addEventListener('click',()=>{
  for(const key of ['size','theme','motion','lang'])change(key,defaults[key])
 })
 document.querySelector('#themeToggle').addEventListener('click',()=>{
  selected.theme=html.dataset.theme
  mark()
 })
 system.addEventListener('change',()=>{if(selected.theme==='auto')apply('theme','auto')})
 window.addEventListener('storage',e=>{
  if(!e.key?.startsWith('mama-'))return
  const name=e.key.slice(5)
  if(name==='lang'||!Object.hasOwn(defaults,name))return
  const value=e.newValue||defaults[name]
  if(Array.from(box.querySelectorAll('[data-pref='+name+'] [data-value]')).some(b=>b.dataset.value===value)){
   selected[name]=value
   apply(name,value)
   mark()
  }
 })
})()
