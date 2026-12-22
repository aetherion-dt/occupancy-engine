'use strict'
const campus=(()=>{
 const infer=typeof module==='undefined'?estimate:require('./engine').estimate
 const buildings={A:20,B:32,C:48}
 const sources=['gate','camera','ppm','motion']
 const zones=Object.entries(buildings).flatMap(([building,n],b)=>Array.from({length:n},(_,j)=>
   Array.from({length:18},(_,k)=>({building,floor:j+1,id:building+'-'+(j+1)+'-'+(k+1),
     label:k<12?'업무 '+(k+1):'회의실 '+(k-11),capacity:k<12?10:8,seed:b*10000+j*18+k})))).flat()
 function generate(slot){
   const events=[]
   for(const z of zones){
     const s=z.seed+slot*17
     const count=Math.floor((s*13%101)/101*(z.capacity+1))
     const outage=(z.floor+slot)%19===0 && z.building==='C'
     for(const [j,source] of sources.entries()){
       const key=s+j*23
       if(key%97===0 || (outage && j<2))continue
       const value=[count,s%79===0?(count+6)%(z.capacity+1):count,440+count*28,count>0][j]
       const event={id:z.id,source,value,minute:slot*15-(key%83===0?22:0)}
       events.push(event)
       if(key%37===0)events.push({...event})
       if(j===0 && s%167===0)events.push({...event,value:(count+1)%(z.capacity+1)})
     }
   }
   return events
 }
 function aggregate(events,slot){
   const groups=new Map(),expired=new Set()
   let duplicates=0,late=0,rejected=0
   const lookup=new Map(zones.map(z=>[z.id,z]))
   for(const e of events){
     const z=lookup.get(e.id)
     if(!z||!sources.includes(e.source)||!Number.isInteger(e.minute)||e.minute>slot*15||
       !(e.source==='motion'?typeof e.value==='boolean':e.source==='ppm'?Number.isFinite(e.value)&&e.value>0:
       Number.isInteger(e.value)&&e.value>=0&&e.value<=z.capacity)){rejected++;continue}
     if(slot*15-e.minute>=15){expired.add(e.id+"/"+e.source);late++;continue}
     const key=e.id+'/'+e.source
     const old=groups.get(key)
     if(!old||e.minute>old.minute)groups.set(key,{minute:e.minute,values:new Set([e.value])})
     else if(e.minute===old.minute){
       if(old.values.has(e.value))duplicates++
       old.values.add(e.value)
     }
   }
   const floors=new Map()
   for(const z of zones){
     const row={},issues=[]
     let conflict=false
     for(const [j,source] of sources.entries()){
       const values=groups.get(z.id+'/'+source)?.values
       const label=['출입','CCTV','CO₂','움직임'][j]
       if(!values){issues.push(label+(expired.has(z.id+"/"+source)?" 지연":" 누락"));continue}
       if(values.size>1){conflict=true;issues.push(label+' 중복 상충');continue}
       row[source]=values.values().next().value
     }
     const [value,reason]=conflict?[null,'동일 시각 상충']:infer(row)
     if(value===null)issues.push(reason)
     const key=z.building+z.floor
     if(!floors.has(key))floors.set(key,{key,building:z.building,floor:z.floor,zones:[],known:0,upper:0,unknown:0,partial:0})
     const f=floors.get(key)
     f.known+=value??0
     f.upper+=value??z.capacity
     if(value===null)f.unknown++
     else if(issues.length)f.partial++
     f.zones.push({label:z.label,capacity:z.capacity,value,issues})
   }
   return {floors:[...floors.values()].sort((a,b)=>b.unknown-a.unknown||b.partial-a.partial||b.known-a.known),duplicates,late,rejected}
 }
 // Keep only floor totals for replay. The detailed view still uses the full snapshot.
 const history=new Map()
 function totals(slot){
   if(!history.has(slot)){
     const summary=aggregate(generate(slot),slot).floors.map(({key,known,upper,unknown})=>
       Object.freeze({key,known,upper,unknown}))
     history.set(slot,Object.freeze(summary))
   }
   return history.get(slot)
 }
 return {generate,aggregate,zones,buildings,totals}
})()
if(typeof module!=='undefined')module.exports=campus
