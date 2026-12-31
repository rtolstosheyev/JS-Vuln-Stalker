import assert from 'node:assert/strict'

export function counts(row,method,level){
  if(level==='exact'&&row.ambiguous) return [0,0,0]
  function keys(items){
    return new Set(items.filter(x=>level==='name'||x.version).map(x=>
      JSON.stringify(level==='name'?[x.name]:[x.name,x.version])))
  }
  const truth=keys(row.components),pred=keys(row.outputs[method])
  const tp=[...pred].filter(k=>truth.has(k)).length
  return [tp,pred.size-tp,truth.size-tp]
}

export function score(data,method,level='exact'){
  const sums=[0,0,0]
  for(const row of data) counts(row,method,level).forEach((v,i)=>sums[i]+=v)
  const [tp,fp,fn]=sums
  return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,
    f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null}
}

export function contrast(rows,a,b){
  const families=[...new Set(rows.flatMap(r=>r.components.map(c=>c.name)))]
  assert(families.length>1)
  // Split each file's count vector equally over its member families.
  const pools=Array.from({length:families.length+1},()=>[0,0,0,0])
  for(const row of rows){
    const members=[...new Set(row.components.map(x=>families.indexOf(x.name)))]
    if(!members.length) members.push(families.length)
    for(const [j,m] of [a,b].entries()){
      const [tp,fp,fn]=counts(row,m,'exact')
      for(const i of members){
        pools[i][2*j]+=2*tp/members.length
        pools[i][2*j+1]+=(2*tp+fp+fn)/members.length
      }
    }
  }
  const controls=pools.pop()
  const delta=(rs)=>score(rs,a).f1-score(rs,b).f1
  let seed=20261231
  const draws=[]
  for(let i=0;i<10000;i++){
    const total=controls.slice()
    for(let j=0;j<pools.length;j++){
      seed=seed*16807%2147483647
      const pool=pools[Math.floor(seed/2147483647*pools.length)]
      for(let k=0;k<4;k++) total[k]+=pool[k]
    }
    if(total[1]&&total[3]) draws.push(total[0]/total[1]-total[2]/total[3])
  }
  draws.sort((a,b)=>a-b)
  return {a,b,delta:delta(rows),draws:draws.length,
    interval:[.025,.975].map(p=>draws[Math.ceil(draws.length*p)-1]??null),
    leaveOut:Object.fromEntries(families.map(name=>[name,delta(rows.filter(r=>!r.components.some(c=>c.name===name)))]))}
}
