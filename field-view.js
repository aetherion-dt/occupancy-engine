'use strict'
;(()=>{
 const {t,num,pct,stat,bar,sites,source,mount}=fieldPanel()
 const panel=document.getElementById('fieldStudy')
 panel.addEventListener('click',e=>{
  const button=e.target.closest('[data-check-room]')
  if(!button)return
  const room=panel.querySelector('select')
  room.value=button.dataset.checkRoom
  room.dispatchEvent(new Event('change',{bubbles:true}))
  panel.querySelector('[data-check-room="'+room.value+'"]')?.focus({preventScroll:true})
 })
 const requested=new URLSearchParams(location.search).get('study')
 const sg='SG'
 const spaces=[t('강의실','Lecture room','講義室'),t('사무실','Office','オフィス'),t('도서관','Library','図書館')]
 Object.keys(singaporeChecks).forEach((k,i)=>sites.push([k,sg+' · '+spaces[Math.floor(i/2)]+' '+(i+1)]))
 const names={
  midpoint:t('조도 기준','Light baseline','照度基準'),
  active:t('움직임 감지 상태','Motion status','人感センサー'),
  building:t('조도·CO₂·설비 신호','Light, CO₂ and controls','照度・CO₂・設備信号'),
  fusion:t('조도·CO₂','Light and CO₂','照度・CO₂'),
  transfer:t('벨기에 모델 그대로','Belgian model, unchanged','ベルギーのモデルを適用')
 }
 mount(t('재실과 빈방 판정 비교','Presence and vacancy by room','部屋ごとの在室と空室の判定'),
 t('막대를 눌러 어떤 판정을 놓쳤는지 살펴보세요.','Select a pair of bars to inspect missed occupants and false alarms.','棒グラフを選び、見逃しと誤検出を比べます。'),
 [[t('평가 장소','Evaluation site','評価場所'),sites,requested], [t('비교 항목','Measure','指標'),[['balanced',t('균형 정확도','Balanced accuracy','均衡精度')],['recall',t('재실 감지율','Presence recall','在室検出率')],['specificity',t('빈방 감지율','Vacancy recall','空室検出率')],['precision',t('재실 정밀도','Precision','在室適合率')]]]],
 (site,key)=>{
  if(Object.hasOwn(singaporeChecks,site))return singaporeView(site,key,{t,pct,stat,num,bar})
  const {reports:r}=occupancyChecks.summary[site],be=site==='Belgium'
  const model=be?'fusion':'building',m=r[model]
  const n=m.tp+m.tn+m.fp+m.fn
  const scoring=t('균형 정확도는 재실과 빈방의 감지율을 같은 비중으로 평균합니다.','Balanced accuracy gives equal weight to presence recall and vacancy recall.','均衡精度は在室と空室の検出率の平均です。')
  const cal=siteCalibration[site]
  const methods={base:t('기본 모델 유지','Keep base model','基本モデルを維持'),room:t('실별 복합 센서','Room sensors','部屋別の複合信号'),light:t('실별 조도','Local light','部屋別の照度'),motion:names.active,switch:t('스위치','Switch','スイッチ')}
  const before=t('보정 전','Before','補正前'),after=t('자동 보정 후','After selection','自動補正後')
  const method=site==='Aalborg'?t('방을 선택해 어떤 방법을 썼는지 확인하세요.','Choose a room to see its selected rule.','各部屋を選ぶと採用した方式を確認できます。'):cal.checked?t('재실','Presence','在室')+' · '+methods[cal.rule]+(cal.count?' / '+t('인원','Count','人数')+' · '+methods[cal.count]:''):t('이 방은 과거 기록을 제공하지 않아 공통 모델을 유지했습니다.','No local history was supplied. Kept the shared model.','過去記録を使わず共通モデルを維持しました。')
  const change=cal.after[key]-cal.before[key]
  const error=cal.error?.map(n=>n/cal.n)
  const outcome=error?`<h3>${t('인원수 평균 절대 오차','Mean absolute count error','人数の平均絶対誤差')}</h3>
   ${[before,after].map((k,i)=>bar(k,error[i],Math.max(1,...error),error[i].toFixed(3),i?'':'mutedBar')).join('')}
   <p>${t('단위는 명이며 낮을수록 정확합니다.','People per sample. Lower is better.','単位は人。小さいほど正確です。')}</p>`:''
  const explain=`<p class="decisionNote">${method}</p><p>${t('보정에 사용한 비교 표본','Selection samples','選択用の標本')} ${num(cal.checked)} · ${t('평가 기간의 정답은 선택에 쓰지 않습니다.','The rule never sees evaluation labels during selection.','評価期間の正解は方式の選択に使用しません。')}</p>`
  const summary=t('평가 표본','Scored samples','評価標本')+' '+num(n)
  return {body:`${presencePlot(site,key,{t,num,pct},summary)}
  <details class="moreScores"><summary>${t('판정 방식과 인원수 오차','Rules and count errors','判定方式と人数誤差')}</summary>
  ${explain}${outcome}
  <h3>${t('재실 판정 방식별 비교','Presence rules','在室判定の比較')}</h3>
  ${bar(after,cal.after[key],1,pct(cal.after[key]))}
  ${Object.keys(names).filter(k=>r[k]).map(k=>bar(names[k],r[k][key],1,pct(r[k][key]),'mutedBar')).join('')}
  <p>${scoring}</p>
  ${change<0?`<p class="caution">${t('이 항목에서는 보정 전 결과가 더 높습니다.','The previous rule scores higher on this measure.','この指標では補正前の結果が高くなります。')}</p>`:''}
  <p>${t('인원 기록 누락','Missing labels','人数の欠測')} ${num(m.unlabelled)} · ${t('입력 부족','Incomplete inputs','入力不足')} ${num(m.abstain)}</p></details>`,
  note:source(be)+`<p>${be?t('2월 4~10일 자료로 학습했습니다. 인원수는 제공되지 않습니다.','Trained on 4–10 February. This office only provides presence labels.','2月4～10日で学習。在室の有無のみを評価します。'):t('A~E실의 2~7월 자료로 학습하고 8~9월에 비교했습니다. 움직임 상태와 조명 스위치 신호는 설비 기록입니다. 카메라 인원은 정답으로만 사용했습니다.','Trained on rooms A–E from February to July, checked in August and September. Motion and light switch signals come from building controls. Camera counts supply labels only.','A～E室の2～7月で学習し、8～9月で比較しました。人感と照明の信号は設備記録、カメラ人数は正解値です。')}</p>`}
 })
})()

