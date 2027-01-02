'use strict'
function roomReplay(rows){
 if(!Array.isArray(rows)||rows.length!==4241)throw Error('기록 수 오류')
 for(const [i,r] of rows.entries()){
   const day=i<1462?'2017-12-22 ':'2017-12-23 '
   if(!Array.isArray(r)||r.length!==7||typeof r[0]!=='string'||!r[0].startsWith(day)||
      !/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(r[0].slice(11))||
      (i>0&&rows[i-1][0]>=r[0])||!Array.from(r.slice(1)).every(n=>Number.isSafeInteger(n)&&n>=0)||
      r[5]===0||r[6]>3)throw Error('기록 형식 오류')
 }
 return roomReplay.estimate(rows.slice(0,1462),rows.slice(1462))
}
// Fit once on the earlier recording. Only the four light readings enter the distances.
roomReplay.estimate=function(train,check){
 if(!train.length||!check.length||train.at(-1)[0]>=check[0][0])throw RangeError('Expected a later recording')
 const means=[0,1,2,3].map(n=>{
   const group=train.filter(r=>r[6]===n)
   if(!group.length)throw Error('기준 누락')
   return [1,2,3,4].map(j=>group.reduce((s,r)=>s+r[j],0)/group.length)
 })
 let sum=0
 return check.map(r=>{
   const predictWithout=skip=>{
     const distances=means.map(m=>m.reduce((s,v,j)=>j===skip?s:s+(v-r[j+1])**2,0))
     return distances.indexOf(Math.min(...distances))
   }
   const predicted=predictWithout(-1)
   const without=[0,1,2,3].map(predictWithout)
   sum+=Math.abs(predicted-r[6])
   return {time:r[0].slice(11),lights:r.slice(1,5),ppm:r[5],observed:r[6],predicted,without,sum}
 })
}
if(typeof module!=='undefined')module.exports=roomReplay

// Compare recorded endpoints only. Ties stay with the earlier gap.
roomReplay.gapPair=function(seconds,breaks,index){
 if(!breaks.length)return null
 const distance=k=>Math.max(0,seconds[k-1]-seconds[index],seconds[index]-seconds[k])
 const right=breaks.reduce((best,k)=>distance(k)<distance(best)?k:best)
 return {left:right-1,right,elapsed:seconds[right]-seconds[right-1]}
}

// Group by the recording clock rather than assuming regular sample spacing.
roomReplay.profile=function(data){
 function bins(size){
   const groups=Array.from({length:1440/size},(_,k)=>({
     label:String(Math.floor(k*size/60)).padStart(2,'0')+':'+String(k*size%60).padStart(2,'0'),
     count:0,over:0,under:0,absolute:0,first:null,error:null
   }))
   data.forEach(({time,observed,predicted},index)=>{
     const [h,m]=time.split(':').map(Number)
     const g=groups[Math.floor((60*h+m)/size)]
     g.first??=index
     g.count++
     const d=predicted-observed
     if(d!==0)g.error??=index
     if(d>0)g.over++
     if(d<0)g.under++
     g.absolute+=Math.abs(d)
   })
   return groups.map(g=>({...g,errors:g.over+g.under,mae:g.count?g.absolute/g.count:null}))
 }
 const hours=bins(60)
 const peaks=bins(15).filter(g=>g.errors).sort((a,b)=>b.errors-a.errors||a.first-b.first)
 return {hours,peaks}
}

roomReplay.seconds=time=>time.split(':').reduce((n,v)=>60*n+Number(v),0)

