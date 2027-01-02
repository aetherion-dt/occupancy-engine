'use strict'
const assert=require('node:assert/strict')
require('./room-data')
const replay=require('./room')
const days=replay(roomRecords)
assert.equal(days.length,2779)
assert.equal(days.at(-1).sum,193)
assert.equal(days.filter(r=>r.observed!==r.predicted).length,193)
assert.equal(days[1370].time,'11:49:16')
const masked=roomRecords.map(r=>r[0].startsWith('2017-12-23')?[...r.slice(0,6),0]:r)
assert.deepEqual(replay(masked).map(r=>r.predicted),days.map(r=>r.predicted))
assert.throws(()=>replay(roomRecords.slice(1)))
assert.throws(()=>replay(null))
console.log('recorded replay OK',days.find(r=>r.observed!==r.predicted))
const {hours,peaks}=replay.profile(days)
assert.equal(hours.length,24)
for(const [field,expected] of Object.entries({count:2779,over:56,under:137,absolute:193})){
  assert.equal(hours.reduce((n,g)=>n+g[field],0),expected)
}
assert.equal(peaks.reduce((n,g)=>n+g.errors,0),193)
assert.deepEqual(peaks.slice(0,3).map(g=>[g.label,g.count,g.under]),[['19:15',30,30],['18:45',29,29],['19:30',29,29]])
assert.equal(hours[19].mae,101/117)
const boundary=replay.profile(['12:59:59','13:00:00','13:15:00'].map((time,i)=>({time,observed:2,predicted:[0,2,3][i]})))
assert.equal(boundary.hours[12].mae,2)
assert.equal(boundary.hours[13].mae,0.5)
assert.equal(boundary.hours[13].error,2)
assert.equal(boundary.hours[14].mae,null)
assert.deepEqual(boundary.peaks.map(g=>g.label),['12:45','13:15'])
for(const [n,entry,exit,errors] of [[1,0,0,1],[2,15,31,0],[3,46,61.5,0]]){
 const m=replay.transitions(days,n)
 assert.deepEqual([m.matches.length,m.entry,m.exit,m.misses,m.unmatched.length],[4,entry,exit,errors,errors])
}
assert.equal(replay.transitions(days).unmatched[0].time,'15:26:16')
const tolerant=replay.transitions(days,1,30)
assert.deepEqual(tolerant.matches.map(m=>m.delay),[0,0,-30,0])
assert.equal(tolerant.unmatched.length,0)
const jitter=[0,1,0,0].map((predicted,i)=>({time:'10:0'+i+':00',observed:0,predicted}))
assert.equal(replay.transitions(jitter).unmatched.length,2)
assert.equal(replay.transitions(jitter,2).unmatched.length,0)
assert.equal(replay.transitions(jitter).entry,null)
const diagnostic=replay.transitions(days).matches
assert.deepEqual(diagnostic.map(m=>m.cause),['matched','matched','early','matched'])
assert.equal(diagnostic[2].early.time,'15:26:16')
assert.deepEqual(diagnostic[2].gaps,[{from:'15:27:17',to:'15:28:18',gap:61}])
assert.equal(diagnostic[2].missing,0)
assert.equal(tolerant.matches[2].cause,'matched')
assert.equal(tolerant.matches[2].gaps.length,1)
const trace=[0,1,2,3].map(i=>({time:'10:0'+i+':00',observed:i?1:0,predicted:0}))
assert.equal(replay.transitions(trace).matches[0].cause,'miss')
trace[1].predicted=null
assert.equal(replay.transitions(trace).matches[0].cause,'missing')
assert.equal(replay.transitions(trace).unmatched.length,0)
assert.equal(replay.transitions([trace[0],{...trace[1],predicted:0},trace[3]]).matches[0].cause,'gap')
const groups=replay.byCount(days)
assert.deepEqual(groups.map(g=>[g.count,g.errors]),[[1997,1],[254,0],[398,192],[130,0]])
assert.equal(days[groups[2].error].time,'12:49:00')
assert.equal(groups[2].mae,192/398)
assert.equal(replay.byCount([])[0].mae,null)
assert.equal(replay.byCount([{observed:0,predicted:3}])[0].mae,3)
assert.deepEqual(replay.costs(days,1,1).map(m=>[m.falseOccupied,m.falseEmpty,m.unknown,m.score]),
 [[1,0,0,1],[2,1,0,3],[4,3,0,7]])
