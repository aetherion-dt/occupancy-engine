'use strict'
const report=(()=>{
  const time=t=>String(8+Math.floor(t/4)).padStart(2,'0')+':'+String(t%4*15).padStart(2,'0')
  function validate(w){
    if(!w || Object.keys(w).length!==6 || w.schema!=='occupancy-window-v1' ||
      w.source!=='synthetic' || typeof w.zone!=='string' || !/^F[1-5]$/.test(w.zone) ||
      typeof w.start!=='string' || !/^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/.test(w.start) ||
      w.stepMinutes!==15 || !Array.isArray(w.counts) || w.counts.length!==4 ||
      !Array.from(w.counts).every(n=>n===null || (Number.isInteger(n)&&n>=0&&n<=40)))
      throw Error('occupancy-window-v1 형식과 값 범위를 확인하세요.')
    return w
  }
  function windowAt(data,f,t){
    if(!Number.isInteger(t)||t<3||t>=data.length) return null
    return validate({schema:'occupancy-window-v1',source:'synthetic',zone:'F'+(f+1),
      start:time(t-3),stepMinutes:15,counts:data.slice(t-3,t+1).map(rows=>rows[f].value)})
  }
  function summarize(data,f){
    const changes={up:[],down:[],flat:[],unknown:[]}
    let used=0,hours=0,unknown=0,peak=null,peakAt=null
    const gaps=[]
    data.forEach((rows,t)=>{
      const {value,reason}=rows[f]
      if(t>0){
        const previous=data[t-1][f].value
        const delta=previous===null || value===null ? null : value-previous
        const kind=delta===null?'unknown':delta>0?'up':delta<0?'down':'flat'
        changes[kind].push({t,previous,value,delta})
      }
      if(value===null){
        unknown++
        const last=gaps[gaps.length-1]
        if(last && last.end===t && last.reason===reason) last.end++
        else gaps.push({start:t,end:t+1,reason})
        return
      }
      if(value>0) used+=0.25
      hours+=value/4
      if(peak===null || value>peak){peak=value;peakAt=time(t)}
    })
    for(const gap of gaps) gap.width=(gap.end-gap.start)*40/4
    return {changes,zone:'F'+(f+1),used,maxUsed:used+unknown/4,hours,maxHours:hours+unknown*10,
      peak,peakAt,unknown,complete:((1-unknown/data.length)*100).toFixed(1),gaps}
  }
  // Illustrative allocation on one drawing level, independent of the floor numbers.
  function planComparison(rows){
    return [90,85,81,78,76].map((id,f)=>{
      const {value,reason,gate,camera,motion,ppm,age}=rows[f]
      return {id,f,value,reason,gate,camera,motion,ppm,age,
        status:value===null?'unknown':value===0?'zero':'occupied'}
    })
  }
  function planWindow(day,t){
    return planComparison(day[t]).map(item=>{
      const previous=day[t-1]?.[item.f].value
      const next=day[t+1]?.[item.f].value
      const now=item.value
      const kind=previous===undefined?'start':previous===null?
        (now===null?'unknown':'resume'):now===null?'lost':'paired'
      const delta=kind==='paired'?now-previous:null
      return {...item,previous,next,kind,delta}
    })
  }
  function planSamples(row,t){
    return [row.previous,row.value,row.next].map((value,j)=>({
      time:value===undefined?null:time(t+j-1),
      value,status:value===undefined?'outside':value===null?'unknown':'estimated'
    }))
  }
  // Direct count loss differs from an estimate withheld due to conflicting readings.
  function countOutages(series){
    const gaps=[]
    series.forEach(({gate,camera},t)=>{
      if(gate!==null||camera!==null)return
      if(gaps.at(-1)?.end===t)gaps.at(-1).end++
      else gaps.push({start:t,end:t+1})
    })
    const available=(t,step,limit)=>{
      for(;t!==limit;t+=step){
        const value=series[t].value
        if(Number.isInteger(value))return {t,value}
      }
      return null
    }
    return gaps.map(({start,end},i)=>{
      const before=available(start-1,-1,(gaps[i-1]?.end??0)-1)
      const after=available(end,1,gaps[i+1]?.start??series.length)
      return {start,end,returnAt:end<series.length?end:null,before,after,
        delta:before&&after?after.value-before.value:null}
    })
  }
  function transitions(series){
    const edges=[]
    for(let t=1;t<series.length;t++){
      const missing=series[t].value===null
      if(missing!==(series[t-1].value===null))edges.push({t,missing})
    }
    return edges
  }
  // A reason change does not restore an estimate. Merge adjacent report
  // segments before reading the two boundaries of each half-open interval.
  function unknownRuns(data,daily){
    const runs=[]
    const sample=(f,t)=>t<0||t>=data.length?null:{t,value:data[t][f].value}
    daily.forEach(({gaps},f)=>{
      let run
      for(const {start,end} of gaps){
        if(run&&run.end===start)run.end=end
        else{
          run={f,start,end,before:sample(f,start-1)}
          runs.push(run)
        }
        run.after=sample(f,end)
        run.minutes=(end-run.start)*15
      }
    })
    return runs.sort((a,b)=>b.minutes-a.minutes||a.start-b.start||a.f-b.f)
  }
  function overlaps(data){
    return data.map((rows,t)=>({
      t,floors:rows.flatMap(({value},f)=>value===null?[f]:[])
    })).filter(x=>x.floors.length>=2)
      .sort((a,b)=>b.floors.length-a.floors.length||a.t-b.t)
  }
  function review(rows){
    const widths=rows.map(r=>r.maxHours-r.hours)
    const total=widths.reduce((a,b)=>a+b,0)
    const largest=Math.max(0,...widths)
    const priority=[]
    rows.forEach((row,f)=>{
      if(!largest || widths[f]!==largest) return
      const gap=row.gaps.reduce((best,g)=>g.end-g.start>best.end-best.start?g:best)
      priority.push({f,start:gap.start})
    })
    return {total,largest,priority}
  }
  function csv(rows,mode,ttl,hold){
    const fields=['source','scenario','ttl_minutes','hold_missing','zone','use_hours_min','use_hours_max',
      'person_hours_min','person_hours_max','known_peak','first_peak_time','unknown_slots','complete_pct','unknown_intervals']
    return [fields,...rows.map(r=>['synthetic',mode,ttl,hold,r.zone,r.used,r.maxUsed,r.hours,r.maxHours,
      r.peak??'',r.peakAt??'',r.unknown,r.complete,r.gaps.map(g=>time(g.start)+'–'+time(g.end)+' '+g.reason).join(' | ')])]
      .map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(',')).join('\r\n')
  }
  // Drawing coordinates of the day curve: 48 slots across, 0 to 40 people up.
  const x=t=>27+6.4*t,y=n=>79-1.8*n
  // The estimate says nobody is there while people are.
  const missed=({truth,value})=>value===0&&truth>0
  // Each slot gets an estimate point or an unknown band, never both.
  function curve(series,t){
    let path='',points='',bars=''
    series.forEach((slot,i)=>{
      const {truth,value}=slot
      if(value===null)bars+=`<rect x="${x(i)-3.2}" y="5" width="6.4" height="75" fill="url(#missingBand)"/>`
      else{
        path+=(series[i-1]?.value==null?'M':'L')+x(i)+' '+y(value)
        points+=`<circle cx="${x(i)}" cy="${y(value)}" r="${i===t?4:1.6}" fill="var(--${missed(slot)?'wrong':'trace'})"/>`
      }
      bars+=`<rect x="${x(i)-2}" y="${y(truth)}" width="4" height="${truth*1.8}" fill="var(--${missed(slot)?'wrong':'reference'})"/>`
    })
    return `${bars}<path d="${path}" stroke="var(--trace)" stroke-width="2" fill="none"/>${points}`
  }
  return {time,validate,windowAt,summarize,planComparison,planWindow,planSamples,countOutages,transitions,unknownRuns,overlaps,review,csv,missed,curve,x,y}
})()
if(typeof module!=='undefined') module.exports=report
