import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {markdownToHtml, compareVersions} from '../src/markdown.ts'
import {parseRelease,STABLE_DOWNLOAD} from '../../distribution/release.mjs'
process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
const production=process.argv[2]==='production'
assert(production || process.argv[2]==='preview','Select preview or production')
const out=production?'site/dist':'site/preview'
const meta=parseRelease(JSON.parse(read('release.json')))
assert(meta.status==='published' && /^\d+\.\d+\.\d+$/.test(meta.version) && meta.downloadUrl===STABLE_DOWNLOAD && meta.minimumWindows==='10' && meta.bytes,'Review changed platform or release metadata')
const origin='https://bradyg7.github.io'
const tag='https://github.com/bradyg7/wordbench-releases/releases/tag/v'+meta.version
const mission=read('site/current/mission.txt').trim()
const base='/wordbench-releases/'
const pages=['','purpose','download','development','support','releases','privacy']
const labels=['Home','Our Purpose','Download','Development','Support Wordbench','Release history','Privacy']
const path=i=>base+(i?pages[i]+'/':'')
const contact='wordbenchapp@outlook.com'
const urls={'#home':base,'#why-i-started-wordbench':path(1)+'#why-i-started-wordbench','#download-wordbench-for-windows':path(2),'https://bradyg7.github.io/wordbench-releases/releases/':path(5)}
const copy=read('site/current/copy.md')
 .replaceAll('{{mission}}',mission).replaceAll('{{version}}',meta.version)
 .replaceAll('{{minimum}}',meta.minimumWindows).replaceAll('{{size}}',(meta.bytes/1e6).toFixed(1)).replaceAll('\r','').trim().split(/\n## (?:Our Purpose|Download|Development|Support)\n/)
assert.equal(copy.length,5)
const versions=fs.readdirSync('docs/releases').filter(n=>/^\d+\.\d+\.\d+\.md$/.test(n)).map(n=>n.replace(/\.md$/,'')).filter(v=>compareVersions(v,meta.version)<=0).sort((a,b)=>compareVersions(b,a))
assert.equal(versions[0],meta.version)
const history=versions.map((v,i)=>'<details id="v'+v+'"'+(i?'':' open')+'><summary>'+v+'</summary>'+markdownToHtml(read('docs/releases/'+v+'.md'),2)+'</details>').join('')
const privacy=render(read('site/current/privacy.md'))
function render(md){
 return markdownToHtml(md.replace(/^### /gm,'## '),2)
 .replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,url)=>{
 const href=urls[url]||url
 assert(href==='mailto:'+contact||Object.values(urls).includes(href)||href===STABLE_DOWNLOAD||versions.some(v=>href==='https://github.com/bradyg7/wordbench-releases/releases/tag/v'+v))
 return '<a '+(href===STABLE_DOWNLOAD?'class="button" ':'')+'href="'+href+'">'+label+'</a>'
 }).replace(/<p>&gt; (.*?)<\/p>/,'<blockquote>$1</blockquote>')
 .replace(/<p><a href="([^"]+)">([^<]+)<\/a><\/p>/g,'<p><a class="text-link" href="$1">$2</a></p>')
 .replace('<h2>Why I started','<h2 id="why-i-started-wordbench">Why I started')
 .replaceAll('<p>---</p>','<hr>')
 .replace(/<p>([A-Z][a-z]+ \d{1,2}, \d{4} · )/g,'<p class="date">$1')
}
const [intro,missionBlock]=copy[0].split('### Our purpose')
assert(!intro.includes('Why Wordbench?'))
const home='<section class="hero">'+render(intro).replace('for yourself</h1>','<em>for yourself</em></h1>').replace('</h1>','</h1><div class="invitation">').replace('<p><a class="button"', '</div><div class="actions"><p><a class="button"')+'</div></section><section class="mission"><h2>Our purpose</h2>'+render(missionBlock)+'</section>'
const purpose=render(copy[1])
 .replace('<p>When I was a new convert','<hr><p>When I was a new convert')
 .replace('<p>That’s where Wordbench began.', '<p class="turn">That’s where Wordbench began.')
 .replace('<p>I still want to do','<hr><p>I still want to do')
 .replace('<p>As a college student','<hr><p>As a college student')
 .replace('<p>More than anything, I want them','<p class="closing">More than anything, I want them')
