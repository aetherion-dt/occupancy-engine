const assert=require('node:assert/strict')
const {estimate,simulate,metrics,schedule}=require('./engine')
for(const row of [{ppm:450},{gate:0,ppm:450},{gate:4,camera:9},{gate:0,camera:0,ppm:1100}])
  assert.equal(estimate(row)[0],null)
assert.equal(estimate({gate:0,camera:0})[0],0)
assert.equal(estimate({gate:8,camera:10})[0],9)
assert.equal(metrics([[{value:null,truth:9}]]).mae,null)
for(const mode of ['clean','mixed','loss','bias']){
  const data=simulate(mode)
  assert.equal(data.flat().length,240)
  const before=metrics(simulate(mode,false)), after=metrics(data)
  console.log(mode,{before,after})
  const expected={clean:[0,6,3,1,38,4],mixed:[47,50,1,0,33,2],
    loss:[129,132,1,0,33,2],bias:[48,62,17,5,33,2]}
  assert.deepEqual([before.unknown,after.unknown,before.misses,after.misses,
    after.falseOccupied,after.falseAlerts],expected[mode])
  assert.equal(before.falseOccupied,after.falseOccupied)
  for(const rows of data){
    const q=schedule(rows)
    assert(q.after<=q.before)
    assert.deepEqual(q.order.slice().sort(),rows.map((_,i)=>i).filter(i=>rows[i].value!==null))
  }
}
assert(simulate('loss').slice(12,32).flat().every(r=>r.value===null))
const bias=simulate('bias')
assert.equal(bias[17][2].reason,'움직임과 0명 충돌')
assert(!schedule(bias[17]).order.includes(2))
for(const t of [12,16]){
  const r=bias[t][2]
  assert(r.truth>0 && r.value===0)
  assert.equal(r.motion,t===12?null:false)
}
assert.equal(estimate({gate:0,camera:0,motion:true})[0],null)
assert.equal(estimate({gate:7,camera:7,motion:true})[0],7)
// Exercise the page controller with minimal DOM stand-ins.
const fs=require('node:fs'), vm=require('node:vm')
const nodes={tick:{value:17},mode:{value:'mixed'}}
let advance
const context=vm.createContext({
  document:{getElementById:id=>nodes[id]??={}},
  setInterval:fn=>{advance=fn;return 1},clearInterval:()=>{advance=null}
})
vm.runInContext(fs.readFileSync('engine.js','utf8')+'\n'+fs.readFileSync('stillness.js','utf8')+'\n'+fs.readFileSync('validation.js','utf8')+'\n'+fs.readFileSync('report.js','utf8')+'\n'+fs.readFileSync('index.html','utf8').split('<script id="occupancyController">')[1].split('</script>')[0],context)
assert.match(nodes.clock.textContent,/12:15/)
nodes.play.onclick()
advance()
assert.equal(nodes.clock.textContent,'12:30')
nodes.play.onclick()
assert.equal(advance,null)
nodes.mode.value='loss'
nodes.mode.onchange()
assert.match(nodes.queue.innerHTML,/전 층 보류/)
vm.runInContext('floor=4;draw()',context)
assert.match(nodes.detail.innerHTML,/5F/)
nodes.tick.value=47
nodes.tick.oninput()
assert.equal(nodes.clock.textContent,'19:45')

const {applyPolicy}=require('./engine')
const zero={gate:0,camera:0,motion:false}
assert.equal(applyPolicy(zero,30,30,false)[0],null)
assert.equal(applyPolicy(zero,31,30,true)[0],0)
assert.equal(applyPolicy({...zero,motion:null},null,30,true)[0],null)
assert.equal(applyPolicy({...zero,motion:null},null,30,false)[0],0)
assert.equal(applyPolicy({...zero,gate:3,camera:3,motion:null},15,30,true)[0],3)
const current=simulate('stress')
for(const [ttl,hold,misses,unknown,empty] of [
  [0,false,7,60,18],[0,true,5,64,20],[15,false,4,70,25],
  [15,true,3,72,26],[30,false,2,74,27],[30,true,2,75,28]
]){
  const d=simulate('stress',true,ttl,hold), m=metrics(d)
  console.log({ttl,hold,misses:m.misses,unknown:m.unknown,empty:m.emptyHolds,falseOccupied:m.falseOccupied})
  assert.deepEqual([m.misses,m.unknown,m.emptyHolds,m.falseOccupied],[misses,unknown,empty,32])
  d.forEach((rows,t)=>rows.forEach(({value,reason,...inputs},i)=>{
    const {value:prior,reason:priorReason,...original}=current[t][i]
    assert.deepEqual(inputs,original)
    if(value!==prior) assert(prior===0 && value===null && !schedule(rows).order.includes(i))
  }))
}
const extended=simulate('stress',true,30,true)
assert.equal(extended[0][1].age,null)
assert.equal(extended[2][0].age,30)
assert.equal(extended[21][2].age,60)
assert.equal(extended[21][2].value,0)
nodes.mode.value='stress'
nodes.ttl.value='30'
nodes.hold.checked=true
nodes.hold.onchange()
assert.match(nodes.note.innerHTML,/선택 정책<\/th><td>2건<\/td>.*31.3%/)

