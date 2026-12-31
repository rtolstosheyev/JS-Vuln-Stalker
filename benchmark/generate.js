import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {minify} from 'terser'
import {parse} from 'acorn'
import {rollup} from 'rollup'
import assert from 'node:assert/strict'

const read = p => fs.readFileSync(p,'utf8')
const rows = read('releases.txt').trim().split('\n').map(l=>l.split(' '))
const manifest=[], splits={}, originals={}
const hash = data => createHash('sha256').update(data).digest('hex')
function add(split, transformation, code, components) {
  const artifact_id = 'a'+String(manifest.length).padStart(3,'0')
  fs.writeFileSync('out/site/'+artifact_id+'.js',code)
  manifest.push({artifact_id,split,transformation,sha256:hash(code),bytes:Buffer.byteLength(code),components})
}
function strip(code,version) {
  const comments=[]
  parse(code,{ecmaVersion:'latest',onComment:comments})
  for(const {start,end} of comments.reverse())
    code=code.slice(0,start)+' '+code.slice(start,end).replace(/[^\r\n]/g,'')+code.slice(end)
  return code.replaceAll(version,'UNKNOWN')
}
const compact = async code => (await minify(code,{compress:false,mangle:true,format:{comments:true}})).code
fs.mkdirSync('out/site',{recursive:true})
for(const split of ['dev','test']){
  const libs=splits[split]=rows.slice(split==='dev'?0:4,split==='dev'?4:12).map(r=>r[0])
  for(const name of libs){
    const i=rows.findIndex(r=>r[0]===name)
    const [,file,...versions]=rows[i]
    originals[name]=[]
    for(const [j,version] of versions.entries()){
      const dir='node_modules/fixture-'+(i+1)+'-'+(j+3)+'/'
      const pkg=JSON.parse(read(dir+'package.json'))
      assert.equal(pkg.version,version)
      assert.equal(pkg.name,name)
      const code=read(dir+file), component={name,version,purl:'pkg:npm/'+name+'@'+version,file,license:pkg.license}
      originals[name].push({code,component})
      const clean=strip(code,version)
      for(const [t,data] of Object.entries({A:code,B:await compact(code),C:clean,D:await compact(clean)}))
        add(split,t,data,[component])
    }
  }
  for(let i=0;i<(split==='dev'?6:14);i++){
    const parts=Array.from({length:2+i%2},(_,j)=>originals[libs[(i+j)%libs.length]][(Math.floor(i/libs.length)+j+i)%4])
    const bundle=await rollup({input:'entry',treeshake:false,plugins:[{name:'fixture',
      resolveId:id=>id,load:id=>id==='entry'?parts.map((_,k)=>'import "' + k + '"').join(';'):parts[+id].code}]})
    const {output:[chunk]}=await bundle.generate({format:'iife'})
    assert(parts.every((_,j)=>chunk.modules[j].renderedLength>0))
    add(split,'E',chunk.code,parts.map(p=>p.component))
    await bundle.close()
  }
  for(let i=0;i<(split==='dev'?8:20);i++)
    add(split,'F','function control'+split+i+'(xs){return xs.filter(x=>x%'+(i+2)+'===0).map(x=>x+'+i+')}\n',[])
  const page=manifest.filter(m=>m.split===split)
  fs.writeFileSync('out/site/'+split+'.html','<!doctype html><meta http-equiv="Content-Security-Policy" content="script-src \'none\'">'+page.map(m=>'<script type="text/plain" src="'+m.artifact_id+'.js"></script>').join('\n'))
}
for(const m of manifest){
  const same=manifest.filter(n=>n.sha256===m.sha256)
  assert(same.every(n=>n.split===m.split))
  m.ambiguous=same.some(n=>JSON.stringify(n.components)!==JSON.stringify(m.components))
}
assert.equal(manifest.length,240)
fs.writeFileSync('out/manifest.jsonl',manifest.map(m=>JSON.stringify(m)).join('\n')+'\n')
fs.writeFileSync('out/splits.json',JSON.stringify(splits,null,2))
console.log(manifest.length,new Set(manifest.map(m=>m.sha256)).size,manifest.filter(m=>m.ambiguous).length)
