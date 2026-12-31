import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import {root,stages} from './study.js'

const command=process.argv[2]
const run=(bin,...args)=>execFileSync(bin,args,{stdio:'inherit'})
const node=(...args)=>run(process.execPath,...args)
function prepare(){
  run('shasum','-a','256','-c','checksums.txt')
  fs.mkdirSync('../build',{recursive:true})
  run('swiftc','-parse-as-library','Model.swift','-o','../build/study-model')
}
function measure(stage){
  node('infer.js',stage)
  if(!stage.startsWith('repeat')) node('evaluate.js',stage)
}
switch(command){
  case 'generate':
    node('generate.js')
    node('--test','evidence.test.js','study.test.js')
    break
  case 'pilot':
  case 'dev':
    prepare()
    measure(command)
    break
  case 'test':
    if(!fs.existsSync(root+'/pilot/summary.json')) throw Error('Run and review pilot first')
    prepare()
    for(const stage of stages.slice(2)) measure(stage)
    node('report.js')
    break
  case 'replay':
    run('shasum','-a','256','-c','checksums.txt')
    for(const stage of ['pilot','test']) node('evaluate.js',stage,'--replay')
    node('report.js')
    break
  default:
    throw Error('Expected generate, pilot, dev, test or replay')
}