const {compareLowCounts}=require('./engine')
const snapshot=structuredClone(current)
for(const [limit,expected] of [
  [1,[[32,7,60],[6,9,60],[6,7,88],[8,7,84]]],
  [2,[[32,7,60],[0,19,60],[0,7,104],[3,7,91]]]
]){
  const result=compareLowCounts(current,limit)
  assert.deepEqual(result.causes,{gateOnly:11,cameraOnly:8,both:9,missing:4})
  const counts=['baseline','zero','hold','guarded'].map(key=>{
    const m=result[key]
    return [m.falseOccupied,m.misses,m.unknown]
  })
  assert.deepEqual(counts,expected)
  console.log({limit,causes:result.causes,counts})
  assert.deepEqual(current,snapshot)
}
for(const name of ['clean','mixed','loss','bias','stress']){
  const result=compareLowCounts(simulate(name,true,30,true))
  assert.equal(Object.values(result.causes).reduce((a,b)=>a+b,0),result.baseline.falseOccupied)
}
nodes.ttl.value='0'
nodes.hold.checked=false
nodes.mode.onchange()
const queueBefore=nodes.queue.innerHTML
nodes.limit.value='2'
nodes.limit.onchange()
assert.match(nodes.causes.textContent,/오탐 32건/)
assert.match(nodes.trials.innerHTML,/43.3%/)
assert.equal(nodes.queue.innerHTML,queueBefore)

const {cases,decide,evaluate}=require('./stillness')
assert.equal(cases.length,8)
for(const truth of [0,1]) assert.equal(cases.filter(c=>c.truth===truth).length,4)
assert(cases.every(c=>c.observations.length===9))
for(const [n,fp,fn,unknown,mean,resolved] of [
  [0,3,3,0,0,0],[1,1,3,2,35.625,7.5],
  [2,1,2,2,52.5,30],[3,0,1,2,71.25,55]
]){
  const m=evaluate(n)
  assert.deepEqual([m.falseOccupied,m.misses,m.unknown,m.meanWait,m.resolvedWait],
    [fp,fn,unknown,mean,resolved])
  assert.deepEqual(cases[4].observations,cases[5].observations)
  assert.deepEqual(decide(cases[4].observations,n),decide(cases[5].observations,n))
  for(const [i,r] of m.results.entries()){
    if(r.value===null) assert.equal(r.wait,120)
    else assert.deepEqual(decide(cases[i].observations.slice(0,r.wait/15+1),n),
      {value:r.value,wait:r.wait})
  }
}
const [emptyReading,,one]=cases[0].observations
const missing=cases[2].observations[1]
assert.deepEqual(decide([emptyReading,missing,emptyReading,emptyReading],2),{value:0,wait:45})
assert.deepEqual(decide([emptyReading,one,one],2),{value:1,wait:30})
assert.deepEqual(decide([emptyReading,emptyReading,one],2),{value:0,wait:15})
assert.deepEqual(decide([missing,missing],2),{value:null,wait:15})

