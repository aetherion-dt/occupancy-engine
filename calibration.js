'use strict'
// Select a rule on past, labelled days. Current reference counts are used only for scoring.
const {fit,midpoint,countModel,metrics}=require('./field-model')
const {aalborg,belgium,complete}=require('./field-check')
const all=[0,1,2,3,4,5,6,7], env=[0,1,2,3,4]
function enough(rows,min){
 return [0,1].every(y=>rows.filter(r=>r.label===y).length>=min)
}
function absolute(rows,f){
 return rows.reduce((s,r)=>s+Math.abs(f(r.x)-r.count),0)
}
function score(rows,f){
 return metrics(rows.map(r=>r.label),rows.map(r=>Number(f(r.x)>=0.5)))
}
function choose(rows,models,counts=false){
 const names=Object.keys(models)
 const first=names[0]
 if(!enough(rows,30)||new Set(rows.map(r=>r.date)).size<2)return first
 if(counts){
  const loss=names.map(k=>absolute(rows,models[k]))
  const best=Math.min(...loss)
  return best+0.02*rows.length<loss[0]?names[loss.indexOf(best)]:first
 }
 const stats=names.map(k=>score(rows,models[k]))
 let winner=0
 for(let i=1;i<names.length;i++){
  if(stats[i].recall+0.02>=stats[0].recall&&stats[i].balanced>stats[winner].balanced)winner=i
 }
 return stats[winner].balanced>=stats[0].balanced+0.005?names[winner]:first
}
function select(fitRows,checkRows,base,local){
 if(!fitRows.length)return {rule:'base',count:'base',detect:base.detect,estimate:base.estimate}
 const last=fitRows.reduce((d,r)=>r.date>d?r.date:d,'')
 if(checkRows.some(r=>r.date<=last))throw RangeError('Calibration dates must follow fitting')
 const p={base:base.detect},c={base:base.estimate}
 if(enough(fitRows,35)){
  p.light=midpoint(fitRows)
  if(local){
   p.room=fit(fitRows,all)
   p.motion=x=>x[6]
   p.switch=x=>x[5]
   c.room=countModel(fitRows,all)
   c.light=countModel(fitRows,[0])
  }
 }
 const rule=choose(checkRows,p),count=local?choose(checkRows,c,true):null
 return {rule,count,detect:p[rule],estimate:local?c[count]:null}
}
function trial(train,check,test,base,local){
 const first=test.reduce((d,r)=>r.date<d?r.date:d,'9999')
 if([...train,...check].some(r=>r.date>=first))throw RangeError('Overlapping evaluation dates')
 const method=select(train,check,base,local)
 const {rule,count}=method
 const stats={before:score(test,base.detect),after:score(test,method.detect)}
 if(local)stats.error=[absolute(test,base.estimate),absolute(test,method.estimate)]
 return {rule,count,n:test.length,checked:check.length,...stats}
}
function pool(rooms){
 const values=Object.values(rooms)
 const sum=f=>values.reduce((s,v)=>s+f(v),0)
 const output={n:sum(v=>v.n),checked:sum(v=>v.checked),error:[0,1].map(i=>sum(v=>v.error[i]))}
 for(const name of ['before','after']){
  const [tp,tn,fp,fn]=['tp','tn','fp','fn'].map(k=>sum(v=>v[name][k]))
  const recall=tp/(tp+fn),specificity=tn/(tn+fp)
  output[name]={tp,tn,fp,fn,recall,specificity,balanced:(recall+specificity)/2,precision:tp/(tp+fp)}
 }
 return output
}
function run(dir){
 const valid=site=>r=>r.label!==null&&complete(r,site)
 const dk=aalborg(dir),out={}
 const fitRows=k=>k==='F'?[]:dk[k].filter(r=>r.date<'2023-08-01'&&valid('DK')(r))
 const shared=[...'ABCDE'].flatMap(fitRows)
 const base={detect:fit(shared,all),estimate:countModel(shared,all)}
 for(const k of 'ABCDEF'){
  const rows=dk[k].filter(valid('DK'))
  const prior=k==='F'?[]:rows.filter(r=>r.date>='2023-08-01'&&r.date<'2023-10-01')
  out[k]=trial(fitRows(k),prior,rows.filter(r=>r.date>='2023-10-01'),base,true)
 }
 out.Aalborg=pool(out)
 // Choose the sensor family in a forward split. Refit that family using the full training file.
 const be=belgium(dir,'datatraining.txt').filter(valid('BE'))
 const past=be.filter(r=>r.date<'2015-02-09'),later=be.filter(r=>r.date>='2015-02-09')
 const {rule}=select(past,later,{detect:fit(past,env)},false)
 const test=belgium(dir,'datatest2.txt').filter(valid('BE')),before=fit(be,env)
 if(be.at(-1).date>=test[0].date)throw RangeError('Overlapping evaluation dates')
 out.Belgium={rule,checked:later.length,n:test.length,before:score(test,before),after:score(test,rule==='light'?midpoint(be):before)}
 return out
}
if(require.main===module){
 console.log('// Derived office checks, Melgaard et al. (10.5281/zenodo.10673763) and Candanedo (10.24432/C5X01N), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')
 console.log('const siteCalibration='+JSON.stringify(run(process.argv[2])))
}
module.exports={choose,trial,pool,run}
