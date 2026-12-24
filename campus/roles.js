'use strict'
// What one moment on five floors means to each person who opens the page.
const roles=(()=>{
 const crowd=20
 const signals=['gate','camera','motion','ppm']
 const urgency=['unknown','zero','partial','busy']
 const lost=row=>signals.filter(k=>row[k]===null)
 // A count taken on site stands beside the sensor estimate and never replaces it.
 function review(rows,visits=[]){
  return rows.map((row,floor)=>{
   const visit=visits[floor]??null
   const kind=visit!==null?'visited':row.value===null?'unknown':row.value===0?'zero':
     lost(row).length?'partial':row.value>=crowd?'busy':'clear'
   return {floor,kind,row,visit,count:visit??row.value,lost:lost(row),due:urgency.includes(kind)}
  })
 }
 function pending(list){
  return list.filter(x=>x.due)
   .sort((a,b)=>urgency.indexOf(a.kind)-urgency.indexOf(b.kind)||a.floor-b.floor)
 }
 // Send people only to floors with a usable count. A zero nobody confirmed goes last.
 function choices(list){
  return list.filter(x=>x.count!==null&&x.count<crowd)
   .sort((a,b)=>(a.kind==='zero')-(b.kind==='zero')||a.count-b.count||a.floor-b.floor)
 }
 // Net change and signal loss over the last hour, for one floor.
 function trend(data,t,floor){
  const span=data.slice(Math.max(0,t-3),t+1).map(rows=>rows[floor])
  const first=span[0].value,last=span.at(-1).value
  return {change:span.length<2||first===null||last===null?null:last-first,
   lossRate:Math.round(100*span.filter(row=>lost(row).length).length/span.length)}
 }
 return {crowd,review,pending,choices,trend}
})()
if(typeof module!=='undefined')module.exports=roles
