;(()=>{
 const root=document.documentElement
 const lang=['ko','en','ja'].indexOf(root.lang)
 const tr=(ko,en,ja)=>[ko,en,ja][lang]||ko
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
   curve.innerHTML=`<defs><pattern id="missingBand" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--gap)" stroke-width="2"/></pattern></defs>${grid}${labels}${bars}<path d="${path}" stroke="var(--trace)" stroke-width="2" fill="none"/>${markers}`
   el('timeline').style.setProperty('--cursor',(x(t)/336*100)+'%')
 }
 renderTimeline()
})()
