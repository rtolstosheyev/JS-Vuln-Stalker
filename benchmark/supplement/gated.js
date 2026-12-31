import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import retire from 'retire'
import {root,ids,hash,read,lines,excerpt,fingerprint,config} from '../study.js'
import {evidence} from '../evidence.js'

const repo=read('cache/signatures.json')
assert.equal(hash(repo),read('checksums.txt').split('\n').find(l=>l.endsWith('cache/signatures.json')).split(' ')[0])
const signatures=JSON.parse(retire.replaceVersion(repo))
const dir=root+'/supplement'
fs.mkdirSync(dir,{recursive:true})
const original=lines(root+'/test/predictions.jsonl')
const protocol=fingerprint()
assert.deepEqual(original.map(x=>x.artifact_id),ids('test'))
const cache=new Map(),rows=[]
const started=performance.now()
for(const p of original){
  const source=read(root+'/site/'+p.artifact_id+'.js')
  assert.equal(p.protocol,protocol)
  assert.equal(hash(source),p.sha256)
  const staticResults=retire.scanFileContent(source,signatures,{sha1:x=>hash(x,'sha1')})
    .map(({npmname,component,version,detection})=>({name:npmname||component,version,detection}))
  assert.deepEqual(staticResults,p.staticResults)
  const fixed=evidence({staticResults},'Static',source).findings
  let packages=[]
  if(!fixed.length){
    const input=excerpt(source)
    const key=hash(input)
    assert.equal(key,p.key)
    if(!cache.has(key)){
      const start=performance.now()
      const r=spawnSync('../build/study-model',[],{input,encoding:'utf8',timeout:config.timeout})
      assert.equal(r.status,0,r.stderr)
      const parsed=JSON.parse(r.stdout)
      assert(Array.isArray(parsed.packages)&&parsed.packages.length<=4&&parsed.packages.every(x=>
        ['name','version','evidence','uncertainty'].every(k=>typeof x[k]==='string')))
      cache.set(key,{ms:performance.now()-start,packages:parsed.packages})
    }
    packages=cache.get(key).packages
  }
  const findings=fixed.length?fixed:evidence({staticResults,packages},'Hybrid',source).findings
  const expected=fixed.length?fixed:evidence({staticResults,...p.model},'Hybrid',source).findings
  rows.push({id:p.artifact_id,findings,identical:JSON.stringify(findings)===JSON.stringify(expected)})
}
const timing={seconds:(performance.now()-started)/1000,calls:cache.size,changed:rows.filter(x=>!x.identical).length,protocol}
fs.writeFileSync(dir+'/gated.json',JSON.stringify({timing,rows,cache:Object.fromEntries(cache)},null,2))
console.log(timing)
