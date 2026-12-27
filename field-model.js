'use strict'
// Binary room use from environmental samples. Training labels are never part of a feature.
function samples(records, step) {
  if (![1,5].includes(step)) throw RangeError('Unsupported sample period')
  const lookback=15/step, history=[]
  return records.map(({stamp,light,ppm,lamp,active},i)=>{
    if (i && stamp<=records[i-1].stamp) throw RangeError('Clock must increase')
    if (i && stamp-records[i-1].stamp!==step) history.length=0
    if (!Number.isFinite(light)||light<0||!Number.isFinite(ppm)||ppm<=0) {
      history.length=0
      return null
    }
    history.push({light,ppm,active})
    if (history.length<=lookback) return null
    const past=history.shift(), short=history[lookback-1-5/step]
    return [light,ppm,ppm-past.ppm,light-past.light,ppm-(short??past).ppm,
            lamp===0||lamp===1?lamp:null,active===0||active===1?active:null,
            active===1&&past.active===0?1:0]
  })
}

// Nearest class mean with one light channel and two occupancy states.
function midpoint(data) {
  const means=[0,1].map(k=>{
    const group=data.filter(r=>r.label===k)
    if (!group.length) throw RangeError('Need both presence classes')
    return group.reduce((s,r)=>s+r.x[0],0)/group.length
  })
  return x=>x?Number(Math.abs(x[0]-means[1])<Math.abs(x[0]-means[0])):null
}

// Deterministic, class-balanced CART. The output is a weighted vote, not a calibrated probability.
function fit(data, columns, depth=5, minimum=35) {
  if (!columns.length||!Number.isInteger(depth)||depth<0||!Number.isInteger(minimum)||minimum<1)
    throw RangeError('Invalid tree settings')
  if (data.some(r=>![0,1].includes(r.label)||columns.some(j=>!Number.isFinite(r.x?.[j]))))
    throw RangeError('Invalid training sample')
  const positives=data.reduce((n,r)=>n+r.label,0), negatives=data.length-positives
  if (!positives||!negatives) throw RangeError('Need both presence classes')
  function impurity(p,n) {
    const a=p/positives,b=n/negatives
    return a*b/(a+b)
  }
  function grow(rows,levels) {
    const p=rows.reduce((s,r)=>s+r.label,0), n=rows.length-p
    const leaf={vote:(p/positives)/(p/positives+n/negatives)}
    if (!levels||!p||!n||rows.length<minimum*2) return leaf
    let best=impurity(p,n),split
    for (const j of columns) {
      const sorted=rows.slice().sort((a,b)=>a.x[j]-b.x[j])
      let left=0
      for (let i=1;i<=rows.length-minimum;i++) {
        left+=sorted[i-1].label
        const v=sorted[i-1].x[j],w=sorted[i].x[j]
        if (i<minimum||v===w) continue
        const loss=impurity(left,i-left)+impurity(p-left,n-(i-left))
        if (loss<best-1e-12) {best=loss;split={j,cut:(v+w)/2}}
      }
    }
    if (!split) return leaf
    const {j,cut}=split
    return {j,cut,lo:grow(rows.filter(r=>r.x[j]<=cut),levels-1),
                  hi:grow(rows.filter(r=>r.x[j]>cut),levels-1)}
  }
  const tree=grow(data,depth)
  return x=>{
    if (columns.some(j=>!Number.isFinite(x?.[j]))) return null
    let t=tree
    while (t.lo) t=x[t.j]<=t.cut?t.lo:t.hi
    return t.vote
  }
}

function metrics(truth,guess) {
  if (truth.length!==guess.length) throw RangeError('Misaligned series')
  let tp=0,tn=0,fp=0,fn=0,unlabelled=0,abstain=0
  for(let i=0;i<truth.length;i++) {
    const y=truth[i],v=guess[i]
    if (y===null) unlabelled++
    else if (v===null) abstain++
    else if (![0,1].includes(y)||![0,1].includes(v)) throw RangeError('Binary values only')
    else if (y) v?tp++:fn++
    else v?fp++:tn++
  }
  const ratio=(n,d)=>d?n/d:null, recall=ratio(tp,tp+fn), specificity=ratio(tn,tn+fp)
  return {tp,tn,fp,fn,unlabelled,abstain,recall,specificity,
    balanced:recall===null||specificity===null?null:(recall+specificity)/2,
    precision:ratio(tp,tp+fp), accuracy:ratio(tp+tn,tp+tn+fp+fn)}
}
module.exports={samples,midpoint,fit,metrics}

// Derive a median count from cumulative votes. Reverse the training class
// weights before deciding whether a majority reached each count.
function countModel(rows,columns){
 const max=rows.reduce((m,r)=>Math.max(m,r.count),0)
 const cuts=[]
 for(let k=1;k<=max;k++){
  const data=rows.map(({x,count})=>({x,label:Number(count>=k)}))
  const prevalence=data.reduce((s,r)=>s+r.label,0)/rows.length
  if(prevalence===1)cuts.push(()=>true)
  else{
   const tree=fit(data,columns)
   cuts.push(x=>tree(x)>1-prevalence)
  }
 }
 return x=>{
  if(columns.some(j=>!Number.isFinite(x?.[j])))return null
  let n=0
  while(n<cuts.length&&cuts[n](x))n++
  return n
 }
}
module.exports.countModel=countModel
