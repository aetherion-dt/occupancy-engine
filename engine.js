'use strict'
function estimate({gate, camera, ppm, motion}) {
  const counts = [gate,camera].filter(n => Number.isInteger(n) && n>=0 && n<=40)
  if (!counts.length) return [null,'직접 관측 없음']
  if (counts.length===2 && Math.abs(gate-camera)>4) return [null,'인원수 충돌']
  const n=Math.round(counts.reduce((a,b)=>a+b)/counts.length)
  if (Number.isFinite(ppm) && (ppm>950 && n<3 || ppm<500 && n>22))
    return [null,'CO₂ 불일치']
  if (counts.length===1 && (n===0 || !Number.isFinite(ppm)))
    return [null,'교차 확인 부족']
  if (gate===0 && camera===0 && motion===true) return [null,'움직임과 0명 충돌']
  return [n,counts.length===2?'두 계수기':'단일 계수기 + CO₂']
}
function applyPolicy(row,age,ttl,holdMissing){
  const result=estimate(row)
  if(result[0]!==0) return result
  if(age!==null && age>0 && age<=ttl) return [null,'최근 움직임 보류']
  if(holdMissing && row.motion===null) return [null,'움직임 결측 보류']
  return result
}
// Drop just this sample. Earlier motion evidence still belongs to the same floor.
function probeSignal(series,t,key,ttl=0,hold=false){
  if(!['gate','camera','ppm','motion'].includes(key)) throw new RangeError('Unknown channel')
  const {gate,camera,ppm,motion,age}=series[t]
  let recent=age
  if(key==='motion'){
    recent=null
    for(let i=t-1;i>=0;i--) if(series[i].motion===true){recent=(t-i)*15;break}
  }
  return applyPolicy({gate,camera,ppm,motion,[key]:null},recent,ttl,hold)
}
// Rank only changed decisions. Simulation labels are used for review, never inference.
function probeCases(series,ttl,hold){
  const best={zero:null,unknown:null}
  series.forEach((r,t)=>{
    if(!Number.isFinite(r.truth)||r.truth<=0)return
    for(const key of ['gate','camera','ppm','motion']){
      if(r[key]==null)continue
      const [next]=probeSignal(series,t,key,ttl,hold)
      if(next===r.value || (next!==0 && next!==null))continue
      const type=next===0?'zero':'unknown'
      if(!best[type]||r.truth>best[type].count)best[type]={t,key,count:r.truth}
    }
  })
  return best
}
function simulate(mode, useMotion=true, ttl=0, holdMissing=false) {
  const last=Array(5).fill(null)
  return Array.from({length:48},(_,t)=>Array.from({length:5},(_,i)=>{
    const k=t+7*i
    const truth=Math.max(0,Math.round((27-i*3)*Math.sin((t-3-i)*Math.PI/39)+4*Math.sin(k*.6)-3))
    const gate=Math.max(0,truth+k%5-2)
    const row={truth,gate,camera:Math.max(0,truth+k%3-1),ppm:430+truth*26+Math.round(60*Math.sin(k))}
    if(mode!=='clean'){
      if(k%6===0) row.camera=null
      if(k%8===0) row.gate=null
      if(k%7===0) row.ppm=null
      if(k%11===0) row.camera=gate+10
      if(t===41 && i===1) row.ppm=1200
      if(mode==='loss' && t>=12 && t<32) row.camera=row.gate=null
      if((mode==='bias'||mode==='stress') && i===2 && t>=12 && t<32) row.camera=row.gate=0
    }
    // Separate synthetic motion channel with dropouts, stillness and nuisance triggers.
    let motion=k%13===0 ? null : truth>0 ? k%5!==0 : k%9===0
    if(mode==='stress'){
      if(i===2 && t>=17 && t<=23)
        motion=[true,false,null,null,false,false,true][t-17]
      if(i===0 && t<=2){
        row.gate=row.camera=0
        motion=[true,null,false][t]
      }
    }
    if(motion===true) last[i]=t
    const age=last[i]===null ? null : (t-last[i])*15
    const [value,reason]=useMotion ? applyPolicy({...row,motion},age,ttl,holdMissing) : estimate(row)
    return {...row,motion,age,value,reason}
  }))
}
function metrics(data){
  const all=data.flat(), known=all.filter(r=>r.value!==null)
  return {unknown:all.length-known.length,
    mae:known.length?known.reduce((s,r)=>s+Math.abs(r.truth-r.value),0)/known.length:null,
    falseOccupied:known.filter(r=>r.value>0 && r.truth===0).length,
    emptyHolds:all.filter(r=>r.truth===0 && r.value===null).length,
    falseAlerts:all.filter(r=>r.reason==='움직임과 0명 충돌' && r.truth===0).length,
    misses:known.filter(r=>!r.value && r.truth>0).length}
}
// Compare on copies so experimental decisions never affect the cleaning queue.
function compareLowCounts(data,limit=1){
  const causes={gateOnly:0,cameraOnly:0,both:0,missing:0}
  const rows=data.flat()
  for(const r of rows){
    if(r.truth!==0 || !(r.value>0)) continue
    if(r.gate===null || r.camera===null) causes.missing++
    else if(r.gate>0 && r.camera>0) causes.both++
    else if(r.gate>0) causes.gateOnly++
    else causes.cameraOnly++
  }
  function trial(replacement,keepMotion){
    return metrics(rows.map(r=>{
      if(!(r.value>0 && r.value<=limit) || (keepMotion && r.motion===true)) return r
      return {...r,value:replacement}
    }))
  }
  return {causes,baseline:metrics(data),zero:trial(0,false),hold:trial(null,false),
    guarded:trial(null,true)}
}
// Minimize disruption from a fixed queue, delaying each subsequent visit by one slot.
function schedule(rows){
  const ids=rows.map((_,i)=>i).filter(i=>rows[i].value!==null)
  const cost=order=>order.reduce((s,i,j)=>s+rows[i].value*(ids.length-j),0)
  const order=ids.slice().sort((a,b)=>rows[a].value-rows[b].value)
  return {order,before:cost(ids),after:cost(order)}
}
if(typeof module!=='undefined') module.exports={probeCases,probeSignal,compareLowCounts,applyPolicy,estimate,simulate,metrics,schedule}
