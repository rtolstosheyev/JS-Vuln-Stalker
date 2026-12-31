import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {evidence} from './evidence.js'

const stage=process.argv[2]
assert(['pilot','holdout'].includes(stage))
const root='out/v2/'
const read=p=>fs.readFileSync(p,'utf8')
const lines=p=>read(p).trim().split('\n').map(JSON.parse)
const labels=stage==='pilot'
  ? lines('out/manifest.jsonl').filter(x=>x.split==='dev').map(x=>({...x,id:x.artifact_id}))
  : JSON.parse(read(root+'labels.json'))
const rows=lines(root+stage+'.jsonl')
const expected=stage==='pilot'?24:36
const truth=new Map(labels.map(x=>[x.id,x]))
const hash=s=>createHash('sha256').update(s).digest('hex')
const predictions=[]
function collision(items,field){
  const groups=new Map()
  for(const item of items){
    const key=item[field]
    const names=truth.get(item.id).components.map(x=>x.name+'@'+x.version).sort()
    if(!groups.has(key)) groups.set(key,new Set())
    groups.get(key).add(JSON.stringify(names))
  }
  return new Set([...groups].filter(([,v])=>v.size>1).map(([k])=>k))
}
const ambiguous=collision(labels,'sha256')
function metrics(data,exact){
  const expected=new Set(),actual=new Set()
  for(const r of data){
    if(exact&&r.ambiguous) continue
    const key=x=>JSON.stringify([r.id,x.name,exact?x.version:null])
    for(const c of truth.get(r.id).components) expected.add(key(c))
    for(const c of r.findings) if(!exact||c.version) actual.add(key(c))
  }
  const tp=[...expected].filter(x=>actual.has(x)).length
  const p=actual.size,n=expected.size
  return {tp,fp:p-tp,fn:n-tp,precision:p?tp/p:null,recall:n?tp/n:null,f1:p+n?2*tp/(p+n):null}
}
const summary=[]
for(const size of [1800,900]){
  const batch=rows.filter(r=>r.size===size)
  assert.equal(batch.length,expected)
  assert.equal(new Set(batch.map(r=>r.id)).size,expected)
  const collisions=collision(batch,'key')
  for(const method of ['Static','AI','Hybrid']){
    const data=batch.map(r=>{
      const label=truth.get(r.id)
      assert.equal(label.sha256,r.sha256)
      const source=read((stage==='pilot'?'out/site/':root+'site/')+r.id+'.js')
      assert.equal(hash(source),r.sha256)
      assert.equal(r.promptHash,hash(read('v2/prompt.txt')))
      return {id:r.id,size,method,ambiguous:ambiguous.has(r.sha256),
        ambiguousInput:collisions.has(r.key),...evidence(r,method,source)}
    })
    predictions.push(...data)
    const result={size,method,name:metrics(data,false),exact:metrics(data,true),
      ambiguousFiles:data.filter(x=>x.ambiguous).length,
      ambiguousExcerpts:data.filter(x=>x.ambiguousInput).length,
      errors:data.filter(x=>x.error).length,unknown:data.filter(x=>x.empty==='UNKNOWN').length,
      negativeFP:data.filter(x=>!truth.get(x.id).components.length&&x.findings.length).length}
    summary.push(result)
    console.log(size,method,result.name.f1?.toFixed(3),result.exact.f1?.toFixed(3),result.exact.tp,result.exact.fp,result.errors,result.ambiguousFiles,result.ambiguousExcerpts)
  }
}
const calls=rows.filter(x=>!x.cached)
const run={files:expected,calls:calls.length,failedCalls:calls.filter(x=>x.error).length,costEUR:0}
console.log(run)
fs.writeFileSync(root+stage+'-evidence.json',JSON.stringify(predictions,null,2))
fs.writeFileSync(root+stage+'-summary.json',JSON.stringify({run,summary},null,2)+'\n')