assert.equal(purpose.split('<hr>').length,4)
const themes=[['auto','System','◐'],['light','Light','☼'],['dark','Dark','☾']]
const switcher='<fieldset id="theme" hidden aria-label="Color theme">'+themes.map(([value,label,symbol])=>
 '<label title="'+label+' theme"><input type="radio" name="palette" value="'+value+'" aria-label="'+label+'"><span><i aria-hidden="true">'+symbol+'</i><b>'+label+'</b></span></label>'
).join('')+'</fieldset>'
const endDownload='<div class="end-download">'+render('[Download for Windows]('+STABLE_DOWNLOAD+')')+'</div>'
const bodies=[home,purpose+endDownload,...copy.slice(2).map(render),'<h1>Release history</h1><p>These entries describe earlier releases. The current Download page lists Windows only.</p>'+history,'<h1>Privacy</h1>'+privacy]
const files=new Map()
for(const [i,body] of bodies.entries()){
 const title=body.match(/<h1>(.*?)<\/h1>/)[1].replace(/<\/?em>/g,'')
 const desc=body.match(/<p>(.*?)<\/p>/)?.[1].replace(/<[^>]+>/g,'')||'Browse Wordbench release notes by version.'
 const link=(j,label=labels[j],cl='')=>'<a class="'+cl+'" href="'+path(j)+'"'+(j===i?' aria-current="page"':'')+'>'+label+'</a>'
 const brand=link(0,'Wordbench','brand')
 const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="${production?'index,follow':'noindex,nofollow'}">${production?'<link rel="canonical" href="'+origin+path(i)+'">':''}<title>${title} · Wordbench</title>
<meta name="description" content="${desc.replaceAll('"','&quot;')}"><script src="${base}theme.js"></script><link rel="stylesheet" href="${base}style.css"></head>
<body><a class="skip" href="#main">Skip to content</a>
<header><nav aria-label="Main">${brand}${switcher}<div>${link(1)}${link(3)}${link(4)}</div>${link(2,'Download','button')}</nav></header>
<main id="main" tabindex="-1" class="${pages[i]||'home'}">${body}</main>
<footer><nav aria-label="Footer">${brand}<div>${[1,3,5,4,6].map(n=>link(n)).join('')}</div></nav></footer></body></html>`
 const emailLink='<a href="mailto:'+contact+'">'+contact+'</a>'
 assert.equal(html.split(emailLink).length-1,pages[i]==='support'?1:0)
 const audited=html.replace(emailLink,'').replace('<script src="'+base+'theme.js"></script>','')
 assert(!/private review|session 0|\w@\w|C:\\|donat|financially|<script|<form|\.txt\b|\bsecret\b|\[.+?\]\(/i.test(audited),'Review content for '+labels[i])
 assert(!html.includes('{{') && !html.includes('undefined'))
 if(i<2) assert.equal(body.split(mission).length,2)
 files.set(path(i).slice(base.length)+'index.html',html)
}
files.set('theme.js',read('site/current/theme.js'))
files.set('style.css',read('site/current/style.css'))
files.set('release.json',JSON.stringify(meta,null,2)+'\n')
for(const font of ['inter400','inter600','literata400','literata500']){
 const name=font+'.woff2'
 files.set(name,fs.readFileSync('site/current/fonts/'+name))
}
if(production){
 files.set('.nojekyll','')
 files.set('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map((_,i)=>'<url><loc>'+origin+path(i)+'</loc></url>').join('\n')+'\n</urlset>\n')
}
if(fs.existsSync(out)){
 for(const f of fs.readdirSync(out,{recursive:true}))assert(files.has(f.replaceAll('\\','/'))||pages.includes(f),'Unexpected output')
}
for(const [name,data] of files){
 fs.mkdirSync(out+'/'+name.slice(0,name.lastIndexOf('/')+1),{recursive:true})
 fs.writeFileSync(out+'/'+name,data)
}
console.log(files.size,'files,',versions.length,'releases')