// Same observations must produce the same caution, regardless of synthetic truth.
for(const index of [4,5]){
  const sample=cases[index]
  const reading=sample.observations[0]
  const [value,reason]=estimate(reading)
  context.fixture={...reading,truth:sample.truth,age:null,value,reason}
  vm.runInContext('floor=2;data[47][2]=fixture;draw()',context)
  assert.match(nodes.detail.innerHTML,/움직임이 없는 사람과 빈 층을 구분할 수 없습니다/)
  assert.match(nodes.floors.innerHTML,/3F<\/b><i[^>]*><\/i><b>0명 추정/)
  assert.match(nodes.queue.innerHTML,/3F\(0명 추정\)/)
  assert.match(nodes.queue.innerHTML,/방문 전 재실 여부/)
}
nodes.tick.value=17
nodes.mode.onchange()
const meaning=()=>/<p class="[^"]*\bon">([^<]*)/.exec(nodes.detail.innerHTML)[1]
assert.match(meaning(),/미상 · 재실 여부/)
assert.doesNotMatch(nodes.queue.innerHTML,/3F/)
nodes.tick.value=18
nodes.tick.oninput()
assert.match(meaning(),/0명 추정 · 움직임/)
nodes.ttl.value='15'
nodes.ttl.onchange()
assert.match(meaning(),/미상 · 재실 여부/)
assert.doesNotMatch(nodes.queue.innerHTML,/3F/)
vm.runInContext('floor=0;draw()',context)
assert.doesNotMatch(meaning(),/미상 · 재실 여부|0명 추정 · 움직임/)
assert.match(meaning(),/재실 추정 · 청소 순서에 넣고/)
// The other sentences only reserve their height, so the cleaning order below stays in place.
assert.equal(nodes.detail.innerHTML.match(/<p class=/g).length,3)

// The browser must show the independent experiment, even after replay changes.
const displayed=[...nodes.waitRows.innerHTML.matchAll(/<td>([^<]+)<\/td>/g)].map(m=>m[1])
assert.deepEqual(displayed,[0,1,2,3].flatMap(n=>{
  const m=evaluate(n)
  return [m.falseOccupied+'/4',m.misses+'/4',m.unknown+'/8',String(m.meanWait),String(m.resolvedWait)]
}))
assert.match(nodes.waitNote.textContent,/8 \/ 6 \/ 6 \/ 6건/)

const grid=require('./validation')
assert.deepEqual(grid.times,[0,15,30,45,90,120,Infinity])
assert.equal(new Set(grid.cohort.map(c=>c.name)).size,112)
for(const fault of ['both','gate']){
  for(const recovery of grid.times){
    const group=grid.cohort.filter(c=>c.fault===fault && c.recovery===recovery)
    assert.equal(group.filter(c=>!c.truth).length,1)
    const occupied=group.filter(c=>c.truth)
    assert.deepEqual(occupied.map(c=>c.still),grid.times)
    for(const c of occupied){
      assert.equal(c.observations.length,9)
      c.observations.forEach((r,i)=>{
        assert.equal(r.motion,i*15>=c.still)
        assert.equal(r.gate,Number(i*15>=recovery))
        assert.equal(r.camera,fault==='both'?r.gate:1)
      })
    }
  }
}
const summary=grid.compare(grid.cohort)
assert.deepEqual(summary.map(m=>[m.falseOccupied,m.misses,m.unknown,m.meanWait*112,
  Math.round(m.resolvedWait*(112-m.unknown))]),[
  [12,36,1,420,300],[6,36,9,3780,2700],[5,25,20,5670,3270],[4,16,22,7545,4905]
])
for(const [time,expected] of [[30,[0,0]],[45,[1,4]]]){
  const m=grid.compare(grid.cohort.filter(c=>c.recovery===time))[3]
  assert.deepEqual([m.falseOccupied,m.misses],expected)
}
assert.deepEqual(evaluate(3),evaluate(3,cases))

// Matched motion outages must neither alter the source grid nor use truth at decision time.
const originalGrid=structuredClone(grid.cohort)
const prolonged=grid.cohort.filter(c=>c.fault==='both' && c.recovery>=45)
assert.equal(prolonged.length,32)
assert.equal(prolonged.filter(c=>!c.truth).length,4)
for(const [group,expectedRows] of [
  [grid.cohort,[[4,28,16,6600],[3,9,24,10020]]],
  [prolonged,[[4,28,0,960],[3,9,8,2940]]]
]){
  const [normal,guard]=grid.motionTrials(group,0)
  assert.deepEqual({...guard,hold:false},normal)
  assert.deepEqual(grid.motionTrials(group,45).map(m=>
    [m.falseOccupied,m.misses,m.unknown,Math.round(m.meanWait*group.length)]),expectedRows)
  const blocked=grid.motionTrials(group,Infinity)[1]
  assert.equal(blocked.unknown,group.length)
  assert.equal(blocked.meanWait,120)
  assert.equal(blocked.resolvedWait,null)
}
for(const recovery of [45,90,120,Infinity]){
  const rows=prolonged.filter(c=>c.recovery===recovery)
  assert.equal(grid.motionTrials(rows,45)[1].falseOccupied,recovery===45?0:1)
}
const quiet={gate:1,camera:1,motion:false,ppm:470}
assert.deepEqual(decide([quiet,quiet,{...quiet,motion:null},quiet,quiet,quiet],3,true),
  {value:1,wait:75})
