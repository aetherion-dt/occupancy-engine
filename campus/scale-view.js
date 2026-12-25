'use strict'
;(()=>{
const el=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const role=query.get('role'),owner=role==='owner'
const lang=(query.get('lang')||document.documentElement.lang).slice(0,2)
const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
for(const node of document.querySelectorAll('[data-en]')){
 node.translate=false
 if(lang==='en'||lang==='ja')node.textContent=node.dataset[lang]
}
const clock=t=>String(8+Math.floor(t/4)).padStart(2,'0')+':'+String(t%4*15).padStart(2,'0')
const many=n=>n.toLocaleString('en-US')
const people=n=>tr(many(n)+'명',many(n)+(n===1?' person':' people'),many(n)+'人')
const place=f=>tr(`${f.building}동 ${f.floor}층`,`${f.building}, floor ${f.floor}`,`${f.building}棟 ${f.floor}階`)
const zoneName=label=>{const [kind,n]=label.split(' ');return kind==='업무'?tr(label,'Work '+n,'執務 '+n):tr(label,'Room '+n,'会議室 '+n)}
const sources={'출입':tr('출입','Door','入退室'),'CCTV':tr('카메라','Camera','カメラ'),'CO₂':'CO₂','움직임':tr('움직임','Motion','動き')}
const faults={'누락':tr('끊김','offline','途切れ'),'지연':tr('지연','late','遅延'),'중복 상충':tr('값 충돌','conflict','値の矛盾')}
const reasons={
 '직접 관측 없음':tr('계수기와 카메라 끊김','No counter or camera','計数器とカメラが途切れ'),
 '인원수 충돌':tr('두 인원이 크게 다름','Counts disagree','人数が大きく違う'),
 'CO₂ 불일치':tr('CO₂와 맞지 않음','Does not fit CO₂','CO₂と合わない'),
 '교차 확인 부족':tr('확인할 신호 부족','Nothing confirms it','裏付け不足'),
 '움직임과 0명 충돌':tr('움직임이 있는데 0명','Motion but zero','動きがあるのに0人'),
 '동일 시각 상충':tr('같은 시각 값이 다름','Two values at once','同時刻の値が違う')
}
function issue(text){
 if(reasons[text])return reasons[text]
 const [source,...rest]=text.split(' ')
 return sources[source]+' '+faults[rest.join(' ')]
}

// Entries, marks and the place reached stay in this tab, so a change of language or page does not lose them.
const DAY='occupancy-scale'
let saved=null
try{saved=sessionStorage.getItem(DAY)}catch{}
const kept=campus.unpack(saved),{entered,marks}=kept
const keep=()=>{try{sessionStorage.setItem(DAY,campus.pack({t,chosen,entered,marks}))}catch{}}
let t=query.has('at')?moment.read(location.search).t:kept.t??moment.start.t
let snapshot,rows=[],chosen=kept.chosen,limit=6,position=0,timer=null
const days=[]
const slotKey=f=>f.key+'/'+t
const entries=f=>{if(!entered.has(slotKey(f)))entered.set(slotKey(f),new Map());return entered.get(slotKey(f))}
const settled=f=>f.unknown>0&&campus.reconcile(f,entries(f)).left===0

// Three towers, one bar for each floor. The marked share of a bar has no count.
const pitch=6.2,ground=312,columns={A:[6,98],B:[122,98],C:[238,92]}
const rowY=floor=>ground-floor*pitch
function drawMap(){
 const picked=rows[position]
 const shown=new Set(rows.map(f=>f.key))
 el('towers').innerHTML=`<defs><pattern id="lost" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="var(--gap)"/><path d="M0 4L4 0" stroke="#ffffff80" stroke-width="1"/></pattern></defs>`+
  Object.entries(columns).map(([name,[x,w]])=>`<text class="tower" x="${x+w/2}" y="${rowY(campus.buildings[name])-6}" text-anchor="middle">${tr(name+'동','Building '+name,name+'棟')}</text>`).join('')+
  snapshot.floors.map(f=>{
   const [x,w]=columns[f.building],y=rowY(f.floor),bad=w*f.unknown/18,some=w*f.partial/18
   const done=settled(f)
   return `<g class="${shown.has(f.key)?'':'dim'}"><rect class="known" x="${x}" y="${y}" width="${w}" height="5"/>${some?`<rect class="some" x="${x+bad}" y="${y}" width="${some}" height="5"/>`:''}${bad?`<rect x="${x}" y="${y}" width="${bad}" height="5" fill="${done?'var(--seen)':'url(#lost)'}"/>`:''}</g>`
  }).join('')+
  (picked?(()=>{const [x,w]=columns[picked.building],y=rowY(picked.floor);return `<rect class="here" x="${x-2}" y="${y-2}" width="${w+4}" height="9" rx="2"/><text class="tag" x="${picked.building==='A'?x+w+4:x-4}" y="${y+6}" text-anchor="${picked.building==='A'?'start':'end'}">${picked.key}</text>`})():'')
 el('towers').setAttribute('aria-label',tr('건물별 층 지도. ','Floor map by building. ','棟別の階マップ。')+(picked?place(picked)+' · '+unknownText(picked.unknown):''))
}
const unknownText=n=>tr(`미상 ${n}곳`,`${n} unknown`,`不明${n}か所`)
function floorAt(event){
 const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(el('towers').getScreenCTM().inverse())
 const name=Object.keys(columns).find(k=>p.x>=columns[k][0]-10&&p.x<=columns[k][0]+columns[k][1]+10)
 const floor=Math.round((ground-p.y+pitch/2)/pitch)
 return name&&floor>=1&&floor<=campus.buildings[name]?name+floor:null
}
function scrub(event){
 const key=floorAt(event)
 if(key&&key!==rows[position]?.key&&rows.some(f=>f.key===key)){stop();chosen=key;render()}
}
el('towers').onpointerdown=e=>{el('towers').setPointerCapture(e.pointerId);scrub(e)}
el('towers').onpointermove=e=>{if(el('towers').hasPointerCapture(e.pointerId))scrub(e)}

function refresh(){
 snapshot=campus.aggregate(campus.generate(t),t)
 el('quality').textContent=`전체 1,800구역 · 지연 제외 ${snapshot.late}건 · 동일 중복 제거 ${snapshot.duplicates}건 · 형식 오류 ${snapshot.rejected}건`
 render()
}
function render(){
 keep()
 const q=el('search').value.trim().toUpperCase().replace(/[-\s]0?/,'')
 rows=snapshot.floors.filter(f=>(!el('building').value||f.building===el('building').value)&&(!q||f.key===q||String(f.floor)===q||f.building===q))
 position=Math.max(0,rows.findIndex(f=>f.key===chosen))
 const sum=k=>rows.reduce((n,f)=>n+f[k],0)
 const down=rows.filter(f=>campus.diagnose(f).scope==='floor')
 const total=sum('unknown'),left=rows.reduce((n,f)=>n+campus.reconcile(f,entries(f)).left,0)
 const where=el('building').value?tr(el('building').value+'동 ',`Building ${el('building').value} `,el('building').value+'棟 '):''
 el('lede').textContent=rows.length?tr(`${clock(t)} · ${where}${many(rows.length*18)}구역 중 ${sum('unknown')}곳은 인원을 알 수 없습니다. 추정 인원은 ${many(sum('known'))}~${people(sum('upper'))}입니다.`,
  `${clock(t)} · ${where}${sum('unknown')} of ${many(rows.length*18)} zones have no count. The estimate is ${many(sum('known'))} to ${people(sum('upper'))}.`,
  `${clock(t)} · ${where}${many(rows.length*18)}区画のうち${sum('unknown')}か所は人数が分かりません。推定人数は${many(sum('known'))}～${people(sum('upper'))}です。`)+
  (left<total?tr(` 현장 입력을 더하면 ${left}곳이 남습니다.`,` ${left} remain after on-site entries.`,` 現地入力を加えると残りは${left}か所です。`):
   down.length&&rows.length>1?tr(` ${down.map(f=>f.building+'동 '+f.floor+'층').join(', ')}은 층 전체가 끊겼습니다.`,` ${down.map(place).join('; ')}: the whole floor is offline.`,` ${down.map(place).join('、')}は階全体が途切れています。`):''):
  tr('일치하는 층이 없습니다. C48처럼 입력하거나 초기화하세요.','No matching floor. Type one like C48, or reset.','該当する階がありません。C48のように入力するか、リセットしてください。')
 el('field').hidden=el('blePanel').hidden=!rows.length
 el('timeNow').textContent=clock(t)
 el('seek').value=t
 el('seek').setAttribute('aria-valuetext',clock(t))
 el('toRoles').href='index.html'+moment.write({...moment.start,t},{...(role?{role}:{}),...(query.has('lang')?{lang:query.get('lang')}:{})})
 drawSeries()
 if(!rows.length)return
 drawMap()
 drawList()
 drawFloor(rows[position])
}
function drawList(){
 el('list').innerHTML=rows.slice(0,limit).map((f,i)=>`<button type="button" data-key="${f.key}" aria-pressed="${i===position}"><b>${place(f)}</b><span class="${settled(f)?'visited':f.unknown?'gap':''}">${settled(f)?tr('현장 입력 완료','Entered on site','現地入力済み'):unknownText(f.unknown)}</span><small>${marks.has(slotKey(f))?tr('✓ 점검함','✓ Checked','✓ 点検済み'):tr(`일부 누락 ${f.partial}`,`${f.partial} partial`,`一部欠測${f.partial}`)}</small></button>`).join('')
 for(const b of el('list').children)b.onclick=()=>choose(b.dataset.key)
 el('more').hidden=limit>=rows.length
 el('prev').disabled=position===0
 el('next').disabled=position===rows.length-1
 el('rank').textContent=tr(`확인 순위 ${position+1} / ${rows.length}`,`Priority ${position+1} of ${rows.length}`,`確認順位 ${position+1} / ${rows.length}`)
}
function drawFloor(f){
 const saved=entries(f),cause=campus.diagnose(f),blind=f.zones.filter(z=>z.value===null)
 const waiting=rows.find(x=>x!==f&&x.unknown&&!settled(x))
 const advice=cause.scope==='floor'?tr('18구역 모두 계수기와 카메라가 끊겼습니다. 층 통신 장비부터 확인하세요.','Counters and cameras are offline in all 18 zones. Check the floor network first.','18区画すべてで計数器とカメラが途切れています。先に階の通信機器を確認してください。'):
  cause.scope==='zones'?tr('원인: ','Causes: ','原因：')+cause.causes.map(c=>issue(c.reason)+' '+c.count).join(' · ')+tr('. 현장 인원을 넣으면 범위가 좁아집니다.','. Enter on-site counts to narrow the range.','。現地の人数を入れると幅が狭まります。'):
  f.partial?tr(`일부 신호가 끊긴 구역이 ${f.partial}곳 있지만 나머지 신호로 추정했습니다.`,`${f.partial} ${f.partial===1?'zone lost':'zones lost'} a signal, but the rest gave an estimate.`,`一部の信号が途切れた区画が${f.partial}か所ありますが、残りの信号で推定しました。`):
  tr('모든 구역의 신호가 들어옵니다. 좌석은 현장에서 확인하세요.','Every zone is reporting. Check seats on arrival.','すべての区画の信号が届いています。座席は現地で確認してください。')
 el('detail').innerHTML=`<div class="answer ${f.unknown?'unknown':''}"><b>${place(f)}</b><strong></strong></div>
 <p>${advice}</p><div class="range"><i></i><b></b></div><p class="tally" role="status"></p>
 ${owner?'':`<div class="acts">${
  !blind.length?`<button type="button" class="act" disabled>${tr('인원을 넣을 구역 없음','No zone needs a count','入力が必要な区画なし')}</button>`:
  !settled(f)?`<button type="button" class="act" data-fill>${tr('현장 인원 넣기 (합성)','Enter on-site counts (simulated)','現地の人数を入れる（合成）')}</button>`:
  waiting?`<button type="button" class="act" data-onward>${tr(`다음 미상 층 · ${place(waiting)} →`,`Next unknown floor · ${place(waiting)} →`,`次の不明な階 · ${place(waiting)} →`)}</button>`:
  `<button type="button" class="act" disabled>${tr('모든 층 입력 완료','Every floor is entered','すべての階を入力済み')}</button>`
 }<button type="button" data-clear>${tr('입력 지우기','Clear entries','入力を消す')}</button><button type="button" id="mark"></button></div>`}
 <div id="zones" class="${cause.scope==='floor'?'same':''}">${f.zones.map(z=>{
  const why=z.issues.length?z.value===null?issue(z.issues[z.issues.length-1]):z.issues.map(issue).join(' · '):''
  return `<label class="${z.value===null?'bad':why?'some':''}"><span>${zoneName(z.label)}</span>${z.value===null&&!owner?`<input inputmode="numeric" pattern="[0-9]*" maxlength="2" data-zone="${z.id}" data-max="${z.capacity}" placeholder="?" value="${saved.get(z.id)??''}" aria-label="${zoneName(z.label)} ${tr('현장 인원, 최대 '+z.capacity,'people on site, up to '+z.capacity,'現地の人数、最大'+z.capacity)}">`:`<b>${z.value===null?tr('미상','Unknown','不明'):z.value}</b>`}<small>${why||tr('정상','OK','正常')}</small></label>`
 }).join('')}</div>
 <p class="links">${tr('같은 층 열기','Same floor in','同じ階を開く')} <a href="https://labs.atrn.ai/demo/building-gym/campus/fleet.html?level=${f.building}-${String(f.floor).padStart(2,'0')}" target="_blank" rel="noopener">${tr('조명 전력','Lighting power','照明電力')} ↗</a> <a href="https://labs.atrn.ai/demo/room-intelligence/campus/campus.html?role=desk&amp;level=${f.building}-${String(f.floor).padStart(2,'0')}" target="_blank" rel="noopener">${tr('회의실 예약','Room bookings','会議室予約')} ↗</a></p>`
 function tally(){
  const {low,high,left}=campus.reconcile(f,saved)
  el('detail').querySelector('strong').textContent=low===high?people(low):unknownText(left)
  el('detail').querySelector('.answer').className='answer '+(left?'unknown':f.unknown?'visited':'')
  if(wipe)wipe.disabled=!saved.size
  el('detail').querySelector('.range i').style.width=100*low/168+'%'
  el('detail').querySelector('.range b').style.width=100*(high-low)/168+'%'
  el('detail').querySelector('.tally').textContent=(low===high?tr(`이 층은 ${low}명입니다.`,`${people(low)} on this floor.`,`この階は${low}人です。`):tr(`이 층은 ${low}~${high}명입니다.`,`${low} to ${high} people on this floor.`,`この階は${low}～${high}人です。`))+
   (f.unknown&&left<f.unknown?tr(` 현장 입력 ${f.unknown-left}곳을 더했고 센서 기록은 그대로 둡니다.`,` ${f.unknown-left} on-site entries added. Sensor records are unchanged.`,` 現地入力${f.unknown-left}か所を加えました。センサー記録は変えません。`):'')
 }
 const wipe=el('detail').querySelector('[data-clear]')
 tally()
 const fields=[...el('detail').querySelectorAll('[data-zone]')]
 fields.forEach((input,i)=>{
  input.onfocus=()=>input.select()
  input.oninput=()=>{
   const n=/^\d+$/.test(input.value)?+input.value:NaN
   const ok=n<=+input.dataset.max
   input.setAttribute('aria-invalid',String(input.value!==''&&!ok))
   if(ok)saved.set(input.dataset.zone,n);else saved.delete(input.dataset.zone)
   keep();tally();drawMap();drawList()
  }
  // Enter moves on, so a whole floor can be typed without touching the mouse.
  input.onkeydown=e=>{
   if(e.key!=='Enter')return
   e.preventDefault()
   if(fields[i+1])return fields[i+1].focus()
   if(settled(f))render()
   el('detail').querySelector('.act:enabled,[data-clear]').focus()
  }
 })
 const press=(selector,action)=>{const b=el('detail').querySelector(selector);if(b)b.onclick=action}
 press('[data-fill]',()=>{
  for(const z of campus.zones)if(blind.some(b=>b.id===z.id)&&!saved.has(z.id))saved.set(z.id,campus.present(z,t))
  render();el('detail').querySelector('.act:enabled,[data-clear]').focus({preventScroll:true})
 })
 press('[data-clear]',()=>{saved.clear();render();el('detail').querySelector('[data-fill]').focus({preventScroll:true})})
 press('[data-onward]',()=>choose(waiting.key))
 const mark=el('mark')
 if(mark){
  mark.disabled=!f.unknown&&!f.partial
  const name=()=>{
   const on=marks.has(slotKey(f))
   mark.textContent=on?tr('✓ 점검함','✓ Checked','✓ 点検済み'):tr('점검 표시','Mark as checked','点検済みにする')
   mark.setAttribute('aria-pressed',String(on))
  }
  name()
  mark.onclick=()=>{
   if(!marks.delete(slotKey(f)))marks.add(slotKey(f))
   keep();name();drawList()
  }
 }
 compareBLE(f)
}
function compareBLE(f){
 el('bleRows').innerHTML=f.zones.map((z,i)=>{
  const net=FixtureBLE.simulate(f.key+'-'+i,['L1','L2','L3'],z.value,z.value>0?1:0,el('bleMode').value)
  return '<div><b>'+z.label+' · '+FixtureBLE.text[net.status]+'</b><small>수신기 '+net.online+'/3 정상 · 신호 감지 '+net.heard+'등</small></div>'
 }).join('')
}
el('bleMode').onchange=()=>compareBLE(rows[position])

function choose(key,scroll=true){
 stop();chosen=key;render()
 if(!scroll)return
 const top=el('result').getBoundingClientRect().top
 if(top<0||top>innerHeight*.6)el('result').scrollIntoView({block:'start'})
 el('detail').focus({preventScroll:true})
}
el('prev').textContent=tr('← 이전','← Previous','← 前へ')
el('next').textContent=tr('다음 →','Next →','次へ →')
el('prev').onclick=()=>step(-1)
el('next').onclick=()=>step(1)
function step(delta){
 stop();chosen=rows[position+delta].key;render()
 if(el(delta>0?'next':'prev').disabled)el(delta>0?'prev':'next').focus({preventScroll:true})
}
el('priority').querySelector('h2').textContent=tr('확인 순위 · 미상이 많은 층부터','Priority · most unknown zones first','確認順位 · 不明が多い階から')
el('more').textContent=tr('6개 층 더 보기','Show 6 more','さらに6フロア表示')
el('more').onclick=()=>{const i=limit;limit+=6;drawList();el('list').children[i]?.focus()}
document.querySelector('.keyline').innerHTML=[['one',tr('추정 가능','Estimated','推定可')],['part',tr('일부 신호 누락','Signal missing','一部欠測')],['gap',tr('인원 미상','Unknown','人数不明')],['seen',tr('현장 입력','Entered','現地入力')]].map(([kind,text])=>`<span class="${kind}">${text}</span>`).join('')

el('search').placeholder=tr('층 검색 · C48','Floor · C48','階 · C48')
el('search').setAttribute('aria-label',tr('층 검색','Search floors','階を検索'))
el('search').oninput=el('building').onchange=()=>{stop();chosen=null;limit=6;render()}
el('filters').onsubmit=e=>{e.preventDefault();if(rows.length)choose(rows[position].key)}
el('filters').onreset=()=>setTimeout(()=>{stop();chosen=null;limit=6;render()})

function stop(){
 clearInterval(timer);timer=null
 el('run').textContent=tr('▶ 재생','▶ Play','▶ 再生')
}
function seek(next){t=next;refresh()}
el('run').onclick=()=>{
 if(timer)return stop()
 timer=setInterval(()=>seek((t+1)%48),1000)
 el('run').textContent=tr('Ⅱ 정지','Ⅱ Stop','Ⅱ 停止')
}
el('seek').setAttribute('aria-label',tr('합성 관측 시각','Simulated observation time','模擬観測時刻'))
el('seek').oninput=()=>{stop();seek(+el('seek').value)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
// Unknown zones through the day for the floors on screen.
function drawSeries(){
 const svg=el('series')
 if(days.length<48||!rows.length){svg.replaceChildren();return}
 const shown=new Set(rows.map(f=>f.key))
 const series=days.map(floors=>floors.reduce((n,f)=>n+(shown.has(f.key)?f.unknown:0),0))
 const peak=Math.max(1,...series)
 svg.innerHTML=series.map((n,i)=>`<rect class="${i===t?'now':''}" x="${i*10+1.5}" y="${58-54*n/peak}" width="7" height="${54*n/peak+1}"/>`).join('')
 svg.setAttribute('aria-label',tr(`시간대별 미상 구역, 최대 ${peak}곳`,`Unknown zones through the day, up to ${peak}`,`時間帯別の不明区画、最大${peak}か所`))
}
el('series').onclick=e=>{
 const box=e.currentTarget.getBoundingClientRect()
 stop();seek(Math.max(0,Math.min(47,Math.floor((e.clientX-box.left)/box.width*48))))
}
el('toRoles').innerHTML=`<span>${tr('5개 층을 역할별로 비교하기','Compare five floors by role','5フロアを役割別に比較する')}</span><span aria-hidden="true">→</span>`

const level=/^([ABC])-(\d\d)$/.exec(query.get('level')||'')
if(level&&+level[2]>0&&+level[2]<=campus.buildings[level[1]])chosen=level[1]+Number(level[2])
stop()
refresh()
;(function prepare(){
 days.push(campus.totals(days.length))
 if(days.length<48)setTimeout(prepare)
 else drawSeries()
})()
})()
