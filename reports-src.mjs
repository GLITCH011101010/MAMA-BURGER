import {zipSync,strToU8} from 'fflate'
const {api:call,fmt:money,esc:safe}=TicketUI
const get=id=>document.getElementById(id)
const when=new Intl.DateTimeFormat('ar-EG-u-nu-latn',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Cairo'})
let pages=[null],next=null,pending=false,archive=[],revision=0
get('ledger').addEventListener('click',e=>{
 const btn=e.target.closest('[data-print]')
 if(!btn)return
 const o=archive.find(t=>t.id===Number(btn.closest('details').dataset.id))
 if(o)ReceiptPrint.run(o,btn.dataset.print)
})
async function view(before){
 if(pending)return
 const started=revision
 pending=true
 try{
  const r=await call('admin/archive',{before})
  if(started!==revision)return
  archive=r.orders
  next=r.more?r.orders.at(-1).id:null
  get('ledger').innerHTML=r.orders.map(o=>'<details data-id="'+o.id+'"><summary><bdi>#'+orderNo(o.id)+'</bdi><span>'+when.format(o.created)+'</span><span>'+safe(orderStates[o.status])+'</span><b>'+money(o.total)+'</b></summary><p>'+safe(serviceText(o))+'</p>'+o.lines.map(l=>'<p>'+l.qty+' × '+safe(l.name)+' · '+safe(TicketUI.lineDetails(l).join(' / '))+' · '+money(l.unit===null?null:l.qty*l.unit)+'</p>').join('')+(o.note?'<p>'+safe(o.note)+'</p>':'')+(o.reason?'<p>'+safe(o.reason)+'</p>':'')+ReceiptPrint.controls(o)+'</details>').join('')||'مفيش طلبات مسجلة'
  get('recordPage').textContent='صفحة '+pages.length
  get('backPage').disabled=pages.length===1
  get('nextPage').disabled=!r.more
  get('ledger').scrollTop=0
  get('recordsMsg').textContent=''
 }catch(e){get('recordsMsg').textContent=e.message}
 finally{pending=false;if(started!==revision)view(null)}
}
function resetArchive(){
 revision++
 pages=[null];next=null;archive=[]
 get('ledger').replaceChildren()
 get('backPage').disabled=get('nextPage').disabled=true
 if(document.querySelector('.records').open)view(null)
}
document.addEventListener('archive-cleared',resetArchive)
get('backPage').onclick=()=>{if(!pending&&pages.length>1){pages.pop();view(pages.at(-1))}}
get('nextPage').onclick=()=>{if(!pending&&next){pages.push(next);view(next)}}
document.querySelector('.records').ontoggle=e=>{if(e.target.open){pages=[null];view(null);usage()}}
async function usage(){
 try{
 const s=await call('admin/usage')
 const rates=[(s.requests||0)/100000,(s.reads||0)/5000000,(s.writes||0)/100000,s.bytes/500000000]
 const high=Math.max(...rates)>=.8
 get('usageText').textContent='تقدير استهلاك الموقع اليوم بتوقيت UTC · '+rates.map((v,i)=>['الاستدعاءات','القراءة','الكتابة','مساحة القاعدة'][i]+' '+Math.round(v*100)+'%').join(' · ')+' · من عيّنة، راجع Cloudflare للأرقام الفعلية.'
 get('usageText').classList.toggle('danger',high)
 get('limitWarning').textContent=high?'تنبيه · استهلاك مورد وصل لحوالي ٨٠٪ أو أكتر. راجع حساب Cloudflare وخد نسخة من البيانات.':''
 }catch{get('usageText').textContent='تعذّر حساب الاستهلاك. راجع Cloudflare.'}
}
usage();setInterval(()=>{if(!document.hidden)usage()},300000)
const xml=v=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function excel(rows){
 const ns='http://schemas.openxmlformats.org/'
 const rel=ns+'officeDocument/2006/relationships'
 const link=(k,target)=>'<Relationships xmlns="'+ns+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+k+'" Target="'+target+'"/></Relationships>'
 const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'" '+(typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t>'+xml(v)+'</t></is>')+'</c>').join('')+'</row>').join('')
 const entries={
 '[Content_Types].xml':'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
 '_rels/.rels':link('officeDocument','xl/workbook.xml'),
 'xl/workbook.xml':'<workbook xmlns="'+ns+'spreadsheetml/2006/main" xmlns:r="'+rel+'"><sheets><sheet name="مبيعات ماما" sheetId="1" r:id="rId1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
 'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="6" width="24" customWidth="1"/><col min="7" max="7" width="70" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData><autoFilter ref="A1:G'+rows.length+'"/></worksheet>'}
 return zipSync(Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,strToU8(v)])))
}
get('downloadSales').onclick=async e=>{
 const btn=e.currentTarget;btn.disabled=true
 try{
  let before=null,rows=[['رقم الطلب','تاريخ الطلب بالقاهرة','الحالة','الخدمة','إجمالي الطلب','مبيعات مسلّمة بالجنيه','الأصناف']],total=0
  while(true){
   get('recordsMsg').textContent='بنجهز التقرير… '+(rows.length-1)
   const r=await call('admin/archive',{before})
   for(const o of r.orders){
    const sales=o.status==='done'?o.total:0
    total+=sales
    rows.push([o.id,when.format(o.created),orderStates[o.status],serviceText(o),o.total,sales,o.lines.map(l=>l.qty+' × '+l.name).join(' · ')])
   }
   if(!r.more)break
   before=r.orders.at(-1).id
  }
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([excel(rows)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  a.download='MAMA-'+new Date().toISOString().slice(0,10)+'.xlsx';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  get('recordsMsg').textContent='عدد الطلبات '+(rows.length-1)+' · المبيعات المسلّمة '+money(total)
 }catch(err){get('recordsMsg').textContent=err.message}
 finally{btn.disabled=false}
}