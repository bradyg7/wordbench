import http from 'node:http'
import fs from 'node:fs'
const preview=process.argv[2]==='preview'
const port=preview?4175:43858
const base='/wordbench-releases/'
const pages=['','purpose/','download/','development/','support/','releases/','privacy/']
import {pictureFiles,fontFiles} from './pictures.mjs'
const assets=['sitemap.xml','release.json','style.css',...pictureFiles,...fontFiles]
const types={xml:'application/xml',css:'text/css',html:'text/html',json:'application/json',webp:'image/webp',woff2:'font/woff2',txt:'text/plain'}
const server=http.createServer((req,res)=>{
 const url=req.url.split('?')[0]
 const part=url.slice(base.length)
 const f=pages.includes(part)?part+'index.html':assets.includes(part)?part:null
 if(req.headers.host!=='127.0.0.1:'+port||!['GET','HEAD'].includes(req.method)||!url.startsWith(base)||!f)return res.writeHead(404).end()
 fs.readFile(new URL((preview?'../preview/':'../dist/')+f,import.meta.url),(err,data)=>{
 if(err)return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':types[f.split('.').pop()],'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
 res.end(data)
 })
})
import {spawn} from 'node:child_process'
server.listen(port,'127.0.0.1',()=>{
 if(preview){console.log('http://127.0.0.1:'+port+base);return}
 const test=spawn(process.execPath,['site/current/verify.cjs'],{stdio:'inherit'})
 test.on('close',code=>{server.close();process.exitCode=code??1})
})
