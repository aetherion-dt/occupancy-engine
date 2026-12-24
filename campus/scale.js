'use strict'
const campus=(()=>{
 const infer=typeof module==='undefined'?estimate:require('./engine').estimate
 const buildings={A:20,B:32,C:48}
 const sources=['gate','camera','ppm','motion']
 const zones=Object.entries(buildings).flatMap(([building,n],b)=>Array.from({length:n},(_,j)=>
   Array.from({length:18},(_,k)=>({building,floor:j+1,id:building+'-'+(j+1)+'-'+(k+1),
     label:k<12?'업무 '+(k+1):'회의실 '+(k-11),capacity:k<12?10:8,seed:b*10000+j*18+k})))).flat()
 // People placed in each zone by the simulation. Sensors see this only through their readings.
 const present=(z,slot)=>Math.floor(((z.seed+slot*17)*13%101)/101*(z.capacity+1))
 function generate(slot){
   const events=[]
   for(const z of zones){
     const s=z.seed+slot*17
     const count=present(z,slot)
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
     f.zones.push({id:z.id,label:z.label,capacity:z.capacity,value,issues})
   }
   return {floors:[...floors.values()].sort((a,b)=>b.unknown-a.unknown||b.partial-a.partial||b.known-a.known),duplicates,late,rejected}
 }
 // One lost link explains a whole floor better than eighteen separate faults.
 function diagnose(floor){
   const blind=floor.zones.filter(z=>z.value===null)
   const lost=['출입','CCTV'].every(source=>floor.zones.every(z=>z.issues.some(i=>i===source+' 누락'||i===source+' 지연')))
   const causes=new Map()
   for(const z of blind){
     const reason=z.issues[z.issues.length-1]
     causes.set(reason,(causes.get(reason)||0)+1)
   }
   return {scope:!blind.length?'none':lost?'floor':'zones',
     causes:[...causes].map(([reason,count])=>({reason,count})).sort((a,b)=>b.count-a.count)}
 }
 // Counts entered on site narrow the range. Zones left blank stay unknown.
 function reconcile(floor,entered){
   let low=floor.known,high=floor.upper,left=0
   for(const z of floor.zones){
     if(z.value!==null)continue
     const n=entered.get(z.id)
     if(!Number.isInteger(n)||n<0||n>z.capacity){left++;continue}
     low+=n
     high+=n-z.capacity
   }
   return {low,high,left}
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
 // Entries survive a reload or a visit to another page as plain text. Anything unreadable starts empty.
 function pack({t,chosen,entered,marks}){
   return JSON.stringify({t,chosen,entered:[...entered].filter(([,zones])=>zones.size).map(([key,zones])=>[key,[...zones]]),marks:[...marks]})
 }
 function unpack(text){
   try{
     const {t,chosen,entered,marks}=JSON.parse(text)
     if(!Number.isInteger(t)||t<0||t>47)throw Error()
     return {t,chosen:typeof chosen==='string'?chosen:null,entered:new Map(entered.map(([key,zones])=>[key,new Map(zones)])),marks:new Set(marks)}
   }catch{return {t:null,chosen:null,entered:new Map(),marks:new Set()}}
 }
 return {generate,aggregate,zones,buildings,totals,present,diagnose,reconcile,pack,unpack}
})()
if(typeof module!=='undefined')module.exports=campus
