const aliases=new Map([['moment.js','moment'],['jquery.js','jquery'],['lodash.js','lodash']])
function group(items) {
  const groups=new Map()
  for(const item of items){
    const raw=item.name?.trim().toLowerCase()
    const name=aliases.get(raw)??raw
    if(!name||name==='unknown') continue
    if(!groups.has(name)) groups.set(name,new Set())
    if(/^v?\d+\.\d+\.\d+$/.test(item.version)) groups.get(name).add(item.version.replace(/^v/,''))
  }
  return groups
}

export function evidence(row,method,source){
  const names=method==='AI'?new Map():group(row.staticResults)
  const model=method==='Static'?new Map():group(row.packages??[])
  const text=source.toLowerCase()
  const findings=[]
  for(const name of new Set([...names.keys(),...model.keys()])){
    const fixed=names.get(name)
    const proposed=model.get(name)
    if(method==='Hybrid'&&!fixed&&!text.includes(name)) continue
    const candidates=[...new Set([...(fixed??[]),...(proposed??[])])]
    const supported=candidates.filter(v=>fixed?.has(v)||method==='AI'||
      text.split(/[^0-9.]+/).includes(v))
    const status=candidates.length>1?'AMBIGUOUS':supported.length===1?'EXACT':'NAME_ONLY'
    findings.push({name,status,candidates,version:status==='EXACT'?supported[0]:null,
      origin:fixed&&proposed?'both':fixed?'signature':'model'})
  }
  const error=method!=='Static'&&Boolean(row.error)
  return {findings,error,empty:findings.length?null:error?'ERROR':'UNKNOWN'}
}
