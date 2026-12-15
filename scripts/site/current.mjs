import fs from 'node:fs'
import assert from 'node:assert/strict'
import {buildRelease} from './fetch-release.mjs'
import {STABLE_DOWNLOAD,STABLE_MAC_DOWNLOAD,DOWNLOAD_PREFIX} from '../../distribution/release.mjs'

const api='https://api.github.com/repos/bradyg7/wordbench-releases/releases/latest'
async function request(url,method='GET'){
  // Limit the read-only job token to the single API request. Asset redirects stay anonymous.
  const options=url===api && process.env.SITE_API_TOKEN
    ? {redirect:'error', headers:{authorization:'Bearer '+process.env.SITE_API_TOKEN}}
    : {}
  let response
  for(let attempt=0;attempt<3;attempt++){
    response=await fetch(url,{method,...options,signal:AbortSignal.timeout(30000)})
    if(response.status!==429 && response.status<500) break
    await response.body?.cancel()
    await new Promise(done=>setTimeout(done,2000*(attempt+1)))
  }
  assert(response.ok, 'Release unavailable: '+response.status)
  return response
}
const latest=await (await request(DOWNLOAD_PREFIX+'latest/download/latest.json')).json()
const record=await (await request(api)).json()
const version=record.tag_name.slice(1)
assert(/^v\d+\.\d+\.\d+$/.test(record.tag_name) && !record.draft && !record.prerelease)
assert.equal(record.name,'Bible Workbench '+version)
assert.equal(latest.version.replace(/^v/,''),version)
const win=latest.platforms['windows-x86_64']
const asset=name=>{
  const a=record.assets.find(a=>a.name===name)
  assert(a?.size>0 && a.state==='uploaded')
  return a
}
const stable=asset('Bible-Workbench-setup.exe')
const binary=asset('Bible-Workbench-'+version+'-setup.exe')
assert.equal(win.url,binary.browser_download_url)
assert(win.signature && stable.size===binary.size && stable.digest && stable.digest===binary.digest)
const mac=asset('Wordbench-mac.dmg')
for(const [url,a] of [[STABLE_DOWNLOAD,stable],[win.url,binary],[win.url+'.sig',asset(binary.name+'.sig')],[STABLE_MAC_DOWNLOAD,mac]]){
  const r=await request(url,'HEAD')
  assert.equal(Number(r.headers.get('content-length')),a.size)
}
await request(record.html_url,'HEAD')
const release=await buildRelease({latest,bytes:stable.size,macBytes:mac.size})
fs.writeFileSync('release.json',JSON.stringify(release,null,2)+'\n')
console.log('Verified Windows release',version,release.bytes)