assert.deepEqual(replay.costs(days,1,5).map(m=>m.score),[1,7,19])
assert.deepEqual(replay.costs(days,5,1).map(m=>m.score),[5,11,23])
const incomplete=replay.costs([{predicted:null,observed:1},{predicted:1,observed:3}],1,5)
assert(incomplete.every(m=>m.unknown===1&&m.score===0))

for(const [column,value] of [[0,'2017-12-22 24:00:00'],[0,roomRecords[1][0]],[1,-1],[5,0],[6,4],[6,1.5]]){
 const changed=roomRecords.slice()
 changed[0]=changed[0].slice()
 changed[0][column]=value
 assert.throws(()=>replay(changed))
}
async function verifySnapshot(){
 const {subtle}=require('node:crypto').webcrypto
 const changed=roomRecords.slice()
 changed[0]=changed[0].slice()
 changed[0][1]++
 assert.equal(await replay.matchesSnapshot(roomRecords,subtle),true)
 assert.equal(await replay.matchesSnapshot(changed,subtle),false)
 assert.equal(await replay.matchesSnapshot(roomRecords,null),null)
}
verifySnapshot().catch(error=>{console.error(error);process.exitCode=1})

const sensitivity=replay.sensitivity(days)
assert.deepEqual(sensitivity.map(s=>[s.corrected.length,s.introduced.length]),[[14,423],[42,206],[0,205],[0,24]])
assert.deepEqual(days[sensitivity[0].corrected[0]].without,[2,1,3,3])
const featureMasked=roomRecords.map(r=>r.map((v,j)=>j===1?0:v))
assert.deepEqual(replay(featureMasked).map(r=>r.predicted),days.map(r=>r.without[0]))
assert.deepEqual(replay(masked).map(r=>r.without),days.map(r=>r.without))

const hourly=Array.from({length:24},(_,h)=>replay.sensitivity(days,h))
for(const [j,all] of sensitivity.entries()){
 for(const key of ['count','errors','afterErrors'])
   assert.equal(hourly.reduce((s,row)=>s+row[j][key],0),all[key])
 for(const key of ['corrected','introduced'])
   assert.deepEqual(hourly.flatMap(row=>row[j][key]),all[key])
}
for(const [h,before,after] of [[13,54,117],[19,101,76]]){
 const s=hourly[h][1]
 assert.deepEqual([s.count,s.errors,s.afterErrors],[117,before,after])
}
assert.equal(hourly[0][1].count>0,true)
assert.equal(hourly[0][1].introduced.length,0)

assert.deepEqual(sensitivity.map(s=>[s.overToUnder.length,s.underToOver.length]),
 [[0,0],[55,94],[0,0],[0,0]])
for(const key of ['overToUnder','underToOver']){
 const indices=sensitivity[1][key]
 assert.deepEqual(hourly.flatMap(h=>h[1][key]),indices)
 for(const i of indices){
   const r=days[i]
   assert((r.predicted-r.observed)*(r.without[1]-r.observed)<0)
   assert(!sensitivity[1].corrected.includes(i)&&!sensitivity[1].introduced.includes(i))
 }
}

const runs=replay.errorRuns(days)
assert.equal(runs.length,8)
assert.equal(runs.reduce((s,g)=>s+g.last-g.first+1,0),193)
assert.deepEqual([days[runs[0].first].time,days[runs[0].last].time,runs[0].span,runs[0].sign],
 ['19:09:23','19:51:46',2543,-1])
