// IDs are also the image filenames. Recipes are ordered from the bottom up.
const ingredients = {
  bun:'عيش البرجر', top:'وش العيش', beef:'سماش لحم', chicken:'تشيكن',
  lettuce:'خس', pickle:'خيار مخلل', onion:'بصل مكرمل', cheese:'صوص جبنة', mama:'صوص ماما',
  mozz:'موتزاريلا', mushrooms:'مشروم فريش', cheetos:'شيتوس', jalapeno:'هالبينو',
  chili:'سويت تشيلي', brisket:'بريسكت مدخن', bbq:'باربيكيو مدخن', turkey:'تركي مدخن',
  ranch:'صوص رانش', rings:'حلقات بصل', gravy:'صوص المشروم', sauce:'صوص'
}
const extras = [
  {id:'sauce',price:20}, {id:'jalapeno',price:20}, {id:'mozz',price:20},
  {id:'rings',price:20}, {id:'gravy',price:30}
].map(x=>({...x,name:ingredients[x.id],type:'extra'}))
const initialFries = [
  ['cheddar','فرايز جبنة شيدر',60,'CHEDDAR','جبنة شيدر سايحة على فرايز مقرمشة.','#ffbb19','#211608'],
  ['sauces','فرايز ميكس صوص',60,'MIX SAUCE','فرايز مقرمشة مع ميكس صوصات ماما.','#ff8159','#2c100b'],
  ['special','فرايز ماما',90,'MAMA','فرايز ماما بخلطتنا الخاصة.','#ac2723','#fff4d3'],
  ['salt','فرايز ملح',50,'CLASSIC','بطاطس مقرمشة مع رشة ملح.','#c8dc85','#182313']
].map(([id,name,price,en,desc,color,ink])=>({id,name,price,en,desc,color,ink,type:'fries'}))
const base='lettuce cheese onion pickle mama'
const initialBurgers = [
 ['original','أوريجينال','Original',115,'beef','قطعة سماش 100 جم',base],
 ['twins','توينز','Twins',140,'beef beef','قطعتين سماش 200 جم',base],
 ['supreme','سوبريم','Supreme',160,'beef beef','قطعتين سماش 200 جم',base+' mozz'],
 ['mushroom','مشروم','Mushroom',160,'beef beef','قطعتين سماش 200 جم',base+' mushrooms'],
 ['crunch','شيتوس','Cheetos',160,'beef beef','قطعتين سماش 200 جم',base+' cheetos'],
 ['chilies','تشيليز','Chilies',160,'beef beef','قطعتين سماش 200 جم',base+' jalapeno chili'],
 ['smoked','بريسكت','Brisket',180,'beef beef','قطعتين سماش','lettuce cheese brisket onion pickle bbq'],
 ['big','بيج','Big',190,'beef beef beef','٣ قطع سماش 300 جم',base],
 ['chick','تشيكن','Chicken',125,'chicken','قطعة تشيكن 100 جم','lettuce cheese turkey pickle ranch'],
 ['double','توينز تشيكن','Twins Chicken',125,'chicken chicken','قطعتين تشيكن 200 جم','lettuce cheese turkey pickle ranch'],
 ['mix','ميكس','Mix',160,'beef chicken','سماش 100 جم وتشيكن 100 جم',base]
].map(([id,ar,en,price,p,desc,t])=>({
  id,name:'ماما '+ar,en:'Mama '+en,price,protein:p.split(' '),desc,withFries:id!=='mix',
  filling:t.split(' '),type:'burger',group:p.includes('chicken')?'chicken':'beef'
}))
// Extra layers are available in the burger builder only.
const seedProducts=[...initialBurgers,...initialFries].map(item=>({...item,available:true,archived:false,image:item.id}))
const items=[],burgers=[],fries=[]
// Match the layers the guest chose, allowing any order. Never infer a price for
// an unlisted ingredient or assume it comes free with a different sandwich.
const custom={id:'custom',name:'برجر من الصفر',type:'burger'}
const allItems=[]
let menuVersion=0
function applyCatalog(snapshot){
 menuVersion=snapshot?.revision||0
 const visible=(snapshot?.products||seedProducts).filter(p=>p.available&&!p.archived)
 items.splice(0,items.length,...visible)
 burgers.splice(0,burgers.length,...visible.filter(p=>p.type==='burger'))
 fries.splice(0,fries.length,...visible.filter(p=>p.type==='fries'))
 allItems.splice(0,allItems.length,...visible,...(burgers.length?[custom]:[]))
}
// Wait for the shop response before displaying products or restoring a saved cart.
applyCatalog(typeof location!=='undefined'&&location.protocol!=='file:'?{revision:-1,products:[]}:
 typeof activeCatalog==='undefined'?null:activeCatalog)
const findItem = id=>allItems.find(i=>i.id===id)
const imgSrc = id=>{
 const key=findItem(id)?.image||(id==='sauce'?'mama':id==='custom'?'hero':id)
 if(key.startsWith('photo-'))return '/api/mama?route=photos/'+key
 return typeof offlineImages==='undefined'?'assets/'+key+'.webp':offlineImages[key]
}
function fullLayers(item){
 // Keep one entry per ingredient for pricing and editing, in the order served.
 const [first,...rest]=item.protein
 const fromRecipe=(...ids)=>ids.filter(k=>item.filling.includes(k))
 return ['bun',...fromRecipe('mama','lettuce','pickle'),first,...fromRecipe('cheese'),...rest,
   ...fromRecipe('mozz','onion','mushrooms','cheetos','jalapeno','chili','brisket','bbq','ranch','turkey','gravy','rings','sauce'),'top']
}
const isProtein=k=>k==='beef'||k==='chicken'
const addonCost = ids=>ids.reduce((sum,k)=>sum+extras.find(e=>e.id===k).price,0)
function quote(seq){
 const middle=seq.filter(k=>k!=='bun'&&k!=='top')
 const protein=middle.filter(isProtein).sort().join(',')
 const candidates=[]
 for(const item of burgers){
   if([...item.protein].sort().join(',')!==protein)continue
   const included=[...item.filling],addons=[]
   let fits=true
   for(const k of middle){
     if(isProtein(k))continue
     const index=included.indexOf(k)
     if(index>=0)included.splice(index,1)
     else if(extras.some(e=>e.id===k))addons.push(k)
     else { fits=false; break }
   }
   if(fits)candidates.push({item,addons,price:item.price+addonCost(addons)})
 }
 return candidates.sort((a,b)=>a.price-b.price||a.addons.length-b.addons.length)[0]||null
}
function priceOf(order){
 if(order.id==='custom')return quote(order.layers)?.price??null
 const item=findItem(order.id)
 return item.price+(item.type==='burger'?addonCost(order.addons):0)
}
function linePrice(order){
 const n=priceOf(order)
 return n==null?null:n*order.qty
}
const totalOf=orders=>orders.some(o=>linePrice(o)==null)?null:orders.reduce((sum,o)=>sum+linePrice(o),0)
const money=n=>n==null?'<bdi class="unlisted">السعر عند الكاشير</bdi>':'<bdi>'+n+' ج.م</bdi>'
const priceText=n=>n==null?'السعر عند الكاشير':n+' ج.م'
