;(()=>{
 const root=document.documentElement
 const lang=['ko','en','ja'].indexOf(new URLSearchParams(location.search).get('lang')||root.lang)
 const tr=(ko,en,ja)=>[ko,en,ja][lang]??ko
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
 const estimate=tr('추정','Estimate','推定'),truth=tr('합성 정답','Simulated count','合成人数'),unknown=tr('미상','Unknown','不明')
 panel.innerHTML=`
 <div class="now"><time id="moment"></time><b id="reading"></b><span id="actual"></span></div>
 <div class="trace"><svg id="curve" viewBox="0 0 336 105" role="img"></svg></div>
 <div class="keys"><span>● ${estimate}</span><span>▮ ${truth}</span><span>▧ ${unknown}</span></div>
 <div id="transport"><button id="earlier" aria-label="${tr('15분 전','Back 15 minutes','15分前')}">−15</button><button id="later" aria-label="${tr('15분 후','Forward 15 minutes','15分後')}">+15</button></div>`
 for(const node of panel.querySelectorAll('.now,.trace,.keys,button'))node.translate=false
 const guide=document.querySelector('.st-guide')
 guide.prepend(panel)
 panel.querySelector('#transport').prepend(el('stRun'))
 panel.querySelector('.keys').before(el('stControls'))
 guide.insertBefore(el('stRanks'),panel.nextSibling)
 guide.insertBefore(el('stActions'),el('stRanks').nextSibling)
 const review=document.createElement('div')
 review.id='runReview'
 review.translate=false
 review.lang=['ko','en','ja'][lang]||'ko'
 const heading=tr('합성 · 연속 미상','Simulation · Unknown runs','合成 · 連続不明')
 const order=tr('긴 순','Longest first','長い順')
 review.innerHTML=`<label for="runChoice">${heading} <span>${order}</span></label>
 <select id="runChoice"></select><div id="runEdges" role="status"></div>
 <div>${tr('종료 시각 제외 · 0명은 추정값, —는 기록 밖','End excluded · 0 is an estimate · — outside record','終了時刻を除く · 0人は推定値、—は記録外')}</div>`
 el('stActions').before(review)
 const choice=el('runChoice'),edges=el('runEdges')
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
 }
 const matrix=document.createElement('details')
 matrix.id='overlap'
 matrix.translate=false
 matrix.lang=review.lang
 const title=tr('두 층 이상 미상','Unknown on 2+ floors','2フロア以上が不明')
 const prompt=tr('동시 미상 시각 선택','Choose an overlap','同時不明の時刻を選択')
 matrix.innerHTML=`<summary></summary>
 <select aria-label="${prompt}"></select>
 <div class="mapKey">${tr('합성 · 15분 간격','Simulation · 15 min','合成 · 15分間隔')}
 <span>▧ ${unknown}</span><span>■ ${estimate} &gt; 0</span><span>□ 0</span></div>
 <div class="mapRows"></div>
 <div class="mapAxis"><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span></div>
 <div class="slotRead"></div><div class="slotFloors"></div>`
 el('stActions').after(matrix)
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
     matrix.querySelector('summary').textContent=title+' · '+overlaps.length+tr('시점',' slots','時点')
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
 const curve=el('curve')
 curve.onclick=e=>{
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(curve.getScreenCTM().inverse())
   move(Math.round((p.x-27)/6.4))
 }
 const x=i=>27+6.4*i,y=n=>79-1.8*n
 window.renderTimeline=()=>{
   const t=+el('tick').value,series=data.map(row=>row[floor]),r=series[t]
   const time=report.time(t)
   el('moment').textContent=time
   el('reading').textContent=(floor+1)+'F · '+(r.value===null?unknown:estimate+' '+r.value)
   el('actual').textContent=truth+' '+r.truth
   el('earlier').disabled=t===0
   el('later').disabled=t===47
   el('stRun').textContent=timer?tr('정지','Stop','停止'):tr('재생','Play','再生')
   slider.setAttribute('aria-valuetext',time)
   curve.setAttribute('aria-label',[time,el('reading').textContent,el('actual').textContent].join(', '))
   const active=showRuns(t)
   showMap(t)
   const focus=active?`<rect x="${x(active.start)-3.2}" y="4" width="${6.4*(active.end-active.start)}" height="77" stroke="var(--gap)" stroke-width="1.5" fill="none"/>`:''
   const grid=[0,20,40].map(n=>`<path d="M23 ${y(n)}H332" stroke="currentColor" opacity=".2"/><text x="1" y="${y(n)+4}">${n}</text>`).join('')
   const labels=[0,16,32,47].map(i=>`<text x="${i===47?332:x(i)}" y="100" text-anchor="${i===47?'end':'middle'}">${report.time(i)}</text>`).join('')
   let path='',markers=''
   const bars=series.map(({truth,value},i)=>{
     if(value!==null){
       path+=(series[i-1]?.value==null?'M':'L')+x(i)+' '+y(value)
       markers+=`<circle cx="${x(i)}" cy="${y(value)}" r="${i===t?4:1.6}" fill="var(--trace)"/>`
     }
     return (value===null?`<rect x="${x(i)-3.2}" y="5" width="6.4" height="75" fill="url(#missingBand)"/>`:'')+
      `<rect x="${x(i)-2}" y="${y(truth)}" width="4" height="${truth*1.8}" fill="var(--reference)"/>`
   }).join('')
   curve.innerHTML=`<defs><pattern id="missingBand" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--gap)" stroke-width="2"/></pattern></defs>${grid}${labels}${bars}<path d="${path}" stroke="var(--trace)" stroke-width="2" fill="none"/>${markers}${focus}`
   el('timeline').style.setProperty('--cursor',(x(t)/336*100)+'%')
 }
 renderTimeline()
})()
