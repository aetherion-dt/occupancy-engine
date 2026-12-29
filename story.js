;(()=>{
 const root=document.getElementById('story'),kind=root.dataset.topic,air=kind==='air',people=kind==='people'
 const get=id=>document.getElementById(id)
 const spec=['재실','사람이 없는 층과 신호가 끊긴 층을 구별해 보세요.','만하임대 도서관 · 좌석 점유율','https://www.bib.uni-mannheim.de/en/locations/available-seats/','도서관이 게시한 좌석 점유율입니다. 실제 인원과 다를 수 있으며 원본 관측 시각은 미제공입니다.']
 root.innerHTML=` <div class="st-nav"><b id="stStep"></b><span id="stHint" role="status"></span><button id="stBack">이전</button><button id="stNext" class="live">0명 오판 확인</button><button id="stAuto">자동 시연</button></div>
<div id="stSensor" class="st-strip"></div><div class="st-main"><div><canvas id="stCanvas" width="1040" height="612" role="img" aria-label="${spec[0]} 모의 시각화"></canvas><div id="stControls" class="st-line"></div></div>
 <div class="st-guide"><div id="stWhy" class="st-note"></div><div class="st-line" id="stActions"></div></div></div>
 <details id="stData"><summary><span>${spec[2]}</span><span id="stState">외부 자료</span></summary>
 <div class="st-fine" id="stStamp"></div><div id="stPlot"></div><div class="st-fine">${spec[4]}</div>
 <div class="st-line"><a target="_blank" rel="noopener" href="${spec[3]}">원본 출처 ↗</a><button id="stRefresh">다시 확인</button></div></details>`
 const canvas=get('stCanvas'),c=canvas.getContext('2d')
 c.scale(2,2)
 const light={ink:'#143647',teal:'#00796e',rust:'#ad5425',gray:'#637880',back:'#eef5f5',row:'#cde5e3',gap:'#f1d0b1',track:'#fff',sky:['#f4f8fa','#dbe8ed'],shade:'#25455e33',body:'#00796e',head:'#143647'}
 const dark={ink:'#e4eff3',teal:'#6fdcc9',rust:'#f3a56c',gray:'#a9bcc7',back:'#10242f',row:'#20414c',gap:'#5b3c27',track:'#2b4553',sky:['#16303d','#0f222d'],shade:'#0007',body:'#1f9c8c',head:'#e4eff3'}
 let {ink,teal,rust,gray}=light,tones=light
 function rect(x,y,w,h,fill,r=4){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function dot(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=fill;c.fill()}
 function text(s,x,y,size=18,color=ink,bold=600,align='left'){
  c.font=bold+' '+size+'px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)
 }
 function line(x,y,u,v,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 let frame=0,step=-1,interval,anim=0,visible=false,last=0
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let initial=null
 const scene=create()
 let spatial=false
 const tabs=document.createElement('div')
 tabs.className='st-line';tabs.style.cssText='margin:0 0 7px;gap:5px'
 tabs.innerHTML='<button id="flatView" aria-pressed="true">2D 분석</button><button id="spaceView" aria-pressed="false">3D 공간</button><small id="spaceInfo"></small>'
 canvas.before(tabs)
 const flatClick=canvas.onclick
 let showingBim=false
 const controls=document.createElement('div')
 controls.id='orbitControls'
 const camera=window.attachOrbit(canvas,{
  lang:new URLSearchParams(location.search).get('lang')||document.documentElement.lang,
  container:controls,
  onChange(){if(spatial)repaint()},
  onPick(x,y){if(showingBim)bim.pickAt(x,y)},
  onReset(){if(showingBim)bim.home()}
 })
 function view(){
  const v=camera.read(),b=canvas.getBoundingClientRect()
  return {...v,dx:v.dx*520/(b.width||520),dy:v.dy*306/(b.height||306)}
 }
 const bim=window.taltechView?.(canvas,tabs,()=>repaint(),view,()=>camera.reset())
 canvas.after(controls)
 new ResizeObserver(()=>{if(spatial)repaint()}).observe(canvas)
 const btn=document.createElement('button')
 btn.id='bimView';btn.textContent='BIM 3D';btn.hidden=!bim;tabs.prepend(btn)
 btn.onclick=()=>switchView(true,true)
 get('spaceView').textContent='모의 3D'
 function switchView(on,useBim=false){
  showingBim=useBim
  btn.setAttribute('aria-pressed',useBim)
  if(bim){bim.panel.hidden=!useBim;bim.setVisible(useBim)}
  spatial=on
  canvas.onclick=on?null:flatClick
  camera.enable(on)
  controls.hidden=!on
  canvas.style.cursor=on?'grab':'pointer'
  get('flatView').setAttribute('aria-pressed',!on);get('spaceView').setAttribute('aria-pressed',on&&!useBim)
  get('spaceInfo').textContent=''
  canvas.setAttribute('aria-label',spec[0]+(on?' 3D 모의 공간':' 2D 분석'))
  repaint()
 }
 get('flatView').onclick=()=>switchView(false)
 get('spaceView').onclick=()=>switchView(true)
 function renderSpace(state,f){
  const v=view(),yaw=.52-v.azimuth,cos=Math.cos(yaw),sin=Math.sin(yaw)
  const scale=(air?35:29)*v.scale
  const tilt=Math.sin(Math.max(.05,Math.min(1.45,Math.asin(air?.48:.18)+v.elevation)))
  const zoom=v.scale,sceneFaces=[]
  function project(x,y,z){
   const d=x*sin+z*cos
   return [260+v.dx+(x*cos-z*sin)*scale,151+v.dy+(d*tilt-y*Math.sqrt(1-tilt*tilt))*scale,d*Math.sqrt(1-tilt*tilt)+y*tilt]
  }
  function box(x,y,z,w,h,l,fill){
   const pts=Array.from({length:8},(_,i)=>project(x+(i&1?w:-w)/2,y+(i&2?h:-h)/2,z+(i&4?l:-l)/2))
   for(const [ids,shade] of [[[2,3,7,6],0],[sin>0?[1,3,7,5]:[0,2,6,4],.18],[cos>0?[4,5,7,6]:[0,1,3,2],.08]]){
    const a=ids.map(i=>pts[i]);sceneFaces.push([a.reduce((s,p)=>s+p[2],0)/4,()=>{
     c.beginPath();a.forEach(([u,v])=>c.lineTo(u,v));c.closePath();c.fillStyle=fill;c.fill()
     c.fillStyle='rgba(18,44,66,'+shade+')';c.fill()
    }])
   }
  }
  function dot(x,y,z,r,col){
   const [u,v,d]=project(x,y,z)
   sceneFaces.push([d,()=>{c.fillStyle=col;c.beginPath();c.arc(u,v,r*zoom,0,Math.PI*2);c.fill()}])
  }
  const grad=c.createLinearGradient(0,0,0,306);tones.sky.forEach((s,i)=>grad.addColorStop(i,s));c.fillStyle=grad;c.fillRect(0,0,520,306)
  c.save();c.translate(260+v.dx,151+v.dy+(air?59:98)*zoom);c.scale(zoom,.27*zoom);c.filter='blur(12px)';c.fillStyle=tones.shade;c.beginPath();c.arc(0,0,air?150:122,0,Math.PI*2);c.fill();c.restore()
  if(air){
   const {active,source,pm,ventOn,t}=state
   box(0,-1.57,0,9,.3,5.8,'#d0dee4')
   for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++)box(i,-1.39,j,.985,.04,.985,'#f7fafb')
   for(let i=-4;i<=4;i+=2){
    box(i,.1,-2.66,.11,3,.13,'#7b98a7')
    box(i,-1.22,-2.66,1.95,.44,.18,'#c1d6dd')
   }
   box(0,1.55,-2.66,8.2,.12,.18,'#7796a5')
   for(const x of [-3.4,3.4]){
    box(x,-.86,-1.3,1.24,1,2.1,'#91adb6');box(x,-.3,-1.3,1.35,.12,2.25,'#fff')
    box(x,1.62,-1.3,1.3,.18,.7,ventOn?'#3eb3b2':'#8c9aa7')
   }
   box(0,-.9,.4,3.2,1,1.4,'#607d8d');box(0,-.36,.4,3.45,.12,1.58,'#e5eef0')
   for(const x of [-.85,.85])box(x,-.23,.4,.83,.12,.7,source?'#e78239':'#465969')
   box(0,1.25,.4,3.45,.22,1.65,active?'#008e86':'#869baa')
   box(0,1.51,.4,2.82,.31,1.2,'#bccdd4');box(0,1.97,.4,.83,.68,.8,'#f8fafb')
   for(let i=0;i<Math.min(140,pm*1.6);i++){
    const a=i*2.4+f*.18,v=(i*.618+f*.21)%1
    dot(Math.cos(a)*3.8*Math.sin(i*2),v*2.3-1,Math.sin(a)*2.37,1.6,'#c97132aa')
   }
   if(source)for(let i=0;i<64;i++){
    const v=(i*.373+f*.52)%1
    dot((i%2?1:-1)*.83+Math.sin(i)*(active?.2:1.6)*v,-.1+v*1.24,.4+Math.cos(i)*v*(active?.2:1.6),2.1,'#ed862e')
   }
   if(ventOn)for(let i=0;i<28;i++)dot(i%2?-3.4:3.4,1.44-((f*.42+i*.31)%1)*1.62,-1.3+Math.sin(i)*.29,1.9,teal)
   text(t+'분   PM₂.₅ '+pm.toFixed(1)+' µg/m³',14,23,16,ink)
   text('후드 '+(active?'ON':'OFF')+'   환기 '+(ventOn?'ON':'OFF'),503,23,15,teal,600,'right')
   text('주황 · 입자 농도 표현    청록 · 환기    실제 기류 해석 아님',260,297,14,gray,500,'center')
  }else{
   state.rows.forEach(({value:v},i)=>{
    const y=(i-2)*1.53-.45
    box(0,y,0,7,.19,3.5,i===floor?'#65c5bc':'#fbfdffb0')
    for(const x of [-3.3,3.3])for(const z of [-1.55,1.55])box(x,y+.77,z,.08,1.42,.08,'#9bb0ba')
    for(let k=0;k<Math.min(v??0,40);k++){
     const x=(k%10-4.5)*.59,z=(Math.floor(k/10)-1.5)*.7
     box(x,y+.34,z,.21,.46,.2,tones.body);dot(x,y+.7,z,3.4,tones.head)
    }
    text((i+1)+'F',14,170-y*27.56,16,i===floor?teal:ink)
    text(v===null?'미상':v+'명',505,170-y*27.56,16,v===null?rust:ink,600,'right')
   })
   text(report.time(state.t)+'   '+(floor+1)+'층 선택',14,24,16,ink)
   text('표식 1개 = 추정 1명   ·   미상은 빈 층이 아닙니다',260,295,15,gray,500,'center')
  }
  sceneFaces.sort((a,b)=>a[0]-b[0]).forEach(a=>a[1]())
 }

 const set=(id,val)=>get(id).textContent=val
 function repaint(){
  tones=document.documentElement.dataset.theme==='dark'?dark:light;({ink,teal,rust,gray}=tones)
  rect(0,0,520,306,tones.back,0);scene.paint(frame)
 }
 function update(){
  root.hidden=scene.hidden?.()||false
  if(root.hidden){halt();return}
  scene.update();repaint()
 }
 function animate(now){
  anim=0
  if(!visible||document.hidden||reduce.matches||!scene.motion)return
  if(now-last>=65){frame+=Math.min(100,now-last)/1000;last=now;repaint()}
  anim=requestAnimationFrame(animate)
 }
 const start=()=>{if(!anim)anim=requestAnimationFrame(animate)}
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(canvas)
 // On a phone the drawing starts below the first screen, so the demo runs while any part of this block is in sight.
 let inSight=true
 new IntersectionObserver(([e])=>{inSight=e.isIntersecting}).observe(root)
 document.addEventListener('visibilitychange',start);reduce.addEventListener('change',start)
 function halt(){clearInterval(interval);interval=null;set('stAuto','자동 시연')}
 function take(i){
  step=i
  scene.steps[i][1]()
  update();set('stHint',scene.steps[i][0]);set('stStep',(i+1)+' / '+scene.steps.length)
  set('stNext',['판정 보류 적용','하루 결과 비교','처음부터'][i])
  get('stBack').disabled=!i
 }
 function advanceTour(){take((step+1)%scene.steps.length)}
 get('stBack').disabled=true;set('stStep','가이드')
 set('stHint','붉은 막대는 사람이 있는데 센서가 0명으로 읽은 시간입니다. 버튼을 눌러 11시 3층부터 확인하세요.')
 get('stNext').onclick=()=>{halt();advanceTour()}
 get('stBack').onclick=()=>{halt();take(Math.max(0,step-1))}
 get('stAuto').onclick=()=>{
  if(interval)return halt()
  take(0);set('stAuto','시연 정지')
  interval=setInterval(()=>{
   if(document.hidden||!inSight)return halt()
   advanceTour();if(step===scene.steps.length-1)halt()
  },3300)
 }
 function manual(e){
  if(e.target.closest('#bimPanel,#bimView,#flatView,#spaceView,#orbitControls,#stAuto,#stBack,#stNext,#stData'))return
  halt()
  if(step!==-1){step=-1;set('stStep','직접 체험');set('stHint','조건이 바뀌었습니다. 현재 결과를 확인하거나 안내를 다시 시작하세요.');get('stBack').disabled=true;set('stNext','다시 시작')}
 }
 for(const ev of ['input','click','change'])document.addEventListener(ev,manual,true)
 window.refreshStory=update
 new MutationObserver(repaint).observe(document.documentElement,{attributeFilter:['data-theme']})
 update()
 switchView(!!bim,!!bim)
 const dataPanel=get('stData')
 const link=get('stSensor')
 const local=location.origin==='http://127.0.0.1:18749'
 link.remove()
 const status=get('stState'),plot=get('stPlot'),fetchButton=get('stRefresh')
 status.textContent='원본 보기'
 fetchButton.hidden=true
 get('stStamp').textContent='도서관의 실제 점유율은 원본에서 확인하세요. 위 시각화에는 합성 데이터만 사용합니다.'
function create(){
 let t,previous=[],currentRows=[],movedAt=0
 get('stControls').innerHTML='<input id="stTick" type="range" min="0" max="47" aria-label="관측 시각 이동">'
 get('stActions').innerHTML='<button id="stRun">재생</button><button id="stPeak">최다 추정</button><button id="stLost">미상 찾기</button><div class="st-line" id="stRanks"></div>'
 const counts=i=>data.map(row=>row[i].value)
 const peak=i=>counts(i).indexOf(Math.max(...counts(i).filter(v=>v!==null)))
 const lost=i=>counts(i).indexOf(null)
 function move(i,j){
  if(timer)el('play').onclick()
  floor=i;el('tick').value=Math.max(0,j);draw()
 }
 for(let i=0;i<5;i++){
  const b=document.createElement('button');b.textContent=i+1+'층';b.onclick=()=>move(i,t);get('stRanks').append(b)
 }
 canvas.classList.add('st-select')
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*520/r.width,y=(e.clientY-r.top)*306/r.height
  if(y>=42&&y<262) move(4-Math.floor((y-42)/44),x>=131&&x<468?Math.floor((x-131)/7.02):t)
 }
 get('stTick').oninput=e=>move(floor,+e.target.value)
 get('stRun').onclick=()=>{el('play').onclick();update()}
 get('stPeak').onclick=()=>move(floor,peak(floor))
 function findLost(){
  const i=[floor,0,1,2,3,4].find(i=>lost(i)>=0)
  if(i!==undefined)move(i,lost(i))
 }
 get('stLost').onclick=findLost
 function values(){
  t=+el('tick').value
  previous=currentRows;currentRows=data[t].map(r=>r.value);movedAt=frame
  get('stTick').value=t;set('stRun',timer?'정지':'재생')
  get('stLost').disabled=data.every(a=>a.every(v=>v.value!==null))
  get('stPeak').disabled=peak(floor)<0
  Array.from(get('stRanks').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===floor)))
 }
 function paint(f){
  if(showingBim)return bim.render(c,{t,day:data,rows:data[t],activeFloor:floor,series:data.map(row=>row[floor].value),first:report.time(0),last:report.time(data.length-1),count:data[t][floor].value,label:report.time(t)+' · 가상 '+(floor+1)+'층'},f)
  if(spatial)return renderSpace({rows:data[t],t},f)
  text('층별 추정',15,27,18);text('08시',131,27,16,gray);text('12시',242,27,16,gray);text('16시',355,27,16,gray);text('20시',470,27,16,gray,500,'right')
  for(let i=0;i<5;i++){
   const y=42+(4-i)*44,n=currentRows[i]
   if(floor===i)rect(6,y-3,508,43,tones.row,8)
   text((i+1)+'F',17,y+25,20)
   text(n===null?'미상':n+'명',115,y+25,19,n===null?rust:teal,700,'right')
   for(let j=0;j<48;j++){
    const x=131+j*7.02,v=data[j][i].value
    rect(x,y+3,6.4,30,v===null?tones.gap:v===0?'#fff':'hsl(174 47% '+(84-52*v/40)+'%)',1)
    if(v===null)for(let k=0;k<3;k++)line(x,y+12+9*k,x+6,y+5+9*k,rust,1.3)
   }
   const start=previous[i]??n
   const ratio=reduce.matches?1:Math.min(1,(f-movedAt)*3)
   const amount=n===null?0:start+(n-start)*ratio
   rect(482,y+3,19,30,tones.track);rect(482,y+33-30*amount/40,19,30*amount/40,teal)
  }
  line(134+t*7.02,36,134+t*7.02,263,ink,2)
  dot(134+t*7.02,36,4,ink)
  text('사선  미상',16,291,16,rust);text('흰색  0명 추정',149,291,16,gray);text('청록  재실 추정',323,291,16,teal)
 }
 function example(hold){
  if(timer)el('play').onclick()
  el('mode').value='stress';el('ttl').value='0';el('hold').checked=hold
  floor=2;el('tick').value=12;refresh()
 }
 const baseline=metrics(simulate('stress',true,0,false)),guarded=metrics(simulate('stress',true,0,true))
 return {motion:true,paint,update:values,steps:[
 ['11시 3층 · 모의 인원 9명, 계수기는 0명입니다. 움직임 정보도 끊겼습니다. 이대로 소등하면 9명이 불편해집니다.',()=>example(false)],
 ['같은 시각 · 0명 대신 미상으로 표시합니다. 미상은 빈 공간이 아니라 추가 확인이 필요한 곳입니다.',()=>example(true)],
 [`5개 층 하루 비교 · 잘못된 0명 ${baseline.misses}건 → ${guarded.misses}건, 미상 ${baseline.unknown}건 → ${guarded.unknown}건. 다른 층도 눌러 보세요.`,()=>example(true)]
 ]}
}

})()
