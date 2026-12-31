import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import Ajv from 'ajv'

const read=p=>fs.readFileSync(p,'utf8')
const lines=p=>read(p).trim().split('\n').map(JSON.parse)
const save=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2))
const stage=process.argv[2]
assert(['pilot','test'].includes(stage))
const dir='out/'+stage
const truth=new Map(lines('out/manifest.jsonl').map(m=>[m.artifact_id,m]))
const predictions=lines(dir+'/predictions.jsonl')
assert.equal(new Set(predictions.map(p=>p.artifact_id)).size,stage==='test'?162:24)
const unique=a=>[...new Set(a)]
const aliases=new Map([['moment.js','moment'],['jquery.js','jquery'],['reactjs','react'],['vue.js','vue'],['bootstrap.js','bootstrap'],['chartjs','chart.js'],['d3.js','d3'],['handlebars.js','handlebars']])
const canonical=s=>aliases.get(s.toLowerCase())??s.toLowerCase()
const npm=new Set('jquery lodash axios moment bootstrap dompurify vue react dayjs chart.js d3 handlebars underscore angular backbone core-js react-dom preact redux express'.split(' '))
function normalize(name,v,method){
  name=canonical(name.trim())
  const version=/^v?\d+\.\d+\.\d+$/.test(v)?v.replace(/^v/,''):null
  return {name,version,method,nameConfidence:method==='B0'?'signature':'candidate',
    versionConfidence:version?(method==='B0'?'signature':'candidate'):'unknown'}
}
function identify(p,s){
  const B0=p.staticResults.map(x=>normalize(x.npmname||x.component,x.version,'B0'))
  const B1=p.packages.map(x=>normalize(x.name,x.version,'B1')).filter(x=>x.name&&x.name!=='unknown')
  const B2=B0.map(x=>({...x}))
  const lower=s.toLowerCase()
  for(const x of B1){
    if(!npm.has(x.name)) continue
    const pos=lower.indexOf(x.name)
    if(pos<0) continue
    const confirmed=x.version && lower.slice(Math.max(0,pos-80),pos+x.name.length+80)
      .split(/[^0-9.]+/).includes(x.version)
    const previous=B2.find(y=>y.name===x.name)
    if(previous?.version) continue
    const found={...x,method:'B2',nameConfidence:'literal',version:confirmed?x.version:null,
      versionConfidence:confirmed?'nearby literal':'unknown'}
    if(previous) Object.assign(previous,found)
    else B2.push(found)
  }
  return {B0,B1,B2}
}
const rows=predictions.map(p=>{
  const m=truth.get(p.artifact_id)
  assert.equal(m.split,stage==='test'?'test':'dev')
  const bytes=fs.readFileSync('out/site/'+p.artifact_id+'.js')
  assert.equal(createHash('sha256').update(bytes).digest('hex'),m.sha256)
  assert.equal(p.sha256,m.sha256)
  return {...m,Oracle:m.components,...identify(p,bytes.toString())}
})
save(dir+'/inventory.json',rows)
const ratio=(a,b)=>b?a/b:null
function score(expected,actual){
  const e=new Set(expected),a=new Set(actual)
  const tp=[...e].filter(k=>a.has(k)).length
  return [tp,a.size-tp,e.size-tp,ratio(tp,a.size),ratio(tp,e.size),ratio(2*tp,a.size+e.size)]
}
const metrics=[['method','group','level','tp','fp','fn','precision','recall','f1']]
const methods=['B0','B1','B2']
const summary={}
const names=(rs,id)=>rs.flatMap(r=>r[id].map(x=>r.artifact_id+':'+x.name))
const exact=(rs,id)=>rs.filter(r=>!r.ambiguous).flatMap(r=>r[id].filter(x=>x.version).map(x=>r.artifact_id+':'+x.name+'@'+x.version))
const groups={all:rows}
for(const t of 'ABCDEF') groups[t]=rows.filter(r=>r.transformation===t)
for(const name of unique(rows.flatMap(r=>r.components.map(c=>c.name))))
  groups['contains-'+name]=rows.filter(r=>r.components.some(c=>c.name===name))
