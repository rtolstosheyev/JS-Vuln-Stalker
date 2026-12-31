// Independent checks of the archived inputs and summary, without making model calls.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root='out/v2/'
const read=p=>fs.readFileSync(p,'utf8').trim()
const lines=p=>read(p).split('\n').map(JSON.parse)
const hash=s=>createHash('sha256').update(s).digest('hex')
const v1=lines('out/manifest.jsonl')
const previousNames=new Set(v1.flatMap(x=>x.components.map(c=>c.name)))
const previousHashes=new Set(v1.map(x=>x.sha256))
const holdout=JSON.parse(read(root+'labels.json'))
for(const x of holdout){
  assert(!previousHashes.has(x.sha256))
  assert(x.components.every(c=>!previousNames.has(c.name)))
}
for(const stage of ['pilot','holdout']){
  const rows=lines(root+stage+'.jsonl')
  const labels=stage==='pilot'?v1.filter(x=>x.split==='dev').map(x=>({...x,id:x.artifact_id})):holdout
  const byId=new Map(labels.map(x=>[x.id,x]))
  const cache=new Map()
  for(const size of [900,1800]){
    const ids=rows.filter(x=>x.size===size).map(x=>x.id)
    assert.deepEqual(ids,rows.filter(x=>x.size===1800).map(x=>x.id))
    assert.equal(new Set(ids).size,stage==='pilot'?24:36)
  }
  for(const row of rows){
    const {size,id}=row
    const code=fs.readFileSync((stage==='pilot'?'out/site/':root+'site/')+id+'.js','utf8')
    assert.equal(hash(code),byId.get(id).sha256)
    const w=size/3,mid=Math.floor((code.length-w)/2)
    const input=code.length<=size?code:[code.slice(0,w),code.slice(mid,mid+w),code.slice(-w)].join('\n...\n')
    assert.equal(hash(input),row.key)
    assert.equal(row.cached,cache.has(row.key))
    if(row.cached) assert.equal(row.raw,cache.get(row.key))
    cache.set(row.key,row.raw)
  }
  const summary=JSON.parse(read(root+stage+'-summary.json'))
  assert.equal(cache.size,summary.run.calls)
  const evidence=JSON.parse(read(root+stage+'-evidence.json'))
  const breakdown=['size,method,scenario,eligible,correct,incorrect,withheld']
  for(const {size,method,exact} of summary.summary){
    const data=evidence.filter(x=>x.size===size&&x.method===method&&!x.ambiguous)
    let tp=0,fp=0,fn=0
    const counts=new Map()
    for(const x of data){
      const label=byId.get(x.id)
      const scenario=label.scenario??label.transformation
      const pairs=label.components
      const claimed=x.findings.filter(y=>y.version)
      const correct=claimed.filter(y=>pairs.some(c=>c.name===y.name&&c.version===y.version)).length
      tp+=correct
      fp+=claimed.length-correct
      fn+=pairs.length-correct
      const c=counts.get(scenario)??[0,0,0,0]
      c[0]+=pairs.length
      c[1]+=correct
      c[2]+=claimed.length-correct
      c[3]+=pairs.filter(p=>!claimed.some(y=>y.name===p.name)).length
      counts.set(scenario,c)
    }
    assert.deepEqual([tp,fp,fn],[exact.tp,exact.fp,exact.fn])
    for(const [scenario,c] of counts) breakdown.push([size,method,scenario,...c].join(','))
  }
  fs.writeFileSync(root+stage+'-breakdown.csv',breakdown.join('\n')+'\n')
  console.log(stage,'verified',cache.size,'unique inputs')
}
