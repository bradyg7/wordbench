import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {markdownToHtml, compareVersions} from '../src/markdown.ts'
import {parseRelease,STABLE_DOWNLOAD} from '../../distribution/release.mjs'
import {pictures,pictureFiles,fontFiles,widths} from './pictures.mjs'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const production=process.argv[2]==='production'
assert(production || process.argv[2]==='preview','Select preview or production')
const out=production?'site/dist':'site/preview'
const meta=parseRelease(JSON.parse(read('release.json')))
assert(meta.status==='published' && /^\d+\.\d+\.\d+$/.test(meta.version) && meta.downloadUrl===STABLE_DOWNLOAD && meta.minimumWindows==='10' && meta.bytes,'Review changed platform or release metadata')
const origin='https://bradyg7.github.io'
const mission=read('site/current/mission.txt').trim()
// Generated from the Bible database by make-verse.mjs. Each phrase must be a word-for-word part of it.
const verse=JSON.parse(read('site/current/verse.json'))
const base='/wordbench-releases/'
const pages=['','purpose','download','development','support','releases','privacy']
const labels=['Home','Our purpose','Download','Development','Support Wordbench','Release history','Privacy']
const path=i=>base+(i?pages[i]+'/':'')
const contact='wordbenchapp@outlook.com'
const urls={'#home':base,'#our-purpose':path(1),'https://bradyg7.github.io/wordbench-releases/releases/':path(5)}
const copy=read('site/current/copy.md')
 .replaceAll('{{mission}}',mission).replaceAll('{{version}}',meta.version)
 .replaceAll('{{minimum}}',meta.minimumWindows).replaceAll('{{size}}',(meta.bytes/1e6).toFixed(1))
 .replaceAll('{{verse}}',verse.text)
 .replace(/\{\{verse: (.+?)\}\}/g,(_,phrase)=>{assert(verse.text.includes(phrase),'Not in '+verse.reference+': '+phrase);return phrase})
 .trim().split(/\n## (?:Our Purpose|Download|Development|Support)\n/)
assert.equal(copy.length,5)
const versions=fs.readdirSync('docs/releases').filter(n=>/^\d+\.\d+\.\d+\.md$/.test(n)).map(n=>n.replace(/\.md$/,'')).filter(v=>compareVersions(v,meta.version)<=0).sort((a,b)=>compareVersions(b,a))
assert.equal(versions[0],meta.version)

function render(md){
 return markdownToHtml(md.replace(/^### /gm,'## '),2)
 .replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,url)=>{
 const href=urls[url]||url
 assert(href==='mailto:'+contact||Object.values(urls).includes(href)||href===STABLE_DOWNLOAD||versions.some(v=>href==='https://github.com/bradyg7/wordbench-releases/releases/tag/v'+v),'Unknown link '+url)
 return '<a '+(href===STABLE_DOWNLOAD?'class="button" ':'')+'href="'+href+'">'+label+'</a>'
 }).replace(/<p>&gt; (.*?)<\/p>/,'<blockquote>$1</blockquote>')
}
// A page's words in the order they are written. Each piece is placed once, and none may be left over.
function words(md){
 // The converter drops a heading with nothing under it, so each piece is converted with a line beneath it.
 const queue=md.trim().split(/\n{2,}/).map(piece=>render(piece+'\n\n.').replace(/\n?<p>\.<\/p>$/,''))
 const take=(tag,cl)=>{
  const next=queue.shift()
  assert(next?.startsWith('<'+tag+'>'),'Expected '+tag+', found '+next)
  return cl?next.replace('<'+tag,'<'+tag+' class="'+cl+'"'):next
 }
 return {take,p:n=>Array.from({length:n},()=>take('p')).join(''),left:()=>queue.length,next:()=>queue[0],done:html=>{assert.equal(queue.length,0,'Unplaced words: '+queue[0]);return html}}
}
function picture(name,first){
 const url=w=>base+'pictures/'+name+'-'+w+'.webp'
 return '<img src="'+url(1536)+'" srcset="'+widths.map(w=>url(w)+' '+w+'w').join(', ')+'" sizes="(max-width: 900px) 190vw, 100vw" width="1536" height="1024" alt="'+pictures[name][1]+'"'+(first?' fetchpriority="high"':' loading="lazy"')+'>'
}
const scene=(name,kind,text='',first=false)=>'<section class="scene '+name+(kind?' '+kind:'')+'">'+(text?'<div class="words">'+text+'</div>':'')+picture(name,first)+'</section>'
const letter=text=>'<div class="letter">'+text+'</div>'

function home(w){
 const opening=scene('morning','shade opening',w.take('h1')+w.take('p')+w.take('p'),true)
 const books=w.take('ul','books').replace(/<li><strong>(.*?)<\/strong> /g,'<li><strong>$1</strong> ')
 const phrase=()=>w.take('p','verse')
 return opening
 +'<section class="scene bench">'+picture('bench')+books+'</section>'
 +'<section class="scene cleared"><div class="words">'+w.take('h2')+w.take('p')+'</div>'+picture('table')+'</section>'
 +scene('doorway','','<blockquote class="verse">'+w.take('p')+'</blockquote><p>'+verse.reference+'</p>')
 +scene('elder','shade low',phrase())+scene('elder-screen','screen')
 +scene('walk','ink',phrase())+scene('walk-screen','screen')
 +scene('night','',phrase())+scene('night-screen','screen')
 +scene('rise','shade low',phrase())+scene('rise-screen','screen')
 +scene('group','',w.take('p')+w.take('p'))
 +scene('group-screen','screen low',w.take('h2'))
 +scene('train','shade low ending',w.take('h2')+w.take('p'))
}
function purpose(w){
 return scene('dawn','shade opening',w.take('h1')+w.take('p'),true)
 +'<section class="day">'+letter(w.take('h2').replace('<h2>','<h2 id="why-i-started-wordbench">')+w.p(4))+'</section>'
 +scene('margins')
 +'<section class="day">'+letter(w.p(2)+w.take('p','big')+w.p(2))+w.take('blockquote')+letter(w.p(3))+'</section>'
 +'<section class="day shelf">'+picture('years')+letter(w.p(2)+w.take('p','big')+w.p(1))+'</section>'
 +scene('chairs','shade',w.p(2))
 +'<section class="night-ground">'+letter(w.p(1)+w.take('p','big')+w.p(1)+w.take('p','signature')+render('[Download for Windows]('+STABLE_DOWNLOAD+')'))+'</section>'
}
const download=w=>scene('porch','shade opening',w.take('h1')+w.p(2)+w.take('ul')+w.take('p'),true)
function development(w){
 const opening=scene('mend','shade opening',w.take('h1')+w.take('p'),true)
 let entries=''
 while(w.next()?.startsWith('<h2>')){
  const heading=w.take('h2'),date=w.take('p','when').replace(' · ','<br>')
  let text=''
  // The last line of the journal is the link to every release, not part of the last entry.
  while(w.left()>1 && !w.next().startsWith('<h2>'))text+=w.next()==='<p>---</p>'?(w.take('p'),''):w.take('p')
  entries+='<article>'+date+'<div>'+heading+text+'</div></article>'
 }
 return opening+'<section class="day journal">'+entries+'<div class="after">'+w.take('p')+'</div></section>'
}
// Support, Release history and Privacy: a shorter picture, then plain reading.
const plain=(name,opening,text)=>scene(name,'shade opening short',opening,true)+'<section class="day">'+letter(text)+'</section>'
function support(w){
 const opening=w.take('h1')
 let text=''
 while(w.left())text+=w.take(w.next().startsWith('<h2>')?'h2':'p')
 return plain('chairs',opening,text)
}
const history=versions.map((v,i)=>'<details id="v'+v+'"'+(i?'':' open')+'><summary>'+v+'</summary>'+markdownToHtml(read('docs/releases/'+v+'.md'),2)+'</details>').join('')
const page=(make,md)=>{const w=words(md);return w.done(make(w))}
const bodies=[page(home,copy[0]),page(purpose,copy[1]),page(download,copy[2]),page(development,copy[3]),page(support,copy[4]),
 plain('above','<h1>Release history</h1>','<p>These entries describe each release, newest first. The current Download page lists Windows only.</p>'+history),
 plain('doorway','<h1>Privacy</h1>',render(read('site/current/privacy.md')))]
const files=new Map()
const style=read('site/current/style.css')
// Browsers keep style.css for a while. A new address for new contents stops them pairing an old copy with a new page.
const styleUrl=base+'style.css?v='+createHash('sha256').update(style).digest('hex').slice(0,12)
for(const [i,body] of bodies.entries()){
 const title=body.match(/<h1>(.*?)<\/h1>/)[1]
 const desc=i?body.match(/<p>(.*?)<\/p>/)[1].replace(/<[^>]+>/g,''):mission
 const link=(j,label=labels[j],cl='')=>'<a'+(cl?' class="'+cl+'"':'')+' href="'+path(j)+'"'+(j===i?' aria-current="page"':'')+'>'+label+'</a>'
 const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${production?'index,follow':'noindex,nofollow'}">${production?'<link rel="canonical" href="'+origin+path(i)+'">':''}<title>${title} · Wordbench</title>
<meta name="description" content="${desc.replaceAll('"','&quot;')}"><meta name="theme-color" content="#14100d"><link rel="preload" href="${base}oldstandard400.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${styleUrl}"></head>
<body class="${pages[i]||'home'}"><a class="skip" href="#main">Skip to content</a>
<header><nav aria-label="Main">${link(0,'Wordbench','brand')}<div>${link(1)}${link(3)}${link(2)}</div></nav></header>
<main id="main" tabindex="-1">${body}</main>
<footer><nav aria-label="Footer">${[1,2,3,5,4,6].map(n=>link(n)).join('')}</nav></footer></body></html>`
 const emailLink='<a href="mailto:'+contact+'">'+contact+'</a>'
 assert.equal(html.split(emailLink).length-1,pages[i]==='support'?1:0)
 assert(!/private review|session 0|\w@\w|C:\\|donat|financially|<script|<form|style=|\.txt\b|\bsecret\b|\[.+?\]\(/i.test(html.replace(emailLink,'')),'Review content for '+labels[i])
 assert(!html.includes('{{') && !html.includes('undefined'))
 if(i<2) assert.equal(body.split(mission).length,2)
 files.set(path(i).slice(base.length)+'index.html',html)
}
files.set('style.css',style)
files.set('release.json',JSON.stringify(meta,null,2)+'\n')
for(const name of pictureFiles)files.set(name,fs.readFileSync('site/current/'+name))
for(const name of fontFiles)files.set(name,fs.readFileSync('site/current/fonts/'+name))
if(production){
 files.set('.nojekyll','')
 files.set('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map((_,i)=>'<url><loc>'+origin+path(i)+'</loc></url>').join('\n')+'\n</urlset>\n')
}
if(fs.existsSync(out)){
 for(const f of fs.readdirSync(out,{recursive:true}))assert(files.has(f.replaceAll('\\','/'))||[...pages,'pictures'].includes(f),'Unexpected output '+f)
}
for(const [name,data] of files){
 fs.mkdirSync(out+'/'+name.slice(0,name.lastIndexOf('/')+1),{recursive:true})
 fs.writeFileSync(out+'/'+name,data)
}
console.log(files.size,'files,',versions.length,'releases')