// Rows use a common 0–100% scale. An undefined precision has no marker.
function presencePlot(site,key,{t,num,pct},explanation){
 const sg=Object.hasOwn(singaporeChecks,site)
 const labels={
  balanced:t('균형 정확도','Balanced accuracy','均衡精度'),recall:t('재실 감지율','Presence recall','在室検出率'),
  specificity:t('빈방 감지율','Vacancy recall','空室検出率'),precision:t('재실 정밀도','Precision','在室適合率')
 }
 const baseline=sg?t('벨기에 모델','Belgian model','ベルギーのモデル'):t('보정 전','Before','補正前')
 const local=sg?t('현지 보정','Local rule','現地補正'):t('보정 후','After','補正後')
 const spaces=[t('강의실','Lecture','講義室'),t('사무실','Office','オフィス'),t('도서관','Library','図書館')]
 const rooms=sg?Object.keys(singaporeChecks):['Aalborg',...'ABCDEF','Belgium']
 const roomName=k=>sg?spaces[Math.floor((Number(k.slice(2))-1)/2)]+' '+k[2]:
  k==='Aalborg'?t('올보르 전체','Aalborg','全室'):k==='Belgium'?t('벨기에','Belgium','ベルギー'):t('올보르','Room','部屋')+' '+k
 const scores=k=>{
  if(!sg)return siteCalibration[k]
  const row=singaporeChecks[k]
  return {before:row.transfer,after:row[row.chosen]}
 }
 const {before,after}=scores(site)
 const m=after[key],b=before[key]
 const diff=b==null||m==null?null:Math.round((m-b)*1000)/10
 const delta=diff==null?'':(diff>0?'+':'')+diff.toFixed(1)+t('%p',' pp',' pt')
 const ruler=(n,cls)=>n==null?'':`<i class="${cls}"><svg viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true"><rect width="${n*1000}" height="10" fill="currentColor"/></svg></i>`
 function compare(k){
  const {before,after}=scores(k)
  const x=before[key],y=after[key]
  return `<button data-check-room="${k}" type="button" aria-pressed="${k===site}">
   <span>${roomName(k)}</span><span class="pairBars">${ruler(x,'baseMark')}${ruler(y,'localMark')}</span>
   <span class="pairValues"><span>${pct(x)}</span><b>${pct(y)}</b></span></button>`
 }
 function errors(name,a,total,icon){
  return `<div class="missLine"><div><svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.75" fill="none" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
    <span>${name}</span><b>${num(a)} / ${num(total)}</b></div>
    <div class="missScale">${total?ruler(a/total,'errorMark'):''}</div></div>`
 }
 const sub=t('재실을 놓친 표본','Missed presence','在室の見逃し'),empty=t('빈방을 재실로 오인','False presence','空室の誤検出')
 const missed=errors(sub,after.fn,after.tp+after.fn,'<circle cx="10" cy="7" r="4"/><path d="M3 21v-2a7 6 0 0 1 10-5M16 15l6 6m-6 0 6-6"/>')
 const vacant=errors(empty,after.fp,after.tn+after.fp,'<path d="M4 20V3h13v17M2 20h20M13 12h1"/>')
 const gap=rooms.some(k=>scores(k).before[key]==null||scores(k).after[key]==null)
 return `<div class="presencePlot"><div class="presenceRead">
   <div class="presenceTitle"><b>${sg?t('싱가포르 · ','Singapore · ','シンガポール · '):''}${roomName(site)}</b><span>${labels[key]}</span></div>
   <div class="duet">
    <div><span>${baseline}</span><strong>${pct(b)}</strong></div>
    <div><span>${local}</span><strong>${pct(m)}</strong></div>
    <b class="gapValue">${delta}</b>
   </div>
   <div class="missHead">${local} · ${t('오류 표본','Errors','誤判定')}</div>
   ${missed}${vacant}
   <div class="presenceFoot">${explanation}</div>
  </div>
  <div class="presenceList">
   <div class="presenceKey"><b>${t('공간별 비교','By room','部屋別')}</b>
    <span>${baseline}</span><span>${local}</span></div>
   ${rooms.map(compare).join('')}
   ${gap?`<p>${t('— 는 계산에 필요한 판정이 없는 경우입니다.','— means there are too few predictions to calculate the rate.','— は算出できない場合です。')}</p>`:''}
  </div></div>`
}
