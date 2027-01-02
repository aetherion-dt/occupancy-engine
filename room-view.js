'use strict'
// One recorded day in one room, with simulated lights that follow the sensor estimate.
;(async()=>{
const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const lang=(query.get('lang')||document.documentElement.lang).slice(0,2)
const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
for(const node of document.querySelectorAll('h1[data-en],header [data-en],.onward [data-en]')){
 node.translate=false
 if(lang==='en'||lang==='ja')node.textContent=node.dataset[lang]
}
const people=n=>tr(n+'명',String(n),n+'人')
const length=s=>{
 const parts=[[Math.floor(s/3600),'시간',' h','時間'],[Math.floor(s/60)%60,'분',' min','分'],[s%60,'초',' s','秒']]
 return parts.filter(([n],k)=>n||k===2&&s<1).map(([n,...unit])=>n+tr(...unit)).join(lang==='ja'?'':' ')
}
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const {confirms,waits}=roomReplay
const confirmName=n=>n===1?tr('즉시','At once','即時'):tr(n+'회 연속',n+' in a row',n+'回連続')
const waitName=n=>n?tr(n+'분',n+' min',n+'分'):tr('없음','None','なし')
try{
 const rows=globalThis.roomRecords
 const data=roomReplay(rows)
 const verified=await roomReplay.matchesSnapshot(rows,globalThis.crypto?.subtle)
 if(verified===false){
  $('status').textContent=tr('기록 불일치 · 기준 저장본과 값이 달라 재생과 평가를 중단했습니다. 원본 room-data.js를 복원하세요.','The record differs from the reference copy, so replay is stopped. Restore the original room-data.js.','記録が基準の保存版と異なるため、再生と評価を止めました。元のroom-data.jsを復元してください。')
  return
 }
 const seek=$('seek'),canvas=$('plot'),day=$('day')
 const at=data.map(r=>roomReplay.seconds(r.time))
 const gaps=at.map((s,k)=>k?s-at[k-1]:0)
 const errors=data.flatMap((r,k)=>r.observed!==r.predicted?[k]:[])
 const breaks=gaps.flatMap((d,k)=>d>60?[k]:[])
 const after=list=>list.find(k=>k>i)??list[0]
 let timer=null,lamp,impacts,confirmed
 const asked=roomReplay.asked(location.search,data)
 let {required,wait}=asked,i=asked.index??0
 seek.max=data.length-1

 function setRule(){
  const plans=waits.map(m=>roomReplay.lighting(data,required,m))
  confirmed=plans[0].actions
  lamp=plans[waits.indexOf(wait)]
  impacts=plans.map(p=>roomReplay.lightImpact(data,p))
  for(const [id,value] of [['lampPolicy',required],['lampDelay',wait]])for(const input of $(id).querySelectorAll('input'))input.checked=+input.value===value
  const now=impacts[waits.indexOf(wait)]
  const tile=(id,name,seconds,cases)=>{
   $(id).disabled=!cases.length
   $(id).innerHTML=`<span>${name}</span><b>${length(seconds)}</b><small>${cases.length?tr(`${cases.length}건 · 다음 보기 →`,`${cases.length} case${cases.length===1?'':'s'} · next →`,`${cases.length}件 · 次を見る →`):tr('해당 기록 없음','None','該当なし')}</small>`
   $(id).onclick=()=>pick(after(cases))
  }
  tile('darkCase',tr('사람이 있는데 꺼짐','Off with people inside','人がいるのに消灯'),now.occupiedDark,lamp.dark)
  tile('litCase',tr('빈방에 켜짐','On in an empty room','無人なのに点灯'),now.vacantLit,lamp.lit)
  $('offCase').disabled=!lamp.off.length
  $('offCase').onclick=()=>pick(after(lamp.off))
  $('lampRows').innerHTML=plans.map((p,k)=>`<tr aria-current="${p===lamp}"><th><button type="button" data-delay="${p.minutes}">${waitName(p.minutes)}</button></th><td>${clock(impacts[k].occupiedDark)}<small>${tr(p.dark.length+'건',p.dark.length,p.dark.length+'件')}</small></td><td>${clock(impacts[k].vacantLit)}<small>${tr(p.lit.length+'건',p.lit.length,p.lit.length+'件')}</small></td><td>${(impacts[k].vacantLit*watts()/3600).toFixed(2)}</td><td>${(impacts[k].personSeconds/60).toFixed(2)}</td></tr>`).join('')
  $('lampNote').textContent=tr(`이날 조명은 ${lamp.off.length}번 꺼집니다. 빈방에 켜진 ${length(now.vacantLit)} 가운데 ${length(now.heldLit)}가 끄기 전 기다린 시간입니다. 기록 공백 ${length(now.excluded)}는 계산에서 뺐습니다.`,
   `The lights go off ${lamp.off.length} times. Waiting accounts for ${length(now.heldLit)} of the ${length(now.vacantLit)} spent lighting an empty room. Gaps of ${length(now.excluded)} in total are left out.`,
   `この日の消灯は${lamp.off.length}回です。無人時に点灯していた${length(now.vacantLit)}のうち${length(now.heldLit)}は消灯までの猶予です。記録の空白${length(now.excluded)}は計算から除きました。`)
  drawHours()
  rankImpact()
 }
 const watts=()=>+$('watts').value
 for(const [id,legend,values,name] of [['lampPolicy',tr('사람이 있다고 보는 기준','Count as occupied','在室とみなす条件'),confirms,confirmName],['lampDelay',tr('끄기 전 기다림','Wait before off','消灯までの猶予'),waits,waitName]]){
  $(id+'Name').textContent=legend
  $(id).insertAdjacentHTML('beforeend',values.map(v=>`<label><input type="radio" name="${id}" value="${v}"><span>${name(v)}</span></label>`).join(''))
  $(id).onchange=e=>{
   stop()
   if(id==='lampPolicy')required=+e.target.value
   else wait=+e.target.value
   setRule();draw()
  }
 }
 $('lampTable').querySelector('thead').innerHTML=`<tr><th>${tr('끄기 전<br>기다림','Wait<br>before off','消灯<br>猶予')}</th><th>${tr('사람이 있는데 꺼짐<br>분:초','Off with people<br>min:s','在室中の消灯<br>分:秒')}</th><th>${tr('빈방에 켜짐<br>분:초','On when empty<br>min:s','無人時の点灯<br>分:秒')}</th><th>${tr('빈방 전력<br>Wh','Wasted<br>Wh','無人時の電力<br>Wh')}</th><th>${tr('불편<br>인·분','Exposure<br>person-min','不便<br>人·分')}</th></tr>`
 $('lampRows').onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  stop();wait=+b.dataset.delay;setRule();draw()
  $('lampRows').querySelector(`[data-delay="${wait}"]`).focus({preventScroll:true})
 }
 $('offCase').textContent=tr('꺼지는 순간 보기','Show when it goes off','消灯の瞬間を見る')
 $('watts').onchange=()=>{setRule()}

 const pickers=['A','B','C'].map((label,j)=>{
  const wrap=document.createElement('label')
  wrap.textContent=label+' '
  const select=document.createElement('select')
  for(let h=0;h<24;h++)select.add(new Option(h+'시',h))
  select.value=[14,15,19][j]
  select.onchange=drawHours
  wrap.append(select)
  $('hourPickers').append(wrap)
  return select
 })
 function drawHours(){
  const hourly=pickers.map(select=>roomReplay.hourImpact(data,lamp,confirmed,+select.value))
  $('hourSettings').textContent=`${['즉시','연속 2회','연속 3회'][required-1]} 판정 · 유예 ${wait}분 · ${watts()} W`
  $('hourImpact').innerHTML=hourly.map((x,j)=>`<tr><th><button type="button" aria-label="${pickers[j].value}시 첫 표본 보기" ${x.first===null?'disabled':''}>${'ABC'[j]}</button></th><td>${x.count>x.unknown?x.falseOccupied+' / '+x.falseEmpty:'—'}</td><td>${x.assessed?clock(x.vacantLit):'—'}</td><td>${x.assessed?(x.vacantLit*watts()/3600).toFixed(2):'—'}</td><td>${x.assessed?clock(x.occupiedDark):'—'}</td></tr>`).join('')
  Array.from($('hourImpact').querySelectorAll('button')).forEach((b,j)=>b.onclick=()=>pick(hourly[j].first))
  $('hourCoverage').innerHTML=hourly.map((x,j)=>`<p>${'ABC'[j]} · ${x.count}건 중 미상 ${x.unknown}건 · 평가 ${x.assessed}초 · 제외 ${x.excluded}초 · 부재 중 유예 ${x.heldLit}초</p>`).join('')
 }
 function rankImpact(){
  const base=roomReplay.lighting(data,+$('reference').value,+$('referenceDelay').value)
  const {before,after}=roomReplay.compareLighting(data,base,lamp)
  const row=(label,key,factor=1,digits=0)=>{
   const a=before[key],b=after[key]
   const format=n=>(n*factor).toFixed(digits)
   return `<tr><th>${label}</th><td>${format(a)}</td><td>${format(b)}</td><td>${b>a?'+':''}${format(b-a)}</td></tr>`
  }
  $('pairedImpact').innerHTML=before.assessed?
   row('부재 점등 초','vacantLit')+row('낭비 Wh','vacantLit',watts()/3600,2)+
   row('재실 소등 초','occupiedDark')+row('불편 인·분','personSeconds',1/60,2):
   '<tr><td colspan="4">공통 평가 구간 없음</td></tr>'
  $('pairedNote').textContent=`공통 평가 ${before.assessed}초 · 제외 ${before.excluded}초 · ${watts()} W 가정. 증감은 대안에서 기준을 뺀 값입니다. 증가한 시간대도 포함합니다.`
  const same=+$('reference').value===required&&+$('referenceDelay').value===wait
  const range=roomReplay.savingsBounds(data,base,lamp,same)
  const wh=seconds=>(seconds*watts()/3600).toFixed(2)
  const verdict=range.low>0?'절감 유지':range.high<0?'낭비 증가':range.low===range.high?'차이 없음':'절감 여부 불확실'
  $('bounds').textContent=`부재 점등 절감 범위 · ${wh(range.low)} ~ ${wh(range.high)} Wh · ${verdict} (판정·인원 미상 ${range.missing}초, 기록 공백 ${range.gaps}초)`
  const ranked=roomReplay.rankWaste(data,base,lamp)
  const eligible=ranked.filter(h=>!h.extraDark)
  const blocked=ranked.filter(h=>h.extraDark)
  $('rankNote').textContent=`선택 대안 · ${['즉시','연속 2회','연속 3회'][required-1]} 판정, ${wait}분 유예. 개선 후보 ${eligible.length}개 시간대`+
   (blocked.length?' · 재실 소등 증가로 제외 '+blocked.map(h=>h.hour+'시대').join(', '):'')
  const list=$('rankLinks')
  list.replaceChildren()
  eligible.forEach((h,j)=>{
   const b=button(list,'',()=>pick(h.first))
   b.innerHTML=`<b>${j+1}순위 · ${h.hour}시대 · ${wh(h.saved)} Wh 감소</b><small>${h.saved}초 감소 · 오판 ${h.wrong}초 / 유예 ${h.grace}초 · 평가 제외 ${h.excluded}초</small>`
  })
  if(!eligible.length)list.textContent='이 조건에서는 우선 확인할 절감 구간이 없습니다.'
 }
 $('reference').onchange=$('referenceDelay').onchange=rankImpact
 function button(parent,text,action){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=text
  b.onclick=action
  parent.append(b)
  return b
 }

 // The strip shows the whole day. Both it and the slider below run from the first reading to the last.
 const inset=8
 const placed=(k,w)=>inset+k/(data.length-1)*(w-2*inset)
 const lampKind=k=>lamp.actions[k]===null?'none':lamp.actions[k]?data[k].observed?'on':'waste':data[k].observed?'dark':'off'
 function drawDay(){
  const w=day.clientWidth,h=day.clientHeight,top=h-34
  if(!w)return
  const y=v=>top-v*(top-6)/3,line=key=>{
   let d=`M${placed(0,w)} ${y(data[0][key])}`
   data.forEach((r,k)=>{if(k&&r[key]!==data[k-1][key])d+=`H${placed(k,w).toFixed(1)}V${y(r[key])}`})
   return d+`H${placed(data.length-1,w)}`
  }
  // Join equal neighbours. An error of thirty seconds still gets three pixels.
  const runs=[]
  data.forEach((r,k)=>{const kind=lampKind(k),last=runs.at(-1);if(last?.kind===kind)last.to=k+1;else runs.push({kind,from:k,to:k+1})})
  const bar=runs.map(({kind,from,to})=>{
   const a=placed(from,w),b=placed(Math.min(to,data.length-1),w),wide=['dark','waste'].includes(kind)?Math.max(3,b-a):b-a
   return `<rect class="${kind}" x="${a.toFixed(1)}" y="${top+4}" width="${wide.toFixed(1)}" height="12"/>`
  })
  const urgent=runs.map((r,k)=>['dark','waste'].includes(r.kind)?k:-1).filter(k=>k>=0)
  const hours=[0,6,12,18,24].map(hour=>{
   const k=hour===24?data.length-1:at.findIndex(s=>s>=hour*3600)
   return `<text x="${placed(k,w).toFixed(1)}" y="${h-4}" text-anchor="${hour===0?'start':hour===24?'end':'middle'}">${tr(hour+'시',String(hour).padStart(2,'0')+':00',hour+'時')}</text>`
  }).join('')
  const x=placed(i,w)
  day.setAttribute('viewBox',`0 0 ${w} ${h}`)
  day.innerHTML=`<path class="record" d="${line('observed')}V${top}H${inset}Z"/><path class="guess" d="${line('predicted')}"/>${bar.join('')}${urgent.map(k=>bar[k]).join('')}${hours}<path class="cursor" d="M${x} 2V${top+18}"/><circle class="daySpot" cx="${x}" cy="${y(data[i].predicted)}" r="4"/>`
  day.setAttribute('aria-label',tr(`하루 전체. ${data[i].time} 선택`,`Whole day. ${data[i].time} selected`,`1日全体。${data[i].time}を選択中`))
 }
 const dayAt=e=>{
  const box=day.getBoundingClientRect()
  pick(Math.max(0,Math.min(data.length-1,Math.round((e.clientX-box.left-inset)/(box.width-2*inset)*(data.length-1)))))
 }
 day.onpointerdown=e=>{day.setPointerCapture(e.pointerId);dayAt(e)}
 day.onpointermove=e=>{if(day.hasPointerCapture(e.pointerId))dayAt(e)}

 let shades
 function theme(){
  const style=getComputedStyle(document.documentElement)
  shades=Object.fromEntries(['ink','sub','edge','trace','gap','gapSoft','lit','off','wrong','waste','reference'].map(name=>[name,style.getPropertyValue('--'+name).trim()]))
 }
 new MutationObserver(()=>{theme();draw()}).observe(document.documentElement,{attributeFilter:['data-theme']})
 function drawPlot(){
  const start=Math.max(0,Math.min(i-44,data.length-90))
  const shown=data.slice(start,start+90),current=i-start
  $('from').textContent=shown[0].time+' – '+shown.at(-1).time
  const wrong=shown.filter(a=>a.observed!==a.predicted).length
  const skipped=gaps.slice(start+1,start+shown.length).filter(v=>v>60).length
  $('windowStats').textContent=tr(`인원 오차 ${wrong}/${shown.length}건 · 60초 초과 공백 ${skipped}`,`Count errors ${wrong}/${shown.length} · gaps over 60 s ${skipped}`,`人数誤差${wrong}/${shown.length}件 · 60秒超の空白${skipped}`)
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=devicePixelRatio
  if(!w)return
  canvas.width=w*ratio;canvas.height=h*ratio
  const c=canvas.getContext('2d')
  c.scale(ratio,ratio)
  const floor=h-22,dx=(w-32)/89,x=j=>w-8-(shown.length-1-j)*dx,y=v=>floor-4-v*(floor-16)/3
  c.font='12px system-ui'
  for(let v=0;v<=3;v++){
   c.fillStyle=shades.sub;c.fillText(v,2,y(v)+4)
   c.fillStyle=shades.edge;c.fillRect(20,y(v),w-20,1)
  }
  const lights={on:shades.lit,off:shades.off,dark:shades.wrong,waste:shades.waste}
  shown.forEach((a,j)=>{
   if(a.observed!==a.predicted){c.fillStyle=shades.gapSoft;c.fillRect(x(j)-dx/2,0,dx+.5,floor)}
   const kind=lampKind(start+j)
   if(kind!=='none'){c.fillStyle=lights[kind];c.fillRect(x(j)-dx/2,h-14,dx+.5,12)}
   if(j&&gaps[start+j]>60){
    c.strokeStyle=shades.sub;c.lineWidth=1;c.beginPath()
    for(let up=0;up<floor;up+=6){c.moveTo(x(j-1),up+5);c.lineTo(x(j),up)}
    c.stroke()
   }
  })
  for(const [key,color,wide,dash,dot] of [['observed',shades.ink,4,[],6],['predicted',shades.trace,2,[5,3],4]]){
   c.strokeStyle=c.fillStyle=color
   c.lineWidth=wide
   c.setLineDash(dash)
   c.beginPath()
   shown.forEach((a,j)=>{if(!j||gaps[start+j]>60)c.moveTo(x(j),y(a[key]));else{c.lineTo(x(j),y(shown[j-1][key]));c.lineTo(x(j),y(a[key]))}})
   c.stroke()
   c.setLineDash([])
   c.beginPath();c.arc(x(current),y(data[i][key]),dot,0,Math.PI*2);c.fill()
  }
  c.fillStyle=shades.ink;c.fillRect(x(current)-1,0,2,h-15)
  canvas.onclick=e=>{
   const j=Math.round((e.clientX-canvas.getBoundingClientRect().left-x(0))/dx)
   pick(start+Math.min(shown.length-1,Math.max(0,j)))
  }
 }

 const longest=breaks.reduce((best,k)=>best===null||gaps[k]>gaps[best]?k:best,null)
 let shownGap
 if(longest!==null){
  $('recordGap').hidden=false
  $('gapLegend').textContent=tr('가까운 공백 · 기록 / 추정','Nearest gap · recorded / estimated','最寄りの空白 · 記録 / 推定')
  $('recordGap').setAttribute('aria-label',$('gapLegend').textContent)
  $('longestGap').textContent=tr('최장 ','Longest ','最長 ')+gaps[longest]+tr('초',' s','秒')
  const zero=breaks.find(k=>data[k-1].observed===0&&data[k].observed===0)
  $('zeroGap').hidden=zero===undefined
  $('zeroGap').textContent=tr('양쪽 0명','Both zero','前後0人')
  $('zeroGap').onclick=()=>pick(zero)
  $('longestGap').onclick=()=>pick(longest)
 }
 function drawGap(){
  const pair=roomReplay.gapPair(at,breaks,i)
  if(!pair)return
  const {left,right,elapsed}=pair
  if(shownGap!==right){
   shownGap=right
   $('unobserved').textContent=elapsed+tr('초',' s','秒')+'\n'+tr('인원 미상','Unknown','人数不明')
   for(const [id,k,title] of [['lastRecord',left,tr('마지막 기록','Last reading','中断前')],['resumedRecord',right,tr('기록 재개','Resumed','再開後')]]){
    const b=$(id),r=data[k]
    b.textContent=title+'\n'+r.time+'\n'+people(r.observed)+' / '+people(r.predicted)
    b.setAttribute('aria-label',title+' '+r.time+tr(', 기록 ', ', recorded ', '、記録 ')+people(r.observed)+tr(', 추정 ', ', estimated ', '、推定 ')+people(r.predicted))
    b.onclick=()=>pick(k)
   }
  }
  $('lastRecord').setAttribute('aria-current',String(i===left))
  $('resumedRecord').setAttribute('aria-current',String(i===right))
 }
 function draw(){
  const r=data[i],d=r.predicted-r.observed,kind=lampKind(i),gap=gaps[i]>60
  seek.value=i
  seek.setAttribute('aria-valuetext',r.time)
  $('clockName').textContent=tr('기록 시각','Record time','記録時刻')
  drawGap()
  $('stamp').textContent=r.time
  $('clockState').textContent=tr('기록 재생','Replay','記録再生')
  $('actual').textContent=people(r.observed)
  $('estimate').textContent=people(r.predicted)
  const state={on:tr('켜짐','On','点灯'),waste:tr('켜짐','On','点灯'),off:tr('꺼짐','Off','消灯'),dark:tr('꺼짐','Off','消灯'),none:tr('판정 보류','On hold','判定保留')}[kind]
  const changed=$('lamp').textContent!==state
  $('lamp').textContent=state
  if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
   $('lamp').animate?.([{opacity:.4,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:200})
  $('lamp').parentElement.dataset.kind=kind
  const info=$('insight')
  info.dataset.risk=['dark','waste'].includes(kind)
  info.textContent=gap?tr(`직전 기록과 ${gaps[i]}초 떨어져 있습니다. 그 사이는 알 수 없습니다.`,`${gaps[i]} s since the previous reading. The time in between is unknown.`,`直前の記録から${gaps[i]}秒空いています。その間は分かりません。`):
   kind==='waste'?lamp.held.includes(i)?tr('방은 비었지만 끄기 전 기다리는 중입니다.','The room is empty and the switch-off delay is still running.','部屋は無人ですが、消灯の猶予中です。'):r.predicted===0?tr('추정도 0명이 됐지만 연속 확인이 끝나지 않아 아직 켜져 있습니다.','The estimate is zero too, but the rule needs more zeros in a row to switch off.','推定も0人になりましたが、連続確認が終わっていないため、まだ点灯しています。'):
    tr('기록은 0명인데 추정이 사람이 있다고 봐서 켜져 있습니다.','The record says zero, but the estimate still sees someone, so the lights are on.','記録は0人ですが、推定が在室とみなしているため点灯しています。'):
   kind==='dark'?tr('사람이 들어왔지만 아직 재실로 확인되지 않아 꺼져 있습니다.','Someone is inside, but the rule has not confirmed it yet, so the lights are off.','人が入りましたが、まだ在室と確認されていないため消灯しています。'):
   d?tr('인원수는 다르지만 조명은 맞게 켜져 있습니다.','The count is off, but the lights are right.','人数は違いますが、照明の状態は合っています。'):
   tr('추정 인원과 조명이 모두 기록과 맞습니다.','Both the count and the lights match the record.','推定人数と照明はどちらも記録と一致しています。')
  $('signals').textContent=tr(`조도 1–4 · ${r.lights.join(' / ')} · CO₂ ${r.ppm} ppm (판정에는 쓰지 않음)`,`Light 1–4 · ${r.lights.join(' / ')} · CO₂ ${r.ppm} ppm (not used)`,`照度1–4 · ${r.lights.join(' / ')} · CO₂ ${r.ppm} ppm（判定には未使用）`)
  $('score').textContent='현재까지 평균 절대오차 '+(r.sum/(i+1)).toFixed(3)+'명 · 하루 전체 '+(data.at(-1).sum/data.length).toFixed(3)+'명'
  $('followRead').textContent=`${r.time} · ${tr('기록','Record','記録')} ${people(r.observed)} · ${tr('추정','Estimate','推定')} ${people(r.predicted)} · ${tr('조명','Lights','照明')} ${state}`
  $('followRead').dataset.risk=info.dataset.risk
  canvas.setAttribute('aria-description',r.time+' · '+info.textContent)
  for(const {index,node} of targets)node.setAttribute('aria-current',String(i===index))
  stateTable()
  if($('probe').open)probeResult()
  drawDay()
  drawPlot()
 }
 // Lists below the chart move the replay without moving the page. The bottom bar shows what was picked.
 function pick(k){
  if(k==null)return
  stop();i=k;draw()
  const bar=document.querySelector('.followBar')
  bar.classList.remove('changed')
  void bar.offsetWidth
  bar.classList.add('changed')
 }

 const timeline=roomReplay.timeline(data),differences=timeline.differences
 $('differenceCount').textContent='판정 차이 '+differences.length+' / '+data.length+'건'
 const changes=roomReplay.changeReview(data)
 const reasons={flat:'추정 그대로',opposite:'반대 방향',size:'변화량 차이',unknown:'비교 보류'}
 const flagged=changes.filter(c=>c.kind!=='same')
 const deferred=flagged.filter(c=>c.kind==='unknown').length
 $('changeSummary').textContent=`기록 변화 ${changes.length}건 중 증감 불일치 ${flagged.length-deferred}건 · 비교 보류 ${deferred}건`
 const targets=flagged.map(({index,kind})=>{
  const a=data[index-1],b=data[index]
  return {index,node:button($('priorityChanges'),`${b.time} · ${reasons[kind]} · 기록 ${a.observed}→${b.observed}명`+(kind==='unknown'?'':` · 추정 ${a.predicted}→${b.predicted}명`),()=>pick(index))}
 })
 const back=()=>differences.findLast?.(j=>j<i)??differences.filter(j=>j<i).at(-1)
 const forth=()=>differences.find(j=>j>i)
 $('previousState').onclick=()=>{pick(back());if($('previousState').disabled)$('nextState').focus({preventScroll:true})}
 $('nextState').onclick=()=>{pick(forth());if($('nextState').disabled)$('previousState').focus({preventScroll:true})}
 function stateTable(){
  const first=Math.max(0,Math.min(i-2,data.length-5))
  const label=v=>v===null?'미상':v?'재실':'0명'
  $('stateRows').innerHTML=timeline.rows.slice(first,first+5).map((r,k)=>
   `<tr aria-current="${first+k===i}" class="${r.gap>60?'gap':''}"><th scope="row">${r.time}</th><td>${label(r.recorded)}</td>${r.states.map(v=>`<td class="${v!==null&&r.recorded!==null&&v!==r.recorded?'different':''}">${label(v)}</td>`).join('')}</tr>`).join('')
  $('previousState').disabled=back()===undefined
  $('nextState').disabled=forth()===undefined
 }

 const hourPicker=$('probeHour')
 for(let h=0;h<24;h++){
  const hh=String(h).padStart(2,'0')
  hourPicker.add(new Option(hh+':00–'+hh+':59',String(h)))
 }
 function probeResult(){
  const r=data[i]
  const after=r.without?.[+$('channel').value],out=$('probeResult')
  out.translate=false
  if(![r.observed,r.predicted,after].every(Number.isFinite)){
    out.textContent=r.time+tr(' · 값이 빠져 비교할 수 없어요',' · Missing data, comparison unavailable',' · 欠測のため比較できません')
    return
  }
  out.textContent=r.time+' · '+tr('기록 ','Recorded ','記録 ')+r.observed+
    ' · '+tr('추정 인원(제외 전 → 후) ','Baseline → omitted ','元の推定 → 除外後 ')+r.predicted+' → '+after+
    ' · '+tr('기록과의 차이(명) ','Absolute error (people) ','絶対誤差（人） ')+Math.abs(r.predicted-r.observed)+' → '+Math.abs(after-r.observed)
 }
 function probe(){
  const h=hourPicker.value===''?null:Number(hourPicker.value)
  const s=roomReplay.sensitivity(data,h)[+$('channel').value]
  probeResult()
  const jump=$('falseZero'),cases=s.falseZeros
  const peak=cases.reduce((a,k)=>a===null||data[k].observed>data[a].observed?k:a,null)
  if(!s.count)jump.setAttribute('aria-disabled','true')
  else jump.removeAttribute('aria-disabled')
  jump.disabled=peak===null
  jump.textContent=!s.count?tr('비교할 기록이 없어요','No comparable records','比較できる記録なし'):peak===null?tr('새로 0명으로 잘못 판단한 사례 없음','No new false zeros','新たな0人の誤判定なし'):
    tr('제외 후 0명 오판 · 최대 ','New false zero · most missed: ','除外後に0人と誤判定 · 最大')+data[peak].observed+tr('명 놓침',data[peak].observed===1?' person':' people','人を見逃し')+' · '+data[peak].time
  jump.onclick=()=>pick(peak)
  $('impact').textContent=`${h===null?'하루':h+'시부터 한 시간'} ${s.count}건 · 인원 오판 ${s.errors}건 → 제외 후 ${s.afterErrors}건 · 개선 ${s.corrected.length}건 · 악화 ${s.introduced.length}건`
  $('toUnder').textContent='과대 → 과소 '+s.overToUnder.length+'건'
  $('toOver').textContent='과소 → 과대 '+s.underToOver.length+'건'
  for(const [id,cases] of [['fixedCase',s.corrected],['newCase',s.introduced],['toUnder',s.overToUnder],['toOver',s.underToOver]]){
   $(id).disabled=!cases.length
   $(id).onclick=()=>pick(after(cases))
  }
 }
 probe()
 $('probe').ontoggle=()=>{if($('probe').open){stop();probe()}}
 hourPicker.onchange=()=>{
  if(hourPicker.value!==''){
   const first=data.findIndex(r=>Number(r.time.slice(0,2))===Number(hourPicker.value))
   if(first>=0)pick(first)
  }
  probe()
 }
 $('channel').onchange=probe

 const {hours,peaks}=roomReplay.profile(data)
 const total=k=>hours.reduce((s,h)=>s+h[k],0)
 $('totals').textContent=`평가일 ${data.length}건 중 오류 ${total('errors')}건 · 과대 ${total('over')}건 · 과소 ${total('under')}건`
 const counts=roomReplay.byCount(data)
 $('split').textContent=`기록이 0명인 ${counts[0].count}건 중 오류 ${counts[0].errors}건 · 1명 이상인 ${data.length-counts[0].count}건 중 오류 ${total('errors')-counts[0].errors}건. 인원 오차는 입퇴실 감지 오류와 다릅니다.`
 const jump=g=>pick(g.error??g.first)
 for(const g of counts){
  const b=button($('byCount'),'',()=>jump(g))
  b.className='bucket'
  b.disabled=!g.count
  b.innerHTML=`<span>${g.n}명</span><span class="track"><i></i></span><span>${g.count?(100*g.errors/g.count).toFixed(1)+'%':'—'}</span><span>${g.count}</span><span class="amber">${g.errors}</span><span>${g.mae?.toFixed(3)??'—'}</span>`
  b.querySelector('i').style.width=100*g.errors/(g.count||1)+'%'
  b.setAttribute('aria-label',`기록 인원 ${g.n}명, 표본 ${g.count}건 중 추정 오류 ${g.errors}건, 평균 절대오차 ${g.mae==null?'계산할 수 없음':g.mae.toFixed(3)+'명'}`)
 }
 function buckets(id,groups){
  const root=$(id)
  root.innerHTML='<div class="bucket"><span>시작</span><span>오류율</span><span>표본</span><span>과대</span><span>과소</span><span>오차</span></div>'
  for(const g of groups){
   const b=button(root,'',()=>jump(g))
   b.className='bucket'
   b.disabled=!g.count
   b.setAttribute('aria-label',`${g.label} 시작, 표본 ${g.count}, 과대 ${g.over}, 과소 ${g.under}, 평균 절대오차 ${g.mae?.toFixed(3)??'없음'}`)
   b.innerHTML=`<span>${g.label}</span><span class="track"><i></i><b></b></span><span>${g.count}</span><span class="amber">${g.over}</span><span class="blue">${g.under}</span><span>${g.mae?.toFixed(3)??'—'}</span>`
   b.querySelector('i').style.width=100*g.over/(g.count||1)+'%'
   b.querySelector('.track b').style.width=100*g.under/(g.count||1)+'%'
  }
 }
 buckets('peaks',peaks.slice(0,3))
 buckets('hours',hours.filter(h=>h.errors))
 buckets('quiet',hours.filter(h=>!h.errors))

 function showRuns(){
  const sign=Number($('runFilter').value)
  const plans=[60,90].map(gap=>roomReplay.plan(data,sign,+$('delayLimit').value,+$('budget').value,gap))
  const {runs:filtered,hits,waiting,skipped,accepted,deferred,covered,overflow}=plans[0]
  const samples=filtered.reduce((n,g)=>n+g.last-g.first+1,0)
  $('gapPlan').innerHTML=`<table><thead><tr><th>최대 간격</th><th>오류 구간</th><th>점검 시각</th><th>한도 초과</th></tr></thead><tbody>${plans.map((p,k)=>`<tr><th>${k?'90초':'60초'}</th><td>${p.runs.length}개</td><td>${p.accepted.map(h=>data[h.index].time).join('<br>')||'없음'}</td><td>${p.deferred.length}구간<br>${p.overflow}표본</td></tr>`).join('')}</tbody></table>`
  const cases=$('gapCases')
  cases.replaceChildren()
  const starts=new Set(plans[1].runs.map(g=>g.first))
  for(const g of filtered.filter(g=>!starts.has(g.first)).sort((a,b)=>a.first-b.first))button(cases,data[g.first].time+' · '+gaps[g.first]+'초 공백',()=>pick(g.first))
  if(!cases.childElementCount)cases.textContent='60초와 90초 기준에서 오류 구간이 똑같이 나뉩니다.'
  $('delaySummary').textContent=`전체 ${filtered.length}구간 중 기준 도달 ${hits.length}개 · 배정 ${accepted.length}개 · 한도 초과 ${deferred.length}개. 오류 ${samples}건 중 대기 ${waiting}건 · 기준 미달 ${skipped}건 · 배정 ${covered}건 · 한도 초과 ${overflow}건`
  const links=$('delayLinks')
  links.replaceChildren()
  for(const hit of [...accepted,...deferred])button(links,`${accepted.includes(hit)?'배정':'한도 초과'} · ${data[hit.index].time} 보기 · ${Math.floor(hit.delay/60)}분 ${hit.delay%60}초 후`,()=>pick(hit.index))
  if(!hits.length)links.textContent='기준을 충족한 구간이 없습니다.'
  const list=$('runs')
  list.replaceChildren()
  for(const g of filtered){
   const span=g.span?Math.floor(g.span/60)+'분 '+g.span%60+'초':'단일 표본'
   button(list,'',()=>pick(g.last)).innerHTML=`<span>${data[g.first].time}–${data[g.last].time}</span><b class="${g.sign<0?'blue':'amber'}">${g.sign<0?'과소':'과대'} · ${g.last-g.first+1}건 · ${span}</b>`
  }
  if(!list.childElementCount)list.textContent='해당 방향의 오류가 없습니다.'
 }
 $('budget').onchange=$('delayLimit').onchange=$('runFilter').onchange=showRuns

 function showEvents(){
  const modes=confirms.map(n=>roomReplay.transitions(data,n,+$('lead').value))
  const delay=v=>v===null?'—':v+'초'
  $('eventRows').innerHTML=modes.map((m,j)=>`<tr><th>${j?j+1+'회 연속':'즉시'}</th><td>${delay(m.entry)}</td><td>${delay(m.exit)}</td><td>${m.misses}건</td><td>${m.unmatched.length}건</td></tr>`).join('')
  const current=modes[+$('confirm').value-1]
  const flagged=current.matches.filter(m=>m.gaps.length).length
  $('eventNote').textContent=`기록 전환 ${current.matches.length}건 · 미감지 ${current.misses}건 · 기록 후 120초 내 시간 공백 ${flagged}구간. 미감지와 시간 공백은 별도로 집계합니다.`
  const list=$('eventList')
  const opened=new Set(Array.from(list.querySelectorAll('details[open]'),p=>p.dataset.time))
  list.replaceChildren()
  for(const {event,hit,delay:d,cause,early,gaps:holes,missing,samples} of current.matches){
   const panel=document.createElement('details')
   panel.className='fold'
   panel.dataset.time=event.time
   panel.open=opened.has(event.time)
   const why={
    matched:'같은 방향 전환이 허용 시간 안에 확인됐습니다.',
    early:`판정 기준 밖 · ${early?.time}에 이미 전환했습니다. 선행 30초 허용 시 연결됩니다.`,
    missing:'추정값 누락 · 신호 상태를 확인하세요.',
    gap:'시간 공백과 미감지가 겹칩니다. 직접 원인은 확인할 수 없습니다.',
    miss:'허용 시간 내 일치하는 전환이 없습니다.'
   }[cause]
   const evidence=holes.map(g=>`${g.from} → ${g.to} (${g.gap}초)`).join(', ')
   panel.innerHTML=`<summary>${event.entry?'입실':'퇴실'} ${event.time} · ${hit?delay(d):'미감지'}${holes.length?' · 시간 공백':''}</summary>
    <p>${why}</p><p class="explain">${evidence?'기록 간격 '+evidence:'60초 초과 공백 없음'} · 추정 누락 ${missing}건</p>
    <table><thead><tr><th>원본 시각</th><th>기록</th><th>즉시 추정</th><th>간격</th></tr></thead><tbody>${samples.map((r,k)=>`<tr class="${r.time===event.time?'focus':''}"><th>${r.time}</th><td>${r.observed}명</td><td>${r.predicted===null?'미상':r.predicted+'명'}</td><td>${k?roomReplay.seconds(r.time)-roomReplay.seconds(samples[k-1].time)+'초':'—'}</td></tr>`).join('')}</tbody></table>`
   button(panel,'재생에서 '+(hit??event).time+' 보기',()=>pick((hit??event).index))
   list.append(panel)
  }
  for(const e of current.unmatched)button(list,`허위 전환 · ${e.entry?'입실':'퇴실'} ${e.time}`,()=>pick(e.index))
 }
 $('lead').onchange=$('confirm').onchange=showEvents

 function showCosts(){
  const fp=+$('fpCost').value,fn=+$('fnCost').value
  const scored=roomReplay.costs(data,fp,fn)
  $('costRows').innerHTML=scored.map(r=>`<tr><th>${r.n===1?'즉시':r.n+'회 연속'}</th><td>${r.falseOccupied}</td><td>${r.falseEmpty}</td><td>${r.unknown}</td><td>${r.score}점</td></tr>`).join('')
  $('costNote').textContent=`하루 ${data.length}건 중 2회 연속 확인의 합계는 오탐 ${scored[1].falseOccupied}건 × ${fp}점 + 미탐 ${scored[1].falseEmpty}건 × ${fn}점 = ${scored[1].score}점입니다.`
 }
 $('fpCost').onchange=$('fnCost').onchange=showCosts
 $('resetCost').onclick=()=>{$('fpCost').value=$('fnCost').value='1';showCosts()}

 const names=[tr('기록','Record','記録'),tr('추정','Estimate','推定'),tr('모의 조명','Lights','模擬照明')]
 $('metrics').querySelectorAll('small').forEach((node,k)=>node.textContent=names[k])
 $('dayKey').innerHTML=[['record',tr('기록 인원','Recorded','記録人数')],['guess',tr('추정 인원','Estimate','推定人数')],['on',tr('켜짐','On','点灯')],['dark',tr('사람이 있는데 꺼짐','Off with people','在室中の消灯')],['waste',tr('빈방에 켜짐','On when empty','無人時の点灯')]].map(([kind,name])=>`<span class="${kind}">${name}</span>`).join('')
 seek.setAttribute('aria-label',tr('하루 중 시각','Time of day','1日の時刻'))
 canvas.setAttribute('aria-label',tr('선택 시각 전후 최대 90건. 가로축은 기록 순서입니다.','Up to 90 readings around the selection, in record order.','選択時刻前後の最大90件。横軸は記録順です。'))
 $('step').textContent=tr('한 건씩','Step','1件ずつ')
 $('diff').textContent=tr('다음 오차','Next error','次の誤差')
 $('diff').title=tr('추정 인원이 기록과 다른 다음 시각','Next reading where the estimate differs','推定人数が記録と違う次の時刻')
 $('gapJump').textContent=tr('다음 공백','Next gap','次の空白')
 $('gapJump').title=tr('기록이 60초 넘게 비어 있는 다음 시각','Next gap over 60 s in the record','記録が60秒を超えて途切れた次の時刻')
 $('toChart').textContent=tr('그래프 ↑','Chart ↑','グラフ ↑')
 $('speed').setAttribute('aria-label',tr('초당 재생 건수','Readings per second','1秒あたりの再生件数'))
 for(const option of $('speed').options)option.text=tr(option.value+'건/초',option.value+'/s',option.value+'件/秒')
 function stop(){
  $('roomClock').classList.remove('running')
  clearInterval(timer);timer=null
  $('play').textContent=tr('▶ 재생','▶ Play','▶ 再生')
  $('followPlay').textContent='▶'
  $('followPlay').setAttribute('aria-label',tr('재생','Play','再生'))
  $('followRead').setAttribute('aria-live','polite')
 }
 function next(){if(i<data.length-1)i++;draw();if(i===data.length-1)stop()}
 function play(){
  if(timer)return stop()
  if(i===data.length-1)i=0
  $('followRead').setAttribute('aria-live','off')
  $('roomClock').classList.add('running')
  timer=setInterval(next,1000/Number($('speed').value))
  $('play').textContent=tr('Ⅱ 정지','Ⅱ Stop','Ⅱ 停止')
  $('followPlay').textContent='Ⅱ'
  $('followPlay').setAttribute('aria-label',tr('정지','Stop','停止'))
 }
 $('fieldStudy').addEventListener('sectionshow',stop)
 $('play').onclick=$('followPlay').onclick=play
 $('step').onclick=()=>{stop();next()}
 $('diff').disabled=!errors.length
 $('diff').onclick=()=>pick(after(errors))
 $('gapJump').disabled=!breaks.length
 $('gapJump').onclick=()=>pick(after(breaks))
 $('speed').onchange=()=>{if(timer){stop();play()}}
 seek.oninput=()=>{stop();i=+seek.value;draw()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)$('speed').value='1'
 $('viewer').removeAttribute('aria-busy')
 $('status').textContent=tr('한 방의 2017년 12월 23일 실측 기록입니다. 조명은 이 기록에 규칙을 적용한 모의 결과입니다.','A measured record of one room on 23 December 2017. The lights are simulated by applying the rule to it.','1室の2017年12月23日の実測記録です。照明はこの記録に規則を当てはめた模擬結果です。')
 $('verified').textContent=verified?tr('저장본 4,241건이 기준값과 일치합니다.','All 4,241 stored readings match the reference copy.','保存版4,241件は基準値と一致しています。'):tr('형식만 확인했습니다. 이 환경에서는 기준값과 대조할 수 없습니다.','Only the format was checked. The reference comparison is not available here.','形式のみ確認しました。この環境では基準値と照合できません。')
 stop();theme();showRuns();showEvents();showCosts();setRule()
 if(asked.index===null)i=lamp.dark[0]??errors[0]??0
 draw()
 new ResizeObserver(()=>{drawDay();drawPlot()}).observe(canvas)
}catch(error){
 $('viewer').hidden=true
 $('status').textContent='저장본 연결 실패 · 파일 누락 또는 형식 오류입니다. room-data.js와 room.js를 확인한 뒤 새로고침하세요. 합성값으로 대체하지 않습니다.'
 $('status').translate=true
}
})()