assert.deepEqual(grid.cohort,originalGrid)

// Every interval has either an estimate point or an unknown band, never both.
nodes.mode.value='stress'
nodes.ttl.value='0'
nodes.hold.checked=false
nodes.tick.value=17
nodes.mode.onchange()
vm.runInContext('floor=2;draw()',context)
{
 const {curve,missed}=require('./report')
 const marks=(html,pattern)=>(html.match(pattern)||[]).length
 for(const scenario of ['stress','loss','clean'])for(let f=0;f<5;f++){
   const series=simulate(scenario).map(rows=>rows[f]),drawn=curve(series,17)
   const unknown=series.filter(r=>r.value===null).length
   assert.equal(marks(drawn,/url\(#missingBand\)/g),unknown)
   assert.equal(marks(drawn,/<circle /g),48-unknown)
   // People counted as zero stand out. An unknown slot is not one of those errors.
   assert.equal(marks(drawn,/<rect [^>]*var\(--wrong\)/g),series.filter(r=>r.value===0&&r.truth>0).length)
 }
 assert.equal(simulate('stress').flat().filter(missed).length,7)
 assert.equal(missed({truth:3,value:null}),false)
 assert.equal(missed({truth:0,value:0}),false)
}
assert.match(nodes.detail.innerHTML,/추정 보류/)
nodes.tick.value=18
nodes.tick.oninput()
assert.match(nodes.detail.innerHTML,/● 추정 0명/)

// The deadline is inclusive. Timeouts remain unknown and are never forced to zero.
for(const group of [grid.cohort,prolonged]){
  for(const restore of [15,30,45,60,90,Infinity]){
    const trials=grid.deadlines(group,restore)
    assert.deepEqual(trials.map(m=>m.limit),[30,60,90,120])
    const {hold,...baseline}=grid.motionTrials(group,restore)[1]
    assert.deepEqual(trials[3],{...baseline,limit:120})
    for(const m of trials){
      const completed=group.length-m.unknown
      assert.equal(m.unknownWait,m.limit)
      assert.equal(m.resolvedWait===null,completed===0)
      assert.equal(Math.round(m.meanWait*group.length),
        Math.round(m.unknown*m.limit+completed*(m.resolvedWait??0)))
      if(m.limit<restore+30) assert.deepEqual([completed,m.falseOccupied,m.misses],[0,0,0])
    }
  }
}
assert.deepEqual(grid.deadlines(prolonged,45).map(m=>[m.falseOccupied,m.misses,m.unknown,m.meanWait,m.resolvedWait]),
  [[0,0,32,30,null],[0,0,32,60,null],[3,9,12,80.625,75],[3,9,8,91.875,82.5]])
assert.equal(grid.deadlines(grid.cohort,30)[1].unknown,52)
assert.equal(grid.deadlines(grid.cohort,45)[2].unknown,36)
assert.deepEqual(grid.cohort,originalGrid)

const report=require('./report')
const sampleWindow={schema:'occupancy-window-v1',source:'synthetic',zone:'F3',start:'12:15',stepMinutes:15,counts:[null,0,3,4]}
assert.deepEqual(report.validate(sampleWindow),sampleWindow)
for(const bad of [{schema:'v2'},{source:'live'},{zone:'F6'},{zone:['F1']},{start:'24:00'},
  {start:'07:01'},{start:'7:15'},{stepMinutes:30},{truth:1},{counts:[1,2,3]},
  ...[41,-1,0.5,'0',false].map(x=>({counts:[null,0,40,x]}))]){
  assert.throws(()=>report.validate({...sampleWindow,...bad}))
}
assert.deepEqual(report.windowAt(current,2,17),{...sampleWindow,start:'11:30',counts:[null,null,0,null]})
for(let f=0;f<5;f++)for(let t=0;t<48;t++){
  const w=report.windowAt(current,f,t)
  if(t<3) assert.equal(w,null)
  else {
    assert.equal(w.zone,'F'+(f+1))
    assert.equal(w.start,report.time(t-3))
    assert.deepEqual(w.counts,current.slice(t-3,t+1).map(row=>row[f].value))
    assert.deepEqual(Object.keys(w),Object.keys(sampleWindow))
  }
}
const agg=report.summarize(current,2)
assert.deepEqual([agg.used,agg.maxUsed,agg.hours,agg.maxHours,agg.peak,agg.peakAt,agg.unknown,agg.complete],
  [4.25,9.5,24.5,234.5,17,'16:00',21,'56.3'])
assert.equal(agg.gaps.reduce((sum,g)=>sum+g.end-g.start,0),21)
const emptyDay=report.summarize(Array.from({length:48},()=>[{value:null,reason:'결측'}]),0)
assert.deepEqual([emptyDay.peak,emptyDay.complete,emptyDay.maxHours,emptyDay.maxUsed,emptyDay.gaps.length],
  [null,'0.0',480,12,1])
assert.equal(report.time(emptyDay.gaps[0].end),'20:00')
const csv=report.csv(current[0].map((_,f)=>report.summarize(current,f)),'stress',0,false)
assert.equal(csv.split('\r\n').length,6)
assert.doesNotMatch(csv,/truth|정답/)
nodes.restore.value='45'
nodes.restore.onchange()
assert.match(nodes.policyRows.innerHTML,/14.3%.*58.93분.*21.4%.*89.46분/)

const reports=current[0].map((_,i)=>report.summarize(current,i))
assert.deepEqual(report.review(reports),{total:600,largest:210,priority:[{f:2,start:13}]})
for(const row of reports) assert.equal(row.gaps.reduce((sum,g)=>sum+g.width,0),row.maxHours-row.hours)
assert.deepEqual(report.review([emptyDay,emptyDay]).priority,[{f:0,start:0},{f:1,start:0}])
assert.deepEqual(report.review([report.summarize([[{value:0}]],0)]),{total:0,largest:0,priority:[]})
nodes.mode.value='stress'
nodes.ttl.value='0'
nodes.hold.checked=false
nodes.mode.onchange()
assert.match(nodes.priority.innerHTML,/F3 · 11:15 확인/)
assert.match(nodes.gapList.innerHTML,/11:15–12:00 .*30사람·시간/)

// Compare adjacent estimates only. Never bridge a missing interval.
const transitions=report.summarize([0,3,3,null,null,1,0].map(value=>[{value}]),0).changes
assert.deepEqual(transitions.up.map(c=>c.delta),[3])
assert.deepEqual(transitions.down.map(c=>c.delta),[-1])
assert.deepEqual(transitions.flat.map(c=>c.delta),[0])
assert.deepEqual(transitions.unknown.map(c=>[c.t,c.delta]),[[3,null],[4,null],[5,null]])
assert.equal(emptyDay.changes.unknown.length,47)
for(const row of reports) assert.equal(Object.values(row.changes).flat().length,47)
assert.deepEqual(Object.values(agg.changes).map(list=>list.length),[5,5,5,32])
vm.runInContext("showChanges(2,'unknown')",context)
assert.match(nodes.changeList.innerHTML,/F3 · 판정 보류 32건/)
assert.doesNotMatch(nodes.changeList.innerHTML,/\([+-]/)
assert.doesNotMatch(csv,/changes|delta/)

// Adjacent unknowns remain a single run even when their causes change.
{
 const inspect=values=>{
   const rows=values.map((value,i)=>[{value,reason:String(i)}])
   return report.unknownRuns(rows,[report.summarize(rows,0)])
 }
 assert.deepEqual(inspect([0,0,3]),[])
 assert.deepEqual(inspect([null,null,0,null,0,null]).map(g=>[g.start,g.end,g.minutes,g.before?.value??null,g.after?.value??null]),
   [[0,2,30,null,0],[3,4,15,0,0],[5,6,15,0,null]])
 const full=inspect(Array(48).fill(null))[0]
 assert.deepEqual([report.time(full.start),report.time(full.end),full.minutes,full.before,full.after],['08:00','20:00',720,null,null])
 for(const scenario of ['stress','clean','mixed','loss','bias']){
   const rows=simulate(scenario)
   const runs=report.unknownRuns(rows,rows[0].map((_,i)=>report.summarize(rows,i)))
   rows.forEach((row,t)=>row.forEach(({value},f)=>{
     assert.equal(runs.filter(g=>g.f===f&&g.start<=t&&t<g.end).length,Number(value===null))
   }))
   for(const g of runs){
     for(const edge of [g.before,g.after])if(edge)assert.equal(Number.isInteger(edge.value),true)
   }
   if(scenario==='stress'){
     const g=runs[0]
     assert.deepEqual([runs.length,g.f,g.start,g.end,g.minutes,g.before.value,g.after.value],[47,2,27,32,75,0,17])
   }
 }
}

{
 const mask=values=>values.map(value=>({value}))
 assert.deepEqual(report.overlaps([[0,null,2,0,1],[0,0,0,0,0]].map(mask)),[])
 assert.deepEqual(report.overlaps([[0,null,0,null,0],[null,null,null,0,0],[null,0,0,null,0]].map(mask)),
   [{t:1,floors:[0,1,2]},{t:0,floors:[1,3]},{t:2,floors:[0,3]}])
 const shared=report.overlaps(simulate('stress'))
 assert.equal(shared.length,17)
 assert.deepEqual(shared[0],{t:27,floors:[2,3,4]})
 assert.deepEqual(report.overlaps(simulate('loss'))[0],{t:12,floors:[0,1,2,3,4]})
 for(const mode of ['stress','clean','mixed','bias','loss']){
   const d=simulate(mode),slots=report.overlaps(d)
   d.forEach((rows,t)=>{
     const expected=rows.filter(r=>r.value===null).length
     const slot=slots.find(x=>x.t===t)
     assert.equal(slot?.floors.length??0,expected<2?0:expected)
     slot?.floors.forEach(f=>assert.equal(rows[f].value,null))
   })
 }
}

// On a phone the drawing starts below the first screen. The demo must watch the whole block, not the drawing.
{
 const story=fs.readFileSync('story.js','utf8')
 assert.match(story,/inSight=e\.isIntersecting\}\)\.observe\(root\)/)
 assert.match(story,/interval=setInterval\(\(\)=>\{\s*if\(document\.hidden\|\|!inSight\)return halt\(\)/)
}
// The drawing is a sample plan. Its own floor names never stand alone beside a simulated floor.
{
 const plan=require('node:fs').readFileSync(require('node:path').join(__dirname,'taltech.js'),'utf8')
 assert(plan.includes("text('예시 도면','Sample plan','見本の図面')")&&!plan.includes("'BIM  ·  '"))
 assert(plan.includes('o.text=planFloor(o.value)')&&plan.includes("text('인원 미상','Unknown','人数不明')"))
}

{
 const edges=values=>report.transitions(values.map(value=>({value})))
 assert.deepEqual(edges([null,null,0,2,null]),[{t:2,missing:false},{t:4,missing:true}])
 assert.deepEqual(edges([0,0,3,0]),[])
 assert.deepEqual(edges([null,null]),[])
 const series=simulate('stress').map(row=>row[2])
 assert.deepEqual(report.transitions(series).filter(e=>e.t>=27&&e.t<=32),
   [{t:27,missing:true},{t:32,missing:false}])
 assert.equal(series[32].value,17)
}

{
 const sample=report.planComparison(simulate('stress')[17])
 assert.deepEqual(sample.map(m=>[m.id,m.value]),[[90,20],[85,null],[81,null],[78,9],[76,11]])
 assert.equal(sample[1].gate,null)
 assert.equal(sample[1].camera,null)
 assert.deepEqual([sample[2].gate,sample[2].camera,sample[2].motion,sample[2].ppm],[0,0,true,744])
 for(const mode of ['clean','mixed','bias','stress','loss']){
   for(const rows of simulate(mode)){
     report.planComparison(rows).forEach(m=>{
       assert.equal(m.value,rows[m.f].value)
       assert.equal(m.status,m.value===null?'unknown':m.value===0?'zero':'occupied')
       assert.equal(m.reason,rows[m.f].reason)
       assert.ok(!('truth' in m))
     })
   }
 }
}

{
 const day=simulate('stress')
 const current=report.planWindow(day,17)
 assert.deepEqual(current.map(r=>[r.previous,r.value,r.next,r.kind,r.delta]),[
   [20,20,19,'paired',0],[22,null,20,'lost',null],[0,null,0,'lost',null],
   [9,9,9,'paired',0],[null,11,11,'resume',null]
 ])
 const next=report.planWindow(day,18)
 assert.deepEqual(next.map(r=>r.delta),[-1,null,null,0,0])
 assert.equal(next[2].kind,'resume')
 assert.equal(next[2].value,0)
 assert.ok(report.planWindow(day,0).every(r=>r.previous===undefined&&r.delta===null))
 assert.ok(report.planWindow(day,47).every(r=>r.next===undefined))
 const outage=simulate('loss')
 assert.ok(report.planWindow(outage,13).every(r=>r.kind==='unknown'&&r.delta===null))
}

{
 const day=simulate('stress')
 const strip=(t,f)=>report.planSamples(report.planWindow(day,t)[f],t)
 assert.deepEqual(strip(17,1),[
   {time:'12:00',value:22,status:'estimated'},
   {time:'12:15',value:null,status:'unknown'},
   {time:'12:30',value:20,status:'estimated'}
 ])
 assert.deepEqual(strip(17,2).map(s=>s.value),[0,null,0])
 assert.equal(strip(17,2)[0].status,'estimated')
 assert.equal(strip(0,0)[0].status,'outside')
 assert.equal(strip(47,0)[2].time,null)
 for(let t=0;t<47;t++)for(let f=0;f<5;f++)
   assert.deepEqual(strip(t,f).slice(1),strip(t+1,f).slice(0,2))
}

{
 const gaps=report.countOutages(simulate('stress').map(rows=>rows[2]))
 assert.deepEqual(gaps.map(g=>g.start),[10,34])
 assert.deepEqual(gaps[1],{start:34,end:35,returnAt:35,before:{t:33,value:15},after:{t:35,value:8},delta:-7})
 const missing={gate:null,camera:null,value:null}
 const zero={gate:0,camera:0,value:0}
 const partial={gate:null,camera:0,value:null}
 const [gap]=report.countOutages([zero,missing,missing,partial,{...zero,value:4}])
 assert.deepEqual([gap.start,gap.returnAt,gap.after.t,gap.before.value,gap.delta],[1,3,4,0,4])
 assert.deepEqual(report.countOutages([missing,partial,missing,zero,missing]).map(g=>g.delta),[null,null,null])
 assert.deepEqual(report.countOutages([partial,zero]),[])
 assert.equal(report.countOutages([missing])[0].returnAt,null)
}

// Omit only the current signal, preserving history and the baseline.
{
  const {probeSignal}=require('./engine')
  const day=simulate('stress'),third=day.map(row=>row[2])
  const snapshot=JSON.stringify(day)
  assert.deepEqual([1,12,17].map(t=>[third[t].truth,third[t].value]),[[0,0],[9,0],[13,null]])
  assert.equal(probeSignal(third,17,'motion')[0],0)
  assert.equal(probeSignal(third,17,'motion',0,true)[0],null)
  assert.equal(probeSignal(third,17,'gate')[0],null)
  assert.equal(probeSignal(day.map(row=>row[1]),17,'ppm')[0],null)
  const pair=[third[17],third[17]]
  assert.equal(probeSignal(pair,1,'motion',15)[0],null)
  assert.equal(probeSignal(pair,1,'motion',14)[0],0)
  for(const series of day[0].map((_,f)=>day.map(row=>row[f]))){
    series.forEach((r,t)=>{
      for(const key of ['gate','camera','motion','ppm']){
        assert.deepEqual(probeSignal(series,t,key),estimate({...r,[key]:null}))
      }
    })
  }
  assert.equal(JSON.stringify(day),snapshot)
}

{
  const {probeCases}=require('./engine')
  const series=simulate('stress').map(row=>row[2])
  assert.deepEqual(probeCases(series,0,false),{
    zero:{t:20,key:'ppm',count:21},unknown:{t:21,key:'gate',count:21}
  })
  assert.deepEqual(probeCases([{...series[20],truth:null}]),{zero:null,unknown:null})
  assert.equal(probeCases([series[20],series[20]]).zero.t,0)
}
