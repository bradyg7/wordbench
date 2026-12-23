import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

const scratch=fs.mkdtempSync(join(tmpdir(),'wordbench-site-test-'))
try{
  for(const p of ['site/current','site/src/markdown.ts','distribution/release.mjs','docs/releases']){
    fs.cpSync(p,join(scratch,p),{recursive:true})
  }
  const read=p=>fs.readFileSync(join(scratch,p),'utf8')
  const run=(mode='production')=>spawnSync(process.execPath,['site/current/build.mjs',mode],{cwd:scratch,encoding:'utf8'})
  const save=r=>fs.writeFileSync(join(scratch,'release.json'),JSON.stringify(r))
  const current=JSON.parse(fs.readFileSync('release.json'))
  save(current)
  assert.equal(run('preview').status,0)
  assert(read('site/preview/index.html').includes('noindex,nofollow'))
  assert(!fs.existsSync(join(scratch,'site/preview/sitemap.xml')))
  const next={...current,version:'999.8.7',bytes:23000000}
  save(next)
  assert.notEqual(run().status,0,'Missing release notes must stop the build')
  fs.writeFileSync(join(scratch,'docs/releases/999.8.7.md'),'## Fixed\n\n- Synthetic release.')
  save(current)
  assert.equal(run().status,0)
  assert(!read('site/dist/releases/index.html').includes('Synthetic release'))
  save(next)
  const copy=join(scratch,'site/current/copy.md')
  fs.writeFileSync(copy,fs.readFileSync(copy,'utf8').replace('### Why a failed save','### Journal test\n\nJanuary 1, 2030 · Released in Bible Workbench 999.8.7\n\n[Release](https://github.com/bradyg7/wordbench-releases/releases/tag/v999.8.7) details.\n\n### Why a failed save'))
  assert.equal(run().status,0)
  assert(read('site/dist/development/index.html').includes('tag/v999.8.7'))
  const html=read('site/dist/download/index.html')
  assert(html.includes('Bible Workbench 999.8.7') && html.includes('23.0 MB') && html.includes('tag/v999.8.7'))
  assert(read('site/dist/development/index.html').includes('tag/v0.3.2'))
  for(const change of [{bytes:0},{status:'unavailable'},{minimumWindows:'12'},{downloadUrl:'https://invalid.invalid'}]){
    save({...next,...change})
    assert.notEqual(run().status,0)
  }
  save(next)
  const styleLink=()=>read('site/dist/index.html').match(/style\.css\?v=[a-f0-9]{12}/)[0]
  const before=styleLink()
  fs.appendFileSync(join(scratch,'site/current/style.css'),'\n/* changed */\n')
  assert.equal(run().status,0)
  assert.notEqual(styleLink(),before,'Changed styles must get a new address')
  console.log('Preview isolation, style refresh, release refresh, history and invalid records passed')
}finally{
  fs.rmSync(scratch,{recursive:true,force:true})
}
