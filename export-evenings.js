'use strict'
// node export-evenings.js Occupancy_Estimation.csv > ../room-intelligence/measured-evenings.js
// The UCI table is numeric with unquoted timestamps. Pin the training and first check days.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const replay=require('./room')
const source=vm.runInNewContext(fs.readFileSync(__dirname+'/room-data.js','utf8')+'\nroomRecords')
function evenings(csv){
 const [first,...lines]=csv.trim().split(/\r?\n/)
 assert.equal(lines.length,10129)
 const fields=first.split(',')
 const keys=['Date','Time','S1_Light','S2_Light','S3_Light','S4_Light','S5_CO2','Room_Occupancy_Count']
 const ix=keys.map(k=>fields.indexOf(k))
 assert.ok(ix.every(i=>i>=0))
 const rows=lines.map(line=>{
  const cols=line.split(',')
  assert.equal(cols.length,fields.length)
  const [date,time,...values]=ix.map(i=>cols[i])
  assert.match(date,/^\d{4}\/\d\d\/\d\d$/)
  assert.match(time,/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/)
  assert.ok(values.every(x=>x.trim()!==''&&Number.isSafeInteger(+x)&&+x>=0))
  assert.ok(+values[5]<=3)
  return [date.replaceAll('/','-')+' '+time,...values.map(Number)]
 })
 assert.equal(JSON.stringify(rows.slice(0,4241)),JSON.stringify(source))
 const train=rows.slice(0,1462),out={}
 for(const [date,n] of [['2017-12-23',2779],['2017-12-25',1716],['2018-01-10',997]]){
  const test=rows.filter(row=>row[0].startsWith(date))
  assert.equal(test.length,n)
  assert.ok(test.every((r,i)=>!i||r[0]>test[i-1][0]))
  const runs=replay.intervals(replay.estimate(train,test))
  const start=16*3600,end=21*3600
  assert.ok(runs[0][0]<=start&&runs.at(-1)[1]>=end)
  out[date]=runs.filter(([a,b])=>a<end&&b>start).map(([a,b,p,c])=>[Math.max(a,start),Math.min(b,end),p,c])
 }
 return out
}
if(require.main===module){
 const data=evenings(fs.readFileSync(process.argv[2],'utf8'))
 console.log('// Derived from Singh & Chaudhari (2018), Room Occupancy Estimation, https://doi.org/10.24432/C5P605')
 console.log('// CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · export-evenings.js in Occupancy Engine')
 console.log('// 16:00–21:00 local. Start, end, light estimate trained on 22 Dec 2017, observed count. Gaps over 60 s are null.')
 console.log('const measuredEvenings='+JSON.stringify(data))
 console.log("if(typeof module!=='undefined')module.exports=measuredEvenings")
}
module.exports=evenings
