'use strict'
;(()=>{
const el=id=>document.getElementById(id)
const query=new URLSearchParams(location.search)
const lang=(query.get('lang')||document.documentElement.lang).slice(0,2)
const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
for(const node of document.querySelectorAll('[data-en]')){
 node.translate=false
 if(lang==='en'||lang==='ja')node.textContent=node.dataset[lang]
}
const role=['desk','field','owner','staff','guest'].includes(query.get('role'))?query.get('role'):'desk'
const visitor=role==='staff'||role==='guest'
document.body.className=role

const now=moment.read(location.search)
let data,timer
// On-site counts survive a change of role, because each role is its own address.
const visitKey='occupancy-visits'
let visits={}
try{visits=JSON.parse(sessionStorage.getItem(visitKey))||{}}catch{}
const slot=floor=>[now.mode,now.t,floor].join('/')
function record(floor,count){
 if(count===null)delete visits[slot(floor)]
 else visits[slot(floor)]=count
 try{sessionStorage.setItem(visitKey,JSON.stringify(visits))}catch{}
}
const address=target=>{
 const more={role:target}
 if(query.has('lang'))more.lang=query.get('lang')
 // The on-site list opens on the floor the desk asked about.
 if(target==='field')more.floor=now.floor+1
 return moment.write(now,more)
}

const F=floor=>floor+1+'F'
const people=n=>tr(n+'명',n+(n===1?' person':' people'),n+'人')
const unknown=tr('미상','Unknown','不明')
const names={gate:tr('출입 계수기','Door counter','入退室カウンター'),camera:tr('카메라','Camera','カメラ'),motion:tr('움직임','Motion','動き'),ppm:'CO₂'}
const reasons={
 '직접 관측 없음':tr('출입 계수기와 카메라가 모두 끊겼습니다.','The door counter and the camera are both offline.','入退室カウンターとカメラが両方とも途切れています。'),
 '인원수 충돌':tr('출입 계수기와 카메라의 인원이 4명 넘게 다릅니다.','The door counter and the camera differ by more than four people.','入退室カウンターとカメラの人数が4人を超えて違います。'),
 'CO₂ 불일치':tr('계수기 인원과 CO₂ 농도가 서로 맞지 않습니다.','The count does not fit the CO₂ level.','カウンターの人数とCO₂濃度が合いません。'),
 '교차 확인 부족':tr('남은 계수기 하나를 뒷받침할 신호가 없습니다.','Only one counter is left and nothing confirms it.','残った1台を裏付ける信号がありません。'),
 '움직임과 0명 충돌':tr('움직임이 있는데 두 계수기는 0명입니다.','There is motion, but both counters read zero.','動きがあるのに両方のカウンターは0人です。'),
 '최근 움직임 보류':tr('조금 전까지 움직임이 있어 0명으로 보지 않습니다.','Motion was seen recently, so zero is not accepted.','直前まで動きがあり、0人とは見なしません。'),
 '움직임 결측 보류':tr('움직임 신호가 끊겨 0명으로 보지 않습니다.','The motion signal is missing, so zero is not accepted.','動きの信号が途切れ、0人とは見なしません。')
}
function why(x){
 if(x.kind==='visited')return tr(`현장에서 ${x.visit}명을 확인했습니다. 센서 추정은 바꾸지 않고 따로 표시합니다.`,`${people(x.visit)} counted on site. The sensor estimate is kept separately.`,`現地で${x.visit}人を確認しました。センサーの推定は変えずに別に表示します。`)
 if(x.kind==='unknown')return reasons[x.row.reason]
 if(x.kind==='zero')return tr('두 계수기가 0명입니다. 움직이지 않는 사람을 놓쳤을 수 있어 소등 전에 확인합니다.','Both counters read zero. They may have missed people sitting still, so check before lights-out.','両方のカウンターが0人です。動かない人を見逃した可能性があり、消灯前に確認します。')
 if(x.kind==='partial')return tr(`${x.lost.map(k=>names[k]).join('·')} 신호가 끊겨 나머지 신호로 추정했습니다.`,`${x.lost.map(k=>names[k]).join(' and ')} offline. The estimate uses the other signals.`,`${x.lost.map(k=>names[k]).join('・')}が途切れ、残りの信号で推定しました。`)
 if(x.kind==='busy')return tr('20명 이상입니다. 이동 동선과 대기 인원을 확인하세요.','20 people or more. Check the walkways and queues.','20人以上です。動線と待機人数を確認してください。')
 return tr('네 신호가 모두 들어오고 인원도 서로 맞습니다.','All four signals are in and the counts agree.','4つの信号がそろい、人数も一致しています。')
}
const value=x=>x.kind==='visited'?tr(`현장 ${x.visit}명`,`On site ${x.visit}`,`現地${x.visit}人`):x.count===null?unknown:people(x.count)
const signed=n=>(n>0?'+':n<0?'−':'')+people(Math.abs(n))
const readings=row=>Object.entries({...names,gate:tr('출입문','Door','入退室')}).map(([k,name])=>{
 const v=row[k]
 const text=v===null?tr('끊김','Offline','途切れ'):k==='motion'?v?tr('있음','Seen','あり'):tr('없음','None','なし'):k==='ppm'?v+' ppm':people(v)
 return `<div class="${v===null?'lost':''}"><dt>${name}</dt><dd>${text}</dd></div>`
}).join('')

// Floor board, shared by the desk, on-site and owner views.
const board=[]
for(let i=4;i>=0;i--){
 const b=document.createElement('button')
 b.type='button'
 b.innerHTML=`<b>${F(i)}</b><i aria-hidden="true">${'<em></em>'.repeat(40)}</i><span></span>`
 b.onclick=()=>pick(i)
 el('levels').append(b)
 board[i]=b
}
document.querySelector('.keyline').innerHTML=[['one',tr('추정 1명','1 person','推定1人')],['crowd',tr('20명 이상','20 or more','20人以上')],['gap',unknown],['seen',tr('현장 확인','Checked on site','現地確認')],['due',tr('확인할 층','To check','確認する階')]]
 .map(([kind,text])=>`<span class="${kind}">${text}</span>`).join('')
function drawBoard(list){
 for(const x of list){
  const b=board[x.floor]
  b.className=x.kind+(x.due?' due':'')
  b.setAttribute('aria-pressed',x.floor===now.floor)
  b.lastChild.textContent=value(x)
  b.querySelectorAll('em').forEach((dot,k)=>dot.classList.toggle('lit',k<x.count))
 }
}
function dayChart(floor){
 return `<svg class="dayChart" viewBox="0 0 336 105" role="img" aria-label="${F(floor)} ${report.time(now.t)}"><defs><pattern id="missingBand" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="var(--gap)" stroke-width="2"/></pattern></defs>
 ${[0,20,40].map(n=>`<path d="M23 ${report.y(n)}H332" stroke="currentColor" opacity=".2"/><text x="1" y="${report.y(n)+4}">${n}</text>`).join('')}
 ${data.map((rows,i)=>{const v=rows[floor].value;return v===null?`<rect x="${report.x(i)-3.2}" y="5" width="6.4" height="74" fill="url(#missingBand)"/>`:`<rect x="${report.x(i)-2.4}" y="${report.y(v)-(v?0:1)}" width="4.8" height="${v?v*1.8:1.5}" fill="var(--trace)"/>`}).join('')}
 <path d="M${report.x(now.t)} 3V82" stroke="currentColor" stroke-width="1.6"/>
 ${[0,16,32,47].map(i=>`<text x="${i===47?332:report.x(i)}" y="100" text-anchor="${i===47?'end':'middle'}">${report.time(i)}</text>`).join('')}</svg>`
}
const day=floor=>`<p class="chartTitle">${F(floor)} · ${tr('하루 추정 추이','Estimates through the day','1日の推定推移')}</p>${dayChart(floor)}`

function drawDesk(list){
 const x=list[now.floor],due=roles.pending(list)
 el('lede').textContent=due.length?tr(`${report.time(now.t)} · 확인할 층이 ${due.length}곳 있습니다. 미상인 층은 비어 있다는 뜻이 아닙니다.`,`${report.time(now.t)} · ${due.length} ${due.length===1?'floor needs':'floors need'} a check. Unknown does not mean empty.`,`${report.time(now.t)} · 確認が必要な階は${due.length}か所です。不明は無人という意味ではありません。`):
  tr(`${report.time(now.t)} · 지금 확인할 층이 없습니다.`,`${report.time(now.t)} · No floor needs a check right now.`,`${report.time(now.t)} · 今すぐ確認が必要な階はありません。`)
 const act=x.kind==='visited'?`<button type="button" data-undo>${tr('현장 기록 지우기','Clear on-site count','現地の記録を消す')}</button>`:
  x.due?`<a class="act" href="${address('field')}">${tr('현장에서 확인하기 →','Check on site →','現地で確認する →')}</a>`:''
 el('panel').innerHTML=`<div class="answer ${x.kind}"><b>${F(x.floor)}</b><strong>${value(x)}</strong>${act}</div><p>${why(x)}</p><dl class="readings">${readings(x.row)}</dl>${day(x.floor)}`
 const undo=el('panel').querySelector('[data-undo]')
 if(undo)undo.onclick=()=>{record(x.floor,null);draw();el('panel').querySelector('.act')?.focus()}
 el('summary').innerHTML=`<h2>${tr('층별 최근 1시간','Last hour by floor','階別の直近1時間')}</h2><table><thead><tr><th>${tr('층','Floor','階')}</th><th>${tr('지금','Now','現在')}</th><th>${tr('1시간 변화','Change','1時間の変化')}</th><th>${tr('신호 누락','Signal loss','信号欠測')}</th><th class="wide">${tr('확인할 내용','What to check','確認事項')}</th></tr></thead><tbody>${list.slice().reverse().map(x=>{
  const {change,lossRate}=roles.trend(data,now.t,x.floor)
  return `<tr class="${x.floor===now.floor?'chosen':''}"><th><button type="button" data-floor="${x.floor}">${F(x.floor)}</button></th><td class="${x.kind}">${value(x)}</td><td>${change===null?tr('비교 불가','Not comparable','比較不可'):signed(change)}</td><td>${lossRate}%</td><td class="wide">${x.kind==='clear'?'—':why(x)}</td></tr>`
 }).join('')}</tbody></table>`
}

// Seats fill in a fixed order, so the same count always looks the same.
const seats=Array.from({length:40},(_,i)=>i*17%40)
function scene(count){
 const taken=new Set(seats.slice(0,count))
 return `<svg class="scene" viewBox="0 0 320 124" role="img" aria-label="${tr(`현장에 있는 사람 ${count}명, 합성`,`${people(count)} on the floor, simulated`,`現地にいる人 ${count}人、合成`)}"><rect class="room" x="1" y="1" width="318" height="122" rx="8"/>${Array.from({length:40},(_,i)=>{
  const x=20+i%10*31,y=12+Math.floor(i/10)*28
  return `<rect class="desk" x="${x-10}" y="${y+12}" width="20" height="6" rx="2"/>`+(taken.has(i)?`<circle class="person" cx="${x}" cy="${y}" r="3.6"/><path class="person" d="M${x-6} ${y+11}q0-6 6-6t6 6z"/>`:'')
 }).join('')}</svg>`
}
let draft=null
function drawField(list){
 const due=roles.pending(list),x=list[now.floor],place=due.findIndex(y=>y.floor===x.floor)
 const done=list.filter(y=>y.kind==='visited').length
 el('lede').textContent=due.length?tr(`${report.time(now.t)} · 확인할 층 ${due.length}곳`,`${report.time(now.t)} · ${due.length} ${due.length===1?'floor':'floors'} to check`,`${report.time(now.t)} · 確認する階 ${due.length}か所`)+(done?tr(` · 기록 ${done}곳`,` · ${done} recorded`,` · 記録済み${done}か所`):''):
  tr(`${report.time(now.t)} · 확인할 층을 모두 기록했습니다.`,`${report.time(now.t)} · Every floor is recorded.`,`${report.time(now.t)} · 確認する階をすべて記録しました。`)
 const key=slot(x.floor)
 if(draft?.key!==key)draft={key,count:x.visit??x.row.truth}
 const next=due.filter(y=>y.floor!==x.floor)[0]
 el('panel').innerHTML=`<div class="answer ${x.kind}"><b>${F(x.floor)}</b><strong>${value(x)}</strong>${place<0?'':`<span>${place+1} / ${due.length}</span>`}</div><p>${why(x)}</p><dl class="readings">${readings(x.row)}</dl>
 <p class="chartTitle">${tr('현장에 있는 사람 (합성)','People on the floor (simulated)','現地にいる人（合成）')}</p>${scene(x.row.truth)}
 <div class="count"><span>${tr('현장에서 센 인원','People counted','現地で数えた人数')}</span><button type="button" data-step="-1" aria-label="${tr('한 명 줄이기','One fewer','1人減らす')}">−</button><output>${draft.count}</output><button type="button" data-step="1" aria-label="${tr('한 명 늘리기','One more','1人増やす')}">+</button></div>
 <div class="acts"><button type="button" class="act" data-save>${next?tr(`기록하고 ${next.floor+1}층으로`,`Record, then ${F(next.floor)}`,`記録して${next.floor+1}階へ`):tr('기록하기','Record','記録する')}</button><a href="${address('desk')}">${tr('관리실 화면에서 보기 →','See it at the control desk →','管理室の画面で見る →')}</a></div>`
 for(const b of el('panel').querySelectorAll('[data-step]'))b.onclick=()=>{
  draft.count=Math.min(40,Math.max(0,draft.count+ +b.dataset.step))
  el('panel').querySelector('output').textContent=draft.count
 }
 el('panel').querySelector('[data-save]').onclick=()=>{
  record(x.floor,draft.count)
  if(next)now.floor=next.floor
  draw()
  el('panel').querySelector('.act').focus({preventScroll:true})
 }
}

function drawOwner(list){
 const totals=data[0].map((_,f)=>({f,...report.summarize(data,f)}))
 const slots=data.length*5,missing=totals.reduce((sum,r)=>sum+r.unknown,0)
 const worst=totals.reduce((a,b)=>b.unknown>a.unknown?b:a)
 const share=n=>(100*n/data.length).toFixed(0)+'%'
 el('lede').textContent=missing?tr(`하루 ${slots}구간 중 ${missing}구간은 인원을 알 수 없습니다. ${worst.f+1}층이 ${worst.unknown}구간으로 가장 많습니다.`,`${missing} of ${slots} slots have no count today. ${F(worst.f)} has the most, ${worst.unknown}.`,`1日${slots}区間のうち${missing}区間は人数が分かりません。最も多いのは${worst.f+1}階の${worst.unknown}区間です。`):
  tr(`하루 ${slots}구간 모두 인원을 추정했습니다.`,`All ${slots} slots have a count today.`,`1日${slots}区間すべてで人数を推定しました。`)
 const r=totals[now.floor],x=list[now.floor]
 const fact=(name,text)=>`<div><dt>${name}</dt><dd>${text}</dd></div>`
 const used=r=>r.used===r.maxUsed?tr(`${r.used}시간`,`${r.used} h`,`${r.used}時間`):tr(`${r.used}~${r.maxUsed}시간`,`${r.used} to ${r.maxUsed} h`,`${r.used}～${r.maxUsed}時間`)
 const peak=r=>r.peak===null?unknown:people(r.peak)
 el('panel').innerHTML=`<div class="answer"><b>${F(x.floor)}</b><strong>${tr('하루 요약','Day summary','1日の概要')}</strong></div><dl class="readings">${fact(tr('사용 시간','In use','使用時間'),used(r))}${fact(tr('최다 인원','Peak','最多人数'),r.peak===null?unknown:peak(r)+' · '+r.peakAt)}${fact(tr('인원 미상','No count','人数不明'),share(r.unknown))}${fact(tr('지금','Now','現在')+' '+report.time(now.t),value(x))}</dl>${day(x.floor)}<p>${tr('사용 시간의 범위는 미상 구간을 모두 빈 시간으로 볼 때와 모두 쓴 시간으로 볼 때의 차이입니다.','The range runs from counting every unknown slot as empty to counting it as used.','使用時間の幅は、不明区間をすべて空きと見る場合とすべて使用中と見る場合の差です。')}</p>`
 el('summary').innerHTML=`<h2>${tr('층별 하루 · 08–20시','The day by floor · 08:00–20:00','階別の1日 · 08–20時')}</h2><table><thead><tr><th>${tr('층','Floor','階')}</th><th>${tr('사용 시간','In use','使用時間')}</th><th>${tr('최다 인원','Peak','最多人数')}</th><th>${tr('인원 미상','No count','人数不明')}</th></tr></thead><tbody>${totals.slice().reverse().map(r=>`<tr class="${r.f===now.floor?'chosen':''}"><th><button type="button" data-floor="${r.f}">${F(r.f)}</button></th><td>${used(r)}</td><td>${peak(r)}</td><td class="meter"><i style="--w:${share(r.unknown)}"></i>${share(r.unknown)}</td></tr>`).join('')}</tbody></table>`
}

let chosen=null
let favourite='',kept=true
if(role==='staff')try{favourite=localStorage.getItem('occupancy-preferred')||''}catch{kept=false}
function drawVisitor(list){
 let good=roles.choices(list)
 const own=role==='staff'?good.findIndex(x=>String(x.floor+1)===favourite):-1
 if(own>0)good=[good[own],...good.filter((_,i)=>i!==own)]
 if(!good.some(x=>x.floor===chosen))chosen=null
 const x=good.find(x=>x.floor===chosen)||good[0]
 const time=report.time(now.t)
 el('lede').textContent=x?tr(`${time} · 추정 인원이 20명보다 적은 층을 한산한 순서로 안내합니다. 미상인 층은 제외합니다.`,`${time} · Floors with fewer than 20 estimated people, quietest first. Unknown floors are left out.`,`${time} · 推定20人未満の階を空いている順に案内します。不明な階は除きます。`):
  list.every(x=>x.count===null)?tr(`${time} · 모든 층의 인원을 알 수 없습니다. 다른 시각을 골라 보세요.`,`${time} · No floor has a count. Try another time.`,`${time} · すべての階で人数が分かりません。別の時刻を選んでください。`):
  tr(`${time} · 지금 안내할 층이 없습니다. 다른 시각을 골라 보세요.`,`${time} · No floor to suggest right now. Try another time.`,`${time} · 今案内できる階はありません。別の時刻を選んでください。`)
 if(role==='staff'){
  const status=!favourite?tr('층을 고르면 목록 맨 위에 보여드립니다.','Pick a floor to keep it at the top.','階を選ぶと一覧の先頭に表示します。'):own>=0?tr('목록 맨 위에 표시했습니다.','Shown at the top.','一覧の先頭に表示しました。'):tr('지금은 미상이거나 20명 이상이라 안내하지 않습니다.','Unknown or crowded right now, so it is left out.','現在は不明または20人以上のため案内しません。')
  el('prefNote').textContent=status+(kept?tr(' 이 브라우저에만 저장합니다.',' Saved in this browser only.',' このブラウザーにのみ保存します。'):tr(' 이 화면에서만 유지됩니다.',' Kept on this page only.',' この画面でのみ保持します。'))
 }
 const amount=x=>role==='guest'?x.kind==='zero'?tr('확인 필요','Unconfirmed','未確認'):x.count<10?tr('한산','Quiet','空いている'):tr('보통','Moderate','ふつう'):x.kind==='visited'?value(x):tr(`${x.count}명 추정`,`Est. ${people(x.count)}`,`推定${x.count}人`)
 const left=list.filter(x=>!good.includes(x)).sort((a,b)=>a.floor-b.floor)
 el('options').innerHTML=good.map(y=>`<button type="button" data-floor="${y.floor}" aria-pressed="${y===x}"><b>${F(y.floor)}</b><i style="--w:${y.count*2.5}%"></i><span>${amount(y)}</span></button>`).join('')+
  left.map(y=>`<div class="out ${y.count===null?'gap':''}"><b>${F(y.floor)}</b><i style="--w:${(y.count??0)*2.5}%"></i><span>${y.count===null?tr('미상 · 제외','Unknown, left out','不明・除外'):role==='guest'?tr('혼잡','Busy','混雑'):tr(`${y.count}명 · 혼잡`,`${y.count}, busy`,`${y.count}人・混雑`)}</span></div>`).join('')
 for(const b of el('options').querySelectorAll('button'))b.onclick=()=>{
  pause();chosen=+b.dataset.floor;draw()
  el('options').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 if(!x){el('best').innerHTML='';return}
 const n=x.floor+1,y=150-x.floor*31
 el('best').innerHTML=`<div class="answer"><b>${n}F</b><strong>${tr('동쪽 라운지','East lounge','東ラウンジ')}</strong><span>${amount(x)}</span></div>${x.kind==='zero'?`<p>${tr('센서는 0명으로 읽었지만 사람을 놓쳤을 수 있습니다. 빈자리를 보장하지 않습니다.','The sensors read zero but may have missed people. A free seat is not guaranteed.','センサーは0人ですが、人を見逃している可能性があります。空席を保証しません。')}</p>`:''}
 <svg class="route" viewBox="0 0 320 185" role="img" aria-label="${tr(`1층 로비에서 ${n}층 동쪽 라운지까지 모의 경로`,`Simulated route from the 1F lobby to the ${n}F east lounge`,`1階ロビーから${n}階東ラウンジまでの模擬経路`)}">
 ${[1,2,3,4,5].map(i=>`<path d="M30 ${181-i*31}H300"/><text x="6" y="${185-i*31}">${i}F</text>`).join('')}
 <path class="way" d="M56 150H142V${y}H266"/><circle class="from" cx="56" cy="150" r="6"/><circle class="to" cx="266" cy="${y}" r="7"/>
 <text x="40" y="171">${tr('로비','Lobby','ロビー')}</text><text x="116" y="171">${tr('승강기','Lift','エレベーター')}</text><text x="266" y="${y-12}" text-anchor="middle">${tr('동쪽 라운지','East lounge','東ラウンジ')}</text></svg>
 <p>${n===1?tr('1층 로비에서 승강기를 지나 동쪽 복도를 따라가세요. 좌석은 현장에서 확인하세요.','From the lobby, walk past the lifts and along the east corridor. Check seats on arrival.','ロビーからエレベーターを過ぎ、東の廊下を進んでください。座席は現地で確認してください。'):
  tr(`1층 로비에서 승강기로 ${n}층까지 이동한 뒤 동쪽 복도를 따라가세요. 좌석은 현장에서 확인하세요.`,`Take the lift from the lobby to ${n}F, then follow the east corridor. Check seats on arrival.`,`ロビーからエレベーターで${n}階へ上がり、東の廊下を進んでください。座席は現地で確認してください。`)}</p>`
}

function pause(){
 clearInterval(timer);timer=null
 el('play').textContent=tr('▶ 재생','▶ Play','▶ 再生')
}
function pick(floor){
 pause();now.floor=floor;draw()
}
const situation=()=>roles.review(data[now.t],data[now.t].map((_,f)=>visits[slot(f)]??null))
function draw(){
 const list=situation()
 el('clock').textContent=report.time(now.t)
 el('tick').value=now.t
 el('tick').setAttribute('aria-valuetext',report.time(now.t))
 if(!visitor)drawBoard(list)
 ;({desk:drawDesk,field:drawField,owner:drawOwner,staff:drawVisitor,guest:drawVisitor})[role](list)
 for(const b of el('summary').querySelectorAll('[data-floor]'))b.onclick=()=>{
  pick(+b.dataset.floor)
  el('summary').querySelector(`[data-floor="${now.floor}"]`).focus({preventScroll:true})
 }
 // Every link opens the moment on screen, so the roles can be compared.
 for(const a of el('entryLinks').children)a.href=address(new URLSearchParams(a.getAttribute('href')).get('role'))
 const more=query.has('lang')?{lang:query.get('lang')}:{}
 el('analysis').innerHTML=`<b>${tr('이 순간을 자세히 분석하기','Analyse this moment','この時点を詳しく分析')}</b>`+[['byfloor',tr('층 비교','Floors','階の比較')],['gaps',tr('미상 구간','Gaps','不明区間')],['day',tr('하루 보고서','Day report','1日の集計')],['rules',tr('규칙 비교','Rule tests','規則の比較')]].map(([id,name])=>`<a href="../index.html${moment.write(now,more)}#${id}">${name}</a>`).join('')+
  `<a class="nextStep" href="scale.html${more.lang?`?role=${role}&lang=${more.lang}`:`?role=${role}`}"><span>${tr('100층에서 센서 누락 찾기','Find missing readings across 100 floors','100フロアの欠測を探す')}</span><span aria-hidden="true">→</span></a>`
}
function refresh(){
 Object.assign(now,{mode:el('mode').value,ttl:+el('ttl').value,hold:el('hold').checked})
 data=simulate(now.mode,true,now.ttl,now.hold)
 draw()
}
el('mode').value=now.mode;el('ttl').value=now.ttl;el('hold').checked=now.hold
el('mode').onchange=el('ttl').onchange=el('hold').onchange=()=>{pause();refresh()}
el('analysis').setAttribute('aria-label',tr('같은 순간 분석','Analyse this moment','この時点を分析'))
el('tick').setAttribute('aria-label',tr('관측 시각','Observation time','観測時刻'))
el('tick').oninput=()=>{pause();now.t=+el('tick').value;draw()}
el('play').onclick=()=>{
 if(timer)return pause()
 timer=setInterval(()=>{now.t=(now.t+1)%48;draw()},900)
 el('play').textContent=tr('Ⅱ 정지','Ⅱ Stop','Ⅱ 停止')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
if(role==='staff'){
 el('preferred').replaceChildren(new Option(tr('고르지 않음','None','指定なし'),''),...[1,2,3,4,5].map(n=>new Option(n+'F',n)))
 el('preferred').value=favourite
 el('preferred').onchange=()=>{
  favourite=el('preferred').value;chosen=null
  try{localStorage.setItem('occupancy-preferred',favourite)}catch{kept=false}
  draw()
 }
}
el('entryLinks').querySelector(`[href="?role=${role}"]`).setAttribute('aria-current','page')
pause()
refresh()
if(role==='field'){
 const due=roles.pending(situation())
 if(due.length&&!(query.has('floor')&&due.some(x=>x.floor===now.floor)))pick(due[0].floor)
}
})()
