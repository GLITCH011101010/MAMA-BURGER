
try {
 const prefsRoot=document.documentElement
 const language=localStorage.getItem('mama-lang')
 if(language==='en'){prefsRoot.lang='en';prefsRoot.dir='ltr'}
 const size=localStorage.getItem('mama-size')
 if(['small','large'].includes(size))prefsRoot.dataset.size=size
 if(localStorage.getItem('mama-motion')==='off')prefsRoot.dataset.motion='off'
 const appearance=localStorage.getItem('mama-theme')
 if(appearance==='dark'||appearance==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches){
  document.documentElement.dataset.theme='dark'
  document.querySelector('meta[name="theme-color"]').content='#171511'
 }
}catch{}