const sequence=[1,1,1,-1,0,-1,null,-1].map((d,i)=>({
 time:['00:00:00','00:01:00','00:02:01','00:02:20','00:02:30','00:02:40','00:02:50','00:03:00'][i],
 observed:1,predicted:d===null?null:1+d
}))
assert.deepEqual(replay.errorRuns(sequence).map(g=>[g.first,g.last,g.span]),
 [[0,1,60],[2,2,0],[3,3,0],[5,5,0],[7,7,0]])
assert.deepEqual(replay.errorRuns([]),[])

for(const [minutes,count,waiting,skipped] of [[0,8,0,0],[5,4,40,4],[15,2,60,57],[30,1,59,109]]){
 const result=replay.reviewDelay(days,runs,minutes)
 assert.deepEqual([result.hits.length,result.waiting,result.skipped],[count,waiting,skipped])
 for(const hit of result.hits)assert(hit.delay>=minutes*60)
}
assert.deepEqual(replay.reviewDelay(sequence,replay.errorRuns(sequence),1).hits,[{index:1,delay:60}])
assert.equal(replay.reviewDelay(days,runs.filter(g=>g.sign>0),15).hits.length,0)
assert.equal(days[replay.reviewDelay(days,runs,5).hits[0].index].time,'19:14:29')

const eligible=replay.reviewDelay(days,runs,5).hits
const limited=replay.reviewBudget(runs,eligible,2)
assert.deepEqual(limited.accepted.map(h=>days[h.index].time),['13:30:52','13:43:07'])
assert.deepEqual(limited.deferred.map(h=>days[h.index].time),['18:47:26','19:14:29'])
assert.deepEqual([limited.covered,limited.overflow],[33,116])
assert.equal(days[eligible[0].index].time,'19:14:29')
for(const minutes of [0,5,15,30]){
 const {hits,waiting,skipped}=replay.reviewDelay(days,runs,minutes)
 for(const limit of [0,1,2,3,4,Infinity]){
   const budget=replay.reviewBudget(runs,hits,limit)
   assert.equal(budget.accepted.length,Math.min(limit,hits.length))
   assert.equal(waiting+skipped+budget.covered+budget.overflow,193)
 }
}
assert.throws(()=>replay.reviewBudget(runs,eligible,-1),RangeError)

const separate=replay.plan(days,0,5,2)
const joined=replay.plan(days,0,5,2,90)
assert.deepEqual(separate.runs,runs)
assert.deepEqual(joined.accepted.map(h=>days[h.index].time),['13:30:52','18:47:26'])
assert.deepEqual([separate.overflow,joined.overflow,joined.runs.length],[116,0,5])
for(const gap of [60,90])for(const sign of [0,1,-1]){
 const p=replay.plan(days,sign,5,2,gap)
 assert.equal(p.waiting+p.skipped+p.covered+p.overflow,sign===0?193:sign===1?56:137)
}
const pair=['10:00:00','10:01:30'].map(time=>({time,observed:1,predicted:0}))
assert.equal(replay.errorRuns(pair,90).length,1)
assert.equal(replay.errorRuns(pair,89).length,2)

// A pending change cannot use confirmations from before a recording gap.
const sparse=['10:00:00','10:00:30','10:01:31','10:02:01'].map((time,i)=>({
 time,observed:i?1:0,predicted:i?1:0
}))
assert.deepEqual(replay.states(sparse,'predicted',2),[false,false,null,true])
assert.equal(replay.transitions(sparse,2).matches[0].delay,91)
assert.equal(replay.costs(sparse,1,1)[1].unknown,1)
assert.deepEqual(replay.states(sparse.map((r,i)=>i===2?{...r,time:'10:01:30'}:r),'predicted',2),
 [false,false,true,true])
assert.deepEqual(replay.states(sparse.map(r=>({...r,predicted:1-r.predicted})),'predicted',2),
 [true,true,null,false])
