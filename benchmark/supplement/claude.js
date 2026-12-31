import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import Ajv from 'ajv'
import {root,ids,hash,read,lines,excerpt,fingerprint} from '../study.js'

const model=process.env.STUDY_CLAUDE_MODEL || 'sonnet'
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
const file=dir+'/claude.jsonl'
const cache=new Map()
if(fs.existsSync(file)) for(const row of lines(file)){
  assert.equal(row.protocol,protocol)
  assert.equal(row.model,model)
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
console.log({model,remaining:tasks.size})
if(!process.argv.includes('--run') || !tasks.size) process.exit(0)
const cwd=fs.mkdtempSync(tmpdir()+'/study-')
try{
  for(const [key,input] of tasks){
    const start=performance.now()
    const result=JSON.parse(execFileSync('claude',[
      '-p','--model',model,'--tools','','--strict-mcp-config','--no-session-persistence',
      '--system-prompt',prompt,'--json-schema',JSON.stringify(schema),'--output-format','json'
    ],{cwd,input,encoding:'utf8',timeout:180000}))
    assert.equal(result.is_error,false)
    const raw=result.structured_output
    assert(validate(raw),validate.errors?.[0]?.message)
    const row={key,protocol,model,modelUsage:result.modelUsage,ms:performance.now()-start,
      usage:{prompt_tokens:result.usage.input_tokens,completion_tokens:result.usage.output_tokens},
      raw:JSON.stringify(raw),packages:raw.packages,date:new Date()}
    fs.appendFileSync(file,JSON.stringify(row)+'\n')
  }
}finally{
  fs.rmSync(cwd,{recursive:true,force:true})
}
