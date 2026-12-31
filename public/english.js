'use strict'
// Display strings only. Order IDs, ingredients, stored tickets and submitted notes
// are shared with the Arabic menu and are never rewritten.
;(()=>{
 if(document.documentElement.lang!=='en')return
 const copy=new Map(Object.entries({
  'ماما برجر الرئيسية':'Mama Burger home','القائمة الرئيسية':'Main navigation','الرئيسية':'Home',
  'البرجر':'Burgers','الفرايز':'Fries','من الصفر':'Build your own','تواصل معانا':'Contact',
  'بورسعيد':'Port Said','الوضع الليلي':'Dark mode','تفعيل الوضع الليلي':'Use dark mode',
  'تفعيل الوضع النهاري':'Use light mode','السلة':'Cart','فتح القائمة':'Open menu','إغلاق القائمة':'Close menu',
  'برجرك':'Your burger,','على مزاجك':'your way','ركّبه من الصفر':'Build your own',
  'اختار من المنيو':'See menu','ابدأ تركيب برجرك':'Build your burger',
  'برجر ماما بقطعتين سماش وجبنة ومخلل وبصل مكرمل':'Mama double smash burger with cheese, pickles and caramelized onions',
  'منيو البرجر':'Burgers','فلترة البرجر':'Filter burgers','منيو الفرايز':'Fries',
  'الكل':'All','لحمة':'Beef','فراخ وميكس':'Chicken & mixed','زي المنيو':'Choose','اختارها':'Choose',
  'مفيش أصناف متاحة في القسم ده حاليًا.':'No items available in this section right now.',
  'بنتأكد من حالة المحل…':'Checking store hours…',
  'المنيو هيفتح تلقائيًا أول ما نبدأ نستقبل طلبات.':'The menu will open automatically when we start taking orders.',
  'المحل مغلق':'We’re closed',
  'الاستقبال متوقف مؤقتًا':'Ordering is paused',
  'بنعيد الاتصال بالمحل':'Reconnecting to the store',
  'هنتأكد من حالة المحل تلقائيًا لما الاتصال يرجع.':'We’ll check again automatically when the connection returns.',
  'إعادة التحقق':'Check again',
  'مش قادرين نتصل بالمحل':'Unable to reach the restaurant.',
  'إغلاق':'Close','عرض السلة':'View cart','حفظ التعديل':'Save','أضف للسلة':'Add to cart',
  'قلّل الكمية':'Decrease quantity','زوّد الكمية':'Increase quantity',
  'اختار نوع الفرايز':'Choose your fries','اختار الفرايز':'Choose fries',
  'فرايز ماما':'Mama Fries','فرايز جبنة شيدر':'Cheddar Fries','فرايز ميكس صوص':'Mixed Sauce Fries',
  'فرايز ملح':'Classic Fries','جبنة شيدر':'Cheddar','ميكس صوص':'Mixed sauce','ماما':'Mama','ملح':'Salt',
  'جبنة شيدر سايحة على فرايز مقرمشة.':'Crispy fries topped with melted cheddar.',
  'فرايز مقرمشة مع ميكس صوصات ماما.':'Crispy fries with a mix of Mama sauces.',
  'فرايز ماما بخلطتنا الخاصة.':'Mama fries with our house seasoning.',
  'بطاطس مقرمشة مع رشة ملح.':'Crispy fries with a pinch of salt.',
  'عيش البرجر':'Bottom bun','وش العيش':'Top bun','سماش لحم':'Smash beef','تشيكن':'Chicken',
  'خس':'Lettuce','خيار مخلل':'Pickles','بصل مكرمل':'Caramelized onions','صوص جبنة':'Cheese sauce',
  'صوص ماما':'Mama sauce','موتزاريلا':'Mozzarella','مشروم فريش':'Fresh mushrooms','شيتوس':'Cheetos',
  'هالبينو':'Jalapeños','سويت تشيلي':'Sweet chili','بريسكت مدخن':'Smoked brisket','باربيكيو مدخن':'Smoky BBQ',
  'تركي مدخن':'Smoked turkey','صوص رانش':'Ranch','حلقات بصل':'Onion rings','صوص المشروم':'Mushroom sauce','صوص':'Sauce',
  'قطعة سماش 100 جم':'One smash patty (100 g)','قطعتين سماش 200 جم':'Two smash patties (200 g)',
  'قطعتين سماش':'Two smash patties','٣ قطع سماش 300 جم':'Three smash patties (300 g)',
  'قطعة تشيكن 100 جم':'Chicken (100 g)','قطعتين تشيكن 200 جم':'Double chicken (200 g)',
  'سماش 100 جم وتشيكن 100 جم':'100 g smash beef and 100 g chicken',
  'سماش 100 جم':'100 g smash beef','تشيكن 100 جم':'100 g chicken',
  'معاه 100 جم بطاطس':'Includes 100 g of fries','مع 100 جم بطاطس':'With 100 g of fries',
  'ومعاه 100 جم بطاطس':'with 100 g of fries','100 جم بطاطس':'100 g of fries',
  'ركّب برجرك':'Build your burger','ابدأ بعيش البرجر':'Start with a bun','حط العيش على الطبق':'Place the bun on the plate',
  'ضيف العيش':'Add bun','اختار المكونات':'Pick ingredients','تركيبة خاصة':'Custom recipe',
  'البرجر مش متاح دلوقتي':'Burgers are unavailable right now.',
  'لحمة وفراخ':'Patties','الحشوة':'Toppings','الصوصات':'Sauces','إضافات':'Extras',
  'لمّ الطبقات':'Stack layers','فكّ الطبقات':'Separate layers','برجرك جاهز':'Your burger is ready',
  'الطبقات بترتيب اختيارك':'Layers in the order you chose','اختار أي مكوّن عشان ينزل على العيش':'Choose the first layer for your bun',
  'آخر طبقة':'Last layer','عدّل المكونات':'Customize','التركيبة دي مالهاش سعر محدد في المنيو. اتأكد من السعر مع الكاشير.':'Ask the cashier for a price for this custom recipe.',
  'طبقاتك من تحت لفوق':'Bottom to top','كمّل تركيب':'Keep building','نزّل':'Down','ارفع':'Up',
  'تراجع':'Undo','تراجع عن آخر طبقة':'Undo last layer','نبدأ بالعيش؟':'Start with a bun?',
  'حطّ كل طبقة بإيدك، بالترتيب اللي تحبه.':'Add each layer in any order you like.',
  'عيش برجر بالسمسم':'Sesame bun','الوش هنضيفه في الآخر':'We’ll add the top bun last.',
  'دوس مرة لكل قطعة، أو اختار الحشوة الأول.':'Tap once per patty, or start with toppings.',
  'سعر الإضافة بيتحسب لو مش ضمن الوصفة.':'Extras cost more if they’re not in the recipe.',
  'دوس على المكوّن عشان تضيفه أو تشيله.':'Tap an ingredient to add or remove it.',
  'الحساب حسب وصفات المنيو والإضافات. الكاشير بيحدّد سعر أي تركيبة تانية.':'Menu prices include the standard recipe. Extras cost more. The cashier prices custom recipes.',
  'اختار برجرك':'Choose a burger','راجع برجرك':'Check your burger','من الأول':'Reset','جاهز من المنيو':'From the menu',
  'اقفل البرجر':'Finish burger','برجرك بالمكونات اللي اخترتها':'Burger with your selected ingredients',
  'برجر من الصفر':'Custom burger','السعر عند الكاشير':'Ask cashier','من':'From','من تحت لفوق':'Bottom to top',
  'في انتظار الموافقة':'Awaiting approval','قيد التحضير':'Preparing','جاهز للاستلام':'Ready for pickup',
  'تم الاستلام':'Picked up','الطلب مرفوض':'Declined','تيك أواي':'Takeaway','في المحل':'Dine in',
  'سلة الطلبات':'Your cart','طلباتي':'My orders','تجربة محلية':'Preview','تعديل':'Edit','الإجمالي':'Total',
  'الكاشير هيحدّد السعر قبل الموافقة.':'The cashier will confirm the price before approval.',
  'فواتيري السابقة':'Previous receipts','الدفع عند الكاشير':'Pay at the counter',
  'السلة لسه فاضية':'Your cart is empty','شوف المنيو':'See menu','هتاكل فين؟':'Where will you eat?',
  'رقم الترابيزة':'Table number','اختياري':'Optional','مثال ١٢':'e.g. 12','ملاحظات للمطبخ':'Kitchen notes',
  'مثلاً، الصوص على الجنب':'e.g. Sauce on the side','مراجعة الطلب':'Review order','كمّل اختيارك':'Back to menu',
  'استقبال الطلبات متوقف حاليًا. سلتك محفوظة.':'Ordering is paused. Your cart is saved.',
  'راجع طلبك':'Review order','ملاحظاتك':'Your notes','معاينة على الجهاز فقط. الطلب مش هيوصل للمحل.':'Preview only. Your order will not be sent.',
  'الطلب فيه تركيبة خاصة. هتشوف السعر لما الكاشير يحدّده ويوافق على الطلب.':'Your order includes a custom burger. You’ll see its price once the cashier approves it.',
  'هنبعت طلبك للمحل وهتقدر تتابع الموافقة برقم الطلب.':'After you send your order, use its number to track approval.',
  'تجربة الفاتورة':'Preview receipt','تأكيد وإرسال الطلب':'Place order','تعديل الطلب':'Edit order',
  'متابعة الإرسال':'Resume order','لسه محتاجين نتأكد إن الطلب وصل. جرّب تاني بنفس رقم العملية عشان الطلب ما يتكررش.':'We’re checking whether the restaurant received your order. Resume to retry without placing a duplicate.',
  'التحقق من وصول الطلب':'Check order status','فعّل تخزين المتصفح عشان نقدر نحفظ فاتورتك.':'Enable browser storage to save your receipt.',
  'بنتأكد من طلبك…':'Checking your order…','مفيش طلب مسجّل. تقدر تبعته دلوقتي.':'No order found. You can submit it now.',
  'مش قادرين نأكد وصول الطلب. لما الاتصال يرجع، كمّل بنفس الطلب من غير ما يتكرر.':'We couldn’t confirm delivery. Once online, resume to avoid placing a duplicate.',
  'الفواتير المحفوظة على الجهاز ده':'Receipts saved on this device','طلبك وصل للمحل. هنحدّث الحالة هنا تلقائيًا.':'Order received. This status updates automatically.',
  'المحل وافق على طلبك وبدأ تحضيره.':'Your order was accepted and is being prepared.',
  'ورّي رقم الطلب للكاشير عشان تستلمه.':'Show the cashier your order number to pick it up.',
  'بالهنا والشفا!':'Enjoy your meal!','فاتورة الطلب':'Receipt','الطلب ده للتجربة فقط ومش هيوصل للمحل.':'Preview only. This order won’t be sent.',
  'بنجهّز صورة الفاتورة…':'Creating your receipt…','حفظ صورة الفاتورة':'Save receipt','كل طلباتي':'All orders',
  'إعادة تجهيز الصورة':'Retry image','الاتصال اتقطع. دي آخر حالة محفوظة، وهنحاول تاني تلقائيًا.':'Offline. Showing the last saved status. We’ll retry automatically.',
  'شيلنا من السلة أصناف مبقتش متاحة':'Unavailable items removed from your cart','المنيو اتحدّث. راجع المكونات والأسعار قبل ما تأكد.':'Menu updated. Check the ingredients and prices before ordering.',
  'في صنف محتاج تعديل. راجع السلة وحاول تاني.':'Check the items in your cart and try again.',
  'اختار من صنف واحد لـ 24 صنف في الطلب.':'Choose 1 to 24 different items per order.',
  'راجع طريقة الاستلام ورقم الترابيزة.':'Check your pickup option and table number.',
  'اكتب ملاحظة لحد 180 حرف.':'Use up to 180 characters for your note.',
  'الكمية من 1 لـ 99 لكل صنف.':'Choose 1 to 99 per item.',
  'صنف من طلبك مبقاش متاح. راجع السلة.':'An item is unavailable. Check your cart.',
  'في مكونات كتير في ساندوتش واحد. راجع التركيبة.':'Too many ingredients. Check your burger.',
  'قسّم الكمية على طلبين لو أكتر من 150 قطعة.':'Split more than 150 items into separate orders.',
  'طلب غير مسموح.':'Request denied.','الطلب كبير جدًا.':'Order too large.','بيانات الطلب غير صالحة.':'Invalid order details.',
  'طلب غير صالح.':'Invalid request.','راجع رقم العملية.':'Check your order reference.','الطلب مش مسجّل.':'Order not found.',
  'السلة فاضية.':'Your cart is empty.','المنيو اتغيّر. راجع السلة والأسعار قبل التأكيد.':'Menu updated. Review your cart and prices.',
  'الأسعار اتغيّرت. حدّث الصفحة وراجع الإجمالي.':'Prices changed. Refresh and check your total.',
  'طلبات كتير في نفس الوقت. جرّب كمان دقيقة.':'Too many orders. Try again in a minute.',
  'المحل مغلق حاليًا. السلة محفوظة لحد ما يفتح.':'Ordering is paused. Your cart is saved.',
  'رقم العملية مستخدم بالفعل. راجع طلباتك.':'Order reference already used. Check your orders.',
  'تعذّر الاتصال بالمحل. حاول تاني.':'Unable to reach the restaurant. Try again.',
  'الاتصال بالمحل مش متاح دلوقتي.':'Unable to reach the restaurant right now.',
  'مقدرناش نكمّل العملية.':'We couldn’t complete this request.','تعذر إتمام العملية.':'Please try again.',
  'تفاصيل الفاتورة مبقتش متاحة.':'Receipt details are no longer available.',
  'المكونات':'Ingredients','بنتأكد من استقبال الطلبات…':'Checking if ordering is available…',
  'اتصال الكاشير متوقف مؤقتًا. سلتك محفوظة.':'The cashier is temporarily offline. Your cart is saved.',
  'بنعيد الاتصال بالمحل. سلتك محفوظة.':'Reconnecting to the restaurant. Your cart is saved.',
  'بانتظار التسعير':'Price pending','تجربة فقط · لم يُرسل الطلب':'Preview only',
  'بورسعيد  ·  طرح البحر  ·  مول الجراج':'Port Said · Tarh El Bahr · El Garage Mall',
  'رقم الطلب':'Order number','الصنف':'Item','العدد':'Qty','السعر':'Price','المجموع':'Subtotal',
  'سعر الوحدة عند الكاشير':'Unit price pending','سعر الوحدة بمعرفة الكاشير':'Unit price set by the cashier',
  'ملاحظات الطلب':'Order notes','نسخة تجريبية · غير صالحة للاستلام':'Preview only · Not valid for pickup',
  'لم يتم قبول الطلب':'Order declined','الدفع عند الكاشير · ليست إيصال دفع':'Pay at the counter · Not proof of payment'
 }))
 const arabic=/[\u0600-\u06ff]/
 // Use English names provided by the restaurant for new and edited dishes.
 const names=new Map()
 let version=-1
 function refreshNames(){
  if(version===menuVersion)return
  version=menuVersion
  names.clear()
  for(const p of initialBurgers)names.set(p.name,p.en)
  for(const p of items){
   if(!p.en||arabic.test(p.en)||!arabic.test(p.name))continue
   if(p.type==='fries'&&initialFries.some(f=>f.name===p.name&&f.en===p.en))continue
   names.set(p.name,p.en)
  }
 }
 const commands=[
  ['شيل طبقة ','Remove layer'],['ارفع ','Move up'],['نزّل ','Move down'],['شيل ','Remove'],
  ['ضيف ','Add'],['اعرض ','View'],['حذف ','Remove'],['سعر ','Price for'],['من غير ','Without'],
  ['بحساب ','Priced as'],['إضافات مدفوعة ','Paid extras'],['ترابيزة ','Table'],
  ['عدد القطع ','Items ×'],['طلب رقم ','Order'],['وصل طلبك رقم ','Order received ·'],
  ['فاتورة الطلب ','Receipt']
 ]
 function phrase(s){
  if(!arabic.test(s))return s
  if(names.has(s))return names.get(s)
  if(copy.has(s))return copy.get(s)
  if(/^\d[\d,]* ج\.م$/.test(s))return s.slice(0,-4)+' EGP'
  if(s.endsWith('.'))return phrase(s.slice(0,-1))+'.'
  if(s.startsWith('أضف ')&&s.endsWith(' للسلة'))return 'Add '+phrase(s.slice(4,-6))+' to cart'
  if(s.startsWith('ضفنا ')&&s.endsWith(' للسلة'))return 'Added '+phrase(s.slice(5,-6))+' to cart'
  if(s.startsWith('الإجمالي '))return 'Total '+s.slice('الإجمالي '.length)
  if(/^\d+ × /.test(s)){
   if(s.includes(' · الإجمالي '))return s.split(' · الإجمالي ').map(phrase).join(' · Total ')
   if(/، \d+ × /.test(s))return s.split(/، (?=\d+ × )/).map(phrase).join(', ')
   const row=s.match(/^(\d+ × )(.+?) ([\d,]+ EGP|Price pending)(.*)$/)
   if(row)return row[1]+phrase(row[2])+' '+row[3]+(row[4].trim()?' '+phrase(row[4].trim()):'')
  }
  if(s.includes('، '))return s.split('، ').map(phrase).join(', ')
  if(s.includes(' + '))return s.split(' + ').map(phrase).join(' + ')
  if(s.includes(' · '))return s.split(' · ').map(phrase).join(' · ')
  if(s.endsWith(' ·'))return phrase(s.slice(0,-2))+' ·'
  if(s.startsWith('إضافات — '))return 'Extras — '+phrase(s.slice(9))
  for(const [prefix,en] of commands)if(s.startsWith(prefix))return en+' '+phrase(s.slice(prefix.length))
  return s
 }
 function localize(value){
  const text=String(value)
  if(!arabic.test(text))return text
  refreshNames()
  const trimmed=text.trim()
  const output=phrase(trimmed)
  return trimmed===text?output:text.replace(trimmed,()=>output)
 }
 window.mamaReceiptText=localize
 document.title='Mama Burger Menu | Port Said, Egypt'
 const description=document.querySelector('meta[name=description]')
 if(description)description.content='Explore the Mama Burger menu and prices in Port Said. Choose burgers and fries or build your own burger at El Garage Mall, Tarh El Bahr Street.'
 const attrs=['aria-label','title','alt','placeholder']
 function attribute(el,key){
  const original=el.getAttribute(key)
  if(!original||!arabic.test(original))return
  const output=localize(original)
  if(original!==output)el.setAttribute(key,output)
 }
 function translate(node){
  if(node.nodeType===3){
   if(!arabic.test(node.data))return
   const output=localize(node.data)
   if(output!==node.data)node.data=output
   return
  }
  if(node.nodeType!==1||node.nodeName==='svg'||node.matches('[data-en],#openPrefs,#preferences,footer,.tape,script,style'))return
  for(const key of attrs)attribute(node,key)
  // Notes, customer fields and free-form rejection messages stay verbatim.
  if(node.matches('textarea,.billStatus.rejected p'))return
  for(let child=node.firstChild;child;child=child.nextSibling){
   if(child.nodeType===3&&node.classList.contains('customerNote'))continue
   translate(child)
  }
 }
 translate(document.body)
 // Only new markup in interactive areas. Never observe scroll, styles, classes,
 // or our own text changes, and never scan the page again while it is in use.
 const observer=new MutationObserver(records=>{
  for(const change of records){
   if(change.type==='attributes')attribute(change.target,change.attributeName)
   else for(const child of change.addedNodes)if(child.isConnected)translate(child)
  }
 })
 for(const node of document.querySelectorAll('#themeToggle,.mobileMenu,.filters,#products,#friesProducts,#studio,#show,#cart,#toast,#myTickets,#shopGate')){
  observer.observe(node,{childList:true,subtree:true,attributeFilter:attrs})
 }
})()