assert.deepEqual(replay.states([0,1,null,1,0].map(predicted=>({predicted})),'predicted',2),
 [false,false,null,null,false])

const timeline=replay.timeline(days)
assert.deepEqual(timeline.differences.map(i=>timeline.rows[i].time),
 ['11:49:16','11:49:46','14:10:11','14:10:42','15:26:16','15:26:46','19:52:16','19:52:47'])
assert.deepEqual(timeline.rows[timeline.differences[0]].states,[true,false,false])
assert.deepEqual(timeline.rows[timeline.differences[1]].states,[true,true,false])
assert.deepEqual(timeline.rows[timeline.differences[2]].states,[false,true,true])
assert.deepEqual(replay.timeline(sparse).rows[2].states,[true,null,null])
assert.equal(replay.timeline(sparse).rows[2].gap,61)
assert.deepEqual(replay.timeline(days.slice(0,1372)).rows,timeline.rows.slice(0,1372))

const changes=replay.changeReview(days)
assert.equal(changes.length,8)
assert.deepEqual(changes.filter(c=>c.kind!=='same').map(c=>[days[c.index].time,c.kind,c.delta,c.estimate]),
 [['12:49:00','flat',1,0],['15:26:46','flat',1,0],['16:40:18','unknown',1,null],['19:52:16','size',-2,-1]])
const pairChange=(time,predicted)=>replay.changeReview([
 {time:'10:00:00',observed:1,predicted:2},{time,observed:2,predicted}
])[0].kind
assert.equal(pairChange('10:01:00',1),'opposite')
assert.equal(pairChange('10:01:01',1),'unknown')
assert.equal(pairChange('10:00:30',null),'unknown')

for(const [n,miss,extra] of [[1,0,1],[2,1,2],[3,3,4]]){
 for(const m of [0,1,5,10]){
   const plan=replay.lighting(days,n,m)
   assert.deepEqual([plan.dark.length,plan.lit.length,plan.held.length,plan.off.length,plan.excluded],
     [miss,extra+m*4,m*4,2,0])
 }
}
const lampTrace=(values,times)=>values.map((predicted,i)=>({time:times?.[i]??'10:0'+i+':00',predicted,observed:1}))
assert.deepEqual(replay.lighting(lampTrace([1,0,1,0,0]),1,1).actions,[true,true,true,true,false])
assert.deepEqual(replay.lighting(lampTrace([1,0,null,0,0]),1,1).actions,[true,true,null,true,false])
assert.deepEqual(replay.lighting(lampTrace([1,0,0,0],['10:00:00','10:00:30','10:01:31','10:02:31']),1,1).off,[3])
assert.deepEqual(replay.lighting(lampTrace([0]),1,5).actions,[false])
assert.deepEqual(replay.lighting(days,1,5).actions,replay.lighting(replay(masked),1,5).actions)

for(const [n,m,lit,held,dark] of [[1,0,30,0,0],[1,5,643,613,0],[2,5,674,612,30],[3,10,1348,1225,92]]){
 const x=replay.lightImpact(days,replay.lighting(days,n,m))
 assert.deepEqual([x.vacantLit,x.heldLit,x.occupiedDark,x.excluded,x.assessed],[lit,held,dark,2411,83949])
}
const uneven=['10:00:00','10:00:30','10:01:30','10:02:31','10:03:00'].map((time,i)=>({time,observed:i===0?3:0}))
assert.deepEqual(replay.lightImpact(uneven,{actions:[false,true,true,null,true],held:[1]}),
 {vacantLit:60,heldLit:60,occupiedDark:30,personSeconds:90,excluded:90,assessed:90})
assert.throws(()=>replay.lightImpact(uneven.slice().reverse(),{actions:[],held:[]}))

