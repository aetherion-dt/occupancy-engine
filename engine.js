'use strict'
function estimate({gate, camera, ppm}) {
  const counts = [gate,camera].filter(n => Number.isInteger(n) && n>=0 && n<=40)
  if (!counts.length) return [null,'직접 관측 없음']
  if (counts.length===2 && Math.abs(gate-camera)>4) return [null,'인원수 충돌']
  const n=Math.round(counts.reduce((a,b)=>a+b)/counts.length)
  if (Number.isFinite(ppm) && (ppm>950 && n<3 || ppm<500 && n>22))
    return [null,'CO₂ 불일치']
  if (counts.length===1 && (n===0 || !Number.isFinite(ppm)))
    return [null,'교차 확인 부족']
  return [n,counts.length===2?'두 계수기':'단일 계수기 + CO₂']
}
function simulate(mode) {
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
      if(mode==='bias' && i===2 && t>=12 && t<32) row.camera=row.gate=0
    }
    const [value,reason]=estimate(row)
    return {...row,value,reason}
  }))
}
function metrics(data){
  const all=data.flat(), known=all.filter(r=>r.value!==null)
  return {unknown:all.length-known.length,
    mae:known.length?known.reduce((s,r)=>s+Math.abs(r.truth-r.value),0)/known.length:null,
    misses:known.filter(r=>!r.value && r.truth>0).length}
}
// Minimize disruption from a fixed queue, delaying each subsequent visit by one slot.
function schedule(rows){
  const ids=rows.map((_,i)=>i).filter(i=>rows[i].value!==null)
  const cost=order=>order.reduce((s,i,j)=>s+rows[i].value*(ids.length-j),0)
  const order=ids.slice().sort((a,b)=>rows[a].value-rows[b].value)
  return {order,before:cost(ids),after:cost(order)}
}
if(typeof module!=='undefined') module.exports={estimate,simulate,metrics,schedule}
