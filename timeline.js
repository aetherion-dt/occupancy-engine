;(()=>{
 const root=document.documentElement
 const lang=['ko','en','ja'].indexOf(new URLSearchParams(location.search).get('lang')||root.lang)
 const tr=(ko,en,ja)=>[ko,en,ja][lang]??ko
 const reasons={
   '직접 관측 없음':['Both counts missing','両方の計数値が欠測'],
   '인원수 충돌':['Counts disagree','計数値が不一致'],
   'CO₂ 불일치':['CO₂ disagrees with count','CO₂と人数が不一致'],
   '교차 확인 부족':['Insufficient corroboration','照合に必要な情報が不足'],
   '움직임과 0명 충돌':['Motion despite zero count','0人でも動きを検知'],
   '최근 움직임 보류':['Recent motion','直近の動きにより保留'],
   '움직임 결측 보류':['Motion reading missing','動きの欠測により保留'],
   '두 계수기':['Both counters','両方の計数器'],
   '단일 계수기 + CO₂':['One counter + CO₂','計数器1台とCO₂']
 }
 const say=text=>reasons[text]?.[lang-1]??window.labLocale?.text(text)??text
 const theme=document.createElement('button')
 theme.translate=false
 theme.id='themeSwitch'
 document.querySelector('header').append(theme)
 function apply(dark){
   root.dataset.theme=dark?'dark':'light'
   theme.textContent=dark?tr('☀ 밝게','☀ Light','☀ ライト'):tr('◐ 어둡게','◐ Dark','◐ ダーク')
 }
 apply(root.dataset.theme==='dark')
 theme.onclick=()=>{
   apply(root.dataset.theme!=='dark')
   try{localStorage.setItem('labs-theme',root.dataset.theme)}catch{}
 }
 const panel=document.createElement('div')
 panel.id='timeline'
 panel.lang=root.lang
 const estimate=tr('추정','Estimate','推定'),truth=tr('모의 인원','Simulated count','模擬人数'),unknown=tr('미상','Unknown','不明')
 const wrong=tr('놓친 사람','People missed','見逃した人')
 panel.innerHTML=`
 <div class="now"><time id="moment"></time><b id="reading"></b><span id="actual"></span></div>
 <div class="keys"><span class="estimateKey">${estimate}</span><span>${truth}</span><span class="wrongKey">${wrong}</span><span class="gapKey">${unknown}</span></div>
 <div class="trace"><svg id="curve" viewBox="0 0 336 105" role="img"></svg></div>
 <div id="transport"><button id="earlier" aria-label="${tr('15분 전','Back 15 minutes','15分前')}">−15</button><button id="later" aria-label="${tr('15분 후','Forward 15 minutes','15分後')}">+15</button></div>`
 for(const node of panel.querySelectorAll('.now,.trace,.keys,button'))node.translate=false
 const guide=document.querySelector('.st-guide')
 guide.prepend(panel)
 panel.querySelector('#transport').prepend(el('stRun'))
 panel.querySelector('#transport').append(el('stPeak'),el('stLost'))
 panel.querySelector('#transport').before(el('stControls'))
 panel.append(el('stRanks'))
 guide.append(el('rule'))
 el('stActions').remove()
 el('stWhy').translate=false
 // The library page is background reading, so it belongs with the files.
 const library=el('stData')
 library.className='fold'
 el('files').append(library)

 // The day's totals sit next to the rule that changes them.
 const total=data.length*data[0].length
 window.renderRule=(chosen,base)=>{
   const tile=(name,note,now,before)=>{
     const d=now-before
     const change=d?tr('기본 규칙보다 ','vs basic rule ','基本の規則より ')+(d>0?'+':'−')+Math.abs(d):tr('기본 규칙과 같음','Same as basic rule','基本の規則と同じ')
     return `<div><span>${name}</span><b>${now}</b><small>${note}</small><small class="change">${change}</small></div>`
   }
   el('ruleResult').innerHTML=tile(tr('잘못된 0명','False zeros','誤った0人'),tr('사람이 있는데 0명','People there, shown as 0','在室中なのに0人'),chosen.misses,base.misses)+
     tile(unknown,tr(`하루 ${total}구간 중`,`of ${total} slots a day`,`1日${total}区間のうち`),chosen.unknown,base.unknown)
 }

 const review=document.createElement('section')
 review.id='runReview'
 review.translate=false
 review.lang=['ko','en','ja'][lang]||'ko'
 const heading=tr('모의 기록 · 인원을 알 수 없는 구간','Simulation · Unknown runs','合成 · 連続不明')
 const order=tr('긴 순','Longest first','長い順')
 review.innerHTML=`<label for="runChoice">${heading} <span>${order}</span></label>
 <select id="runChoice"></select><div id="runEdges" role="status"></div>
 <div>${tr('종료 시각 제외 · 0명은 추정값, —는 기록 밖','End excluded · 0 is an estimate · — outside record','終了時刻を除く · 0人は推定値、—は記録外')}</div>`
 const choice=review.querySelector('select'),edges=review.querySelector('#runEdges')
 let lastDay,runs=[]
 const duration=g=>g.minutes+tr('분',' min','分')
 const summary=g=>`${g.f+1}F · ${report.time(g.start)}–${report.time(g.end)} · ${duration(g)}`
 const sample=s=>s===null?'—':report.time(s.t)+' · '+s.value+tr('명','','人')
 function showRuns(t){
   if(lastDay!==daily){
     lastDay=daily
     runs=report.unknownRuns(data,daily)
     const prompt=runs.length?tr('확인 구간 선택','Choose a period','確認区間を選択'):tr('미상 없음','No unknown periods','不明区間なし')
     choice.replaceChildren(new Option(prompt,''),...runs.map((g,i)=>new Option(summary(g),i)))
     choice.options[0].disabled=true
     choice.disabled=!runs.length
   }
   const i=runs.findIndex(g=>g.f===floor&&t>=g.start&&t<g.end)
   const g=runs[i]
   choice.value=g?String(i):''
   const preview=g||runs[0]
   const text=preview?[
     [tr('직전 추정','Before','直前推定'),sample(preview.before)],
     [g?unknown:tr('최장 미상','Longest gap','最長不明'),g?duration(g):`${preview.f+1}F · ${report.time(preview.start)}`],
     [tr('직후 추정','After','直後推定'),sample(preview.after)]
   ]:null
   const html=text?text.map(([label,value])=>`<div>${label}<b>${value}</b></div>`).join(''):''
   if(edges.innerHTML!==html)edges.innerHTML=html
   return g
 }
 choice.onpointerdown=()=>{if(timer)el('play').onclick()}
 choice.onchange=()=>{
   const g=choice.value===''?null:runs[+choice.value]
   if(!g)return
   inspectSlot(g.f,g.start)
 }
 function inspectSlot(f,t){
   if(timer)el('play').onclick()
   floor=f
   el('tick').value=t
   draw()
   showMoment()
 }
 const matrix=document.createElement('section')
 matrix.id='overlap'
 matrix.translate=false
 matrix.lang=review.lang
 const title=tr('두 층 이상 미상','Unknown on 2+ floors','2フロア以上が不明')
 const prompt=tr('여러 층의 인원을 모르는 시각 선택','Choose an overlap','同時不明の時刻を選択')
 matrix.innerHTML=`<h2></h2>
 <div class="mapKey">${tr('합성 · 15분 간격','Simulation · 15 min','合成 · 15分間隔')}
 <span class="gap">${unknown}</span><span class="positive">${estimate} &gt; 0</span><span class="zero">0</span></div>
 <div class="mapRows"></div>
 <div class="mapAxis"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>
 <select aria-label="${prompt}"></select>
 <div class="slotRead"></div><div class="slotFloors"></div>`
 el('gapTools').append(matrix,review)
 const mapRows=matrix.querySelector('.mapRows'),times=matrix.querySelector('select')
 const buttons=Array.from({length:5},(_,f)=>{
   const b=document.createElement('button')
   b.type='button'
   b.onclick=()=>inspectSlot(f,+el('tick').value)
   matrix.querySelector('.slotFloors').append(b)
   return b
 })
 let mappedDay,overlaps
 times.onpointerdown=()=>{if(timer)el('play').onclick()}
 times.onchange=()=>{
   const entry=overlaps.find(x=>String(x.t)===times.value)
   if(entry)inspectSlot(entry.floors.includes(floor)?floor:entry.floors[0],entry.t)
 }
 mapRows.onclick=e=>{
   const cell=e.target.closest('[data-slot]')
   if(cell)inspectSlot(+cell.dataset.floor,+cell.dataset.slot)
 }
 function showMap(t){
   if(mappedDay!==daily){
     mappedDay=daily
     overlaps=report.overlaps(data)
     matrix.querySelector('h2').textContent=title+' · '+overlaps.length+tr('시점',' slots','時点')
     times.replaceChildren(new Option(overlaps.length?prompt:tr('동시 미상 없음','No overlaps','同時不明なし'),''),
       ...overlaps.map(x=>new Option(report.time(x.t)+' · '+x.floors.map(f=>(f+1)+'F').join(' / '),x.t)))
     times.options[0].disabled=true
     times.disabled=!overlaps.length
     mapRows.innerHTML=[4,3,2,1,0].map(f=>`<div class="mapRow"><b>${f+1}F</b>`+
       data.map((row,i)=>{
         const n=row[f].value
         const status=n===null?'gap':n===0?'zero':'positive'
         return `<span class="${status}" data-slot="${i}" data-floor="${f}" title="${f+1}F · ${report.time(i)} · ${n??unknown}"></span>`
       }).join('')+'</div>').join('')
   }
   times.value=overlaps.some(x=>x.t===t)?String(t):''
   mapRows.querySelectorAll('.atTime,.atFloor').forEach(c=>c.classList.remove('atTime','atFloor'))
   for(const c of mapRows.querySelectorAll(`[data-slot="${t}"]`)){
     c.classList.add('atTime')
     if(+c.dataset.floor===floor)c.classList.add('atFloor')
   }
   const missing=data[t].filter(r=>r.value===null).length
   matrix.querySelector('.slotRead').textContent=report.time(t)+' · '+unknown+' '+missing+' / 5'
   buttons.forEach((b,f)=>{
     const n=data[t][f].value
     b.innerHTML=`${f+1}F<br>${n??'▧'}`
     b.setAttribute('aria-label',`${f+1}F · ${report.time(t)} · ${n===null?unknown:estimate+' '+n}`)
     b.setAttribute('aria-pressed',String(f===floor))
   })
 }
 const slider=el('stTick')
 const move=i=>{
   slider.value=Math.min(47,Math.max(0,i))
   slider.dispatchEvent(new Event('input',{bubbles:true}))
 }
 el('earlier').onclick=()=>move(+slider.value-1)
 el('later').onclick=()=>move(+slider.value+1)
 const loss=document.createElement('div')
 loss.id='countLoss'
 loss.translate=false
 loss.lang=review.lang
 const missingTitle=tr('두 계수기 동시 누락','Both counters missing','両カウンター欠測')
 const noData=tr('해당 없음','None','該当なし')
 const lossLabels=[tr('마지막 추정','Last estimate','直前の推定'),tr('누락 시작','Loss starts','欠測開始'),tr('신호 복귀','Signal back','信号再開'),tr('복귀 후 추정','First estimate','再開後の推定')]
 loss.innerHTML=`<label for="lossChoice">${missingTitle}</label><select id="lossChoice"></select>
 <div class="lossSteps"></div><div id="lossDelta" role="status"></div>`
 el('transport').after(loss)
 const lossChoice=el('lossChoice')
 let outages=[],sourceDay,sourceFloor,selectedLoss
 const steps=lossLabels.map(label=>{
   const b=document.createElement('button')
   b.type='button'
   b.innerHTML=`<span>${label}</span><b></b><span></span>`
   loss.querySelector('.lossSteps').append(b)
   return b
 })
 lossChoice.onpointerdown=()=>{if(timer)el('play').onclick()}
 lossChoice.onchange=()=>move(outages[+lossChoice.value].start)
 function showLoss(series,t){
   if(data!==sourceDay||floor!==sourceFloor){
     sourceDay=data;sourceFloor=floor;selectedLoss=null
     outages=report.countOutages(series)
     lossChoice.replaceChildren(...outages.map((g,j)=>new Option(report.time(g.start)+' – '+report.time(g.end),j)))
     if(!outages.length)lossChoice.add(new Option(noData,''))
     lossChoice.disabled=!outages.length
   }
   const i=outages.findIndex(g=>t<=(g.after?.t??g.end))
   // Two runs can share the same boundary sample. Keep the chosen comparison.
   if(selectedLoss&&t!==selectedLoss.before?.t&&t!==selectedLoss.after?.t)selectedLoss=null
   const g=selectedLoss||outages[i<0?outages.length-1:i]
   loss.querySelector('.lossSteps').hidden=!g
   const note=el('lossDelta')
   if(!g){note.textContent='';return ''}
   lossChoice.value=String(outages.indexOf(g))
   const points=[g.before?.t,g.start,g.returnAt,g.after?.t]
   const together=g.after?.t===g.returnAt
   steps[3].hidden=together
   steps[2].firstChild.textContent=together?tr('복귀 시 추정','At return','再開時の推定'):lossLabels[2]
   steps.forEach((b,j)=>{
     const k=points[j],r=series[k]
     b.disabled=!r
     b.setAttribute('aria-pressed',String(k===t))
     b.children[1].textContent=r?report.time(k):'—'
     b.lastChild.textContent=!r?'—':j===1?(g.end-g.start)*15+tr('분',' min','分'):
       j===2&&!together?[r.gate,r.camera].filter(n=>n!==null).length+'/2':r.value+tr('명','','人')
     b.onclick=r?()=>{selectedLoss=g;move(k)}:null
   })
   const diff=g.delta===null?tr('비교 불가','Unavailable','比較不可'):(g.delta>0?'+':'')+g.delta+tr('명','','人')
   note.textContent=tr('복귀 전후 추정 차이 ','Estimate change ','推定差 ')+diff+
     tr(' · 누락 중 인원은 미상',' · Count unknown during gap',' · 欠測中の人数は不明')
   const marks=[g.before,g.after].filter(Boolean).map(s=>`<circle cx="${x(s.t)}" cy="${y(s.value)}" r="4" fill="var(--pane)" stroke="var(--trace)" stroke-width="2"/>`).join('')
   return `<path d="M${x(g.start)-3.2} 4h${6.4*(g.end-g.start)}" stroke="var(--gap)" stroke-width="4"/>${marks}`
 }
 // Keep the simulated floor clock next to the drawing, independent of room selection.
 const strip=document.createElement('div')
 strip.id='boundaryClock'
 strip.translate=false
 strip.lang=['ko','en','ja'][lang]||'ko'
 const lostLabel=tr('미상 시작','Unknown starts','不明開始')
 const restored=tr('추정 재개','Estimate resumes','推定再開')
 const floorLabel=tr('모의 층','Simulated floor','模擬階')
 const clockLabel=tr('층별 모의 기록 · 빗금은 인원 미상, 점은 추정이 다시 시작된 시각','Simulated floor time · Hatching marks unknowns, dots mark resumed estimates','模擬階の時刻 · 斜線は不明、点は推定再開')
 strip.innerHTML=`<div id="edgeRead"></div>
 <div class="edgeTrack"><svg aria-hidden="true" viewBox="0 0 480 40" preserveAspectRatio="none"></svg>
 <input type="range" min="0" max="47" step="1" aria-label="${clockLabel}"></div>
 <div class="edgeLegend"><span>08:00</span><span>▧ ${unknown}　● ${restored}</span><span>19:45</span></div>
 <div class="edgeNav"><button type="button"></button><button type="button"></button></div>`
 el('stCanvas').before(strip)
 const scrub=strip.querySelector('input')
 scrub.oninput=()=>move(+scrub.value)
 const edgeButtons=strip.querySelectorAll('button')
 const directions=[tr('이전','Previous','前へ'),tr('다음','Next','次へ')]
 function showBoundaries(series,t){
   const edges=report.transitions(series)
   const edge=edges.find(e=>e.t===t)
   const label=e=>e.missing?lostLabel:restored
   const value=series[t].value
   const stamp=report.time(t)+' · '+(value===null?unknown:estimate+' '+value)
   const readout=floorLabel+' '+(floor+1)+'F · '+stamp
   el('edgeRead').textContent=readout
   scrub.value=t
   scrub.setAttribute('aria-valuetext',readout+(edge?' · '+label(edge):''))
   el('edgeRead').dataset.boundary=edge?(edge.missing?'lost':'resumed'):'none'
   const targets=[edges.filter(e=>e.t<t).at(-1),edges.find(e=>e.t>t)]
   edgeButtons.forEach((b,j)=>{
     const target=targets[j]
     const text=target?report.time(target.t)+' '+label(target):directions[j]+' —'
     b.textContent=j?text+' ›':'‹ '+text
     b.setAttribute('aria-label',directions[j]+(target?' · '+text:''))
     b.disabled=!target
     b.onclick=target?()=>{move(target.t);if(b.disabled)scrub.focus({preventScroll:true})}:null
   })
   const bars=series.map(({value:n},i)=>{
     const h=n===null?31:2+n*29/40
     return `<rect x="${10*i+1}" y="${38-h}" width="8" height="${h}" fill="${n===null?'url(#edgeHatch)':'var(--trace)'}"/>`
   }).join('')
   const dots=edges.filter(e=>!e.missing).map(e=>`<circle cx="${10*e.t+5}" cy="4" r="3" fill="var(--trace)"/>`).join('')
   strip.querySelector('svg').innerHTML=`<defs><pattern id="edgeHatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--gap)" stroke-width="2"/></pattern></defs>${bars}${dots}<rect x="${10*t+1}" y="1" width="8" height="38" stroke="var(--ink)" stroke-width="2" fill="none"/>`
 }
 const curve=el('curve')
 // Scrub against the SVG coordinate system, including any letterboxing.
 function atPoint(e){
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(curve.getScreenCTM().inverse())
   const index=Math.min(47,Math.max(0,Math.round((p.x-27)/6.4)))
   if(index!==+slider.value)move(index)
 }
 let pointer=null
 curve.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return
   pointer=e.pointerId
   curve.setPointerCapture(pointer)
   if(timer)el('play').onclick()
   atPoint(e)
 }
 curve.onpointermove=e=>{if(pointer===e.pointerId)atPoint(e)}
 curve.onlostpointercapture=()=>{pointer=null}
 const context=document.createElement('div')
 context.id='countWindow';context.translate=false
 el('transport').after(context)
 const probe=document.createElement('details')
 probe.id='signalProbe';probe.translate=false
 probe.innerHTML='<summary></summary><div></div><output></output>'
 const jumps=document.createElement('nav')
 jumps.setAttribute('aria-label',tr('신호를 뺐을 때 모의 인원이 가장 많은 사례','Most simulated occupants affected by omission','信号を除外したときに模擬人数が最多の例'))
 probe.append(jumps)
 for(const type of ['zero','unknown']){
   const b=document.createElement('button')
   b.type='button';b.dataset.case=type
   jumps.append(b)
 }
 context.after(probe)
 const channels={gate:tr('출입','Gate','入退室'),camera:tr('영상','Camera','カメラ'),ppm:'CO₂',motion:tr('움직임','Motion','動き')}
 const absent=tr('누락','Missing','欠測')
 let omitted=null,origin
 for(const key of Object.keys(channels)){
   const button=document.createElement('button')
   button.type='button';button.dataset.signal=key
   button.onclick=()=>{
     if(timer)el('play').onclick()
     omitted=omitted===key?null:key
     window.renderTimeline()
   }
   probe.querySelector('div').append(button)
 }
 function showProbe(series,t){
   const r=series[t]
   if(origin!==r){origin=r;omitted=null}
   const missing=Object.keys(channels).filter(k=>r[k]===null).map(k=>channels[k])
   const conflict={
     '인원수 충돌':tr('출입 ↔ 영상','Gate vs camera','入退室とカメラ'),
     'CO₂ 불일치':tr('인원 ↔ CO₂','Count vs CO₂','人数とCO₂'),
     '움직임과 0명 충돌':tr('0명 ↔ 움직임','Zero vs motion','0人と動き')
   }[r.reason]
   const check=conflict?tr('충돌','Conflict','矛盾')+' · '+conflict:
     r.value===0&&r.truth>0?tr('0명으로 잘못 판단했어요','False zero · check counters','0人の誤判定 · 計数器を確認'):
     r.value===0?tr('모의 기록도 0명','Simulated vacancy confirmed','模擬空室と一致'):
     r.value===null?say(r.reason):tr('신호 비교','Compare signals','信号を比較')
   probe.firstChild.textContent=check+(missing.length?' · '+absent+' '+missing.join(', '):'')+' · '+tr('제외 실험','Test omission','除外テスト')
   for(const b of probe.querySelectorAll('[data-signal]')){
     const k=b.dataset.signal,v=r[k]
     b.disabled=v===null
     b.setAttribute('aria-pressed',String(k===omitted))
     const reading=v===null?absent:k==='motion'?v?tr('감지','Yes','検知'):tr('없음','No','なし'):v
     b.textContent=channels[k]+'\n'+reading
   }
   const out=probe.querySelector('output')
   const cases=probeCases(series,+el('ttl').value,el('hold').checked)
   for(const b of jumps.children){
     const hit=cases[b.dataset.case]
     b.disabled=!hit
     b.textContent=(b.dataset.case==='zero'?tr('0명으로 오판','False zero','0人と誤判定'):tr('판단 보류','Now unknown','判定保留'))+' · '+(hit?report.time(hit.t):tr('사례 없음','No case','該当なし'))
     b.onclick=hit?()=>{
       if(timer)el('play').onclick()
       move(hit.t)
       omitted=hit.key
       window.renderTimeline()
     }:null
   }
   if(!omitted){
     out.textContent=tr('신호 하나를 빼 보세요. 아래 버튼으로 이 층에서 가장 많은 사람이 영향을 받는 시각을 찾을 수 있어요.','Omit one signal or jump to the case with the most simulated occupants.','信号を1つ除外するか、模擬人数が最も多い例に移動できます。')
     return
   }
   const [n,reason]=probeSignal(series,t,omitted,+el('ttl').value,el('hold').checked)
   const label=v=>v===null?unknown:v+tr('명','','人')
   out.textContent=report.time(t)+' · '+truth+' '+label(r.truth)+' · '+channels[omitted]+tr(' 제외',' omitted','を除外')+' · '+label(r.value)+' → '+label(n)+' · '+
     (n===0&&r.truth>0?tr('0명 오판','False zero','0人の誤判定'):say(reason))+
     tr(' · 같은 신호를 누르면 복원돼요',' · Tap again to restore',' · もう一度押して復元')
 }
 const samples=[-1,0,1].map(step=>{
   const b=document.createElement(step?'button':'div')
   b.innerHTML='<span></span><b></b><small></small>'
   if(step)b.onclick=()=>move(+slider.value+step)
   context.append(b)
   return b
 })
 function compareCounts(series,t){
   samples.forEach((b,i)=>{
     const k=t+i-1,point=series[k]
     if(i!==1)b.disabled=!point
     const [at,value,expected]=b.children
     at.textContent=point?(i===0?'‹ ':'')+report.time(k)+(i===2?' ›':''):'—'
     value.textContent=point?(point.value===null?unknown:estimate+' '+point.value):''
     expected.textContent=point?tr('모의 인원','Simulated','模擬人数')+' '+point.truth:''
     b.dataset.status=!point?'none':point.value===null?'gap':report.missed(point)?'miss':'known'
   })
 }

 // A list below the fold changes the moment. Point at the bar that shows it.
 const bar=el('toChart').closest('.controls')
 el('toChart').textContent=tr('차트 ↑','Chart ↑','グラフ ↑')
 let flash
 window.showMoment=()=>{
   bar.classList.add('changed')
   clearTimeout(flash)
   flash=setTimeout(()=>bar.classList.remove('changed'),900)
 }
 el('roleLink').textContent=tr('관리실·현장·방문객에게는 이 순간이 어떻게 보일까요? →','See this moment as the control desk, staff on site or a visitor →','管理室・現場・来訪者にはこの時点がどう見える？ →')
 const {x,y}=report
 window.renderTimeline=()=>{
   const t=+el('tick').value,series=data.map(row=>row[floor]),r=series[t]
   showProbe(series,t)
   const query=new URLSearchParams(location.search)
   el('roleLink').href='campus/index.html'+moment.write({t,floor,mode:el('mode').value,ttl:+el('ttl').value,hold:el('hold').checked},query.has('lang')?{lang:query.get('lang')}:{})
   const time=report.time(t)
   el('moment').textContent=time
   const state=r.value===null?'unknown':report.missed(r)?'wrong':'known'
   const people=n=>n+tr('명','','人')
   for(const id of ['reading','followRead']){
     el(id).textContent=(floor+1)+'F · '+(r.value===null?unknown:people(r.value)+tr(' 추정',' estimated',' 推定'))
     el(id).dataset.state=state
   }
   el('actual').textContent=truth+' '+people(r.truth)
   el('stWhy').textContent=state==='unknown'?say(r.reason)+tr('. 빈 층으로 처리하지 않고 확인이 필요한 시간으로 남깁니다.','. The floor is not treated as empty. It stays on the list to check.','。無人とは扱わず、確認が必要な時間として残します。'):
     state==='wrong'?tr(`실제로는 ${r.truth}명이 있습니다. 이 값만 믿고 불을 끄면 안 되는 순간입니다.`,`${r.truth} people are there. Turning the lights off on this reading would be wrong.`,`実際には${r.truth}人がいます。この値だけで消灯してはいけない場面です。`):
     r.value===0?tr('이 순간은 실제로도 비어 있습니다. 센서 값만으로는 빈 층인지 확정할 수 없습니다.','The floor is empty here, but the sensors alone cannot prove it.','この時点は実際に無人ですが、センサーだけでは確定できません。'):
     say(r.reason)+tr(' 기준으로 추정했습니다.',' gave this estimate.','を基に推定しました。')
   el('earlier').disabled=t===0
   el('later').disabled=t===47
   el('stRun').textContent=timer?tr('정지','Stop','停止'):tr('재생','Play','再生')
   slider.setAttribute('aria-valuetext',time)
   el('tick').setAttribute('aria-valuetext',time)
   curve.setAttribute('aria-label',[time,el('reading').textContent,el('actual').textContent].join(', '))
   const lossMarks=showLoss(series,t)
   compareCounts(series,t)
   showBoundaries(series,t)
   const active=showRuns(t)
   showMap(t)
   const focus=active?`<rect x="${x(active.start)-3.2}" y="4" width="${6.4*(active.end-active.start)}" height="77" stroke="var(--gap)" stroke-width="1.5" fill="none"/>`:''
   const grid=[0,20,40].map(n=>`<path d="M23 ${y(n)}H332" stroke="currentColor" opacity=".2"/><text x="1" y="${y(n)+4}">${n}</text>`).join('')
   const labels=[0,16,32,47].map(i=>`<text x="${i===47?332:x(i)}" y="100" text-anchor="${i===47?'end':'middle'}">${report.time(i)}</text>`).join('')
   curve.innerHTML=`<defs><pattern id="missingBand" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--gap)" stroke-width="2"/></pattern></defs>${grid}${labels}${report.curve(series,t)}${focus}${lossMarks}`
   el('timeline').style.setProperty('--cursor',(x(t)/336*100)+'%')
 }
 // An address can carry the floor, time and rule from the role views.
 const opening=moment.read(location.search)
 floor=opening.floor
 el('tick').value=opening.t
 el('mode').value=opening.mode
 el('ttl').value=opening.ttl
 el('hold').checked=opening.hold
 refresh()
})()
