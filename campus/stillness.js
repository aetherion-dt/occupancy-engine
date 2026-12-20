'use strict'
const stillness=(()=>{
const {estimate,metrics}=typeof module==='undefined' ? globalThis : require('./engine')

// Independent, fixed traces. Each character is one 15-minute observation.
const readings={
  '0':[0,0,false], '1':[1,1,false], x:[1,0,false],
  m:[0,0,true], '-':[null,null,null]
}
const cases=[
  ['late recovery',1,'001111111'],
  ['short drift',0,'110000000'],
  ['missing then recovery',1,'0--111111'],
  ['motion artifact',0,'xm-000000'],
  ['silent occupant',1,'000000000'],
  ['quiet vacancy',0,'000000000'],
  ['persistent disagreement',1,'xxxxxxxxx'],
  ['persistent drift',0,'xxxxxxxxx']
].map(([name,truth,trace])=>({name,truth,observations:Array.from(trace,key=>{
  const [gate,camera,motion]=readings[key]
  return {gate,camera,motion,ppm:470}
})}))

// Stop at the first decision. No truth labels or future samples enter the rule.
function decide(observations,required,requireMotion=false){
  let previous=null,run=0
  for(const [i,row] of observations.entries()){
    const [value]=estimate(row)
    if((requireMotion && row.motion==null) || value===null || (required>0 && row.gate!==row.camera)){
      previous=null
      run=0
      continue
    }
    run=value===previous ? run+1 : 1
    previous=value
    if(run>=required) return {value,wait:i*15}
  }
  return {value:null,wait:(observations.length-1)*15}
}
function evaluate(required,cohort=cases,requireMotion=false){
  const results=cohort.map(({name,truth,observations})=>({name,truth,...decide(observations,required,requireMotion)}))
  const {falseOccupied,misses,unknown}=metrics(results)
  const mean=rows=>rows.length ? rows.reduce((sum,r)=>sum+r.wait,0)/rows.length : null
  return {falseOccupied,misses,unknown,meanWait:mean(results),
    resolvedWait:mean(results.filter(r=>r.value!==null)),results}
}
return {cases,decide,evaluate}
})()
if(typeof module!=='undefined') module.exports=stillness
if(typeof module!=='undefined' && require.main===module) for(const n of [0,1,2,3]){
  const {results,...summary}=stillness.evaluate(n)
  console.log(n,summary)
  console.table(results)
}
