const assert=require('node:assert/strict')
const {zones,generate,aggregate}=require('./scale')
assert.equal(new Set(zones.map(z=>z.id)).size,1800)
const times=[]
let count=0
for(let t=0;t<48;t++){
 const events=generate(t)
 count+=events.length
 const start=performance.now()
 const s=aggregate(events,t)
 times.push(performance.now()-start)
 assert.equal(s.floors.length,100)
 for(const f of s.floors){
  assert.equal(f.zones.length,18)
  assert(f.known<=f.upper&&f.upper<=168)
  assert.equal(f.unknown,f.zones.filter(z=>z.value===null).length)
 }
 assert.equal(s.floors[0].unknown,Math.max(...s.floors.map(f=>f.unknown)))
 if(t===17){
  assert.deepEqual([s.duplicates,s.late,s.floors[0].key],[187,85,'C2'])
  assert.deepEqual(aggregate(events.reverse(),t).floors,s.floors)
 }
}
const e={id:'A-1-1',source:'gate',minute:15,value:2}
const inputs=[e,e,{...e,source:'camera'},{...e,source:'ppm',minute:0,value:500},{...e,value:11}]
const s=aggregate(inputs,1)
assert.deepEqual([s.duplicates,s.late,s.rejected],[1,1,1])
const first=s=>s.floors.find(f=>f.key==='A1').zones[0]
assert.equal(first(s).value,2)
assert.equal(first(aggregate([...inputs,{...e,value:3}],1)).value,null)
assert.equal(first(aggregate([],1)).value,null)
times.sort((a,b)=>a-b)
console.log({count,p50:times[23],p95:times[45]})
