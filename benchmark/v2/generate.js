import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {minify} from 'terser'
import {parse} from 'acorn'
import assert from 'node:assert/strict'

const root='out/v2'
fs.mkdirSync(root+'/site',{recursive:true})
const manifest=[]
function add(s,scenario,components){
  const id='h'+manifest.length
  const sha256=createHash('sha256').update(s).digest('hex')
  fs.writeFileSync(root+'/site/'+id+'.js',s)
  manifest.push({id,sha256,scenario,components})
}
const paths={luxon:'build/global/luxon.js',marked:'lib/marked.umd.js',underscore:'underscore-umd.js',numeral:'numeral.js'}
const compact=async s=>(await minify(s,{compress:false,mangle:true,format:{comments:true}})).code
for(const [name,path] of Object.entries(paths)){
  for(const n of [1,2]){
    const dir='v2/node_modules/'+name+n+'/'
    const pkg=JSON.parse(fs.readFileSync(dir+'package.json'))
    assert.equal(pkg.name,name)
    const s=fs.readFileSync(dir+path,'utf8')
    const comments=[]
    parse(s,{ecmaVersion:'latest',onComment:comments})
    let stripped=s
    for(const {start,end} of comments.reverse())
      stripped=stripped.slice(0,start)+' '+stripped.slice(start,end).replace(/[^\r\n]/g,'')+stripped.slice(end)
    stripped=stripped.replaceAll(pkg.version,'UNKNOWN')
    const components=[{name,version:pkg.version}]
    for(const [scenario,code] of Object.entries({A:s,B:await compact(s),C:stripped,D:await compact(stripped)}))
      add(code,scenario,components)
  }
}
for(const s of ['const version="2.3.4";','function sum(a,b){return a+b}', 'const app={version:"1.2.3"};', '/* v3.2.1 */ const date=new Date()'])
  add(s,'F',[])
assert.equal(manifest.length,36)
fs.writeFileSync(root+'/labels.json',JSON.stringify(manifest,null,2))
