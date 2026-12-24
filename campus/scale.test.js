const assert=require('node:assert/strict')
const {zones,generate,aggregate,present,diagnose,reconcile,pack,unpack}=require('./scale')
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

// A floor that loses both counters everywhere is one fault, not eighteen.
const noon=aggregate(generate(17),17)
const at=key=>noon.floors.find(f=>f.key===key)
assert.deepEqual(noon.floors.filter(f=>diagnose(f).scope==='floor').map(f=>f.key),['C2','C21','C40'])
assert.deepEqual(diagnose(at('B4')),{scope:'zones',causes:[{reason:'인원수 충돌',count:1},{reason:'동일 시각 상충',count:1}]})
assert.equal(diagnose(noon.floors.find(f=>!f.unknown)).scope,'none')

// Entered counts close the range one zone at a time. Blank and impossible entries stay unknown.
const blind=at('C2'),counts=new Map()
assert.deepEqual(reconcile(blind,counts),{low:blind.known,high:blind.upper,left:18})
counts.set(blind.zones[0].id,0)
assert.deepEqual(reconcile(blind,counts),{low:0,high:158,left:17})
for(const bad of [-1,11,1.5,NaN,'3']){
 counts.set(blind.zones[0].id,bad)
 assert.equal(reconcile(blind,counts).left,18)
}
for(const f of noon.floors){
 const all=new Map(f.zones.map(z=>[z.id,present(zones.find(x=>x.id===z.id),17)]))
 const done=reconcile(f,all)
 assert.equal(done.left,0)
 assert.equal(done.low,done.high)
}
times.sort((a,b)=>a-b)
console.log({count,p50:times[23],p95:times[45]})

// Entries, marks, time and floor come back after a reload. Damaged text starts an empty day.
const typed={t:30,chosen:'C40',entered:new Map([['C2/17',new Map([['C-2-1',7],['C-2-2',0]])],['A1/3',new Map()]]),marks:new Set(['C2/17'])}
const back=unpack(pack(typed))
assert.deepEqual([back.t,back.chosen,[...back.marks]],[30,'C40',['C2/17']])
assert.deepEqual([...back.entered],[['C2/17',new Map([['C-2-1',7],['C-2-2',0]])]])
for(const bad of [null,'','{}','[1]','{"t":99,"entered":[],"marks":[]}','{"t":3}'])assert.deepEqual(unpack(bad),{t:null,chosen:null,entered:new Map(),marks:new Set()})

// The list keeps the length the visitor chose, whatever rank the chosen floor reaches.
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'scale-view.js'),'utf8')
const nodes={},el=id=>nodes[id]??={set innerHTML(v){this.rows=v.split('<button').length-1},children:[]}
const state={el,rows:noon.floors,position:78,limit:6,tr:ko=>ko,place:f=>f.key,settled:()=>false,unknownText:String,marks:new Set(),slotKey:f=>f.key,choose(){}}
require('node:vm').runInNewContext(source.slice(source.indexOf('function drawList'),source.indexOf('function drawFloor'))+';drawList()',state)
assert.deepEqual([nodes.list.rows,state.limit,nodes.more.hidden,nodes.rank.textContent],[6,6,false,'확인 순위 79 / 100'])
