const {chromium}=require('playwright'), assert=require('node:assert/strict')
const root='http://127.0.0.1:43858/wordbench-releases/'
const versions=require('node:fs').readdirSync('docs/releases').map(f=>f.replace(/\.md$/,''))
const installer='https://github.com/bradyg7/wordbench-releases/releases/latest/download/Bible-Workbench-setup.exe'
const paths=['','purpose/','download/','development/','support/','privacy/','releases/']
const widths=[320,390,640,768,900,901,1024,1280,1440,1920] // 640 is a 1280px window zoomed to 200%
const bad=[],links=new Set()

const watch=p=>{
 p.setDefaultTimeout(10000)
 p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())})
 p.on('requestfailed',r=>{if(!r.isNavigationRequest())bad.push('failed '+r.url())})
 return p
}
const load=p=>p.evaluate(async()=>{
 for(const i of document.images)i.loading='eager'
 await Promise.all([document.fonts.ready,...[...document.images].map(i=>i.decode())])
})

// Every line of text, with its color and the place it sits on the page.
function textLines(){
 const out=[],walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(walk.nextNode()){
 const t=walk.currentNode
 if(!t.data.trim())continue
 const c=getComputedStyle(t.parentElement),r=document.createRange()
 r.selectNodeContents(t)
 for(const q of r.getClientRects())if(q.width>2&&q.y+scrollY>=0)
 out.push({text:t.data.trim().slice(0,40),color:c.color.match(/[\d.]+/g).map(Number),x:q.x,y:q.y+scrollY,w:q.width,h:q.height})
 }
 return out
}
// Text sits on photographs, so measure it against the real pixels behind it, not a background color.
async function weakest({shots,tall,width,lines}){
 const k=document.createElement('canvas')
 k.width=width;k.height=tall
 const g=k.getContext('2d',{willReadFrequently:true})
 for(const {y,data} of shots){
 const i=new Image()
 i.src='data:image/jpeg;base64,'+data
 await i.decode()
 g.drawImage(i,0,y)
 }
 const lum=c=>{const [r,v,b]=c.map(x=>(x/=255)<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*r+.7152*v+.0722*b}
 return lines.map(l=>{
 const d=g.getImageData(l.x,l.y,Math.ceil(l.w),Math.ceil(l.h)).data,a=[],f=lum(l.color.slice(0,3))
 for(let j=0;j<d.length;j+=28){const v=lum([d[j],d[j+1],d[j+2]]);a.push((Math.max(f,v)+.05)/(Math.min(f,v)+.05))}
 a.sort((x,y)=>x-y)
 return [a[Math.floor(a.length*.02)],l.text] // skip the odd grain of the photograph
 }).sort((x,y)=>x[0]-y[0])[0]
}

async function layout(b,path,width){
 const at=(path||'home')+' '+width
 const c=await b.newContext({viewport:{width,height:({390:844,1920:1200})[width]||900},reducedMotion:'reduce'})
 const p=watch(await c.newPage())
 await p.goto(root+path)
 await load(p)
 if(path==='releases/')await p.evaluate(()=>document.querySelectorAll('details').forEach(el=>el.open=true))
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll '+at+' '+await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>e.tagName+'.'+e.className+' '+Math.round(e.getBoundingClientRect().right)).slice(0,4).join(', ')))
 const lines=await p.evaluate(textLines)
 for(const l of lines)assert(l.x>=0&&l.x+l.w<=width+1,'text cut off '+at+': '+l.text)
 assert(await p.evaluate(()=>Math.max(...[...document.querySelectorAll('header a')].map(a=>a.getBoundingClientRect().bottom))<=document.querySelector('h1').getBoundingClientRect().top),'menu over the heading '+at)
 // Every menu link must be what a click or tap lands on, with nothing lying over it.
 const covered=await p.evaluate(()=>[...document.querySelectorAll('header a,footer a,.button')].filter(a=>{a.scrollIntoView({block:'center'});const r=a.getBoundingClientRect();return [.1,.5,.9].some(x=>document.elementFromPoint(r.x+r.width*x,r.y+r.height/2)?.closest('a')!==a)}).map(a=>a.textContent))
 assert.deepEqual(covered,[],'links that cannot be clicked '+at)
 if(!path)assert(await p.evaluate(()=>[...document.querySelectorAll('.scene>img')].every(e=>Math.abs(e.getBoundingClientRect().width-document.documentElement.clientWidth)<1)),'pictures run edge to edge '+at)
 const small=await p.evaluate(()=>[...document.querySelectorAll('nav a,.button,summary')].filter(e=>{const r=e.getBoundingClientRect();return r.height<24||r.width<24}).map(e=>e.textContent))
 assert.deepEqual(small,[],'small targets '+at)
 // Hide the words, so only what lies behind them is measured.
 await p.evaluate(()=>{const css=document.styleSheets[0];for(const s of ['*','::marker'])css.insertRule(s+'{color:transparent!important;text-decoration-color:transparent!important}',css.cssRules.length)})
 // Chrome cannot capture more than 16384px at once, so tall pages are measured in slices.
 const tall=await p.evaluate(()=>document.documentElement.scrollHeight),shots=[]
 for(let y=0;y<tall;y+=8000){
 const clip={x:0,y,width,height:Math.min(8000,tall-y)}
 shots.push({y,data:(await p.screenshot({fullPage:true,clip,type:'jpeg',quality:95,timeout:30000})).toString('base64')})
 }
 const blank=await c.newPage()
 const [ratio,text]=await blank.evaluate(weakest,{shots,tall,width,lines})
 await c.close()
 assert(ratio>=4.5,'contrast '+ratio.toFixed(2)+' '+at+': '+text)
 return ratio
}

async function page(b,path){
 const c=await b.newContext({javaScriptEnabled:false,acceptDownloads:false,viewport:{width:1440,height:900}})
 const p=watch(await c.newPage())
 const r=await p.goto(root+path)
 assert.equal(r.status(),200)
 assert.equal(await p.locator('h1').count(),1)
 assert.equal(await p.locator('script,form').count(),0)
 const email=p.locator('a[href^="mailto:"]')
 assert.equal(await email.count(),path==='support/'?1:0)
 if(path==='support/'){
 assert.equal(await email.textContent(),'wordbenchapp@outlook.com')
 assert.equal(await email.getAttribute('href'),'mailto:wordbenchapp@outlook.com')
 }
 for(const url of await p.locator('a').evaluateAll(as=>as.map(a=>a.href)))links.add(url)
 const buttons=await p.locator('main .button').evaluateAll(as=>as.map(a=>a.href))
 assert.deepEqual(buttons,Array(({'':2,'purpose/':1,'download/':1})[path]||0).fill(installer))
 assert.equal(await p.locator('img:not([alt]),img:not([width]),img:not([height])').count(),0,'pictures need alt text and a size')
 if(!path)assert(await p.locator('main img').evaluateAll(is=>is.every(i=>i.alt.length>20)),'home pictures need a description')
 assert.equal(await p.locator('header a[aria-current=page]').count(),['','purpose/','download/','development/'].includes(path)?1:0)
 await p.keyboard.press('Tab')
 assert(await p.locator('.skip:focus-visible').count())
 await p.keyboard.press('Enter')
 assert(await p.locator('main:focus').count())
 await p.reload()
 const stops=await p.locator('a,summary').count()
 for(let i=0;i<stops;i++){
 await p.keyboard.press('Tab')
 assert(await p.evaluate(()=>{const e=document.activeElement;return e.matches(':is(a,summary):focus-visible')&&parseFloat(getComputedStyle(e).outlineWidth)>=3}),'focus '+path+i)
 }
 await c.close()
}

;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 let lowest=100
 const jobs=[...paths.map(path=>()=>page(b,path)),
 ...paths.flatMap(path=>widths.map(w=>async()=>{lowest=Math.min(lowest,await layout(b,path,w))}))]
 const failed=[]
 await Promise.all(Array.from({length:6},async()=>{while(jobs.length)await jobs.shift()().catch(e=>failed.push(e))}))
 for(const e of failed)console.error(e.message)
 assert.equal(failed.length,0)
 console.log('layout, menu, focus and pictures passed; weakest contrast',lowest.toFixed(2))
 const p=watch(await (await b.newContext({javaScriptEnabled:false,acceptDownloads:false})).newPage())
 for(const url of links){
 if(!url.startsWith(root)){assert(['mailto:wordbenchapp@outlook.com',installer,...versions.map(v=>'https://github.com/bradyg7/wordbench-releases/releases/tag/v'+v)].includes(url),url);continue}
 const r=await p.goto(url)
 if(r)assert.equal(r.status(),200)
 if(new URL(url).hash)assert.equal(await p.locator('[id="'+new URL(url).hash.slice(1)+'"]').count(),1,url)
 }
 await p.goto(root)
 await p.locator('main a[href*="/purpose/"]').click()
 await p.waitForURL(root+'purpose/**')
 await p.goBack()
 assert.equal(p.url(),root)
 assert.deepEqual(bad,[])
 for(const path of ['baseline/','site/src/copy.md','../','06-preview.md','theme.js'])assert.equal((await p.request.get(root+path)).status(),404)
 console.log(links.size,'unique links and private paths passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
