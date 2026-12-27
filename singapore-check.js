'use strict'
// Offline evaluation. The public bundle contains confusion counts, never samples.
const assert=require('node:assert/strict')
const fs=require('node:fs'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const {train,working,belgium}=require('./field-check')
const {metrics}=require('./field-model')
function records(csv,offset){
 const [header,...lines]=csv.trim().split(/\r?\n/)
 const fields=header.split(','),index=name=>{
  const i=fields.indexOf(name)
  assert(i>=0)
  return i
 }
 const light=index('illuminance [lux]'),ppm=index('indoor_co2 [ppm]'),presence=index('occupant_presence [binary]')
 const data=new Map()
 const rows=lines.map(line=>{
  const cols=line.split(',')
  assert.equal(cols.length,fields.length)
  const time=cols[0],stamp=Date.parse(time.replace(' ','T').replace(' ',''))/60000
  assert(Number.isInteger(stamp)&&!data.has(stamp)&&/^[01]$/.test(cols[presence]))
  data.set(stamp,{light:cols[light]===''?null:+cols[light],ppm:cols[ppm]===''?null:+cols[ppm]})
  return {stamp,time,label:+cols[presence]}
 })
 return working(rows.map(r=>({...r,...data.get(r.stamp-offset)})),5)
}
function run(archive,base){
 const bytes=fs.readFileSync(archive)
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'c9ce6b6085d42fe44550fa89dedd25d38feede42e090c552796b84cb7b0b3939')
 const transfer=train(belgium(base,'datatraining.txt'),'BE').models.fusion
 const summary={}
 for(let i=1;i<=5;i++){
  const csv=execFileSync('unzip',['-p',require('node:path').resolve(archive),'combined_Room'+i+'.csv'],{encoding:'utf8',maxBuffer:10000000})
  const shifted=records(csv,480),original=records(csv,0)
  const days=[...new Set(shifted.map(r=>r.date))]
  const cut=days[Math.floor(days.length*0.7)]
  const early=shifted.filter(r=>r.date<cut)
  const models=train(early,'BE').models
  const test=shifted.filter(r=>r.date>=cut)
  const published=new Map(original.map(r=>[r.stamp,r]))
  const common=test.filter(r=>r.x&&published.get(r.stamp).x)
  function score(model,rows){
   return metrics(rows.map(r=>r.label),rows.map(r=>Number(model(r.x)>=0.5)))
  }
  const validationStart=days[Math.floor(days.length*0.5)]
  const initial=train(early.filter(r=>r.date<validationStart),'BE').models
  const validation=early.filter(r=>r.date>=validationStart&&r.x)
  const light=score(initial.light,validation),fusion=score(initial.fusion,validation)
  const chosen=light.balanced!==null&&fusion.balanced>light.balanced?'local':'light'
  const raw=common.map(r=>published.get(r.stamp))
  const rawModel=train(original.filter(r=>r.date<cut),'BE').models.fusion
  summary['SG'+i]={cut,chosen,validationStart,last:days.at(-1),eligible:test.length,scored:common.length,
   transfer:score(transfer,common),light:score(models.light,common),
   local:score(models.fusion,common),original:score(rawModel,raw)}
 }
 return summary
}
module.exports={records,run}
if(require.main===module){
 console.log('// Z. D. Tekler et al., ROBOD v7 (CC BY 4.0), derived counts. doi:10.6084/m9.figshare.19234530.v7')
 console.log('const singaporeChecks='+JSON.stringify(run(...process.argv.slice(2))))
 console.log("if(typeof module!=='undefined')module.exports=singaporeChecks")
}
