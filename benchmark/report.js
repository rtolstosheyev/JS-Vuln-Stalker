import fs from 'node:fs'
import assert from 'node:assert/strict'
import {root,ids,fingerprint} from './study.js'
const dir=root+'/test/'
const read=p=>fs.readFileSync(p,'utf8').trim()
const load=stage=>read(root+'/'+stage+'/predictions.jsonl').split('\n').map(JSON.parse)
const test=load('test')
const key=p=>p.model.error?null:JSON.stringify(p.model.packages.map(x=>[x.name.toLowerCase(),x.version]).sort())
const repeats=[1,2,3].map(i=>load('repeat'+i))
const sample=repeats[0].map(p=>p.artifact_id)
const protocol=fingerprint()
for(const [i,run] of [test,...repeats].entries()){
  assert.deepEqual(run.map(p=>p.artifact_id),ids(i?'repeat'+i:'test'))
  assert(run.every(p=>p.protocol===protocol))
}
assert.deepEqual(sample,ids('repeat1'))
let changed=0, anyChange=0, comparable=0
for(const id of sample){
  const first=test.find(p=>p.artifact_id===id)
  const diffs=repeats.filter(run=>{
    const row=run.find(p=>p.artifact_id===id)
    assert.equal(first.sha256,row.sha256)
    if(key(first)===null||key(row)===null) return false
    comparable++
    return key(first)!==key(row)
  })
  changed+=diffs.length
  if(diffs.length) anyChange++
}
const rows=JSON.parse(read(dir+'inventory.json'))
const groups=Object.groupBy(rows.filter(r=>r.components.length===1),r=>r.components[0].name)
let seed=20261231
const clusters=Object.values(groups).map(rs=>['B0','B2'].map(id=>[
  rs.filter(r=>r[id].some(c=>c.name===r.components[0].name)).length,
  rs.reduce((n,r)=>n+new Set(r[id].map(c=>c.name)).size+r.components.length,0)
]))
function delta(sample){
  const [a,b]=[0,1].map(i=>2*sample.reduce((s,c)=>s+c[i][0],0)/sample.reduce((s,c)=>s+c[i][1],0))
  return b-a
}
const draws=Array.from({length:10000},()=>delta(clusters.map(()=>clusters[Math.floor(((seed=seed*16807%2147483647)/2147483647)*clusters.length)]))).sort((a,b)=>a-b)
const stats={changed,anyChange,comparable,repeatErrors:repeats.flat().filter(p=>p.model.error&&!p.cached).length,
  repeatCalls:repeats.flat().filter(p=>!p.cached).length,singleLibraryDelta:delta(clusters),interval:[draws[249],draws[9749]]}
console.log(stats)
fs.writeFileSync(dir+'stability.json',JSON.stringify(stats,null,2))
const metrics=read(dir+'metrics.csv').split('\n').map(l=>l.split(','))
const colors=['164865','bc5819','147d68']
let svg='<svg xmlns="http://www.w3.org/2000/svg" width="760" height="340"><rect width="100%" height="100%" fill="white"/><g font-family="Helvetica" font-size="15">'
let tex=''
for(const [i,t] of ['A','B','C','D','E'].entries()){
  tex+=t+' '
  svg+='<text x="'+(40+i*147)+'" y="304">'+['Original','Minified','Stripped','Both','Bundle'][i]+'</text>'
  for(const [j,color] of colors.entries()){
    const value=Number(metrics.find(r=>r[0]==='B'+j&&r[1]===t&&r[2]==='name')[8])
    const x=17+i*147+j*44,h=value*210
    svg+='<rect x="'+x+'" y="'+(270-h)+'" width="34" height="'+h+'" fill="#'+color+'"/><text x="'+x+'" y="'+(263-h)+'">'+value.toFixed(2)+'</text>'
    tex+='& \\textcolor[HTML]{'+color+'}{\\rule{'+(value*46).toFixed(2)+'pt}{5pt}} '
  }
  tex+='\\\\\n'
}
fs.writeFileSync(dir+'bars.tex',tex)
fs.writeFileSync(dir+'f1.svg',svg+colors.map((c,i)=>'<text fill="#'+c+'" x="'+(30+235*i)+'" y="27">'+['B0 Retire.js','B1 Apple model','B2 Hybrid'][i]+'</text>').join('')+'</g></svg>')
