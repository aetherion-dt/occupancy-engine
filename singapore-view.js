'use strict'
function singaporeView(site,key,{t,pct,stat,num,bar}){
 const r=singaporeChecks[site],m=r[r.chosen]
 const names={transfer:t('벨기에 모델 그대로','Belgian model, unchanged','ベルギーのモデル'),
  original:t('원본 시각 · 조도와 CO₂','Original clock · light and CO₂','元の時刻 · 照度とCO₂'),
  light:t('보정 시각 · 조도','Shifted · light','時刻補正 · 照度'),
  local:t('보정 시각 · 조도와 CO₂','Shifted · light and CO₂','時刻補正 · 照度とCO₂')}
 const chosen=t('사전 선택','Selected earlier','事前選択')
 const summary=`${chosen} · <b>${names[r.chosen]}</b><br>${r.cut} – ${r.last} · n = ${num(r.scored)}`
 return {body:`${presencePlot(site,key,{t,num,pct},summary)}
 <details class="moreScores"><summary>${t('시각 보정·센서별 결과','Sensor and clock comparisons','時刻補正とセンサー別の結果')}</summary>
 ${Object.entries(names).map(([model,name])=>bar(name,r[model][key],1,pct(r[model][key]),model===r.chosen?'':'mutedBar')).join('')}
 <p>${t('입력 부족','Incomplete','欠測')} ${num(r.eligible-r.scored)}</p>
 </details><p class="caution">${t('예약 해제나 소등 전에는 실제 재실 여부를 확인하세요.','Rules were selected on earlier days. Do not use these estimates alone to release bookings or switch off lights.','前の期間で選んだ判定を後の日付で検証。この推定だけで予約解除や消灯はできません。')}</p>`,
 note:`<p>Singapore · NUS SDE4 · UTC+8 · ${t('평일','Weekdays','平日')} 08:00–18:00 · 5 min</p>
 <p>${t('실별 기록일의 앞 50%에서 학습하고 다음 20%에서 균형 정확도(재실·빈방 감지율 평균)로 방식을 고릅니다. 앞 70%로 다시 학습해 남은 날에 비교합니다.','Fit on the first 50% of dates per room, choose by balanced accuracy (mean recall of both classes) on the next 20%, refit on 70% and test on the remaining dates.','室ごとに最初の50%の日で学習し次の20%の均衡精度（在室と空室の検出率の平均）で選択。70%で再学習後、残りの日で比較します。')}</p>
 <p>${t('야간 조도 피크를 고려해 실내 센서 시각에 8시간을 더한다고 가정합니다. 두 시각 기준의 입력이 모두 있는 구간에서만 비교합니다.','Assumes +8 hours on indoor sensors due to nighttime light peaks. Only bins with complete history under both clocks are scored.','深夜の照度ピークを踏まえ室内センサー時刻に8時間を加える仮定です。両方の時刻で履歴の揃う区間のみ評価します。')}</p>
 <p>Z. D. Tekler et al. · <a href="https://doi.org/10.6084/m9.figshare.19234530.v7">ROBOD v7</a> · L. Candanedo · <a href="https://doi.org/10.24432/C5X01N">UCI</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="https://doi.org/10.5281/zenodo.24363981">Lura et al.</a></p>`}
}
