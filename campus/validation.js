'use strict'
const validation=(()=>{
const {evaluate}=typeof module==='undefined'?stillness:require('./stillness')

// Full factorial grid for occupied rooms. Empty controls have no motion clock.
const times=Object.freeze([0,15,30,45,90,120,Infinity])
const policies=Object.freeze([0,1,2,3])
const cohort=[]
for(const truth of [0,1]){
  for(const still of truth ? times : [null]){
    for(const recovery of times){
      for(const fault of ['both','gate']){
        const observations=Array.from({length:9},(_,i)=>{
          const minute=15*i
          const gate=minute<recovery ? 1-truth : truth
          const camera=fault==='both' ? gate : truth
          return {gate,camera,ppm:470,motion:truth===1 && minute>=still}
        })
        cohort.push({name:[truth,still,recovery,fault].join('/'),truth,still,recovery,fault,observations})
      }
    }
  }
}

function compare(group){
  const occupied=group.filter(c=>c.truth===1).length
  return policies.map(required=>{
    const {results,...stats}=evaluate(required,group)
    return {required,empty:group.length-occupied,occupied,total:results.length,...stats}
  })
}
// Apply outages by clock only, independent of truth and counter recovery.
function motionTrials(group,restore,limit=120){
  const input=group.map(c=>({...c,observations:c.observations.map((r,i)=>
    i*15<restore ? {...r,motion:null} : r)}))
  return [false,true].map(hold=>{
    // Inclusive deadline from the first missing sample. Never infer vacancy on timeout.
    const traces=hold && restore>0 && limit<120
      ? input.map(c=>({...c,observations:c.observations.slice(0,limit/15+1)}))
      : input
    const {results,...stats}=evaluate(3,traces,hold)
    const pending=results.filter(r=>r.value===null)
    const unknownWait=pending.length ? pending.reduce((s,r)=>s+r.wait,0)/pending.length : null
    return {restore,hold,...stats,unknownWait}
  })
}
function deadlines(group,restore){
  return [30,60,90,120].map(limit=>{
    const {hold,...stats}=motionTrials(group,restore,limit)[1]
    return {...stats,limit}
  })
}
return {deadlines,motionTrials,cohort,compare,times,policies}
})()
if(typeof module!=='undefined'){
module.exports=validation
const {cohort,compare,deadlines,motionTrials,policies}=validation
const {evaluate}=require('./stillness')
if(require.main===module && process.argv.includes('--limits')){
  for(const group of [cohort,cohort.filter(c=>c.fault==='both' && c.recovery>=45)]){
    console.log({total:group.length,empty:group.filter(c=>!c.truth).length})
    console.table([15,30,45,60,90,Infinity].flatMap(t=>deadlines(group,t)))
  }
} else if(require.main===module && process.argv.includes('--motion')){
  for(const group of [cohort,cohort.filter(c=>c.fault==='both' && c.recovery>=45)]){
    console.log({total:group.length,empty:group.filter(c=>!c.truth).length})
    console.table([0,45,Infinity].flatMap(t=>motionTrials(group,t)))
  }
} else if(require.main===module && !process.argv.includes('--cells')){
  console.table(compare(cohort))
  for(const axis of ['still','recovery','fault']){
    const rows=[...new Set(cohort.map(c=>c[axis]))].flatMap(value=>
      compare(cohort.filter(c=>c[axis]===value)).map(row=>({[axis]:value,...row})))
    console.table(rows)
  }
} else if(require.main===module){
  console.log('truth,still,recovery,fault,required,value,wait')
  for(const n of policies) evaluate(n,cohort).results.forEach(({value,wait},i)=>{
    const {truth,still,recovery,fault}=cohort[i]
    console.log([truth,still,recovery,fault,n,value??'unknown',wait].join(','))
  })
}
 }
