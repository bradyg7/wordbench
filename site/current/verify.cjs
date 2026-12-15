const {chromium}=require('playwright'), assert=require('node:assert/strict')
const root='http://127.0.0.1:43858/wordbench-releases/'
const versions=require('node:fs').readdirSync('docs/releases').map(f=>f.replace(/\.md$/,''))
const installer='https://github.com/bradyg7/wordbench-releases/releases/latest/download/Bible-Workbench-setup.exe'
// Check the text and its containing block. Centered headings alone miss offset prose.
function centeredText(){
 const midpoint=document.documentElement.clientWidth/2
 return [...document.querySelectorAll('main :is(h1,h2,p,blockquote,summary,li,em,strong)')].every(el=>{
   const r=el.getBoundingClientRect()
   if(!r.width||getComputedStyle(el).display==='inline')return true
   return getComputedStyle(el).textAlign==='center' &&
     getComputedStyle(el,'::first-letter').float==='none' &&
     Math.abs(r.left+r.width/2-midpoint)<1
 })
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const c=await b.newContext({javaScriptEnabled:false,acceptDownloads:false})
 const p=await c.newPage()
 p.setDefaultTimeout(4000)
 const bad=[],links=new Set()
 p.on('response',r=>{if(r.status()>=400)bad.push(r.status())})
 p.on('requestfailed',r=>{if(!r.isNavigationRequest())bad.push('failed')})
 for(const path of ['','purpose/','download/','development/','support/','privacy/','releases/']){
 const r=await p.goto(root+path)
 assert.equal(r.status(),200)
 assert.equal(await p.locator('h1').count(),1)
 assert.equal(await p.locator('script:not([src="/wordbench-releases/theme.js"]),form,#theme:visible').count(),0)
 const email=p.locator('a[href^="mailto:"]')
 assert.equal(await email.count(),path==='support/'?1:0)
 if(path==='support/'){
  assert.equal(await email.textContent(),'wordbenchapp@outlook.com')
  assert.equal(await email.getAttribute('href'),'mailto:wordbenchapp@outlook.com')
 }
 for(const url of await p.locator('a').evaluateAll(as=>as.map(a=>a.href)))links.add(url)
 if(!path||path==='download/'||path==='purpose/')assert.equal(await p.locator('main .button').getAttribute('href'),installer)
 if(path==='releases/')await p.evaluate(()=>document.querySelectorAll('details').forEach(el=>el.open=true))
 for(const width of [1440,1024,881,768,390,320,1280]){
 await p.setViewportSize({width,height:width===390?844:900})
 await p.evaluate(z=>{document.body.style.zoom=z},width===1280?'2':'1')
 await p.evaluate(()=>document.fonts.ready)
 assert(await p.evaluate(centeredText),'centered text '+(path||'home')+' '+width)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+width)
 }
 await p.evaluate(()=>document.body.style.zoom='1')
 await p.keyboard.press('Tab')
 assert(await p.locator('.skip:focus-visible').count())
 await p.keyboard.press('Enter')
 assert(await p.locator('main:focus').count())
 console.log(path||'home','layout and skip passed')
 }
 for(const url of links){
 if(!url.startsWith(root)){assert(['mailto:wordbenchapp@outlook.com',installer,...versions.map(v=>'https://github.com/bradyg7/wordbench-releases/releases/tag/v'+v)].includes(url));continue}
 const r=await p.goto(url)
 if(r)assert.equal(r.status(),200)
 if(new URL(url).hash)assert.equal(await p.locator(new URL(url).hash).count(),1)
 }
 await p.goto(root)
 await p.reload()
 for(let i=0;i<7;i++){
 await p.keyboard.press('Tab')
 assert(await p.evaluate(()=>{const e=document.activeElement;return e.matches('a:focus-visible')&&parseFloat(getComputedStyle(e).outlineWidth)>=3}))
 }
 assert.equal(await p.locator(':focus').getAttribute('href'),installer)
 assert.equal(await p.locator('main a[href*="/purpose/"]').count(),1)
 await p.keyboard.press('Tab')
 await p.keyboard.press('Tab')
 await p.keyboard.press('Enter')
 await p.waitForURL(root+'purpose/#why-i-started-wordbench')
 await p.goBack()
 assert.equal(p.url(),root)
 const t=await b.newPage({colorScheme:'dark'})
 t.on('pageerror',()=>bad.push('script'))
 await t.goto(root)
 const menu=t.locator('#theme')
 const bg=()=>t.evaluate(()=>getComputedStyle(document.body).backgroundColor)
 const dark=await bg()
 assert.equal(dark,'rgb(33, 25, 21)')
 await menu.getByRole('radio',{name:'Light'}).check()
 await t.locator('header a[href$="/purpose/"]').click()
 assert.equal(await bg(),'rgb(252, 248, 239)')
 await t.emulateMedia({colorScheme:'light'})
 await menu.getByRole('radio',{name:'Light'}).focus()
 await t.keyboard.press('ArrowRight')
 assert.equal(await bg(),dark)
 await menu.getByRole('radio',{name:'System'}).check()
 assert.notEqual(await bg(),dark)
 const slider=()=>menu.evaluate(m=>getComputedStyle(m.querySelector('label'),'::before').transitionDuration)
 assert.notEqual(await slider(),'0s')
 await t.emulateMedia({reducedMotion:'reduce'})
 assert.equal(await slider(),'0s')
 for(const name of ['Dark','Light','System']){
 await menu.getByRole('radio',{name}).check()
 const delta=await menu.evaluate(m=>{
 const first=m.querySelector('label'),selected=m.querySelector(':checked').parentElement
 return new DOMMatrix(getComputedStyle(first,'::before').transform).m41+first.getBoundingClientRect().left-selected.getBoundingClientRect().left
 })
 assert(Math.abs(delta)<1,name+' selector')
 }
 await t.emulateMedia({reducedMotion:'no-preference'})
 await t.goto(root)
 const secondary=t.locator('.actions .text-link')
 await secondary.hover()
 assert.equal(await secondary.evaluate(e=>getComputedStyle(e).textDecorationLine),'underline')
 await t.mouse.move(0,0)
 await t.locator('.actions .button').focus()
 await t.keyboard.press('Tab')
 assert(await secondary.evaluate(e=>e.matches(':focus-visible')&&getComputedStyle(e).textDecorationLine==='underline'&&getComputedStyle(e).outlineStyle==='solid'))
 const readingStyles=new Map()
 let lowest=100
 for(const colorScheme of ['light','dark']){
 await t.emulateMedia({colorScheme})
 for(const path of ['','purpose/','development/','support/','download/','privacy/','releases/']){
 await t.goto(root+path)
 for(const width of [320,360,390,430,544,545,768,880,881,1023,1024,1280,1440,1920]){
 await t.setViewportSize({width,height:800})
 await t.evaluate(()=>document.fonts.ready)
 assert(await t.evaluate(centeredText),'centered text '+(path||'home')+' '+width+' '+colorScheme)
 if(!path)assert(await t.evaluate(()=>{
 const center=s=>{let r=document.querySelector(s).getBoundingClientRect();return r.left+r.width/2}
 return Math.abs(center('.actions .button')-center('h1'))<1 && Math.abs(center('.actions .button')-center('.actions a[href$="/download/"]'))<1
 }),'center '+width)
 if(path==='purpose/') assert(await t.evaluate(()=>{
 const signature=document.querySelector('.purpose .closing+p+p:last-of-type')
 if(signature?.textContent!=='Brady Gilder, Founder')return false
 const end=document.querySelector('.purpose>p:last-of-type+.end-download a')
 return end && Math.abs(end.getBoundingClientRect().left+end.offsetWidth/2-document.documentElement.clientWidth/2)<1
 }),'story download alignment '+width)
 if(path==='purpose/'||path==='development/'){
 const reading=await t.evaluate(()=>{
 const main=document.querySelector('main')
 const style=(el,pseudo)=>getComputedStyle(el,pseudo)
 const opener=main.querySelector('.date+p')||main.querySelector('h2+p')
 const divider=main.querySelector('hr')
 return [main.offsetWidth,style(main).lineHeight,style(main.querySelector('h1')).textAlign,
 style(main.querySelector('h2'),'::before').width,style(opener,'::first-letter').fontSize,
 style(opener,'::first-letter').color,style(divider,'::before').content,style(divider).marginTop]
 })
 if(path==='purpose/')readingStyles.set(width,reading)
 else{
 assert.deepEqual(reading,readingStyles.get(width),'journal typography '+width)
 assert(await t.evaluate(()=>Array.from(document.querySelectorAll('main h2')).every(h=>{
 const date=h.nextElementSibling
 return date.matches('.date')&&getComputedStyle(date).textAlign==='center'&&getComputedStyle(date,'::first-letter').float==='none'
 })))
 }
 }
 const secondaryCount=({'':2,'development/':1,'download/':1})[path]||0
 assert.equal(await t.locator('main .text-link').count(),secondaryCount)
 assert(await t.evaluate(()=>Array.from(document.querySelectorAll('main a:not(.button)')).every(a=>{
 const style=getComputedStyle(a)
 return a.matches('.text-link')?a.getBoundingClientRect().height>=44&&getComputedStyle(a,'::after').content.includes('→'):style.textDecorationLine==='underline'
 })),path+' link treatment')
 const [fits,contrast]=await t.evaluate(()=>{
 const lum=s=>s.match(/\d+/g).slice(0,3).map(x=>x/255).reduce((sum,x,i)=>sum+[.2126,.7152,.0722][i]*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4),0)
 let min=100
 for(const el of document.querySelectorAll('a,p,h1,h2,em,blockquote,strong,#theme span,summary,li')){
 let parent=el
 while(getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement
 const ratio=(lum(getComputedStyle(el).color)+.05)/(lum(getComputedStyle(parent).backgroundColor)+.05)
 min=Math.min(min,Math.max(ratio,1/ratio))
 }
 return [document.documentElement.scrollWidth<=innerWidth,min]
 })
 assert(fits,path+width+colorScheme)
 lowest=Math.min(lowest,contrast)
 }
 }
 }
 console.log('minimum sampled contrast',lowest)
 assert(lowest>=4.5)
 assert.deepEqual(bad,[])
 for(const path of ['baseline/','site/src/copy.md','../','06-preview.md'])assert.equal((await c.request.get(root+path)).status(),404)
 console.log(links.size,'unique links, keyboard, private paths passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