// Binary room occupancy, not individual crossings. Confirm at the last sample.
roomReplay.transitions=function(data,required=1,lead=0){
 const seconds=roomReplay.seconds
 function events(field,n){
   const out=[]
   let state=null
   roomReplay.states(data,field,n).forEach((next,index)=>{
     if(next===null)return
     const {time}=data[index]
     if(state!==null && state!==next)out.push({index,time,at:seconds(time),entry:next})
     state=next
   })
   return out
 }
 const recorded=events('observed',1)
 const unmatched=events('predicted',required)
 const candidates=unmatched.slice()
 const matches=recorded.map((event,i)=>{
   const next=recorded[i+1]?.at??Infinity
   const previous=recorded[i-1]?.at??-Infinity
   const j=unmatched.findIndex(p=>p.entry===event.entry && p.at>previous && p.at<next &&
     p.at>=event.at-lead && p.at<=event.at+120)
   const hit=j<0?null:unmatched.splice(j,1)[0]
   const early=candidates.find(p=>p.entry===event.entry && p.at>previous &&
     p.at>=event.at-30 && p.at<event.at-lead)
   const end=Math.min(event.at+120,next-1)
   const samples=[],gaps=[]
   for(let k=Math.max(0,event.index-1);k<data.length;k++){
     const row=data[k],at=seconds(row.time)
     if(k>event.index){
       const gap=at-seconds(data[k-1].time)
       if(gap>60 && seconds(data[k-1].time)<end)gaps.push({from:data[k-1].time,to:row.time,gap})
     }
     if(at>end)break
     samples.push(row)
   }
   const missing=samples.filter(r=>!Number.isFinite(r.predicted)).length
   const cause=hit?'matched':early?'early':missing?'missing':gaps.length?'gap':'miss'
   return {event,hit,delay:hit?hit.at-event.at:null,early,cause,gaps,missing,samples}
 })
 function mean(entry){
   const found=matches.filter(m=>m.delay!==null && m.event.entry===entry)
   return found.length?found.reduce((s,m)=>s+m.delay,0)/found.length:null
 }
 return {matches,unmatched,misses:matches.filter(m=>!m.hit).length,entry:mean(true),exit:mean(false)}
}

// Separate absence from errors in the number of people already present.
roomReplay.byCount=function(data){
 const groups=Array.from({length:4},(_,n)=>({n,count:0,errors:0,absolute:0,first:null,error:null}))
 data.forEach(({observed,predicted},i)=>{
   const g=groups[observed]
   g.first??=i
   g.count++
   if(observed!==predicted){
     g.errors++
     g.error??=i
     g.absolute+=Math.abs(predicted-observed)
   }
 })
 return groups.map(g=>({...g,mae:g.count?g.absolute/g.count:null}))
}

roomReplay.states=function(data,field,n){
 let state=null,run=0,stale=false,previous=null
 return data.map(r=>{
   const now=r.time==null?null:roomReplay.seconds(r.time)
   if(previous!==null && now!==null && (now-previous>60 || now<=previous)){
     run=0
     stale=true
   }
   previous=now
   if(!Number.isFinite(r[field])){run=0;stale=true;return null}
   const next=r[field]>0
   if(state===null)state=next
   run=next===state?0:run+1
   if(run>=n){state=next;run=0}
   if(next===state)stale=false
   return stale?null:state
 })
}
roomReplay.costs=function(data,falseOccupiedWeight,falseEmptyWeight){
 return [1,2,3].map(n=>{
   let falseOccupied=0,falseEmpty=0,unknown=0
   const states=roomReplay.states(data,'predicted',n)
   states.forEach((occupied,i)=>{
     const truth=data[i].observed
     if(occupied===null||!Number.isFinite(truth)){unknown++;return}
     if(occupied && truth===0)falseOccupied++
     if(!occupied && truth>0)falseEmpty++
   })
   return {n,falseOccupied,falseEmpty,unknown,
     score:falseOccupied*falseOccupiedWeight+falseEmpty*falseEmptyWeight}
 })
}

// Compare the decoded sample values, independent of file formatting.
roomReplay.matchesSnapshot=async function(rows,subtle){
 if(!subtle)return null
 const bytes=new TextEncoder().encode(JSON.stringify(rows))
 const digest=await subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')===
   '1b7d321a9c82ff9594e8fc3942c0566d34540a173705fc970946dc648d938705'
}

