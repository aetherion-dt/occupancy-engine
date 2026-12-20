;(()=>{
 const root=document.getElementById('story'),kind=root.dataset.topic,air=kind==='air',people=kind==='people'
 const get=id=>document.getElementById(id)
 const spec=['재실','사람이 없는 층과 신호가 끊긴 층을 구별해 보세요.','만하임대 도서관 · 좌석 점유율','https://www.bib.uni-mannheim.de/en/locations/available-seats/','도서관이 게시한 좌석 점유율입니다. 실제 인원과 다를 수 있으며 원본 관측 시각은 미제공입니다.']
 root.innerHTML=`<div id="stSensor" class="st-strip"></div><div class="st-main"><div><canvas id="stCanvas" width="1040" height="612" role="img" aria-label="${spec[0]} 모의 시각화"></canvas><div id="stControls" class="st-line"></div></div>
 <div class="st-guide"><div class="st-label">${spec[0]}　/　가상 체험</div><div class="st-title">${spec[1]}</div>
 <div id="stRead" class="st-kpi"></div><div id="stWhy" class="st-note"></div><div class="st-line" id="stActions"></div></div></div>
 <div class="st-nav"><b id="stStep"></b><span id="stHint" role="status"></span><button id="stBack">이전</button><button id="stNext" class="live">시작</button><button id="stAuto">자동 시연</button></div>
 <details id="stData"><summary><span>${spec[2]}</span><span id="stState">외부 자료</span></summary>
 <div class="st-fine" id="stStamp"></div><div id="stPlot"></div><div class="st-fine">${spec[4]}</div>
 <div class="st-line"><a target="_blank" rel="noopener" href="${spec[3]}">원본 출처 ↗</a><button id="stRefresh">다시 확인</button></div></details>`
 const canvas=get('stCanvas'),c=canvas.getContext('2d')
 c.scale(2,2)
 const ink='#143647',teal='#00796e',rust='#ad5425',gray='#637880',pale='#e9f2f2',blue='#286aa0'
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
 const set=(id,val)=>get(id).textContent=val
 function repaint(){
  rect(0,0,520,306,'#eef5f5',0);scene.paint(frame)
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
 document.addEventListener('visibilitychange',start);reduce.addEventListener('change',start)
 function halt(){clearInterval(interval);interval=null;set('stAuto','자동 시연')}
 function take(i){
  step=i
  scene.steps[i][1]()
  update();set('stHint',scene.steps[i][0]);set('stStep',(i+1)+' / '+scene.steps.length)
  set('stNext',i===scene.steps.length-1?'처음부터':'다음')
  get('stBack').disabled=!i
 }
 function advanceTour(){take((step+1)%scene.steps.length)}
 get('stBack').disabled=true;set('stStep','가이드')
 set('stHint','시작을 누르거나 위 화면을 직접 조작하세요. 예시 조건만 바뀝니다.')
 get('stNext').onclick=()=>{halt();advanceTour()}
 get('stBack').onclick=()=>{halt();take(Math.max(0,step-1))}
 get('stAuto').onclick=()=>{
  if(interval)return halt()
  take(0);set('stAuto','시연 정지')
  interval=setInterval(()=>{
   if(document.hidden||!visible)return halt()
   advanceTour();if(step===scene.steps.length-1)halt()
  },3300)
 }
 function manual(e){
  if(e.target.closest('#stAuto,#stBack,#stNext,#stData'))return
  halt()
  if(step!==-1){step=-1;set('stStep','직접 체험');set('stHint','조건이 바뀌었습니다. 현재 결과를 확인하거나 안내를 다시 시작하세요.');get('stBack').disabled=true;set('stNext','다시 시작')}
 }
 for(const ev of ['input','click','change'])document.addEventListener(ev,manual,true)
 window.refreshStory=update
 update()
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
  const v=currentRows[floor],prior=data[t-1]?.[floor].value,delta=v-prior
  const diff=prior==null||v==null?'직전과 비교 보류':delta===0?'직전과 동일':'15분 전보다 '+Math.abs(delta)+'명 '+(delta>0?'증가':'감소')
  set('stRead',report.time(t)+' · '+(floor+1)+'층 · '+(v===null?'미상':v+'명 추정'))
  set('stWhy',diff+'. '+(v===null?'신호가 불완전합니다. 빈 층으로 처리하지 않습니다.':v===0?'0명 추정만으로 공실을 확정할 수 없습니다.':'짙은 칸일수록 추정 인원이 많습니다.')+' 층별 시간표를 누르면 해당 시각으로 이동합니다.')
 }
 function paint(f){
  text('층별 추정',15,27,18);text('08시',131,27,16,gray);text('12시',242,27,16,gray);text('16시',355,27,16,gray);text('20시',470,27,16,gray,500,'right')
  for(let i=0;i<5;i++){
   const y=42+(4-i)*44,n=currentRows[i]
   if(floor===i)rect(6,y-3,508,43,'#cde5e3',8)
   text((i+1)+'F',17,y+25,20)
   text(n===null?'미상':n+'명',115,y+25,19,n===null?rust:teal,700,'right')
   for(let j=0;j<48;j++){
    const x=131+j*7.02,v=data[j][i].value
    rect(x,y+3,6.4,30,v===null?'#f1d0b1':v===0?'#fff':'hsl(174 47% '+(84-52*v/40)+'%)',1)
    if(v===null)for(let k=0;k<3;k++)line(x,y+12+9*k,x+6,y+5+9*k,rust,1.3)
   }
   const start=previous[i]??n
   const ratio=reduce.matches?1:Math.min(1,(f-movedAt)*3)
   const amount=n===null?0:start+(n-start)*ratio
   rect(482,y+3,19,30,'#fff');rect(482,y+33-30*amount/40,19,30*amount/40,teal)
  }
  line(134+t*7.02,36,134+t*7.02,263,ink,2)
  dot(134+t*7.02,36,4,ink)
  text('사선  미상',16,291,16,rust);text('흰색  0명 추정',149,291,16,gray);text('청록  재실 추정',323,291,16,teal)
 }
 return {motion:true,paint,update:values,steps:[
 ['출근 시간대를 확인하세요. 한 칸은 15분이며 세로선은 선택한 시각입니다.',()=>move(2,4)],
 ['선택 층에서 가장 많은 인원이 추정된 첫 시각입니다. 다른 층의 같은 시각과 비교하세요.',()=>move(floor,Math.max(0,peak(floor)))],
 ['사선은 센서 정보가 부족한 구간입니다. 공실 판단을 보류합니다.',()=>{if(get('stLost').disabled){el('mode').value='stress';refresh()}findLost()}],
 ['직전 시각으로 돌아가 추정치가 언제 마지막으로 확인됐는지 살펴보세요.',()=>move(floor,t-1)]
 ]}
}

})()
