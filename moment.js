'use strict'
// The analysis page and the role views can open the same floor, time and detection rule from an address.
const moment=(()=>{
 const modes=['stress','mixed','clean','loss','bias']
 const start=Object.freeze({t:17,floor:2,mode:'stress',ttl:0,hold:false})
 const clock=t=>String(8+Math.floor(t/4)).padStart(2,'0')+':'+String(t%4*15).padStart(2,'0')
 function read(search){
  const query=new URLSearchParams(search),now={...start}
  const at=/^(\d\d):(00|15|30|45)$/.exec(query.get('at')||'')
  const t=at?(+at[1]-8)*4+at[2]/15:-1
  if(t>=0&&t<48)now.t=t
  if(/^[1-5]$/.test(query.get('floor')||''))now.floor=query.get('floor')-1
  if(modes.includes(query.get('mode')))now.mode=query.get('mode')
  if(['15','30'].includes(query.get('ttl')))now.ttl=+query.get('ttl')
  now.hold=query.get('hold')==='1'
  return now
 }
 // Only what differs from the opening moment goes into the address.
 function write(now,more={}){
  const query=new URLSearchParams(more)
  if(now.t!==start.t)query.set('at',clock(now.t))
  if(now.floor!==start.floor)query.set('floor',now.floor+1)
  if(now.mode!==start.mode)query.set('mode',now.mode)
  if(now.ttl!==start.ttl)query.set('ttl',now.ttl)
  if(now.hold)query.set('hold',1)
  const text=query.toString().replace(/%3A/g,':')
  return text?'?'+text:''
 }
 return {read,write,start}
})()
if(typeof module!=='undefined')module.exports=moment