for(const n of [1,2,3]){
 const states=replay.states(days,'predicted',n)
 const baseline=replay.lighting(days,n,0)
 for(const minutes of [0,1,5,10]){
   const plan=replay.lighting(days,n,minutes)
   const daily=replay.lightImpact(days,plan)
   const periods=Array.from({length:24},(_,h)=>replay.hourImpact(days,plan,states,h))
   const sum=key=>periods.reduce((total,p)=>total+p[key],0)
   for(const key of Object.keys(daily))assert.equal(sum(key),daily[key])
   assert.equal(sum('count'),days.length)
   assert.equal(sum('falseEmpty'),baseline.dark.length)
   assert.equal(sum('falseOccupied'),baseline.lit.length)
   if(n===1&&minutes===10)assert.deepEqual(periods.slice(19,21).map(p=>p.heldLit),[464,149])
 }
}
const gapAcrossHour=[{time:'09:59:30',observed:0},{time:'10:00:31',observed:0}]
const gapPlan={held:[],actions:[true,true]}
assert.equal(replay.lightImpact(gapAcrossHour,gapPlan,36000,39600).excluded,31)

const rankBase=replay.lighting(days,3,5)
const rankTrial=replay.lighting(days,1,0)
const ranked=replay.rankWaste(days,rankBase,rankTrial)
assert.deepEqual(ranked.map(h=>[h.hour,h.saved,h.wrong,h.grace,h.extraDark]),
 [[19,368,62,306,0],[14,367,61,306,0]])
assert.equal(days[ranked[0].first].time,'19:52:16')
assert.deepEqual(replay.rankWaste(days,rankTrial,rankTrial),[])
assert.deepEqual(replay.rankWaste(days,replay.lighting(days,2,5),rankTrial).map(h=>h.hour),[14,19])
const risk=replay.rankWaste([{time:'10:00:00',observed:0},{time:'10:00:30',observed:1},
 {time:'10:01:00',observed:1}],{held:[],actions:[true,true]},{held:[],actions:[false,false]})
assert.equal(risk[0].extraDark,30)
assert.deepEqual(replay.rankWaste(gapAcrossHour,gapPlan,{held:[],actions:[false,false]}),[])

const paired=replay.compareLighting(days,rankBase,rankTrial)
assert.deepEqual([paired.before,paired.after].map(x=>[x.vacantLit,x.occupiedDark,x.personSeconds,x.assessed,x.excluded]),
 [[735,92,92,83949,2411],[30,0,0,83949,2411]])
const partial=replay.compareLighting(['00','10','20','30'].map(time=>({time:'10:00:'+time,observed:3})),
 {actions:[true,null,false]},{actions:[false,true,null]})
assert.equal(partial.before.assessed,10)
assert.equal(partial.after.excluded,20)
assert.equal(partial.after.personSeconds,30)
assert.equal(partial.before.personSeconds,0)

assert.deepEqual(replay.savingsBounds(days,rankBase,rankTrial),
 {known:705,low:-1706,high:3116,missing:0,gaps:2411})
const bounds=(a,b,n=0)=>replay.savingsBounds([{time:'12:00:00',observed:n},{time:'12:00:30'}],
 {actions:[a]},{actions:[b]})
assert.deepEqual(bounds(null,true),{known:0,low:-30,high:0,missing:30,gaps:0})
assert.equal(bounds(true,null).high,30)
assert.equal(bounds(null,null,2).low,0)
assert.equal(bounds(true,false,null).low,0)
assert.equal(bounds(true,false,null).high,30)
assert.equal(replay.savingsBounds(days,rankBase,rankBase,true).high,0)

// Shared addresses open a reading and a lighting rule. Anything unreadable falls back.
assert.deepEqual(replay.asked('?at=11:49&rule=3&delay=0',days),{required:3,wait:0,index:1370})
assert.equal(days[replay.asked('?at=15:26:46',days).index].time,'15:26:46')
assert.deepEqual(replay.asked('',days),{required:2,wait:5,index:null})
for(const bad of ['at=25:00','at=11','at=23:59:59','rule=4&delay=7','rule=&delay='])assert.deepEqual(replay.asked('?'+bad,days),{required:2,wait:5,index:null})

