import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {config,root,ids,hash,lines,excerpt} from './study.js'

test('fixed samples use the intended partition',()=>{
  assert.equal(ids('pilot').length,24)
  assert.equal(ids('repeat1').length,24)
  assert.deepEqual(ids('repeat1'),ids('repeat3'))
  assert(ids('pilot').every(id=>ids('dev').includes(id)))
  assert(ids('repeat1').every(id=>ids('test').includes(id)))
  assert.throws(()=>ids('../test'))
})
test('input depends only on source and the shared budget',()=>{
  const width=config.context/3
  const s='a'.repeat(width)+'x'.repeat(6)+'b'.repeat(width)+'y'.repeat(6)+'c'.repeat(width)
  assert.equal(excerpt(s),['a','b','c'].map(x=>x.repeat(width)).join('\n...\n'))
  assert.equal(excerpt('abc'),'abc')
})
test('all generated files match the manifest and splits are isolated',()=>{
  const rows=lines(root+'/manifest.jsonl')
  const seen=new Map()
  for(const split of ['dev','test']){
    const sample=rows.filter(r=>r.split===split)
    assert.deepEqual(sample.map(x=>x.artifact_id),ids(split))
    for(const r of sample){
      const bytes=fs.readFileSync(root+'/site/'+r.artifact_id+'.js')
      assert.equal(bytes.length,r.bytes)
      assert.equal(hash(bytes),r.sha256)
      for(const key of [r.sha256,hash(excerpt(bytes.toString())),...r.components.map(c=>c.name)]){
        assert.equal(seen.get(key)??split,split)
        seen.set(key,split)
      }
    }
  }
  const test=rows.filter(x=>x.split==='test')
  assert.deepEqual([...new Set(test.map(x=>x.transformation))],['A','B','C','D','E','F'])
  assert.equal(test.filter(x=>x.transformation==='E').length,14)
  assert.equal(test.filter(x=>!x.components.length).length,20)
  assert.equal(new Set(test.flatMap(x=>x.components.map(c=>c.purl))).size,32)
})
