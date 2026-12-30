const form=document.querySelector('form')
form.onsubmit=async event=>{
 event.preventDefault()
 const button=form.querySelector('button'),error=form.querySelector('p')
 error.textContent=''
 button.disabled=true
 try{
  const res=await fetch('/api/mama?route=login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:form.elements.password.value})})
  const data=await res.json()
  if(!res.ok){error.textContent=data.error;return}
  if(location.pathname==='/admin')location.reload();else location.replace('/admin')
 }catch{error.textContent='اتأكد من الاتصال وجرّب تاني.'}
 finally{button.disabled=false}
}
form.querySelector('button').disabled=false
