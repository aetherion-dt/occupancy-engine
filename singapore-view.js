'use strict'
function singaporeView(site,key,{t,pct,stat,num,bar}){
 const r=singaporeChecks[site],m=r[r.chosen]
 const names={transfer:t('벨기에 모델 그대로','Belgian model, unchanged','ベルギーのモデル'),
  original:t('원본 시각 · 조도와 CO₂','Original clock · light and CO₂','元の時刻 · 照度とCO₂'),
  light:t('보정 시각 · 조도','Shifted · light','時刻補正 · 照度'),
  local:t('보정 시각 · 조도와 CO₂','Shifted · light and CO₂','時刻補正 · 照度とCO₂')}
 const chosen=t('사전 선택','Selected earlier','事前選択')
 return {body:`<div class="stats">${stat(t('다른 건물 모델','Transferred rule','他の建物のモデル'),pct(r.transfer[key]))}${stat(t('현지 보정 후','Local rule','現地補正後'),pct(m[key]))}${stat(t('평가 표본','Samples','評価標本'),num(r.scored))}</div>
 <p>${r.cut} – ${r.last} · ${chosen} <b>${names[r.chosen]}</b></p>
 ${Object.entries(names).map(([model,name])=>bar(name,r[model][key],1,pct(r[model][key]),model===r.chosen?'':'mutedBar')).join('')}
 <p>${t('재실을 놓친 표본','Missed presence','在室の見逃し')} ${num(m.fn)} / ${num(m.fn+m.tp)} · ${t('빈방 오탐','False presence','空室の誤検出')} ${num(m.fp)} / ${num(m.fp+m.tn)} · ${t('입력 부족','Incomplete','欠測')} ${num(r.eligible-r.scored)}</p>
 <p class="caution">${t('앞선 기간에 고른 규칙을 이후 날짜에 검증했습니다. 이 결과만으로 예약을 해제하거나 조명을 끄면 안 됩니다.','Rules were selected on earlier days. Do not use these estimates alone to release bookings or switch off lights.','前の期間で選んだ判定を後の日付で検証。この推定だけで予約解除や消灯はできません。')}</p>`,
 note:`<p>Singapore · NUS SDE4 · UTC+8 · ${t('평일','Weekdays','平日')} 08:00–18:00 · 5 min</p>
 <p>${t('실별 기록일의 앞 50%에서 학습하고 다음 20%에서 균형 정확도(재실·빈방 감지율 평균)로 방식을 고릅니다. 앞 70%로 다시 학습해 남은 날에 비교합니다.','Fit on the first 50% of dates per room, choose by balanced accuracy (mean recall of both classes) on the next 20%, refit on 70% and test on the remaining dates.','室ごとに最初の50%の日で学習し次の20%の均衡精度（在室と空室の検出率の平均）で選択。70%で再学習後、残りの日で比較します。')}</p>
 <p>${t('야간 조도 피크를 고려해 실내 센서 시각에 8시간을 더한다고 가정합니다. 두 시각 기준의 입력이 모두 있는 구간에서만 비교합니다.','Assumes +8 hours on indoor sensors due to nighttime light peaks. Only bins with complete history under both clocks are scored.','深夜の照度ピークを踏まえ室内センサー時刻に8時間を加える仮定です。両方の時刻で履歴の揃う区間のみ評価します。')}</p>
 <p>Z. D. Tekler et al. · <a href="https://doi.org/10.6084/m9.figshare.19234530.v7">ROBOD v7</a> · L. Candanedo · <a href="https://doi.org/10.24432/C5X01N">UCI</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · <a href="https://doi.org/10.5281/zenodo.24363981">Lura et al.</a></p>`}
}
