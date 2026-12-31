import fs from 'node:fs'
import assert from 'node:assert/strict'
import {root,ids,hash,read,lines,excerpt,fingerprint} from '../study.js'
import {evidence} from '../evidence.js'
import {variants,metadata,onEmpty} from './methods.js'
import {score,contrast} from './stats.js'

const dir=root+'/supplement'
fs.mkdirSync(dir,{recursive:true})
const claude=process.argv.includes('--claude')
assert(!(claude && process.argv.includes('--qwen')), 'Select one supplementary model')
const label=claude?'Claude':'Qwen'
const prefix=claude?'claude-':''
const save=(name,data)=>fs.writeFileSync(dir+'/'+prefix+name+'.json',JSON.stringify(data,null,2)+'\n')
const previous=JSON.parse(read(root+'/test/inventory.json'))
const predictions=lines(root+'/test/predictions.jsonl')
const protocol=fingerprint()
assert.deepEqual(predictions.map(r=>r.artifact_id),ids('test'))
const second=claude||process.argv.includes('--qwen')
const responses=new Map(second?lines(dir+'/'+label.toLowerCase()+'.jsonl').map(r=>[r.key,r]):[])
const durations=[]
const data=predictions.map((p,i)=>{
  const r=previous[i]
  const source=read(root+'/site/'+p.artifact_id+'.js')
  const input=excerpt(source)
  assert.equal(p.artifact_id,r.artifact_id)
  assert.equal(p.protocol,protocol)
  assert.equal(hash(source),p.sha256)
  assert.equal(hash(input),p.key)
  const outputs=variants(p,source,input)
  for(const [name,id] of Object.entries({Static:'B0',Apple:'B1',Hybrid:'B2'}))
    assert.deepEqual(outputs[name],r[id])
  if(second){
    const other=responses.get(p.key)
    assert.equal(other.protocol,protocol)
    for(const [name,method] of [[label,'AI'],[label+'Hybrid','Hybrid']])
      outputs[name]=evidence({...other,staticResults:p.staticResults},method,source).findings
    outputs[label+'OnEmpty']=onEmpty(outputs.Static,outputs[label+'Hybrid'])
  }
  const start=performance.now()
  metadata(source)
  durations.push(performance.now()-start)
  return {id:p.artifact_id,components:r.components,scenario:r.transformation,ambiguous:r.ambiguous,outputs}
})
if(second) assert.equal(responses.size,new Set(predictions.map(x=>x.key)).size)
const results={}
for(const method of Object.keys(data[0].outputs)){
  results[method]={exact:score(data,method),name:score(data,method,'name'),
    scenarios:Object.fromEntries([...'ABCDEF'].map(t=>[t,score(data.filter(r=>r.scenario===t),method)]))}
}
const measured=[]
for(const file of fs.readdirSync(dir).filter(name=>/^gated(-[0-9]+)?\.json$/.test(name)).sort()){
  const run=JSON.parse(read(dir+'/'+file))
  assert.equal(run.timing.protocol,protocol)
  assert.deepEqual(run.rows.map(x=>x.id),ids('test'))
  const sample=data.map((r,i)=>({...r,outputs:{live:run.rows[i].findings}}))
  const changed=run.rows.filter((x,i)=>JSON.stringify(x.findings)!==JSON.stringify(data[i].outputs.OnEmpty)).length
  assert.equal(changed,run.timing.changed)
  measured.push({file,...run.timing,exact:score(sample,'live')})
}
const costs={}
for(const method of ['Hybrid','OnEmpty','OnNoExact','Cascade']){
  const selected=new Map()
  let files=0,ms=0
  for(const [i,p] of predictions.entries()){
    const out=data[i].outputs
    ms+=p.staticMs+(method==='Cascade'?durations[i]:0)
    if(method==='Hybrid'||(method==='OnEmpty'&&!out.Static.length)||
      (method==='OnNoExact'&&!out.Static.some(x=>x.version))||
      (method==='Cascade'&&!out.StaticRegex.length)){
      selected.set(p.key,p.model.ms)
      files++
    }
  }
  costs[method]={files,calls:selected.size,estimatedSeconds:(ms+[...selected.values()].reduce((a,b)=>a+b,0))/1000}
}
if(second){
  const keys=new Set(predictions.filter((_,i)=>!data[i].outputs.Static.length).map(p=>p.key))
  costs[label+'OnEmpty']={
    calls:keys.size,files:costs.OnEmpty.files,
    estimatedModelSeconds:[...keys].reduce((sum,key)=>sum+responses.get(key).ms,0)/1000
  }
}
const comparisons=[['Hybrid','Static'],['Hybrid','StaticRegex'],['Apple','RegexExcerpt'],
  ['Hybrid','Union'],['OnEmpty','Hybrid'],['StaticRegex','Static']]
if(second) comparisons.push([label,'Apple'],[label+'Hybrid','Static'],
  [label+'Hybrid','StaticRegex'],[label+'Hybrid','Hybrid'],[label+'OnEmpty',label+'Hybrid'])
const contrasts=comparisons.map(pair=>contrast(data,...pair))
const singles=contrast(data.filter(x=>x.components.length===1),'Hybrid','Static')
const secondary=second?{calls:responses.size,errors:[...responses.values()].filter(r=>r.error).length,
  inputTokens:[...responses.values()].reduce((n,r)=>n+r.usage.prompt_tokens,0),
  outputTokens:[...responses.values()].reduce((n,r)=>n+r.usage.completion_tokens,0)}:null
save('decisions',data)
save('comparisons',{protocol,results,costs,contrasts,singles,secondary,measured})
console.table(Object.entries(results).map(([m,x])=>({m,...x.exact,name:x.name.f1,bundle:x.scenarios.E.tp})))
console.log(costs,contrasts.map(x=>[x.a,x.b,x.interval]),singles.interval,secondary)