// Compare one omitted channel at a time without changing the baseline replay.
roomReplay.sensitivity=function(data,hour=null){
 return [0,1,2,3].map(j=>{
   const corrected=[],introduced=[],overToUnder=[],underToOver=[]
   const falseZeros=[]
   let count=0,errors=0
   data.forEach((r,index)=>{
     if(hour!==null && Number(r.time.slice(0,2))!==hour)return
     if(![r.observed,r.predicted,r.without?.[j]].every(Number.isFinite))return
     count++
     if(r.observed>0 && r.predicted>0 && r.without[j]===0)falseZeros.push(index)
     const before=r.predicted===r.observed,after=r.without[j]===r.observed
     if(r.predicted>r.observed && r.without[j]<r.observed)overToUnder.push(index)
     if(r.predicted<r.observed && r.without[j]>r.observed)underToOver.push(index)
     if(!before)errors++
     if(before!==after)(after?corrected:introduced).push(index)
   })
   return {falseZeros,corrected,introduced,overToUnder,underToOver,count,errors,afterErrors:errors-corrected.length+introduced.length}
 })
}

// Report observed spans only. Never extend the final reading to the next sample.
roomReplay.errorRuns=function(data,maxGap=60){
 const runs=[]
 let run=null
 data.forEach(({time,observed,predicted},i)=>{
   const sign=Math.sign(predicted-observed)
   if(!Number.isFinite(observed)||!Number.isFinite(predicted)||!sign){run=null;return}
   const at=roomReplay.seconds(time)
   if(!run||sign!==run.sign||at-run.lastAt>maxGap||at<=run.lastAt){
     run={sign,first:i,last:i,lastAt:at,span:0}
     runs.push(run)
   }
   run.last=i
   run.lastAt=at
   run.span=at-roomReplay.seconds(data[run.first].time)
 })
 return runs.sort((a,b)=>b.span-a.span||a.first-b.first)
}

// Retrospective only: a reference count is needed to identify an error.
roomReplay.reviewDelay=function(data,runs,minutes){
 const hits=[]
 let waiting=0,skipped=0
 for(const g of runs){
   const start=roomReplay.seconds(data[g.first].time)
   let i=g.first
   while(i<=g.last && roomReplay.seconds(data[i].time)-start<minutes*60)i++
   if(i>g.last){skipped+=g.last-g.first+1;continue}
   waiting+=i-g.first
   hits.push({index:i,delay:roomReplay.seconds(data[i].time)-start})
 }
 return {hits,waiting,skipped}
}

// Allocate in observation order, without ranking by future run length.
roomReplay.reviewBudget=function(runs,hits,limit){
 if(limit!==Infinity&&(!Number.isInteger(limit)||limit<0))throw RangeError('Invalid review limit')
 const ordered=hits.slice().sort((a,b)=>a.index-b.index)
 const accepted=ordered.slice(0,limit)
 const deferred=ordered.slice(limit)
 const after=group=>group.reduce((sum,{index})=>{
   const run=runs.find(g=>g.first<=index&&index<=g.last)
   return sum+run.last-index+1
 },0)
 return {accepted,deferred,covered:after(accepted),overflow:after(deferred)}
}

roomReplay.confirms=[1,2,3]
roomReplay.waits=[0,1,5,10]
// Read a shared address: at=11:49 or at=11:49:16 opens the first reading from that time on.
roomReplay.asked=function(search,data){
 const query=new URLSearchParams(search)
 const number=(key,allowed,usual)=>query.get(key)&&allowed.includes(Number(query.get(key)))?Number(query.get(key)):usual
 const time=query.get('at')||''
 const from=/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)?roomReplay.seconds(time.padEnd(8,':00')):null
 const index=from===null?-1:data.findIndex(r=>roomReplay.seconds(r.time)>=from)
 return {required:number('rule',roomReplay.confirms,2),wait:number('delay',roomReplay.waits,5),index:index<0?null:index}
}

// Change only the allowed gap. No observations are added between timestamps.
roomReplay.plan=function(data,sign,minutes,limit,maxGap=60){
 const runs=roomReplay.errorRuns(data,maxGap).filter(g=>!sign||g.sign===sign)
 const delay=roomReplay.reviewDelay(data,runs,minutes)
 const budget=roomReplay.reviewBudget(runs,delay.hits,limit)
 return {runs,...delay,...budget}
}

