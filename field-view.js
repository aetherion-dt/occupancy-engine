'use strict'
;(()=>{
 const {t,num,pct,stat,bar,sites,source,mount}=fieldPanel()
 const names={
  midpoint:t('조도 기준','Light baseline','照度基準'),
  active:t('움직임 감지 상태','Motion status','人感センサー'),
  building:t('조도·CO₂·설비 신호','Light, CO₂ and controls','照度・CO₂・設備信号'),
  fusion:t('조도·CO₂','Light and CO₂','照度・CO₂'),
  transfer:t('벨기에 모델 그대로','Belgian model, unchanged','ベルギーのモデルを適用')
 }
 mount(t('다른 사무실에서도 빈방을 구분할까요?','Does the model recognize an empty room elsewhere?','別のオフィスでも空室を判別できる？'),
 t('올보르 F실은 학습에 쓰지 않았습니다. 장소를 바꿔 사람을 놓쳤거나 빈방을 사용 중으로 잘못 판단한 횟수를 비교하세요.','Room F was excluded from training. Change rooms to compare misses and false alarms.','F室は学習対象外です。部屋を変えて見逃しと誤検出を比較します。'),
 [[t('평가 장소','Evaluation site','評価場所'),sites], [t('비교 항목','Measure','指標'),[['balanced',t('균형 정확도','Balanced accuracy','均衡精度')],['recall',t('재실 감지율','Presence recall','在室検出率')],['specificity',t('빈방 감지율','Vacancy recall','空室検出率')],['precision',t('재실 판정 정밀도','Presence precision','在室適合率')]]]],
 (site,key)=>{
  const {reports:r,counts}=occupancyChecks.summary[site],be=site==='Belgium'
  const model=be?'fusion':'building',m=r[model],b=r.midpoint
  const n=m.tp+m.tn+m.fp+m.fn
  const scoring=t('균형 정확도는 재실과 빈방의 감지율을 같은 비중으로 평균합니다.','Balanced accuracy gives equal weight to presence recall and vacancy recall.','均衡精度は在室と空室の検出率の平均です。')
  const change=m[key]==null||b[key]==null?null:m[key]-b[key]
  const worse=counts&&counts.multi.absolute>counts.light.absolute
  const count=counts?`<h3>${t('인원수 평균 절대 오차','Mean absolute count error','人数の平均絶対誤差')}</h3>${['light','multi'].map((k,i)=>{const c=counts[k],v=c.absolute/c.n;return bar(i?names.building:t('조도만 사용','Light only','照度のみ'),v,Math.max(1.5,counts.light.absolute/counts.light.n,counts.multi.absolute/counts.multi.n),v.toFixed(2),i?'':'mutedBar')}).join('')}<p>${t('단위는 명이며 낮을수록 정확합니다.','People per sample. Lower is better.','単位は人。小さいほど正確です。')}</p>${worse?`<p class="caution">${t('이 방에서는 복합 신호로 추정한 인원 오차가 더 큽니다.','Count error increased with the combined signals in this room.','この部屋では複合信号による人数誤差が大きくなりました。')}</p>`:''}`:''
  return {body:`<div class="stats">${stat(names[model],pct(m[key]))}${stat(t('조도 기준 대비','vs. baseline','照度基準との差'),change==null?'—':(change>0?'+':'')+(change*100).toFixed(1)+t('%p',' pp','ポイント'))}${stat(t('평가 표본','Scored samples','評価標本'),num(n))}</div>
  ${Object.keys(names).filter(k=>r[k]).map(k=>bar(names[k],r[k][key],1,pct(r[k][key]),k===model?'':'mutedBar')).join('')}
  <p>${scoring}</p>
  <p>${names[model]} · ${t('사람을 놓친 표본','Missed presence','見逃し')} ${num(m.fn)} / ${num(m.tp+m.fn)} · ${t('빈방을 재실로 판정','False presence','空室の誤検出')} ${num(m.fp)} / ${num(m.fp+m.tn)}</p>
  ${change<0?`<p class="caution">${t('이 항목에서는 조도 기준이 더 정확합니다.','The light baseline scores higher here.','この指標では照度基準の方が高精度です。')}</p>`:''}${count}
  <p>${t('인원 기록 누락','Missing labels','人数の欠測')} ${num(m.unlabelled)} · ${t('입력 부족','Incomplete inputs','入力不足')} ${num(m.abstain)}</p>`,
  note:source(be)+`<p>${be?t('2월 4~10일 자료로 학습했습니다. 인원수는 제공되지 않습니다.','Trained on 4–10 February. This office only provides presence labels.','2月4～10日で学習。在室の有無のみを評価します。'):t('A~E실의 2~7월 자료로 학습하고 8~9월에 비교했습니다. 움직임 상태와 조명 스위치 신호는 설비 기록입니다. 카메라 인원은 정답으로만 사용했습니다.','Trained on rooms A–E from February to July, checked in August and September. Motion and light switch signals come from building controls. Camera counts supply labels only.','A～E室の2～7月で学習し、8～9月で比較しました。人感と照明の信号は設備記録、カメラ人数は正解値です。')}</p>`}
 })
})()
