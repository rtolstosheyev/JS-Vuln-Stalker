import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import retire from 'retire'
const read=p=>fs.readFileSync(p,'utf8')
const hash=(s,alg='sha256')=>createHash(alg).update(s).digest('hex')
const repo=JSON.parse(retire.replaceVersion(read('cache/signatures.json')))
const promptHash=hash(read('prompts/inventory.txt'))
const stage=process.argv[2]
if(!['pilot','test','repeat1','repeat2','repeat3'].includes(stage)) throw Error('stage')
const sample=stage==='pilot'?[0,1,2,3,16,17,18,19,32,33,34,35,48,49,50,51,64,65,66,67,70,71,72,73]:
  stage==='test'?Array.from({length:162},(_,i)=>78+i):
  [...Array.from({length:8},(_,i)=>[78+16*i+i%4,78+16*i+(i+2)%4]).flat(),206,207,208,209,220,221,222,223]
const cache=new Map()
const dir='out/'+stage
fs.mkdirSync(dir,{recursive:true})
const file=dir+'/predictions.jsonl'
fs.writeFileSync(file,'')
for(const n of sample){
  const artifact_id='a'+String(n).padStart(3,'0')
  const s=read('out/site/'+artifact_id+'.js'), sha256=hash(s)
  const cached=cache.has(sha256)
  if(!cached){
    const t=performance.now()
    const staticResults=retire.scanFileContent(s,repo,{sha1:x=>hash(x,'sha1')})
      .map(({npmname,component,version,detection,basePurl})=>({npmname,component,version,detection,basePurl}))
    const start=performance.now()
    const input=s.length<=1800?s:[0,Math.floor(s.length/2)-300,s.length-600].map(i=>s.slice(i,i+600)).join('\n...\n')
    const r=spawnSync('../build/model',[],{input,encoding:'utf8',timeout:45000})
    const row={staticResults,staticMs:start-t,llmMs:performance.now()-start,raw:r.stdout,promptHash,date:new Date(),model:'Apple SystemLanguageModel.default',costEUR:0}
    try{
      if(r.status!==0) throw Error(r.stderr||r.error)
      const parsed=JSON.parse(r.stdout.trim().replace(/^\x60{3}(?:json)?|\x60{3}$/g,''))
      const packages=Array.isArray(parsed)?parsed:parsed.packages
      if(!Array.isArray(packages)||!packages.every(p=>p&&['name','version','evidence','uncertainty'].every(k=>typeof p[k]==='string'))) throw Error('schema')
      row.packages=packages
    }catch(e){row.error=String(e);row.packages=[]}
    cache.set(sha256,row)
  }
  fs.appendFileSync(file,JSON.stringify({artifact_id,sha256,cached,...cache.get(sha256)})+'\n')
}
