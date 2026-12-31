import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import config from './protocol.json' with {type:'json'}

export {config}
export const root='out/study'
export const read=p=>fs.readFileSync(p,'utf8')
export const hash=(s,alg='sha256')=>createHash(alg).update(s).digest('hex')
export const lines=p=>read(p).trim().split('\n').map(JSON.parse)
export const stages=['pilot','dev','test','repeat1','repeat2','repeat3']
export function ids(stage){
  assert(stages.includes(stage),'Unexpected stage')
  const dev=stage==='dev'||stage==='pilot'
  const offsets=stage==='pilot'?config.pilot:stage.startsWith('repeat')?config.repeat:
    Array.from({length:config.files[stage]},(_,i)=>i)
  assert.equal(new Set(offsets).size,offsets.length)
  return offsets.map(n=>{
    assert(Number.isInteger(n)&&n>=0&&n<(dev?config.files.dev:config.files.test))
    return 'a'+String(n+(dev?0:config.files.dev)).padStart(3,'0')
  })
}
export function excerpt(s){
  const w=config.context/3
  assert(Number.isInteger(w)&&w>0)
  return s.length<=config.context?s:[0,Math.floor((s.length-w)/2),s.length-w]
    .map(i=>s.slice(i,i+w)).join('\n...\n')
}
export function fingerprint(){
  return hash(JSON.stringify(['protocol.json','releases.txt','package-lock.json','checksums.txt','study.js',
    'generate.js','Model.swift','prompts/inventory.txt','infer.js','evidence.js','evaluate.js','report.js'].map(read)))
}