// Runs keep every second of the day once and never guess inside a gap.
const spans=replay.intervals(days)
assert.equal(spans[0][0],replay.seconds(days[0].time))
assert.equal(spans.at(-1)[1],replay.seconds(days.at(-1).time))
assert.ok(spans.every((r,i)=>r[1]>r[0]&&(!i||r[0]===spans[i-1][1])))
assert.ok(spans.some(r=>r[2]===null)&&spans.every(r=>(r[2]===null)===(r[3]===null)))
const spent=test=>spans.filter(test).reduce((n,r)=>n+r[1]-r[0],0)
assert.deepEqual([spent(r=>r[3]>0),spent(r=>r[3]===0),spent(r=>r[3]===null)].map(n=>n>0),[true,true,true])
assert.deepEqual(replay.intervals([{time:'10:00:00',predicted:1,observed:2},{time:'10:00:30',predicted:1,observed:2},
 {time:'10:01:00',predicted:0,observed:0},{time:'10:03:00',predicted:0,observed:0},{time:'10:03:30',predicted:0,observed:0}]),
 [[36000,36060,1,2],[36060,36180,null,null],[36180,36210,0,0]])

// A lit empty room has three reasons. Here the estimate already reads zero and only waits for a second reading,
// so the page must not say that the estimate still sees someone.
const usual=replay.lighting(days,2,5)
const waiting=days.filter((r,k)=>usual.actions[k]&&r.observed===0&&!usual.held.includes(k))
assert.deepEqual(waiting.map(r=>[r.time,r.predicted]),[['14:10:11',0],['19:52:16',0]])
const view=require('node:fs').readFileSync(require('node:path').join(__dirname,'room-view.js'),'utf8')
assert.ok(view.indexOf('r.predicted===0?')>0&&view.indexOf('r.predicted===0?')<view.indexOf('추정이 사람이 있다고 봐서'))
// The sentence under the numbers has room for two lines wherever one of them needs two.
const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'room.css'),'utf8')
for(const width of ['max-width:699px','min-width:1080px'])assert(css.includes(`@media(${width}){:is(:lang(en),:lang(ja))>* #insight{min-height:3.1em}}`),width)
assert(css.includes('@media(max-width:419px){#insight,#signals{min-height:3.1em}}'))

assert.deepEqual(sensitivity.map(s=>s.falseZeros.length),[66,0,0,0])
assert.equal(days[sensitivity[0].falseZeros[0]].time,'16:04:03')
assert.deepEqual(hourly.flatMap(h=>h[0].falseZeros),sensitivity[0].falseZeros)
for(const key of ['observed','predicted','without']){
 const row={observed:1,predicted:1,without:[0,0,0,0],[key]:null}
 assert.equal(replay.sensitivity([row])[0].count,0)
}

// An elapsed interval is not an observed vacancy, even between two recorded zeros.
{
 const times=days.map(r=>replay.seconds(r.time))
 const breaks=times.flatMap((v,k)=>v-times[k-1]>60?[k]:[])
 assert.equal(breaks.length,38)
 assert.equal(replay.gapPair([0,60],[],0),null)
 assert.equal(replay.gapPair([0,61,91,121,182],[1,4],2).right,1)
 assert.deepEqual(replay.gapPair(times,breaks,0),{left:45,right:46,elapsed:61})
 assert.deepEqual(days.slice(45,47).map(r=>r.observed),[0,0])
 const longest=breaks.reduce((a,k)=>times[k]-times[k-1]>times[a]-times[a-1]?k:a)
 for(const index of [longest-1,longest]){
  assert.deepEqual(replay.gapPair(times,breaks,index),{left:1927,right:1928,elapsed:154})
 }
 assert.deepEqual(days.slice(1927,1929).map(r=>[r.time,r.observed,r.predicted]),[['16:37:44',1,1],['16:40:18',2,2]])
}
