'use strict'
;(()=>{
 const {t,num,pct,stat,bar,sites,source,mount}=fieldPanel()
 const requested=new URLSearchParams(location.search).get('study')
 const sg=t('싱가포르','Singapore','シンガポール')
 const spaces=[t('강의실','Lecture room','講義室'),t('사무실','Office','オフィス'),t('도서관','Library','図書館')]
 Object.keys(singaporeChecks).forEach((k,i)=>sites.push([k,sg+' · '+spaces[Math.floor(i/2)]+' '+(i+1)]))
 const names={
  midpoint:t('조도 기준','Light baseline','照度基準'),
  active:t('움직임 감지 상태','Motion status','人感センサー'),
  building:t('조도·CO₂·설비 신호','Light, CO₂ and controls','照度・CO₂・設備信号'),
  fusion:t('조도·CO₂','Light and CO₂','照度・CO₂'),
  transfer:t('벨기에 모델 그대로','Belgian model, unchanged','ベルギーのモデルを適用')
 }
 mount(t('다른 건물에서도 빈방을 구분할까요?','Does the model recognize an empty room elsewhere?','別の建物でも空室を判別できる？'),
 t('공간을 바꿔 재실을 놓친 횟수와 빈방을 사용 중으로 잘못 판단한 횟수를 비교하세요.','Change rooms to compare missed occupants and false alarms.','部屋を変えて在室の見逃しと空室の誤検出を比較します。'),
 [[t('평가 장소','Evaluation site','評価場所'),sites,requested], [t('비교 항목','Measure','指標'),[['balanced',t('균형 정확도','Balanced accuracy','均衡精度')],['recall',t('재실 감지율','Presence recall','在室検出率')],['specificity',t('빈방 감지율','Vacancy recall','空室検出率')],['precision',t('재실 판정 정밀도','Presence precision','在室適合率')]]]],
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
  return {body:`<div class="stats">${stat(before,pct(cal.before[key]))}${stat(after,pct(cal.after[key]))}${stat(t('평가 표본','Scored samples','評価標本'),num(n))}</div>
  ${explain}${outcome}
  <h3>${t('재실 판정 방식별 비교','Presence rules','在室判定の比較')}</h3>
  ${bar(after,cal.after[key],1,pct(cal.after[key]))}
  ${Object.keys(names).filter(k=>r[k]).map(k=>bar(names[k],r[k][key],1,pct(r[k][key]),'mutedBar')).join('')}
  <p>${scoring}</p>
  <p>${after} · ${t('사람을 놓친 표본','Missed presence','見逃し')} ${num(cal.after.fn)} / ${num(m.tp+m.fn)} · ${t('빈방을 재실로 판정','False presence','空室の誤検出')} ${num(cal.after.fp)} / ${num(m.fp+m.tn)}</p>
  ${change<0?`<p class="caution">${t('이 항목에서는 보정 전 결과가 더 높습니다.','The previous rule scores higher on this measure.','この指標では補正前の結果が高くなります。')}</p>`:''}
  <p>${t('인원 기록 누락','Missing labels','人数の欠測')} ${num(m.unlabelled)} · ${t('입력 부족','Incomplete inputs','入力不足')} ${num(m.abstain)}</p>`,
  note:source(be)+`<p>${be?t('2월 4~10일 자료로 학습했습니다. 인원수는 제공되지 않습니다.','Trained on 4–10 February. This office only provides presence labels.','2月4～10日で学習。在室の有無のみを評価します。'):t('A~E실의 2~7월 자료로 학습하고 8~9월에 비교했습니다. 움직임 상태와 조명 스위치 신호는 설비 기록입니다. 카메라 인원은 정답으로만 사용했습니다.','Trained on rooms A–E from February to July, checked in August and September. Motion and light switch signals come from building controls. Camera counts supply labels only.','A～E室の2～7月で学習し、8～9月で比較しました。人感と照明の信号は設備記録、カメラ人数は正解値です。')}</p>`}
 })
})()
