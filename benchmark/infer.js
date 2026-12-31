import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import retire from 'retire'
import Ajv from 'ajv'

import {config,root,ids,hash,read,excerpt,fingerprint} from './study.js'
const stage=process.argv[2]
const inputs=ids(stage)
const repo = read('cache/signatures.json')
assert.equal(hash(repo),read('checksums.txt').split('\n').find(l=>l.endsWith('cache/signatures.json')).split(' ')[0])
const signatures = JSON.parse(retire.replaceVersion(repo))
const fields = ['name','version','evidence','uncertainty']
const validate = new Ajv().compile({
  type:'object',required:['packages'],additionalProperties:false,
  properties:{packages:{type:'array', maxItems:4, items:{
    type:'object',required:fields,additionalProperties:false,
    properties:Object.fromEntries(fields.map(f=>[f,{type:'string'}]))
  }}}
})
const dir=root+'/'+stage
fs.mkdirSync(dir,{recursive:true})
const cache=new Map()
const protocol=fingerprint()
const file=dir+'/predictions.jsonl'
const binary='../build/study-model'
assert(fs.existsSync(binary),'Compile Model.swift before starting')
const saved=fs.existsSync(file)?read(file).trim():''
const prior=saved?saved.split('\n').map(JSON.parse):[]
assert(prior.length<=inputs.length)
for(const [i,artifact_id] of inputs.entries()){
  const s=read(root+'/site/'+artifact_id+'.js')
  const sha256=hash(s)
  const input=excerpt(s)
  const key=hash(input)
  const cached=cache.has(key)
  if(i<prior.length){
    const row=prior[i]
    assert.deepEqual([row.protocol,row.artifact_id,row.sha256,row.key,row.cached],
      [protocol,artifact_id,sha256,key,cached],'Changed protocol or input. Archive this run before restarting.')
    cache.set(key,row.model)
    continue
  }
  const startStatic=performance.now()
  const staticResults=retire.scanFileContent(s,signatures,{sha1:x=>hash(x,'sha1')})
    .map(({npmname,component,version,detection})=>({name:npmname||component,version,detection}))
  const staticMs=performance.now()-startStatic
  if(!cached){
    const start=performance.now()
    const r=spawnSync(binary,[],{input,encoding:'utf8',timeout:config.timeout})
    if(r.error?.code==='ENOENT') throw r.error
    const result={ms:performance.now()-start,raw:r.stdout,date:new Date()}
    try{
      if(r.status!==0) throw Error(r.stderr||r.error)
      const parsed=JSON.parse(r.stdout)
      if(!validate(parsed)) throw Error('schema')
      result.packages=parsed.packages
    }catch(e){result.error=String(e)}
    cache.set(key,result)
  }
  const row={artifact_id,sha256,key,cached,protocol,staticResults,staticMs,model:cache.get(key)}
  fs.appendFileSync(file,JSON.stringify(row)+'\n')
}
console.log(stage,inputs.length,'files',cache.size,'unique model calls')
