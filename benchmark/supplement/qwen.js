import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {createHash} from 'node:crypto'
import {request} from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import Ajv from 'ajv'
import {root,ids,hash,read,lines,excerpt,fingerprint} from '../study.js'

const base='../build/comparison'
const model=base+'/qwen.gguf'
const modelHash='061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
const digest=createHash('sha256')
for await(const chunk of fs.createReadStream(model)) digest.update(chunk)
assert.equal(digest.digest('hex'),modelHash)
const fields=['name','version','evidence','uncertainty']
const schema={type:'object',properties:{packages:{type:'array',maxItems:4,items:{
  type:'object',properties:Object.fromEntries(fields.map(f=>[f,{type:'string'}])),
  required:fields,additionalProperties:false
}}},required:['packages'],additionalProperties:false}
const validate=new Ajv().compile(schema)
const prompt=read('prompts/inventory.txt')
const protocol=fingerprint()
const dir=root+'/supplement'
fs.mkdirSync(dir,{recursive:true})
const file=dir+'/qwen.jsonl'
const cache=new Map()
if(fs.existsSync(file)) for(const row of lines(file)){
  assert.equal(row.protocol,protocol)
  assert.equal(row.modelHash,modelHash)
  assert(!cache.has(row.key))
  cache.set(row.key,row)
}
const tasks=new Map()
const original=lines(root+'/test/predictions.jsonl')
assert.deepEqual(original.map(r=>r.artifact_id),ids('test'))
for(const row of original){
  const source=read(root+'/site/'+row.artifact_id+'.js')
  const input=excerpt(source)
  assert.equal(row.protocol,protocol)
  assert.equal(row.sha256,hash(source))
  assert.equal(row.key,hash(input))
  if(!cache.has(row.key)) tasks.set(row.key,input)
}
if(!tasks.size) process.exit(0)
const socketPath=fs.mkdtempSync(base+'/local-')+'/model.sock'
const server=spawn(base+'/runtime/llama-server',['-m',model,'--offline','--no-webui',
  '--host',socketPath,'--reasoning','off','-np','4','-c','16384'],{stdio:['ignore','ignore','inherit']})
function local(path,body){
  return new Promise((resolve,reject)=>{
    const req=request({socketPath,path,method:body?'POST':'GET',headers:{'Content-Type':'application/json'},
      signal:AbortSignal.timeout(90000)},res=>{
      let text=''
      res.setEncoding('utf8')
      res.on('data',data=>text+=data)
      res.on('end',()=>{
        if(res.statusCode!==200) return reject(Error(text.slice(0,200)))
        try{resolve(JSON.parse(text))}catch(e){reject(e)}
      })
    })
    req.on('error',reject)
    req.end(body?JSON.stringify(body):undefined)
  })
}
async function worker(){
  for(const [key,input] of tasks){
    tasks.delete(key)
    const start=performance.now()
    const result=await local('/v1/chat/completions',{messages:[
      {role:'system',content:prompt},{role:'user',content:input}],
      temperature:0,seed:20261231,max_tokens:512,
      response_format:{type:'json_schema',json_schema:{name:'Inventory',strict:true,schema}}})
    const row={key,protocol,modelHash,ms:performance.now()-start,usage:result.usage,
      raw:result.choices[0].message.content,date:new Date()}
    try{
      const data=JSON.parse(row.raw)
      if(!validate(data)) throw Error('schema')
      row.packages=data.packages
    }catch(e){row.error=String(e)}
    fs.appendFileSync(file,JSON.stringify(row)+'\n')
  }
}
try{
  for(let n=0;;n++){
    try{await local('/health');break}catch(e){
      if(n>180||server.exitCode!==null) throw e
      await delay(500)
    }
  }
  await Promise.all(Array.from({length:4},()=>worker()))
}finally{
  server.kill()
}
