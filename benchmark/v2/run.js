import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import retire from 'retire'
import Ajv from 'ajv'

const read = path => fs.readFileSync(path,'utf8')
const hash = (x,alg='sha256') => createHash(alg).update(x).digest('hex')
const stage = process.argv[2]
assert(['pilot','holdout'].includes(stage))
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
const dir='out/v2'
fs.mkdirSync(dir,{recursive:true})
const inputs = stage==='pilot'
  ? read('out/pilot/predictions.jsonl').trim().split('\n').map(l=>JSON.parse(l).artifact_id)
  : Array.from({length:36},(_,i)=>'h'+i)
const cache=new Map()
const promptHash=hash(read('v2/prompt.txt'))
const file=dir+'/'+stage+'.jsonl'
fs.writeFileSync(file,'')
for(const id of inputs){
  assert(/^(a\d{3}|h\d{1,2})$/.test(id))
  const s=read((stage==='pilot'?'out/site/':dir+'/site/')+id+'.js')
  const sha256=hash(s)
  const staticResults=retire.scanFileContent(s,signatures,{sha1:x=>hash(x,'sha1')})
    .map(({npmname,component,version,detection})=>({name:npmname||component,version,detection}))
  for(const size of [900,1800]){
    const width=size/3
    const input=s.length<=size?s:[0,Math.floor((s.length-width)/2),s.length-width]
      .map(i=>s.slice(i,i+width)).join('\n...\n')
    const key=hash(input)
    const cached=cache.has(key)
    if(!cached){
      const start=performance.now()
      const r=spawnSync('../build/model-v2',[],{input,encoding:'utf8',timeout:45000})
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
    fs.appendFileSync(file,JSON.stringify({id,sha256,size,key,cached,promptHash,staticResults,...cache.get(key)})+'\n')
  }
}
