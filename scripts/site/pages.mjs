import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {parseRelease} from '../../distribution/release.mjs'
import {pictureFiles,fontFiles} from '../../site/current/pictures.mjs'

const dir='site/dist'
const root='https://bradyg7.github.io/wordbench-releases/'
const sha=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',['--git-dir=pages.git',...args])
const id=s=>{assert(/^[a-f0-9]{40}$/.test(s));return s}
const head=()=>id(git('rev-parse','refs/heads/gh-pages').toString().trim())
const bytes=(rev,file)=>rev?git('show',id(rev)+':'+file):fs.readFileSync(dir+'/'+file)
function files(rev){
  const list=rev?git('ls-tree','-r','--name-only',id(rev)).toString().trim().split('\n'):
    fs.readdirSync(dir,{recursive:true}).filter(f=>!fs.lstatSync(dir+'/'+f).isDirectory()).map(f=>f.replaceAll('\\','/'))
  for(const file of list){
    assert(/^[a-zA-Z0-9._/-]+$/.test(file) && !file.includes('..') && !file.startsWith('/'))
    if(!rev) assert(fs.lstatSync(dir+'/'+file).isFile())
  }
  if(rev) assert(git('ls-tree','-r',rev).toString().trim().split('\n').every(l=>l.startsWith('100644 blob ')))
  return list.sort()
}
function manifest(rev){
  return files(rev).map(f=>sha(bytes(rev,f))+'  '+f+'\n').join('')
}
function compatible(rev){
  const expected=parseRelease(JSON.parse(fs.readFileSync('release.json')))
  const actual=parseRelease(JSON.parse(bytes(rev,'release.json')))
  assert.equal(expected.status,'published')
  assert.deepEqual(actual,expected,'Release drift. Hold and reconcile.')
}
function check(){
  const routes=['','purpose/','download/','development/','support/','privacy/','releases/']
  const expected=routes.map(p=>p+'index.html').concat(['.nojekyll','sitemap.xml','release.json','style.css',...pictureFiles,...fontFiles])
  assert.deepEqual(files(),expected.sort())
  const map=bytes(null,'sitemap.xml').toString()
  assert.equal(map.split('<loc>').length-1,7)
  const style='<link rel="stylesheet" href="/wordbench-releases/style.css?v='+sha(bytes(null,'style.css')).slice(0,12)+'">'
  for(const p of routes){
    const html=bytes(null,p+'index.html').toString()
    assert(html.includes('<link rel="canonical" href="'+root+p+'">') && html.includes('content="index,follow"'))
    assert(html.includes(style),'Returning visitors could keep old styles on '+(p||'Home'))
    assert(!/noindex|nofollow|<form|private review|localhost|127\.0\.0\.1/i.test(html))
    assert(map.includes('<loc>'+root+p+'</loc>'))
  }
  compatible()
  const m=manifest()
  fs.writeFileSync('candidate.sha256',m)
  console.log('Candidate SHA-256',sha(m))
}
async function live(rev,searchable){
  for(const f of files(rev)){
    const url=root+f.replace(/index.html$/,'')
    let r
    for(let attempt=0;attempt<4;attempt++){
      r=await fetch(url,{signal:AbortSignal.timeout(15000)})
      if(r.status<500)break
      await new Promise(done=>setTimeout(done,1500*(attempt+1)))
    }
    assert.equal(r.status,200,f)
    if(searchable && f.endsWith('.html'))assert(!/noindex|none/i.test(r.headers.get('x-robots-tag')||''))
    assert.equal(sha(Buffer.from(await r.arrayBuffer())),sha(bytes(rev,f)),f)
  }
  console.log('Verified live bytes',rev,sha(manifest(rev)))
}
function stage(mode,before,target,digest){
  assert.equal(head(),id(before),'Pages branch changed')
  assert(/^[a-f0-9]{64}$/.test(digest))
  let tree
  if(mode==='restore'){
    git('merge-base','--is-ancestor',id(target),before)
    assert.equal(sha(manifest(target)),digest)
    compatible(target)
    tree=git('rev-parse',target+'^{tree}').toString().trim()
  }else{
    assert.equal(mode,'publish')
    check()
    assert.equal(sha(manifest()),digest)
    git('read-tree','--empty')
    for(const file of files()){
      const blob=git('hash-object','-w','--no-filters',dir+'/'+file).toString().trim()
      git('update-index','--add','--cacheinfo','100644',id(blob),file)
    }
    tree=git('write-tree').toString().trim()
  }
  const previous=manifest(before)
  fs.writeFileSync('previous.sha256',previous)
  const msg=mode+' '+digest+' source '+id(process.env.GITHUB_SHA)+' previous '+before+' '+sha(previous)
  const next=id(git('-c','user.name=Wordbench site','-c','user.email=actions@users.noreply.github.com','commit-tree',id(tree),'-p',before,'-m',msg).toString().trim())
  assert.equal(sha(manifest(next)),digest)
  git('update-ref','refs/heads/gh-pages',next,before)
  console.log(msg,'new',next)
}
const [mode,before,target,digest]=process.argv.slice(2)
if(mode==='check')check()
else if(mode==='confirm')compatible(head())
else if(mode==='live')await live(head(),before==='publish')
else if(mode==='drill'){
  check()
  const old=head(), prior=sha(manifest(old)), candidate=sha(manifest())
  await live(old,false)
  console.log('Baseline',old,prior)
  assert.throws(()=>stage('publish',old,'','0'.repeat(64)))
  stage('publish',old,'',candidate)
  const first=head()
  assert.throws(()=>stage('restore',old,old,prior))
  assert.throws(()=>stage('restore',first,old,'0'.repeat(64)))
  // A new app release moves the stable installer. Only simulate the prior
  // release inside this disposable clone. Real restore always checks live data.
  const current=fs.readFileSync('release.json')
  try {
    if(!current.equals(bytes(old,'release.json'))){
      const archived=parseRelease(JSON.parse(bytes(old,'release.json')))
      assert.equal(archived.status,'published')
      if(archived.version!==JSON.parse(current).version){
        assert.throws(()=>stage('restore',first,old,prior),/Release drift/)
        console.log('::warning::Previous site targets a different release. Live restore is blocked until reconciled.')
        fs.writeFileSync('release.json',bytes(old,'release.json'))
      }
    }
    stage('restore',first,old,prior)
  }finally{
    fs.writeFileSync('release.json',current)
  }
  assert.equal(manifest(head()),manifest(old))
  stage('publish',head(),'',candidate)
  assert.equal(manifest(head()),manifest(first))
  console.log('Round trip passed')
}else stage(mode,before,target,digest)