for(const id of methods){
  for(const [group,rs] of Object.entries(groups)){
    for(const [level,keys] of Object.entries({name:names,exact}))
      metrics.push([id,group,level,...score(keys(rs,'Oracle'),keys(rs,id))])
  }
  const clean=rows.filter(r=>!r.ambiguous)
  const positives=rows.filter(r=>r.components.length)
  const ambiguous=rows.filter(r=>r.ambiguous)
  summary[id]={
    negativeFPFiles:groups.F.filter(r=>r[id].length).length,
    coverage:ratio(positives.filter(r=>r[id].length).length,positives.length),
    missingNameFiles:positives.filter(r=>!r[id].length).length,
    unknownVersions:rows.flatMap(r=>r[id]).filter(x=>!x.version).length,
    conditionalVersionAccuracy:ratio(score(exact(clean,'Oracle'),exact(clean,id))[0],score(names(clean,'Oracle'),names(clean,id))[0]),
    ambiguous:ambiguous.length,abstainedOnAmbiguous:ambiguous.filter(r=>!r[id].some(x=>x.version)).length,
    compatibleOnAmbiguous:ambiguous.filter(r=>r[id].some(x=>ambiguous.some(a=>a.sha256===r.sha256&&a.components.some(c=>c.name===x.name&&c.version===x.version)))).length
  }
}
const ajv=new Ajv({strict:false,validateFormats:false})
const schema=n=>JSON.parse(read('cache/'+n+'.json'))
ajv.addSchema(schema('spdx')).addSchema(schema('jsf-0.82'))
const validate=ajv.compile(schema('bom-1.6'))
for(const d of ['sbom','grype']) fs.mkdirSync(dir+'/'+d,{recursive:true})
const purls={},matches={}
const db=process.env.HOME+'/Library/Caches/grype/db/6/import.json'
const replay=process.argv.includes('--replay')
const snapshot=read(replay?dir+'/snapshot.json':db)
assert.equal(JSON.parse(snapshot).digest,'xxh64:0e39d8bf577e6e86','Unexpected Grype snapshot')
save(dir+'/snapshot.json',JSON.parse(snapshot))
for(const id of ['Oracle',...methods]){
  const index=new Map()
  for(const r of rows) for(const {name,version} of r[id]){
    if(!version||!npm.has(name)) continue
    const purl='pkg:npm/'+name+'@'+version
    if(!index.has(purl)) index.set(purl,{type:'library',name,version,purl,
      properties:[{name:'benchmark:method',value:id}],evidence:{occurrences:[]}})
    index.get(purl).evidence.occurrences.push({location:r.artifact_id+'.js'})
  }
  purls[id]=[...index.keys()]
  const bom={bomFormat:'CycloneDX',specVersion:'1.6',version:1,components:[...index.values()]}
  assert(validate(bom),JSON.stringify(validate.errors))
  const path=dir+'/sbom/'+id+'.cdx.json'
  if(replay) assert.deepEqual(JSON.parse(read(path)),bom)
  else save(path,bom)
  const report=replay?JSON.parse(read(dir+'/grype/'+id+'.json')):JSON.parse(execFileSync('grype',['sbom:'+path,'-o','json','-q'],{
    maxBuffer:64000000,env:{...process.env,GRYPE_DB_AUTO_UPDATE:'false',GRYPE_DB_VALIDATE_AGE:'false',GRYPE_CHECK_FOR_APP_UPDATE:'false'}}))
  if(!replay) assert.equal(read(db),snapshot)
  assert.equal(report.descriptor.version,'0.122.1')
  save(dir+'/grype/'+id+'.json',report)
  matches[id]=unique(report.matches.map(m=>{
    const alias=m.relatedVulnerabilities?.filter(v=>v.id.startsWith('CVE-'))??[]
    const key=alias.length===1?alias[0].id:m.vulnerability.id
    return m.artifact.purl+' '+key
  }))
  if(id==='Oracle') continue
  for(const [level,sets] of Object.entries({sbom:purls,advisory:matches}))
    metrics.push([id,'all',level,...score(sets.Oracle,sets[id])])
  save(dir+'/grype/'+id+'-diff.json',{missed:matches.Oracle.filter(k=>!matches[id].includes(k)),extra:matches[id].filter(k=>!matches.Oracle.includes(k))})
}
const calls=predictions.filter(x=>!x.cached)
summary.run={files:rows.length,calls:calls.length,errors:calls.filter(x=>x.error).length,costEUR:0,tokens:null}
for(const key of ['staticMs','llmMs']){
  const values=calls.map(c=>c[key]).sort((a,b)=>a-b)
  summary.run[key]=[.5,.95].map(q=>values[Math.ceil(q*values.length)-1])
}
save(dir+'/summary.json',summary)
fs.writeFileSync(dir+'/metrics.csv',metrics.map(r=>r.map(x=>x??'NA').join(',')).join('\n')+'\n')
console.log(summary.run,metrics.filter(r=>r[1]==='all').map(r=>r.join(',')).join('\n'))
