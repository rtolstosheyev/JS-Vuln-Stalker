import {evidence} from '../evidence.js'

const vocab='jquery lodash axios moment bootstrap dompurify vue react dayjs chart.js d3 handlebars underscore angular backbone core-js react-dom preact redux express luxon marked numeral mustache knockout jszip leaflet ace-builds'
const names=vocab.split(' ').map(RegExp.escape).join('|')
const declarations=new RegExp('(?<![\\w-])('+names+')(?:\\.js)?(?![\\w-])[\\s:="\\x27/@,._-]{0,16}(?:version[\\s:="\\x27]{0,8})?v?(\\d+\\.\\d+\\.\\d+)(?![\\w.-])','gi')

export function metadata(source){
  const staticResults=Array.from(source.matchAll(declarations),m=>({name:m[1].toLowerCase(),version:m[2]}))
  return evidence({staticResults},'Static','').findings
}

export function combine(base,extra){
  const seen=new Set(base.map(x=>x.name))
  return [...base,...extra.filter(x=>!seen.has(x.name))]
}

export function onEmpty(base,hybrid){
  return base.length?base:hybrid
}

export function variants(p,source,input){
  const row={...p.model,staticResults:p.staticResults}
  const get=m=>evidence(row,m,source).findings
  const base=get('Static'), model=get('AI'), hybrid=get('Hybrid')
  const full=metadata(source), staticPlus=combine(base,full)
  const lower=source.toLowerCase()
  const fixed=new Set(base.map(x=>x.name))
  // Candidates are collected before the frozen literal checks.
  const union=Array.from(new Set([...base,...model].map(x=>x.name)),name=>{
    const candidates=[...new Set([...base,...model].filter(x=>x.name===name).flatMap(x=>x.candidates))]
    return {name,candidates,version:candidates.length===1?candidates[0]:null}
  })
  const nameOnly=union.filter(x=>fixed.has(x.name)||lower.includes(x.name))
  const literals=new Set(lower.split(/[^0-9.]+/))
  const versionOnly=union.map(x=>{
    const verified=base.some(y=>y.name===x.name&&y.version===x.version)
    return {...x,version:verified||literals.has(x.version)?x.version:null}
  })
  const all=union.flatMap(x=>x.candidates.length?x.candidates.map(version=>({name:x.name,version})):[x])
  return {
    Static:base,Apple:model,Hybrid:hybrid,RegexExcerpt:metadata(input),RegexFull:full,
    StaticRegex:staticPlus,UnionAll:all,Union:union,NameCheck:nameOnly,VersionCheck:versionOnly,
    OnEmpty:onEmpty(base,hybrid),OnNoExact:base.some(x=>x.version)?base:hybrid,
    Cascade:staticPlus.length?staticPlus:hybrid
  }
}
