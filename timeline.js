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
   if(timer)el('play').onclick()
   floor=g.f
   el('tick').value=g.start
   draw()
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
