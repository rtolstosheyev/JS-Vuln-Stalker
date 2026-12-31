import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evidence} from './evidence.js'

const finding={name:'example', version:'1.2.3'}
const row={staticResults:[finding], packages:[]}

test('invalid output is not an empty valid response',()=>{
  const failed={...row,error:'schema'}
  assert.equal(evidence(failed,'AI','').empty,'ERROR')
  assert.equal(evidence(row,'AI','').empty,'UNKNOWN')
  assert.equal(evidence(failed,'Static','').error,false)
  const hybrid=evidence(failed,'Hybrid','')
  assert.equal(hybrid.error,true)
  assert.equal(hybrid.findings[0].version,'1.2.3')
})

test('conflicts abstain and retain both candidates',()=>{
  const result=evidence({...row,packages:[{...finding,version:'1.2.4'}]},'Hybrid','')
  assert.deepEqual(result.findings[0].candidates,['1.2.3','1.2.4'])
  assert.equal(result.findings[0].status,'AMBIGUOUS')
  assert.equal(result.findings[0].version,null)
})

test('missing literal lowers hybrid finding to name only',()=>{
  const input={staticResults:[],packages:[finding]}
  assert.equal(evidence(input,'Hybrid','').empty,'UNKNOWN')
  assert.equal(evidence(input,'Hybrid','example 1.2.30').findings[0].status,'NAME_ONLY')
  assert.equal(evidence(input,'Hybrid','example 1.2.3').findings[0].status,'EXACT')
})

test('equivalent normalized versions do not create a conflict',()=>{
  const result=evidence({...row,packages:[{name:'Example',version:'v1.2.3'}]},'Hybrid','')
  assert.equal(result.findings.length,1)
  assert.equal(result.findings[0].origin,'both')
  assert.equal(result.findings[0].status,'EXACT')
})

test('unknowns and malformed version strings never become release triples',()=>{
  for(const version of ['Unknown','1.0','latest','1.2.3-beta']){
    const result=evidence({...row,packages:[{...finding,version}]},'AI','')
    assert.equal(result.findings[0].version,null)
  }
})
