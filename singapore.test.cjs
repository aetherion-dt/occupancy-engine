const assert=require('node:assert/strict')
const {records}=require('./singapore-check')
const rooms=Object.values(require('./singapore-data'))
assert.equal(rooms.length,5)
for(const r of rooms){
 assert(r.validationStart<r.cut&&r.cut<r.last&&r.eligible>r.scored)
 for(const m of [r.local,r.light,r.transfer,r.original]){
  assert.equal(m.tp+m.tn+m.fp+m.fn,r.scored)
  assert.equal(m.tp+m.fn,r.light.tp+r.light.fn)
 }
 assert(['light','local'].includes(r.chosen))
}
const header='timestamp,illuminance [lux],indoor_co2 [ppm],occupant_presence [binary]'
const rows=[['05','00'],['05','08'],['07','08']].flatMap(([d,h])=>
 ['00','05','10','15'].map(m=>`2021-10-${d} ${h}:${m} +08:00,${h==='00'?22:80},480,1`))
const test=records([header,...rows].join('\n'),480)
assert.equal(test.length,8)
assert.equal(test[3].x[0],22)
assert.equal(test[7].x,null)