// Align each causal decision with its original timestamp, without interpolation.
roomReplay.timeline=function(data){
 const policies=[1,2,3].map(n=>roomReplay.states(data,'predicted',n))
 const differences=[]
 const rows=data.map((r,index)=>{
   const states=policies.map(series=>series[index])
   if(new Set(states).size>1)differences.push(index)
   const gap=index?roomReplay.seconds(r.time)-roomReplay.seconds(data[index-1].time):0
   return {time:r.time,recorded:Number.isFinite(r.observed)?r.observed>0:null,states,gap}
 })
 return {rows,differences}
}

// Review observed count changes, including changes within an occupied room.
roomReplay.changeReview=function(data){
 const changes=[]
 for(let i=1;i<data.length;i++){
   const a=data[i-1],b=data[i]
   if(!Number.isFinite(a.observed)||!Number.isFinite(b.observed)||a.observed===b.observed)continue
   const elapsed=roomReplay.seconds(b.time)-roomReplay.seconds(a.time)
   const comparable=elapsed>0&&elapsed<=60&&Number.isFinite(a.predicted)&&Number.isFinite(b.predicted)
   const delta=b.observed-a.observed
   const estimate=comparable?b.predicted-a.predicted:null
   const kind=!comparable?'unknown':delta===estimate?'same':estimate===0?'flat':
     Math.sign(delta)!==Math.sign(estimate)?'opposite':'size'
   changes.push({index:i,kind,delta,estimate})
 }
 return changes
}

// Counterfactual only. Start the off timer at the first confirmed empty sample.
roomReplay.lighting=function(data,required,minutes){
 const states=roomReplay.states(data,'predicted',required)
 let on=false,emptySince=null,previous=null
 const dark=[],lit=[],off=[],held=[]
 let excluded=0
 const actions=states.map((state,i)=>{
   const at=roomReplay.seconds(data[i].time)
   if(previous!==null&&(at-previous>60||at<=previous))emptySince=null
   previous=at
   if(state===null){
     emptySince=null
     excluded++
     return null
   }
   if(state){on=true;emptySince=null}
   else if(on){
     emptySince??=at
     if(at-emptySince>=minutes*60){on=false;off.push(i)}
     else held.push(i)
   }
   const actual=data[i].observed
   if(!Number.isFinite(actual))excluded++
   else if(actual>0&&!on)dark.push(i)
   else if(actual===0&&on)lit.push(i)
   return on
 })
 return {minutes,actions,dark,lit,held,off,excluded}
}

// Hold the earlier observation until the next timestamp, never over a gap.
roomReplay.lightImpact=function(data,plan,start=0,end=86400){
 let vacantLit=0,occupiedDark=0,personSeconds=0,excluded=0,assessed=0,heldLit=0
 const held=new Set(plan.held)
 for(let i=0;i+1<data.length;i++){
   const from=roomReplay.seconds(data[i].time),to=roomReplay.seconds(data[i+1].time)
   const dt=Math.min(to,end)-Math.max(from,start)
   const people=data[i].observed,on=plan.actions[i]
   if(to<=from||!Number.isFinite(dt)) throw Error('기록 시각 순서 오류')
   if(dt<=0)continue
   if(to-from>60||typeof on!=='boolean'||!Number.isFinite(people)){
     excluded+=dt
     continue
   }
   assessed+=dt
   if(on&&people===0){
     vacantLit+=dt
     if(held.has(i))heldLit+=dt
   }
   if(!on&&people>0){
     occupiedDark+=dt
     personSeconds+=people*dt
   }
 }
 return {vacantLit,heldLit,occupiedDark,personSeconds,excluded,assessed}
}

