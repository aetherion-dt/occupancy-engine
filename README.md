# Aetherion Occupancy Engine · 재실 관측실

[Compare presence detection across five rooms in Singapore](https://labs.atrn.ai/demo/occupancy-engine/room.html?lang=en&study=SG1#fieldStudy). Choose a lecture room, office or library to compare missed occupants and false alarms after room-level calibration.

![Comparing a transferred rule with locally calibrated light and carbon dioxide rules](docs/singapore-rooms.png)

**Watch in 30 seconds:** [Zero people or no signal? Watch the third floor](https://www.youtube.com/shorts/_3nbOofFBsk) · [한국어](https://www.youtube.com/shorts/7gk-elPMuKQ) · [日本語](https://www.youtube.com/shorts/R4gBGwPqI7c)

Select a pair of bars to inspect that room. Switch the measure to compare the same quantity across rooms. In the [single-room replay](https://labs.atrn.ai/demo/occupancy-engine/room.html?lang=en) the moving cursor follows the recorded clock and the lamp shows the simulated control decision. Sound is off by default.

### Test on later dates at NUS SDE4

Across 6,698 matched five-minute samples, mean balanced accuracy with equal room weights was 53.9% for the Belgian light and CO₂ model and 77.3% for a locally selected rule. Individual results ranged from 63.6% to 93.4%. This is an exploratory replay using presence labels. It cannot validate automatic booking release or unattended lighting control.

Split each room's recorded weekdays chronologically. Fit the light threshold and light plus CO₂ classifier on the first 50% of dates. Select on the next 20% by mean recall of both classes, favoring the simpler rule in a tie. Refit using the first 70% and score the remaining dates, 08:00–18:00 Singapore time. Cut points round down. Missing input or a time gap resets the 15-minute feature history.

The indoor sensors have a nighttime light peak. Compare a hypothetical +8 h shift to the published clock following [Lura et al.](https://doi.org/10.5281/zenodo.24363981). Shift only light and CO₂ using exact timestamps. Presence stays fixed. The original-clock classifier is trained on the original series. Test only intervals with complete inputs on both clocks.

Run `node singapore-check.js /path/to/SupplementaryData.zip /directory/with/uci-files > singapore-data.js`. Inputs are [Z. D. Tekler et al., ROBOD v7](https://doi.org/10.6084/m9.figshare.19234530.v7) and [L. Candanedo, UCI Occupancy Detection](https://doi.org/10.24432/C5X01N) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Only aggregate scores and counts are exported.

[Compare office calibration](https://labs.atrn.ai/demo/occupancy-engine/room.html?lang=en#fieldStudy) in six Aalborg offices and one Belgian office. Switch sites to see when a simpler rule wins. [Data and evaluation](FIELD.md)

![Office-level model selection and count error on measured records](docs/calibration.png)

[Check other offices](room.html?lang=en#fieldStudy) offline from the local checkout.

[Live demo](https://labs.atrn.ai/demo/occupancy-engine/) · [English guide](https://labs.atrn.ai/occupancy-engine/) · [한국어](https://labs.atrn.ai/ko/occupancy-engine/) · [日本語](https://labs.atrn.ai/ja/occupancy-engine/)

[Follow an occupancy estimate into a booking decision](https://labs.atrn.ai/demo/room-intelligence/?lang=en#evenings). The light model is fixed before the three evening windows. Compare its output with recorded headcounts from the [UCI room data](https://doi.org/10.24432/C5P605). The booking schedule is simulated. A gap in the record cannot count as recovered time.

[저녁 3일간 재실 추정과 예약 해제 비교](https://labs.atrn.ai/demo/room-intelligence/?lang=ko#evenings) · [夕方3日分の在室推定と予約解除を比較](https://labs.atrn.ai/demo/room-intelligence/?lang=ja#evenings)

Explore how missing signals change floor occupancy estimates. Play a synthetic working day at 15-minute intervals, inspect conflicting observations, and export a four-sample JSON window. The guided demo uses Korean controls. Select **자동 시연** for a three-step replay. Striped slots mean unknown. Red bars mark people whose floor was counted as zero. A zero estimate alone cannot establish vacancy.

[Replay three adjacent readings](https://labs.atrn.ai/demo/occupancy-engine/?lang=en). At 12:15 on floor 3 the estimate is unknown. At 12:00 and 12:30 it is zero even though the simulation places 10 and 17 people on the floor. Drag across the chart or select a neighboring time to inspect the evidence. The reference counts are synthetic.

![Two false zeros surrounding a missing estimate](docs/adjacent-counts.png)

The first screen keeps the chart, the detection rule and the daily result together. Turn on **움직임 결측 시 0명 보류** to see false zeros fall from 7 to 5 while unknown slots rise from 60 to 64. Floors, gaps, the daily report, rule tests and files are in tabs below. Add `#gaps`, `#day`, `#rules` or `#files` to the address to open one directly.

Open the **미상 구간** tab to compare five floors across 48 quarter-hour slots. At 14:45 the synthetic example has unknown counts on 3F, 4F and 5F. Select a floor to inspect the estimates around the gap. A missing count stays unknown even when another floor has a reading of zero.

Choose a floor and tap the timeline to inspect the estimate beside the simulated headcount. Hatched intervals have no estimate. Step by 15 minutes or replay the day. Inspect the missing-signal interval before using a zero count to change the lights.

![Five-floor occupancy replay and timeline](docs/guided.png)

In **Simulation · Unknown runs**, select the longest interval. In the default scenario, floor 3 has no estimate for 75 minutes from 14:45 to 16:00. The last estimate before the gap is zero at 14:30. The next estimate is 17 at 16:00. Neither value describes the intervening period. Adjacent missing estimates stay together even if the reason changes.

### 두 계수기 동시 누락

시간 그래프 아래에서 출입과 CCTV 인원수가 모두 빠진 연속 구간을 선택한다. 기본 모의 3층의 16:30 누락은 16:15 마지막 추정 15명과 16:45 복귀 시 추정 8명을 비교한다. 주황 선은 누락 구간, 빈 원은 비교한 두 추정값이다. −7명은 두 추정의 차이이며 누락 중 이동 인원은 알 수 없다. 12:15처럼 두 값이 0이고 움직임과 충돌하는 경우는 미상이지만 동시 누락이 아니다.

계수값이 하나 이상 돌아온 시각에 추정이 불가능하면 신호 복귀와 첫 유효 추정을 따로 표시한다. 다른 누락 구간을 넘어 값을 찾지 않는다. 양쪽 값이 없거나 한쪽이 없으면 차이는 비교 불가다. 0명 추정은 유효한 비교값이다.

**Both counters missing** lists simulated intervals without either entry or camera counts. Select a period to jump to its start. The orange line marks the gap. Open circles mark available estimates. If a returning signal still cannot support an estimate, the first usable estimate has its own button. The difference does not measure movement.

**両カウンター欠測**では、入退室とカメラの両方が欠測した模擬区間を選べます。オレンジの線は欠測、白抜きの丸は比較する推定値です。信号が戻っても推定できない場合は、最初の有効な推定を別に表示します。差は移動人数を示しません。

3D 도면 위의 시간 막대에서 사선은 미상, 점은 추정 재개입니다. 좌우 버튼으로 현재 모의 층의 앞뒤 전환 시각을 고릅니다. 기본 3층을 14:45로 맞추고 **16:00 추정 재개**를 누르면 선택한 도면과 방을 유지한 채 17명 추정으로 이동합니다. 재개는 추정값을 다시 계산할 수 있다는 뜻입니다. 그 시각의 입실이나 장비 수리를 뜻하지 않습니다. 키보드로 시간 막대에 초점을 맞추고 방향키를 누르면 15분씩 이동합니다.

Above the 3D view, hatching marks unknown periods and dots mark the first available estimates after them. Jump between transitions without changing the selected room. A resumed estimate does not establish an arrival or a sensor repair.

3D図面の上の時間軸では、斜線が不明、点が推定再開です。部屋を変えずに前後の切り替わりへ移動できます。推定再開は入室や機器の復旧を示すものではありません。

### BIM · 같은 시각의 모의 층 비교

![5개 층의 인원 추정과 신호가 다시 잡힌 시각](docs/level-timeline.png)

**5개 층 비교**를 누르면 도면 2층의 R90, R85, R81, R78, R76에 모의 F1–F5를 순서대로 배치한다. 도면의 층 번호와 모의 층 번호는 독립적이다. 방별 실측 자료는 없다. 사선은 미상, 연한 파랑은 추정 0명이다. 기본 12:15에 F2는 두 계수값이 없고 F3는 두 계수값이 모두 0인데 움직임이 감지된다. 표시나 방 버튼을 선택해 같은 시각의 근거를 대조한다. 시간축을 움직이면 대응 관계는 유지된다.

F2를 선택하면 **이전 12:00 22명**, **현재 12:15 미상**, **다음 12:30 20명**을 나란히 볼 수 있다. 이전·다음 칸을 누르면 도면과 다섯 층의 기준 시각이 함께 바뀐다. 미상 층 수는 현재 시각 기준이다. 기록 밖은 선택할 수 없다.

Select F2 at 12:15. The three cells show 22 at 12:00, unknown at 12:15 and 20 at 12:30. Choose either adjacent time to update all five floors. The unknown floor count refers to the current time only.

12:15にF2を選ぶと、12:00の22人、12:15の不明、12:30の20人が並びます。前後の時刻を選ぶと5フロアが同時に切り替わります。不明フロア数は現在時刻の集計です。

각 방 버튼의 막대 3개는 15분 전·현재·15분 후의 모의 층 추정값이다. 사선과 물음표는 미상, 짧은 바닥선은 추정 0명, 빈 칸은 기록 밖이다. 도면의 증감은 직전과 현재 모두 추정할 수 있을 때만 표시한다. ? 표지는 미상 시작, ↻는 추정 재개다. 12:15에 F2를 선택하고 12:30을 누르면 22명 → 미상 → 20명 중 마지막 시점으로 이동한다. 미상에서 20명으로 돌아온 것은 20명 유입을 뜻하지 않는다. 층간 이동은 측정하지 않으며 미상 층을 0명으로 합산하지 않는다.

**Compare 5 floors** places one simulated floor in each of five example rooms on plan 2F. Select a floor marker or room button to inspect its inputs. Hatching means unknown, pale blue means an estimated zero. These are simulated floor counts, not room measurements. Bars show the previous, current and next estimates at 15-minute intervals. A short baseline means zero, hatching means unknown and a blank lies outside the day. Map badges compare the current estimate with the previous one. A question mark marks a new gap and ↻ a resumed estimate. Neither tracks movement between floors.

**5フロア比較**では、図面2階の5室に模擬フロアを1つずつ割り当てます。図面の印か部屋ボタンを選ぶと判定根拠を確認できます。斜線は不明、水色は推定0人です。各室の実測値ではありません。棒は左から15分前・現在・15分後の推定です。下端の短い線は0人、斜線は不明、空欄は記録外です。図面には直前との増減、不明開始（?）、推定再開（↻）を表示します。階をまたぐ移動は測定していません。

![Selected interval with estimates before and after the gap](docs/unknown-runs.png)

모의 실험에서 **연속 미상**의 첫 구간을 선택하면 3층의 추정이 끊긴 75분이 강조됩니다. 직전 추정값 0명과 직후 추정값 17명만으로 이 시간대의 인원을 알 수 없습니다. BIM 보기는 선택한 가상 층의 인원을 실제 도면의 한 공간에 배치해 보는 실험입니다.

The external library link opens a separate public source. No library measurements are imported. The model uses generated observations and does not access a camera or identify anyone. MIT license.

**출입 기록과 CCTV에 모두 0명으로 나오면 그 층에 아무도 없다고 봐도 될까?**

건물 운영 담당자와 센서 개발자가 층별 재실 추정(occupancy estimation) 규칙을 비교하는 합성 데이터 데모다. 익명 출입 집계, CCTV 인원수, CO₂와 움직임을 함께 검토하는 센서 융합(sensor fusion) 방식으로 **0명과 미상**을 구분한다. 판정을 보류할 때 오탐과 미탐이 얼마나 줄고 청소 대상에서 몇 층이 빠지는지 같은 입력으로 확인할 수 있다.

![복합 장애 시나리오의 12시 15분 화면. 3층은 두 계수기가 0명이지만 움직임이 감지돼 미상이며, 청소 순서는 4층, 5층, 1층이다.](docs/occupancy.png)

**화면 읽기** · 3층의 합성 정답은 13명이다. 두 계수기가 모두 0을 보고했지만 움직임이 감지돼 판정을 보류했다. 주황색 사선으로 표시한 2층과 3층은 청소 순서에서 빠진다. 차트의 막대는 합성 인원, 초록 점은 추정값, 주황색 사선은 미상 구간이다. 사람이 있는데 0명으로 추정한 시간은 막대를 붉게 칠한다.

## [BLE lighting receivers](https://labs.atrn.ai/demo/occupancy-engine/campus/scale.html?role=desk)

Expand the BLE panel for the selected floor. Compare 18 zones with three simulated receivers per zone. A conflicting signal flags the zone for review without changing the measured headcount range.

The [shared adapter](https://github.com/aetherion-dt/building-gym/blob/main/lighting/ble.js) runs offline. This demo does not scan phones, connect to live equipment or send commands. Receiver observations are independent of person counts. Run `node campus/ble-test.js` to check reporting gaps, duplicate records and conflicting observations.

## [Occupancy and missing signals](https://labs.atrn.ai/demo/occupancy-engine/campus/scale.html?role=desk)

The map draws one bar for each of 100 floors. The hatched share of a bar has no count. Tap a floor, search for one such as `C48`, or follow the priority list. The bar at the bottom moves through 48 quarter-hour snapshots and shows unknown zones for the floors on screen.

At 12:15 floors C2, C21 and C40 lost both counters in all 18 zones, so the page points to the floor network first. Type on-site counts into the empty zones or fill in the simulated ones. The range narrows from 0–168 to 77 people while the sensor records stay unchanged. Press Enter to move to the next zone.

This interactive example uses simulated operations. It sends no commands to building equipment. · 재실 추정과 관측 누락

[![Occupancy and missing signals](docs/campus.jpg)](https://labs.atrn.ai/demo/occupancy-engine/campus/scale.html?role=desk)

## [Five floors by role](https://labs.atrn.ai/demo/occupancy-engine/campus/) · 역할별 화면

The same moment looks different to the control desk, staff on site, the owner, a tenant and a visitor. At 12:15 floor 3 is unknown. The desk sends someone to check, the on-site view records 13 people, and visitors then see the floor in their list. At 12:30 both counters read zero while 17 simulated people are there, so visitors are not sent to that floor first. On-site counts stay in the browser tab and never overwrite a sensor estimate.

Addresses carry the moment. `campus/index.html?role=field&at=12:30&floor=3` opens the on-site view and `index.html?at=12:30&floor=3#gaps` opens the same point in the analysis page.

## Recorded room occupancy replay · 실측 기록 재생

Would sensor-based lighting leave someone in the dark? [room.html](room.html) applies a lighting rule to one measured day in one room. Choose how many readings confirm that someone is inside and how long to wait before switching off. With two readings and five minutes, the lights stay off for 30 seconds after someone walks in at 11:49 and burn in an empty room for 11 min 14 s. The strip shows the whole day. Press either result to jump to the moment.

The tabs hold the switch-off comparison, count errors, arrivals, a check plan and the data notes. Open **인원 오차** and choose the two-person row to inspect the first count error at 12:49. An address such as `room.html?at=15:26:46&rule=3&delay=0#events` opens one reading, rule and tab. Run `node room.test.js` to reproduce the comparison. `node export-day.js` writes the same day as runs of estimate and count, with every gap over 60 seconds left unknown. [Room Intelligence](https://labs.atrn.ai/demo/room-intelligence/index.html#measured) uses those runs to test when a booked but empty room can be released. The separate five-floor simulation uses synthetic inputs.

![At 12:49 the room record shows two people and the light-based estimate shows one](docs/room.png)

12월 22일 1,462건에서 인원별 조도 평균을 구하고 다음 날 2,779건을 비교했다. 빈 방은 1,997건 중 1건, 재실은 782건 중 192건에서 인원수가 달랐다. 기록 인원 2명인 398건 중 192건이 오차를 보였다. 한 방의 하루 평가이며 개별 출입 횟수나 다른 건물의 정확도를 뜻하지 않는다.

재생 전에 날짜별 행 수, 시각 순서, 센서값과 인원 범위를 확인한다. 브라우저가 SHA-256을 지원하면 4,241행의 값 전체를 배포 기준값과 대조한다. 불일치 시 재생과 평가를 중단하며 지원하지 않는 환경은 형식만 확인했다고 표시한다. 이 검사는 저장본 변경을 확인하는 용도이며 센서 정확도를 보증하지 않는다.

오판 비용 비교에서는 즉시·연속 2회·연속 3회 확인을 같은 기록에 적용한다. 오탐과 미탐의 표본당 가중치는 각각 조절할 수 있다. 인원수 자체의 오차와 별도로 빈 방 여부만 평가하며 점수는 실제 금액이 아니다.

**조도 센서 민감도.** 재생 화면에서 ‘조도 센서 하나를 빼면 판정이 달라질까?’를 펼친다. 한 채널을 제외한 세 조도값으로 거리를 다시 계산하고 기존 결과와 비교한다. 조도 2를 제외하면 2,779건 중 오판 42건이 정답으로, 정답 206건이 오판으로 바뀐다. ‘다음 개선 사례’와 ‘다음 악화 사례’에서 각각 확인할 수 있다. 이 비교만으로 센서 고장이나 제거 필요성을 판단할 수 없다.

**시간대별 비교.** 조도 2를 선택하고 비교 시간대를 13시와 19시로 바꾸면, 각 117건에서 센서 제외 전후의 오판 건수가 각각 54→117건과 101→76건으로 달라진다. 개선·악화 버튼은 선택한 시간대의 사례만 순회한다. 하루 전체로 돌아가면 필터가 해제된다. 단일 날짜의 결과만으로 시간대별 센서 운영 방침을 정할 수 없다.

**오판 방향 전환.** 조도 2를 제외한 하루 비교에서 과대 추정이 과소 추정으로 바뀐 표본은 55건, 반대는 94건이다. 두 결과 모두 오판이므로 개선·악화 건수에 포함하지 않는다. 방향별 버튼으로 선택 시간대의 사례를 순회한다. 예를 들어 12:59:13의 기록은 2명이고 추정은 3명에서 1명으로 바뀐다.

**연속 오판 탐색.** 오판 방향을 선택하면 같은 방향의 오류가 이어진 구간을 긴 순서로 확인할 수 있다. 일치, 방향 전환, 결측 또는 60초 초과 간격에서 구간을 나눈다. 평가일의 오류 193건은 8개 구간으로 묶인다. 최장 과소 추정 구간을 누르면 19:09:23부터 19:51:46까지 84건이 그래프에 보인다. 42분 23초는 첫 표본과 마지막 표본의 시각 차이이며 관측 사이의 실제 상태를 보증하지 않는다.

**점검 대기시간 비교.** 기록 인원을 이용한 사후 분석이다. 즉시, 5분, 15분, 30분 중 하나를 선택하면 각 연속 오판 구간에서 기준에 도달한 첫 표본으로 이동할 수 있다. 전체 방향에서 5분 기준은 8개 중 4개 구간을 표시한다. 오류 193건 중 40건은 표시 전, 4건은 기준에 도달하지 않은 구간, 149건은 표시 시점 이후(해당 표본 포함)에 속한다. 실제 경보나 대응 효과를 측정하지 않는다.

**하루 점검 한도.** 선택한 오판 방향에서 기준에 먼저 도달한 구간부터 한 번씩 배정한다. 전체 방향·5분 기준·2회 한도에서는 13시대 두 구간이 배정되고 18:47:26과 19:14:29에 기준에 도달한 구간은 한도를 넘는다. 오류 193건 중 기준 도달 전 40건, 기준 미달 4건, 도달 시점부터 배정 구간 33건과 한도 초과 구간 116건이다. 점검 소요 시간과 실제 개선 효과는 반영하지 않았다.

**기록 간격에 따라 점검 시각이 어떻게 바뀔까?** 인원을 많게 잡은 경우와 적게 잡은 경우를 모두 포함하고 대기 시간을 5분, 점검 한도를 하루 2회로 설정하면 60초 기준과 90초 가정을 나란히 비교할 수 있다. 같은 방향의 오류를 90초까지 이어 보면 8개 구간이 5개가 되고 두 번째 배정이 13:43:07에서 18:47:26으로 이동한다. 한도 초과 표본은 116건에서 0건으로 바뀌어도 실제 관측 오류는 193건 그대로다. 공백에 값을 채우지 않으며 두 시각 사이의 연속성은 확인할 수 없다.

**입퇴실 연속 확인과 결측.** 관측값이 없거나 표본 간격이 60초를 넘으면 연속 확인 횟수를 초기화한다. 복구된 관측이 직전 확정 상태와 다르면 필요한 횟수를 다시 채울 때까지 미상으로 처리하고 비용 계산에서 제외한다. 정확히 60초인 간격은 허용한다. 점검 배정 비교의 90초 가정은 이 규칙을 변경하지 않는다.

**재실 상태 전환 비교.** 재생 화면에서 ‘다음 판정 차이’를 누르면 즉시·연속 2회·연속 3회 판정이 서로 다른 시각으로 이동한다. 평가일 2,779개 표본 중 8개에서 차이가 난다. 11:49:16의 첫 입실은 즉시 판정에 먼저 반영되고 2회는 11:49:46, 3회는 11:50:17에 바뀐다. 표에는 앞뒤 기록도 표시하지만 각 판정은 해당 시각까지의 관측만 사용한다.

**인원 변화 우선 확인.** 평가일 기록 인원이 바뀐 8개 시점 중 3개에서 직전 표본 대비 추정 증감이 달랐다. 12:49:00에는 기록이 1명에서 2명으로 늘었지만 추정은 1명에 머물렀다. 15:26:46에는 추정이 먼저 변했고 19:52:16에는 감소 폭이 달랐다. 16:40:18은 직전 관측과 154초 떨어져 비교를 보류했다. 각 행을 선택하면 해당 시각으로 이동한다. 60초 초과 간격과 추정 누락은 비교 보류로 분리한다.

**소등 유예 비교.** 재실 판정(즉시·연속 2회·3회)을 선택하고 0·1·5·10분 유예를 비교한다. 즉시 판정에서 유예를 0분에서 5분으로 바꾸면 부재 중 점등은 1→21표본, 재실 중 소등은 0→0표본이다. 두 조건 모두 소등 전환은 2회다. 첫 부재 판정부터 시간을 세고 재실 복귀 시 취소한다. 결측 또는 60초 초과 공백에서 대기 시간을 초기화한다. 원래 조도 관측을 고정한 모의 비교이므로 실제 조명 제어나 전력 절감량을 나타내지 않는다.

**조명 낭비와 불편 추정.** 재실 판정과 유예시간을 고르고 방 전체 점등 전력을 가정한다. 즉시 판정·5분 유예에서 부재 점등은 643초다. 이 중 재실 오판은 30초, 유예는 613초다. 100 W 가정 시 17.86 Wh에 해당한다. 재실 중 소등은 인원과 시간을 곱한 인·분으로도 표시한다. 앞 표본의 상태를 다음 시각까지 유지하되 60초 초과 간격과 시작 상태 미상은 제외하고 마지막 표본은 연장하지 않는다. 평가 83,949초, 제외 2,411초다. 실제 전력량이나 이용자의 체감 불편을 측정한 값은 아니다.

**시간대별 재실·조명 비교.** A·B·C에서 원하는 세 시간대를 선택한다. 재실 오탐·미탐은 원본 시각의 표본 수로, 부재 점등과 재실 소등은 관측 간격을 정시 경계에서 나눈 시간으로 비교한다. 판정과 소등 유예는 정시에 초기화하지 않는다. 즉시 판정·10분 유예에서 19시대와 20시대의 부재 점등은 각각 464초와 149초다. 60초 초과 공백은 정시를 걸쳐도 양쪽 모두 평가에서 제외한다. 하루의 첫 관측과 마지막 관측 밖의 시간은 합산하지 않는다.

**시간대별 개선 우선순위.** 기준을 연속 3회·5분, 대안을 즉시 판정·0분으로 두면 부재 점등 감소가 가장 큰 구간은 19시대 368초(오판 62초, 유예 306초), 다음은 14시대 367초(오판 61초, 유예 306초)다. 두 조건에서 모두 평가 가능한 시간만 비교하고 재실 중 새로 소등되는 구간이 있는 시간대는 제외한다. 원인별 값은 각각의 순감소다. 하루 전체에 각 정책을 적용한 모의 비교이므로 시간대마다 정책을 전환한 결과나 실제 절감량을 의미하지 않는다.

**Data attribution.** Singh, A. & Chaudhari, S. (2018). [Room Occupancy Estimation](https://doi.org/10.24432/C5P605). UCI Machine Learning Repository. The data in `room-data.js` remain under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected December 22–23, 2017, retained timestamps, four light channels, CO₂ and room counts, normalized dates and converted CSV to JavaScript. The MIT license covers the code.

### 같은 시간대의 재실 기록 비교

UCI 원본 CSV로 `node export-evenings.js Occupancy_Estimation.csv > measured-evenings.js`를 실행하면 2017년 12월 23일과 25일, 2018년 1월 10일의 16~21시 기록을 얻는다. 12월 22일 자료로 정한 조도 기준을 고정해 세 날짜에 적용한다. 관측 간격이 60초를 넘으면 그 구간의 추정값과 인원을 모두 미상으로 표시한다. 출력은 같은 방의 기록이며 예약이나 실제 건물 제어 결과를 포함하지 않는다.

## 빠른 실행

1. 저장소 루트의 [index.html](index.html)을 로컬 브라우저에서 연다. 설치나 서버, 외부 요청이 필요 없다.
2. 기본 화면에서 **복합 장애**와 **3층**을 선택한 상태로 12시 15분의 판정 근거를 확인한다. 재생하거나 시간 막대와 차트를 누르면 관측 시각이 바뀐다. 대시(—)는 결측이다.
3. **12시 30분**으로 이동한다. 감지 유효시간을 **현재만**에서 **15분**으로 바꾸면 3층 판정이 0명에서 미상으로 바뀐다. 직전 구간의 움직임을 근거로 보류하기 때문이다.
4. 하루 평가에서 잘못된 0명 판정과 미상률을 함께 비교한다. 결측 보류를 끈 상태에서 잘못된 0명은 7건에서 4건으로 줄고 미상은 60건에서 70건으로 늘어난다.

모든 수치는 합성 실험 결과다. 현장 출입이나 무인 여부 판단에 사용할 수 없다.

## 합성 입력과 판정

5개 층에서 08시부터 19시 45분까지 15분마다 인원을 사인 곡선으로 생성한다. 정답에서 작은 주기적 오차를 더해 익명 출입 누적 잔여와 CCTV 집계 인원을 만들고 CO₂는 430 + 26 × 인원에 진동을 더한다. 영상이나 개인 기록은 사용하지 않는다. 정답은 판정 함수에서 읽지 않는다.

- 0~40의 정수 계수만 사용한다. 두 값 차이가 4명 이하면 평균을 반올림하고 더 크면 미상이다.
- 한 값만 있으면 양수이고 CO₂가 있어야 한다. 계수가 모두 없으면 미상이다.
- 3명 미만에서 950 ppm 초과 또는 22명 초과에서 500 ppm 미만이면 미상이다. 두 계수가 있으면 CO₂ 결측을 허용한다.
- 두 계수기가 모두 0이고 같은 구간의 별도 움직임 센서가 반응하면 미상으로 보류한다. 기존 CO₂ 판정이 우선한다. 움직임만으로 인원을 계산하지 않는다.
- 합성 움직임은 계수기 출력과 별도로 생성한다. 0부터 시작하는 시간 번호에 층 인덱스의 7배를 더한 값을 k로 둔다. 13의 배수는 결측, 그 외 재실 중 5의 배수는 정지, 빈 층에서 9의 배수는 오작동으로 설정했다. 동일 시간 인덱스를 사용해 오류가 통계적으로 독립이라고 가정할 수 없다.

## 검증과 재현

저장소 루트에서 Node.js 25로 실행한다. 두 실험 모두 고정 입력을 사용하며 난수나 별도 패키지가 필요 없다.

```sh
node test.js
node stillness.js
```

- [회귀 테스트](test.js)는 [판정 엔진](engine.js)의 경계 조건, 계수 중단과 동시 오류, 청소 점수, 모의 DOM에서의 화면 제어와 아래 정책별 집계값을 검사한다.
- [장시간 정지 실험](stillness.js)은 별도 8사례의 첫 판정과 대기시간을 출력한다. 3회 연속 일치 조건에서 오탐 0건, 미탐 1건, 미상 2건이 재현된다.

### 움직임 대조 전후

각 행은 240개 구간이다. 화살표는 같은 입력에서 움직임 대조 전후를 뜻한다. 평균 절대오차는 미상을 제외한다.

| 조건 | 미상률 (%) | 평균 절대오차 (명) | 재실 중 0명 (건) | 빈 층을 재실로 오탐 (건) | 빈 층 추가 보류 (건) |
|---|---:|---:|---:|---:|---:|
| 기본 잡음 | 0 → 2.5 | 0.658 → 0.667 | 3 → 1 | 38 → 38 | 4 |
| 누락과 충돌 | 19.6 → 20.8 | 0.725 → 0.732 | 1 → 0 | 33 → 33 | 2 |
| 전체 계수 중단 | 53.8 → 55.0 | 0.721 → 0.731 | 1 → 0 | 33 → 33 | 2 |
| 3층 동시 오계수 | 20.0 → 25.8 | 1.833 → 1.096 | 17 → 5 | 33 → 33 | 2 |

마지막 두 조건은 누락과 충돌에 11시부터 16시 직전까지 장애를 추가한다. 동시 오계수에서 3층 12시 15분은 움직임 때문에 미상으로 바뀐다. 11시에는 움직임이 결측이고 12시에는 사람이 정지해 CO₂가 모순되지 않으면 기존처럼 0명으로 오판한다. 두 계수기가 같은 양수로 틀린 경우에도 움직임만으로 정확한 인원을 검증할 수 없다.

## 청소 순서 실험

현재 추정 가능한 층만 대상으로 방문마다 같은 시간이 걸린다고 가정한다. 첫 방문 가중치는 방문할 층 수이고 이후 하나씩 줄인다. 각 인원과 가중치의 곱을 합한 점수는 큰 가중치에 작은 인원을 배치하면 최소가 된다. 인접한 역순 쌍을 교환할 때마다 두 인원의 차이만큼 점수가 감소한다. 층 번호순과 같은 대상에서 비교한다.

임계값은 실험용이다. 실제 환기 지연, 출입 누적 드리프트, 층간 이동 비용, 이후 인원 변화와 보류 층의 대기 시간은 모델링하지 않았다. 점수는 실제 시간 절감이나 안전을 보장하지 않는다. 현장 출입 및 무인 여부 판단에 사용할 수 없다.

## 최근 움직임과 결측 보류 비교

복합 장애를 선택하고 감지 유효시간과 결측 보류를 바꾼다. 기본값은 기존의 현재 감지만 사용하며 결측 보류는 꺼져 있다. 시각을 앞뒤로 이동해도 해당 층의 그 시각까지 기록만 사용한다. 마지막 감지 후 경과 시간이 설정값 이하이면 두 계수기의 0명 판정을 미상으로 바꾼다. 정지와 결측은 감지 시각을 갱신하지 않는다. 결측 보류를 켜면 유효한 감지가 없어도 현재 움직임 값이 누락된 0명 판정을 보류한다. 다른 미상 규칙은 그대로 유지한다.

동시 오계수 시나리오에 두 가지 합성 장애를 추가했다. 1층은 08시부터 세 구간 동안 실제 설정 인원과 계수값이 모두 0이며 움직임은 오탐, 결측, 정지 순이다. 3층은 12시 15분부터 감지, 정지, 결측 두 번, 정지 두 번, 감지 순이다. 아래는 같은 240개 구간에 대한 결과다. 빈 층 보류는 모든 원인으로 미상 처리한 빈 층 구간 수다.

| 유효시간 | 결측 보류 | 재실 중 0명 | 빈 층 재실 오탐 | 미상 건수 (비율) | 빈 층 보류 |
|---|---|---:|---:|---:|---:|
| 현재만 | 끔 | 7 | 32 | 60 (25.0%) | 18 |
| 현재만 | 켬 | 5 | 32 | 64 (26.7%) | 20 |
| 15분 | 끔 | 4 | 32 | 70 (29.2%) | 25 |
| 15분 | 켬 | 3 | 32 | 72 (30.0%) | 26 |
| 30분 | 끔 | 2 | 32 | 74 (30.8%) | 27 |
| 30분 | 켬 | 2 | 32 | 75 (31.3%) | 28 |

30분 정책은 1층 08시 오탐의 영향도 08시 30분까지 연장한다. 3층 13시 15분과 13시 30분에는 마지막 감지 후 60분과 75분이 지났고 현재 센서가 정지를 보고해 결측 보류를 켜도 오판한다. 양수 판정은 바꾸지 않아 빈 층 재실 오탐도 그대로다. 이 합성 사례에서 30분에 결측 보류까지 켜면 빈 층 보류만 한 건 늘어난다. 실제 센서의 장애 분포와 보류 비용을 측정하기 전에는 현장 기본값을 정할 수 없다.

## 빈 층을 재실로 판정한 이유

복합 장애에서 현재 감지만 사용하고 결측 보류를 끈 뒤 하단 실험 대상을 바꾼다. 원인 집계는 선택 정책의 오탐 전체를 대상으로 한다. 실험 대상은 비교 행에만 적용한다. 재생과 청소 순서는 선택 정책을 유지한다.

빈 층에서는 합성 계수 잡음의 음수 부분이 0으로 잘리고 양수는 남는다. 두 값의 차이가 4 이하이면 평균을 반올림하므로 0과 1도 1명으로 판정한다. 한 계수만 남았을 때는 CO₂ 값이 있고 기존 모순 기준에 걸리지 않으면 양수 계수를 채택한다.

| 출입 / CCTV 관측 조합 | 1명 추정 | 2명 추정 | 합계 |
|---|---:|---:|---:|
| 출입만 양수, CCTV 0 | 11 | 0 | 11 |
| 출입 0, CCTV만 양수 | 8 | 0 | 8 |
| 모두 양수 | 4 | 5 | 9 |
| 한쪽 결측 | 3 | 1 | 4 |
| 합계 | 26 | 6 | 32 |

아래는 같은 합성 240구간에서 양수 추정값 일부만 바꾼 결과다. 오탐은 빈 층의 양수 판정, 미탐은 사람이 있는 층의 0명 판정이다. 미상은 두 오류에서 제외해 별도로 센다. 감지 시 유지는 현재 움직임이 참이면 추정값을 유지하고 정지와 결측은 미상으로 돌린다.

| 대상 | 처리 | 오탐 | 미탐 | 미상 (비율) |
|---|---|---:|---:|---:|
| 기본 | 유지 | 32 | 7 | 60 (25.0%) |
| 1명 | 0명 | 6 | 9 | 60 (25.0%) |
| 1명 | 미상 | 6 | 7 | 88 (36.7%) |
| 1명 | 감지 시 유지 | 8 | 7 | 84 (35.0%) |
| 1~2명 | 0명 | 0 | 19 | 60 (25.0%) |
| 1~2명 | 미상 | 0 | 7 | 104 (43.3%) |
| 1~2명 | 감지 시 유지 | 3 | 7 | 91 (37.9%) |

1~2명 추정 44건 중 12건은 실제 설정상 재실이다. 모두 미상 처리하면 이 12건도 보류된다. 감지 시 유지하면 재실 2건과 빈 층 29건을 추가로 보류한다. 합성 잡음 범위에 맞춘 비교여서 다른 건물이나 센서에서 같은 감소 폭을 기대할 근거는 없다. 기본 정책은 변경하지 않았다.

## 두 계수기가 여러 번 일치할 때까지 기다리면 빈 층과 사람이 가만히 있는 층을 더 잘 구분할까?

`node stillness.js`로 정책별 요약과 사례별 첫 판정을 출력한다. `node test.js`로 수치와 연속 판정 경계를 검증한다. 기존 재생과 청소 정책에는 적용하지 않는다.

기존 240구간 생성기와 별도로 2시간 동안 한 사람이 움직이지 않는 4사례와 빈 층 4사례를 고정했다. 시작부터 15분 간격으로 9번 관측한다. CO₂는 모두 470 ppm이다. 재실 사례에는 계수 회복, 결측 후 회복, 계속 0명, 지속 불일치를 넣었다. 빈 층에는 두 번의 양수 오계수, 움직임 오작동과 결측, 계속 0명, 지속 불일치를 넣었다.

기본은 기존 추정기가 처음 반환한 유효값을 쓴다. 비교 정책은 기존 판정을 통과하고 두 계수기가 같은 값을 보고해야 한다. 같은 인원이 지정 횟수만큼 연속 관측되면 판정을 종료한다. 결측이나 충돌은 연속 기록을 끊고 인원이 바뀌면 1회부터 다시 센다. 첫 판정이 틀려도 나중에 고치지 않는다.

| 첫 판정 조건 | 빈 층 오탐 / 4 | 재실 미탐 / 4 | 미상 / 8 | 전체 평균 대기(분) | 판정 완료 평균(분) |
|---|---:|---:|---:|---:|---:|
| 기본 | 3 | 3 | 0 | 0 | 0 |
| 계수 일치 1회 | 1 | 3 | 2 | 35.625 | 7.5 |
| 연속 2회 | 1 | 2 | 2 | 52.5 | 30 |
| 연속 3회 | 0 | 1 | 2 | 71.25 | 55 |

전체 평균은 미상에 관측 종료 시점인 120분을 넣은 제한 평균이다. 이후 대기시간은 알 수 없다. 미상 두 건은 재실과 빈 층의 지속 불일치 각 한 건이며 오탐과 미탐에서 제외했다.

3회 조건은 첫 두 관측만 잘못된 사례에서 오류를 피한다. 두 계수기가 동시에 계속 0을 보고하고 움직임도 없으면 재실과 빈 층의 관측열이 동일하다. 이때 3회 조건도 30분 뒤 0명으로 오판할 수 있다. 의도적으로 구성한 소수의 합성 사례라 현장 성능이나 최적 대기시간을 추정할 수 없다.

## 별도 합성 검증군에서 첫 판정 비교

기존 8사례의 결과가 정지 시간과 계수기 회복 시각에 얼마나 민감한지 확인한다. [검증군 생성 코드](validation.js)는 기존 첫 판정 함수와 임계값을 그대로 사용한다. 화면과 기본 입력은 바뀌지 않는다.

```sh
node validation.js
node validation.js --cells
```

첫 명령은 전체와 조건별 집계를, 두 번째는 정책별 첫 판정 448행을 CSV로 출력한다. required 0은 기본, 1~3은 일치 횟수다. 시간은 분이며 Infinity는 관측 종료까지 변화가 없다는 뜻이다.

- 0분부터 120분까지 15분 간격으로 관측한다. CO₂는 470 ppm이다. 정지 종료와 계수기 회복 시각은 각각 0, 15, 30, 45, 90, 120분과 관측 중 변화 없음의 7수준이다. 해당 시점부터 움직임 감지 또는 정상 계수를 적용한다.
- 재실 98건은 두 시간축의 모든 조합에 출입만 오류인 경우와 두 계수기가 동시에 틀린 경우를 각각 적용했다. 오류 중에는 0과 1을 뒤집어 보고한다. 빈 층은 움직임이 없어 정지 시간축을 제외한 14건이다.
- 같은 입력을 네 정책에 적용한다. 각 조건에 같은 가중치를 주므로 정상 시작 등 관측열이 같은 조합도 포함한다. 일부 관측열은 기존 예제와 같을 수 있다. 112건은 독립 표본 수가 아니며 현장 발생률을 반영하지 않는다.

| 조건 | 오탐 / 14 | 미탐 / 98 | 미상 / 112 | 전체 평균 대기(분) | 완료 평균(분) |
|---|---:|---:|---:|---:|---:|
| 기본 | 12 | 36 | 1 | 3.75 | 2.70 |
| 일치 1회 | 6 | 36 | 9 | 33.75 | 26.21 |
| 연속 2회 | 5 | 25 | 20 | 50.63 | 35.54 |
| 연속 3회 | 4 | 16 | 22 | 67.37 | 54.50 |

미상은 오탐과 미탐의 분자에서 제외하고 전체 대기에는 120분으로 넣었다. 완료 평균은 오판을 포함해 첫 판정이 나온 사례만 집계했다.

기존 8사례에서 관찰된 3회 조건의 오탐 0건은 유지되지 않았다. 두 계수기가 함께 틀리면 30분에 세 번째 오류 보고로 판정이 끝날 수 있다. 회복 시각이 30분인 조합에서는 오탐과 미탐이 모두 0건이지만 45분인 조합에서는 빈 층 2건 중 1건이 오탐이고 재실 14건 중 4건이 미탐이다. 미탐 4건 모두 정지가 45분 이상 지속됐다. 센서 오차 크기와 환기 조건은 이번 비교에서 바꾸지 않았다.

## 두 계수기가 함께 틀릴 때 움직임 결측 보류

`node validation.js --motion`은 기존 112건과 그중 두 계수기의 동시 오류가 45분 이상 지속되는 32건을 각각 집계한다. 두 집단은 중복되므로 더하지 않는다. 원본에는 움직임 결측이 없어 같은 관측열에 시계 기준으로 결측을 주입했다. CO₂는 470 ppm으로 유지한다. 판정에는 장애 유형과 회복 시각, 정답을 전달하지 않는다.

두 정책 모두 연속 3회 일치가 필요하다. 비교 대안은 움직임 값이 빠지면 0명과 양수 모두 연속 기록을 초기화한다. 움직임 없음은 유효한 관측으로 인정한다. 화면의 0명 전용 결측 보류와 구분되는 실험이며 기본 설정은 유지한다.

| 동시 오류 32건 | 오탐 / 4 | 미탐 / 28 | 미상 / 32 | 전체 평균 대기(분) | 완료 평균(분) |
|---|---:|---:|---:|---:|---:|
| 결측 없음 · 두 정책 동일 | 4 | 16 | 6 | 59.53 | 45.58 |
| 첫 45분 결측 · 기존 | 4 | 28 | 0 | 30 | 30 |
| 첫 45분 결측 · 보류 | 3 | 9 | 8 | 91.88 | 82.50 |
| 끝까지 결측 · 기존 | 4 | 28 | 0 | 30 | 30 |
| 끝까지 결측 · 보류 | 0 | 0 | 32 | 120 | 산출 불가 |

첫 45분은 0·15·30분 관측이 결측이고 45분에 신호가 돌아온다. 기존 정책은 30분에 오판할 수 있고 보류 정책은 빨라도 75분에 판정한다. 빈 층 4건 중 45분에 계수가 회복된 한 건만 오탐을 피했다. 90분과 120분에 회복되거나 끝까지 회복되지 않은 세 건은 움직임 없음과 잘못된 양수 계수가 함께 유지돼 오탐이 남았다.

전체 112건에서 첫 45분 결측 시 기존 → 보류 순으로 오탐은 4 → 3건(빈 층 14건), 미탐은 28 → 9건(재실 98건), 미상은 16 → 24건, 전체 평균 대기는 58.93 → 89.46분이다. 미상은 오탐·미탐 분자에서 제외하고 전체 평균에 120분을 적용했다. 끝까지 결측이면 보류 정책은 전건 미상이다. 이때 오류 0건은 유효 판정이 없다는 뜻이다. 고정된 합성 결측 구간의 결과만으로 현장 운용 기준을 정할 수 없다.

## 움직임 신호가 끊겼을 때 얼마나 오래 판단을 미뤄야 할까?

`node validation.js --limits`로 전체 112건과 그중 동시 장애 32건을 따로 비교한다. 실험을 시작할 때는 움직임 신호가 없다. 신호가 15·30·45·60·90분 뒤에 돌아오는 경우와 끝까지 돌아오지 않는 경우를 비교한다. 대기 시간은 신호가 처음 끊긴 시점부터 센다. 신호가 돌아와도 남은 시간은 늘어나지 않는다. 마지막 관측까지 두 계수기의 값이 세 번 연속 일치하지 않으면 인원을 미상으로 남긴다. 120분은 기존 관측 종료 기준이다. 이 비교는 화면의 기본 정책에 적용하지 않는다.

동시 장애 32건에서 움직임 신호가 45분에 복구된 경우의 결과다. 오탐과 미탐의 분모는 각각 빈 층 4건과 재실 28건이다. 완료는 오판을 포함하며 미상을 제외한다. 대기는 분 단위 평균이다.

| 한도 | 완료 | 오탐 | 미탐 | 미상 | 전체 대기 | 완료 대기 | 미상 대기 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 30 | 0 | 0 | 0 | 32 | 30 | — | 30 |
| 60 | 0 | 0 | 0 | 32 | 60 | — | 60 |
| 90 | 20 | 3 | 9 | 12 | 80.625 | 75 | 90 |
| 120 | 24 | 3 | 9 | 8 | 91.875 | 82.5 | 120 |

45·60·75분 관측이 모두 있어야 첫 판정이 가능하다. 90분 한도는 120분보다 전체 평균을 11.25분 줄이지만 정확히 판정되던 4건이 미상으로 바뀐다. 전체 112건에서도 같은 복구 조건에서 90분과 120분의 오탐 3건과 미탐 9건은 같고 미상은 각각 36건과 24건이다.

신호가 30분에 돌아오면 60분 한도에서도 전체 112건 중 60건을 판정한다. 끝까지 결측이면 모든 한도에서 전건 미상이며 완료 평균을 산출할 수 없다. 짧은 대기가 빠른 정답을 뜻하지 않는다. 시작 이후 발생하는 반복 결측이나 미상 종료 후 현장 확인 시간은 모델링하지 않았다.

## 공기질 연동과 층별 운영 보고서

[재실 관측실](index.html)에서 층과 시각을 고르고 **JSON 내려받기**를 누른다. [보고서 모듈](report.js)은 선택 시점까지 네 구간의 추정값만 저장한다. 08시 45분 전에는 버튼이 비활성화된다. 기본 복합 장애에서 3층 12시 15분의 출력은 다음과 같다.

```json
{"schema":"occupancy-window-v1","source":"synthetic","zone":"F3","start":"11:30","stepMinutes":15,"counts":[null,null,0,null]}
```

층은 F1~F5, 시작 시각은 첫 구간의 24시간제 HH:MM이며 15분 경계만 허용한다. 네 값은 0~40의 정수 또는 미상인 null이다. 0은 공실 확정이 아니다. **로컬 JSON 읽기**는 64 KiB 이하의 파일을 검증해 미리보기만 표시한다. 추가 필드와 형식 오류를 거부하며 기존 재생 자료를 바꾸지 않는다. 서버로 파일을 전송하지 않는다.

운영 보고서는 선택 정책의 하루 전체를 CSV로 저장한다. 층별로 양수 추정 구간 수를 4로 나누면 이용 시간 하한, 추정 인원 합을 4로 나누면 사람·시간 하한이다. 미상 한 구간마다 상한에 0.25시간과 10사람·시간을 더한다. 추정 가능한 구간의 오차는 이 범위에 반영되지 않는다. 완전성은 추정 가능 구간 수를 48로 나눈 비율이다. 전부 미상이면 피크와 최초 시각은 비워 둔다. 같은 원인의 연속 미상 구간은 종료 시각을 제외한 범위로 묶는다. 층을 선택하고 해당 구간을 누르면 재생을 멈추고 시작 시각으로 이동한다.

화면 하단에서는 하루 보고서와 별개로 모의 사례 112건을 비교한다. 움직임 신호가 돌아오는 시각을 바꾸면 판정 오류와 대기 시간이 어떻게 달라지는지 볼 수 있다. 기본 설정에서는 처음 45분 동안 움직임 신호가 들어오지 않는다.

**전체 기록의 조명 정책 전후 비교.** 연속 3회·5분에서 즉시 판정·0분으로 바꾸면 공통 평가 83,949초에서 부재 점등은 735초에서 30초로, 재실 소등은 92초에서 0초로 줄어든다. 100 W 가정 시 낭비 감소는 19.58 Wh다. 개선 순위에 없는 증가 구간도 포함한다. 한쪽이라도 미상이거나 관측 간격이 60초를 넘는 구간 등 2,411초는 제외한다. 불편은 재실 소등 인·분으로 근사하며 실제 체감이나 전력 사용량을 측정한 값은 아니다.

**누락에 따른 절감 추정 편향.** 위 조건에서 공통 평가만 보면 19.58 Wh 절감이지만, 기록 공백 2,411초를 포함하면 부재 점등 절감 범위는 −47.39 ~ 86.56 Wh로 증가와 감소가 모두 가능하다. 이 기록에서 별도의 판정·인원 미상은 0초다. 60초 이하 간격에서는 알려진 점등 상태를 유지하고 미상인 쪽만 켜짐·꺼짐으로 바꿔 양 끝값을 계산한다. 인원이 미상이면 재실로 인한 차이 0도 포함한다. 긴 공백에서는 ±100 W까지 허용하며 동일 정책 간 차이는 항상 0이다. 기록 밖 시간과 이후 판정으로의 영향은 모형화하지 않는다. 이는 민감도 분석이며 실제 편향이나 통계적 신뢰구간을 뜻하지 않는다.

### 같은 시각에서 신호 하나씩 제외하기

`index.html`의 기본 합성 시나리오에서 3층 12:15의 **제외 실험**을 펼친다. 출입과 영상은 모두 0명이지만 움직임이 감지돼 추정은 미상이다. 움직임을 누르면 0명으로 바뀌며 모의 정답 13명과 비교해 오판으로 표시한다. 출입만 제외하면 교차 확인이 부족해 미상이 유지된다. 같은 버튼을 다시 누르면 복원된다. 3층 08:15의 0명은 모의 공실과 일치한다. 2층 12:15는 두 계수기 모두 누락돼 0명으로 판단할 수 없다.

실험은 재생을 멈추고 현재 표본의 한 입력만 결측으로 바꿔 기존 정책을 다시 계산한다. 최근 움직임은 이전 표본에서 찾는다. 누락된 채널은 선택할 수 없다. 시각·층이나 입력 조건이 바뀌면 선택이 초기화된다. 원래 차트, 보고서와 내보내기는 그대로 유지된다. 모의 정답은 결과 대조에만 쓴다.

`room.html#counts`의 조도 센서 제외 실험은 저장된 실측 기록과 각 추정값의 절대 차이(명)를 같은 표본에서 비교한다. 두 실험 모두 입력 의존성을 보여주며 장비 고장이나 원인을 확정하지 않는다. `node test.js`는 합성 5층 × 48시점 × 4채널과 보류 경계를, `node room.test.js`는 실측 재생 계산을 검증한다.

#### 사람이 있는데도 0명으로 보인 시각 찾기

- **모의 기록**에서 신호 하나를 뺐을 때 결과가 새로 0명 또는 미상으로 바뀌는 시각을 찾습니다. 현재 층에서 모의 인원이 가장 많은 사례를 각각 보여 줍니다. 기본 3층에서 **0명으로 오판**을 누르면 13:00에 CO₂를 뺀 결과가 미상에서 0명으로 바뀝니다. **판단 보류**를 누르면 13:15에 출입 기록을 뺀 결과가 0명에서 미상으로 바뀝니다. 두 시각 모두 모의 인원은 21명입니다.
- **실측 기록**에서 조도 1을 선택하고 하루 전체를 보면 기록과 원래 추정값이 모두 1명 이상인데 센서를 빼자 0명으로 바뀐 표본이 66개입니다. 버튼을 누르면 그중 기록 인원이 가장 많은 16:04:03으로 이동합니다. 기록은 1명이고 추정은 1명에서 0명으로 바뀝니다. 표본 수는 서로 다른 사람 수나 입실 횟수가 아닙니다.

인원이 같으면 이른 시각을 우선합니다. 실측 비교에 필요한 값이 빠진 표본은 제외합니다. 비교할 기록이 없는 경우와 비교했지만 해당 사례가 없는 경우를 구분합니다.

### 방의 기록이 끊긴 동안에도 0명이었을까?

[실측 재생](room.html)에서 **양쪽 0명**을 누르면 00:23:33과 00:24:34에 각각 0명이 기록된 사례로 이동합니다. 두 시각 사이 61초 동안의 인원은 알 수 없습니다. **최장 154초**에서는 16:37:44의 1명과 16:40:18의 2명을 비교할 수 있습니다. 양쪽 버튼은 기록 인원과 추정 인원을 순서대로 표시합니다. 누르면 해당 시각의 조도와 추정 결과를 확인할 수 있습니다.

[공개 실측 자료](https://doi.org/10.24432/C5P605)의 2017년 12월 23일 저장본 2,779건에서 기록 간격이 60초를 넘는 구간은 38개입니다. 재생 시 현재 시각에서 가장 가까운 구간을 표시하며 거리가 같으면 이른 구간을 택합니다. 기록 재개는 장비 복구를 뜻하지 않습니다. 공백의 원인이나 입퇴실 시각을 추정하지 않습니다. `node room.test.js`로 경계와 양쪽 값을 검증합니다.
