export function loginPage(message=''){
 return `<!doctype html>
<html lang="ar-EG" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>دخول الكاشير | ماما برجر</title><link rel="icon" href="/assets/mama.jpg">
<style>
@font-face{font-family:Alex;src:url(/assets/alexandria.woff2);font-weight:100 900;font-display:swap}
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(at top,#ffde7a,#ffb715 68%);color:#201912;font:500 16px/1.7 Alex,Arial,sans-serif}
main{background:#fffaf0;width:min(92%,410px);padding:32px;border-radius:26px;box-shadow:0 22px 65px #6b3b0321}
img{display:block;width:84px;height:84px;border-radius:50%;margin:auto}h1{margin:16px auto 20px;font-size:26px;text-align:center}
input,button{font:inherit;border-radius:15px;padding:12px;width:100%}input{margin-top:7px;background:white;border:1px solid #c0b49f}
button{font-weight:750;background:#201912;color:white;border:0;cursor:pointer}button:disabled{opacity:.65}
a{display:block;text-align:center;color:inherit;margin-top:20px;font-size:14px}p{font-size:14px;color:#943210}
</style></head><body><main><img src="/assets/mama.jpg" alt="MAMA"><h1>دخول الكاشير</h1>
${message?'<p>'+message+'</p>':'<form method="post" action="/api/mama?route=login"><label>كلمة السر<input name="password" type="password" required maxlength="256" autocomplete="current-password" autofocus></label><p role="alert"></p><button disabled>دخول</button></form><script defer src="/login.js"></script>'}
<a href="/">الرجوع للمنيو</a></main></body></html>`
}