// Keep full-day confirmation and lighting history across hourly boundaries.
roomReplay.hourImpact=function(data,plan,states,hour){
 const start=hour*3600,end=start+3600
 let count=0,unknown=0,falseEmpty=0,falseOccupied=0,first=null
 data.forEach((r,i)=>{
   const at=roomReplay.seconds(r.time)
   if(at<start||at>=end)return
   first??=i
   count++
   if(typeof states[i]!=='boolean'||!Number.isFinite(r.observed))unknown++
   else if(states[i]&&r.observed===0)falseOccupied++
   else if(!states[i]&&r.observed>0)falseEmpty++
 })
 return {first,count,unknown,falseEmpty,falseOccupied,...roomReplay.lightImpact(data,plan,start,end)}
}

// Compare the same measurable intervals. Split only at wall-clock hour boundaries.
roomReplay.rankWaste=function(data,base,trial){
 const held=[new Set(base.held),new Set(trial.held)]
 const hours=Array.from({length:24},(_,hour)=>({hour,saved:0,grace:0,wrong:0,extraDark:0,excluded:0,first:null}))
 for(let i=0;i+1<data.length;i++){
   const start=roomReplay.seconds(data[i].time),end=roomReplay.seconds(data[i+1].time)
   const before=base.actions[i],after=trial.actions[i],people=data[i].observed
   for(let at=start;at<end;){
     const h=hours[Math.floor(at/3600)]
     const until=Math.min(end,(h.hour+1)*3600),dt=until-at
     at=until
     if(end-start>60||!Number.isFinite(people)||typeof before!=='boolean'||typeof after!=='boolean'){
       h.excluded+=dt
       continue
     }
     if(people>0){
       if(before&&!after)h.extraDark+=dt
       continue
     }
     const change=(Number(before)-Number(after))*dt
     const grace=(Number(held[0].has(i))-Number(held[1].has(i)))*dt
     h.saved+=change
     h.grace+=grace
     h.wrong+=change-grace
     if(change>0)h.first??=i
   }
 }
 return hours.filter(h=>h.saved>0).sort((a,b)=>b.saved-a.saved||a.hour-b.hour)
}

roomReplay.compareLighting=function(data,base,trial){
 const paired=plan=>roomReplay.lightImpact(data,{
   held:plan.held,
   actions:data.map((_,i)=>typeof base.actions[i]==='boolean'&&typeof trial.actions[i]==='boolean'?plan.actions[i]:null)
 })
 return {before:paired(base),after:paired(trial)}
}

// Bounds on vacant lighting savings in seconds, conditional on recorded states.
roomReplay.savingsBounds=function(data,base,trial,samePolicy=false){
 let low=0,high=0,gaps=0,missing=0,known=0
 for(let i=0;i+1<data.length;i++){
   const dt=roomReplay.seconds(data[i+1].time)-roomReplay.seconds(data[i].time)
   if(!(dt>0))throw Error('기록 시각 순서 오류')
   if(dt>60){gaps+=dt;low-=dt;high+=dt;continue}
   const a=base.actions[i],b=trial.actions[i],n=data[i].observed
   const lo=(v)=>v===true?1:0
   const hi=(v)=>v===false?0:1
   const min=(lo(a)-hi(b))*dt,max=(hi(a)-lo(b))*dt
   if(!Number.isFinite(n)||min!==max)missing+=dt
   else if(n===0)known+=min
   if(n>0)continue
   low+=n===0?min:Math.min(0,min)
   high+=n===0?max:Math.max(0,max)
 }
 return {known,low:samePolicy?0:low,high:samePolicy?0:high,missing,gaps}
}

// Runs of [from, to, estimated, recorded] in seconds of the day. A gap between samples is unknown on both sides.
roomReplay.intervals=function(data,longest=60){
 const runs=[]
 data.slice(1).forEach((row,k)=>{
   const from=roomReplay.seconds(data[k].time),to=roomReplay.seconds(row.time),gap=to-from>longest
   const next=[from,to,gap?null:data[k].predicted,gap?null:data[k].observed],last=runs.at(-1)
   if(last&&last[2]===next[2]&&last[3]===next[3])last[1]=to
   else runs.push(next)
 })
 return runs
}
