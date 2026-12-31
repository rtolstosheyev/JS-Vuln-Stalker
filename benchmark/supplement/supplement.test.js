import test from 'node:test'
import assert from 'node:assert/strict'
import {metadata,variants} from './methods.js'
import {score,contrast} from './stats.js'

test('explicit version alone cannot supply identity',()=>{
  assert.deepEqual(metadata('const version="1.2.3";'),[])
  assert.deepEqual(metadata('notjquery v1.2.3'),[])
  assert.deepEqual(metadata('jquery 1.2.3-beta'),[])
  assert.equal(metadata('/*! jQuery.js v1.2.3 */')[0].version,'1.2.3')
  assert.equal(metadata('moment.VERSION = "2.3.4"')[0].version,'2.3.4')
  assert.equal(metadata('lodash 1.2.3 or lodash 2.3.4')[0].version,null)
})

test('literal ablations remove only the intended checks',()=>{
  const p={staticResults:[],model:{packages:[{name:'a',version:'1.2.3'},{name:'z',version:'4.5.6'}]}}
  const out=variants(p,'a 4.5.6','')
  assert.deepEqual(out.Hybrid.map(x=>[x.name,x.version]),[['a',null]])
  assert.deepEqual(out.NameCheck.map(x=>x.version),['1.2.3'])
  assert.deepEqual(out.VersionCheck.map(x=>x.version),[null,'4.5.6'])
  assert.equal(out.Union.length,2)
})

test('gating handles empty, name-only and partially identified bundles',()=>{
  const p={staticResults:[],model:{packages:[{name:'extra',version:'1.0.0'}]}}
  const run=()=>variants(p,'extra 1.0.0','')
  assert.equal(run().OnEmpty.length,1)
  p.staticResults.push({name:'one'})
  assert.equal(run().OnEmpty.length,1)
  assert.equal(run().OnNoExact.length,2)
  p.staticResults[0].version='1.0.0'
  assert.equal(run().OnNoExact.length,1)
  assert.equal(run().Hybrid.length,2)
})

test('file scores deduplicate and exclude ambiguous releases only for exact',()=>{
  const x={name:'one',version:'1.2.3'}
  const rows=[{components:[x],outputs:{m:[x,x]}},{components:[x],ambiguous:true,outputs:{m:[]}}]
  assert.equal(score(rows,'m').f1,1)
  assert.equal(score(rows,'m','name').f1,2/3)
  assert.equal(score([],'m').f1,null)
})

test('paired cluster comparisons preserve identical methods and sign',()=>{
  const x={name:'one',version:'1.2.3'},y={...x,name:'two'}
  const rows=[[x],[y],[x,y],[]].map(components=>({components,outputs:{a:components,b:[]}}))
  assert.deepEqual(contrast(rows,'a','a').interval,[0,0])
  assert.deepEqual(contrast(rows,'a','b').interval,[1,1])
  assert.deepEqual(contrast(rows,'b','a').interval,[-1,-1])
})

test('version check rejects a model triple when the signature has only a name',()=>{
  const p={staticResults:[{name:'one'}],model:{packages:[{name:'one',version:'1.2.3'}]}}
  const out=variants(p,'one','')
  assert.equal(out.VersionCheck[0].version,null)
  assert.equal(out.NameCheck[0].version,'1.2.3')
})
