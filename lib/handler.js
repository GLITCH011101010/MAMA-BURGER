import {Buffer} from 'node:buffer'
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto'
import QRCode from 'qrcode'
import {api,remaining,readMenu,publicMenu,productPhoto,sha} from './orders.js'
import {loginPage} from './login.js'
import {records,clearRecords} from './records.js'
import desk from './desk.js'

const sessionLife=12*60*60
const head={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer'}
const json=(status,data,extra={})=>Response.json(data,{status,headers:{...head,...extra}})
const problem=(status,error)=>json(status,{error})
const page=html=>new Response(html,{headers:{...head,'content-type':'text/html; charset=utf-8'}})
const script=data=>new Response('const activeCatalog='+JSON.stringify(data)+';\n',{headers:{...head,'content-type':'application/javascript; charset=utf-8'}})
const digest=val=>createHash('sha256').update(val).digest()
const cookie=(value,age)=>'__Host-mama='+value+'; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age='+age
const setup='تجهيز الكاشير لسه مخلصش. راجع إعدادات قاعدة البيانات وكلمة السر في Cloudflare.'
const unavailable='خدمة الطلبات غير متاحة دلوقتي. حاول تاني بعد شوية.'
const allowed=new Set(['backup','admin/backup-key','admin/archive','admin/usage','admin/clear-preview','admin/clear','login','logout','admin/qr','admin/shift','admin/change','admin/list','admin/product','admin/menu','order','status','shop'])
async function smallBody(req){
 if(Number(req.headers.get('content-length'))>2048)return null
 try{
  const reader=req.body.getReader(),parts=[]
  let size=0
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   size+=value.length
   if(size>2048){await reader.cancel();return null}
   parts.push(Buffer.from(value))
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'))
 }catch{return null}
}
export function createHandler(connect,config){
 return async function handle(req){
  const url=new URL(req.url)
  const route=url.pathname==='/admin'||url.pathname==='/admin/'?'desk':url.searchParams.get('route')||''
  const get=req.method==='GET',isDesk=get&&route==='desk'
  const photo=get&&/^photos\/photo-[0-9a-f-]{36}$/.test(route)
  const catalog=get&&route==='catalog'
  if(!isDesk&&!photo&&!catalog){
   if(req.method!=='POST'||!allowed.has(route))return problem(404,'المسار مش موجود.')
   if(!req.headers.get('content-type')?.startsWith('application/json')||
      req.headers.get('origin')!==url.origin||
      (req.headers.has('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin'))return problem(403,'طلب غير مسموح.')
  }
  const password=config.CASHIER_DIGEST||''
  const ready=config.DB&&password.length===64
  if(!ready){
   if(catalog)return script(null)
   if(isDesk)return page(loginPage(setup))
   if(route==='shop')return json(200,{remaining:0})
   return problem(503,setup)
  }
  const address=(req.headers.get('cf-connecting-ip')||'unknown').split(',')[0].trim().slice(0,90)
  const tag=value=>createHmac('sha256',password).update(value).digest('hex')
  try{
   const storage=await connect(),{query,DB}=storage

   if(route==='backup'){
    const auth=req.headers.get('authorization')||''
    if(!timingSafeEqual(digest(auth),digest('Bearer '+tag('backup-read-only'))))return problem(403,'Forbidden')
    const page=await records(DB,route,await smallBody(req)||{})
    return page?json(200,page):problem(404,'Missing record')
   }
   if(catalog)return script(await remaining(DB)>0?publicMenu(await readMenu(DB)):null)
   if(photo)return await productPhoto(storage,'/'+route)
   async function checkPassword(data){
    if(typeof data?.password!=='string')return problem(400,'اكتب كلمة السر.')
    const id=tag('login:'+address),now=Date.now()
    const attempts=await query('INSERT INTO login_attempts AS a(client,attempts,expires) VALUES(?,1,?) ON CONFLICT(client) DO UPDATE SET attempts=CASE WHEN a.expires<=? THEN 1 ELSE a.attempts+1 END, expires=CASE WHEN a.expires<=? THEN excluded.expires ELSE a.expires END RETURNING attempts',[id,now+600000,now,now])
    if(attempts.rows[0].attempts>8)return problem(429,'محاولات كتير. جرّب تاني بعد عشر دقايق.')
    if(!timingSafeEqual(Buffer.from(password,'hex'),digest(data.password)))return problem(401,'كلمة السر مش صحيحة.')
    await query('DELETE FROM login_attempts WHERE client=? OR expires<?',[id,now])
   }
   if(route==='login'){
    const denied=await checkPassword(await smallBody(req))
    if(denied)return denied
    const token=randomBytes(32).toString('hex'),now=Date.now()
    await query('DELETE FROM sessions WHERE expires<?',[now])
    await query('INSERT INTO sessions(token,expires) VALUES (?,?)',[tag('session:'+token),now+sessionLife*1000])
    return json(200,{ok:true},{'set-cookie':cookie(token,sessionLife)})
   }
   const admin=isDesk||route.startsWith('admin/')||route==='logout'
   if(admin){
    const token=/(?:^|;\s*)__Host-mama=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie')||'')?.[1]
    const tokenId=token&&tag('session:'+token)
    const verified=tokenId&&(await query('SELECT 1 FROM sessions WHERE token=? AND expires>?',[tokenId,Date.now()])).rows[0]
    if(isDesk)return page(verified?desk:loginPage())
    if(!verified)return problem(401,'سجّل دخول الكاشير تاني.')
    if(route==='logout'){
     const data=await smallBody(req)
     if(typeof data?.station==='string')await query("UPDATE shop SET station='',until_ms=0 WHERE id=1 AND station=?",[await sha(data.station)])
     await query('DELETE FROM sessions WHERE token=?',[tokenId])
     return json(200,{ok:true},{'set-cookie':cookie('',0)})
    }
    if(route==='admin/clear-preview'||route==='admin/clear'){
     const data=await smallBody(req)
     if(!['history','archive'].includes(data?.scope))return problem(400,'حدد القسم المطلوب مسحه.')
     if(route==='admin/clear-preview')return json(200,await clearRecords(DB,data.scope))
     if(!Number.isSafeInteger(data.version)||data.version<0||data.confirm!=='clear-'+data.scope)
      return problem(400,'راجع تفاصيل المسح الأول.')
     const denied=await checkPassword(data)
     if(denied)return denied
     const cleared=await clearRecords(DB,data.scope,data.version)
     return cleared?json(200,{ok:true}):problem(409,'الطلبات اتغيّرت. اقفل النافذة وراجع العدد من جديد.')
    }
    if(route==='admin/backup-key')return json(200,{token:tag('backup-read-only')})
    if(route==='admin/archive'||route==='admin/usage')return json(200,await records(DB,route,await smallBody(req)||{}))
    if(route==='admin/qr'){
     const {size,data}=QRCode.create(url.origin+'/').modules
     return json(200,{qr:Array.from({length:size},(_,i)=>data.slice(size*i,size*(i+1)).join(''))})
    }
   }
   return await api(req,{...storage,address,salt:tag('orders'),authorized:admin},'/api/'+route)
  }catch(err){
   if(err.status>=400&&err.status<500)return problem(err.status,err.message)
   console.error('MAMA operation failed',route.slice(0,32),err.code||err.name)
   if(isDesk)return page(loginPage('تعذّر الاتصال بقاعدة الطلبات. راجع اتصال قاعدة البيانات ثم أعد تحميل الصفحة.'))
   if(catalog)return script(null)
   return problem(503,unavailable)
  }
 }
}
