'use strict'
// Node only. Only derived, labelled intervals enter scoring. Inputs stay outside the web bundle.
const fs=require('node:fs'), crypto=require('node:crypto'), path=require('node:path')
const {samples,midpoint,fit,metrics,countModel}=require('./field-model')
const assert=require('node:assert/strict')
const hashes={
 'datatraining.txt':'b2c4d0ce2b9e4e453c476f7125ef31aeec2d1f5c7f5572d0e80de3df6521ab56',
 'datatest2.txt':'d026d1bd5aeccd4aff4f3b3710d48e40613bd5fc370db7e61bbdcaa50d985095',
 'dataset__2023_02_27__2023_12_31.csv':'1c9b6197294e89da864cfac69e0d25165ed95da27a17c318518d0a0e010c5464'
}
function read(dir,name) {
 const bytes=fs.readFileSync(path.join(dir,name))
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hashes[name],name)
 return bytes.toString('utf8').trim().split(/\r?\n/)
}
function number(s){
 if (s==='#N/A') return null
 if (s==null||!s.trim()||!Number.isFinite(Number(s))) throw Error('Invalid reading')
 return Number(s)
}
function row(stamp,time,light,ppm,lamp,count,active=null) {
 if (!Number.isInteger(stamp)||count!==null&&(!Number.isInteger(count)||count<0)) throw Error('Invalid sample')
 return {stamp,time,light,ppm,lamp,active,count,label:count===null?null:Number(count>0)}
}
function working(records,step) {
 const features=samples(records,step)
 const output=[]
 for(let i=0;i<records.length;i++){
  const {stamp,time,count,label}=records[i],date=time.slice(0,10)
  const day=new Date(date+'T00:00:00Z').getUTCDay()
  const minute=Number(time.slice(11,13))*60+Number(time.slice(14,16))
  if(day>=1&&day<=5&&minute>=480&&minute<1080)
   output.push({date,minute,stamp,count,label,x:features[i]})
 }
 return output
}
function belgium(dir,name) {
 const lines=read(dir,name)
 // Some records end at :59. Snap to the nearest minute, then check the entire sequence.
 return working(lines.slice(1).map((line,i)=>{
  const [,time,,,light,ppm,,y]=line.replaceAll('"','').split(',')
  const stamp=Math.round(Date.parse(time.replace(' ','T')+'Z')/60000)
  const wall=new Date(stamp*60000).toISOString().slice(0,16)
  return row(stamp,wall,number(light),number(ppm),null,number(y))
 }),1)
}
function aalborg(dir){
 const [header,...lines]=read(dir,'dataset__2023_02_27__2023_12_31.csv')
 const names=header.split(';'),rooms=Object.fromEntries([...'ABCDEF'].map(k=>[k,[]]))
 const ix=Object.keys(rooms).map(k=>[k,...['Light__level__ceiling','Sensor__CO2','Light__on_off_signal','People__amount','Room__active']
   .map(key=>{const j=names.indexOf('Room'+k+':'+key);assert.ok(j>0);return j})])
 let last
 for(const line of lines){
  if(/^;+$/.test(line))continue
  const values=line.split(';'), time=values[1], stamp=Date.parse(time)/60000
  if(last!=null)assert.equal(stamp-last,5)
  last=stamp
  for(const [k,l,c,s,y,a] of ix)rooms[k].push(row(stamp,time,number(values[l]),number(values[c]),number(values[s]),number(values[y]),number(values[a])))
 }
 assert.equal(rooms.A.length,88705)
 return Object.fromEntries(Object.entries(rooms).map(([k,rows])=>[k,working(rows,5)]))
}
const complete=(r,site)=>r.x!==null&&(site==='BE'||(r.x[5]!==null&&r.x[6]!==null))
function train(rows,site){
 const labelled=rows.filter(r=>complete(r,site)&&r.label!==null)
 const light=fit(labelled,[0],1), fusion=fit(labelled,[0,1,2,3,4])
 const models={midpoint:midpoint(labelled),light,fusion}
 if(site==='DK'){
   models.lamp=x=>x?.[5]??null
   models.active=x=>x?.[6]??null
   models.switchFusion=fit(labelled,[0,1,2,3,4,5])
   models.building=fit(labelled,[0,1,2,3,4,5,6,7])
 }
 return {models,n:labelled.length}
}
function evaluate(name,site,rooms,models){
 const rows=[]
 for(const [room,rr] of Object.entries(rooms)){
  for(const r of rr){
   const {date,minute,count,label,x}=r
   const scores={}
   for(const [k,f] of Object.entries(models))scores[k]=complete(r,site)?f(x):null
   rows.push({room,date,minute,label,count,scores})
  }
 }
 const truth=rows.map(r=>r.label)
 const reports=Object.fromEntries(Object.keys(models).map(k=>[k,metrics(truth,rows.map(r=>r.scores[k]===null?null:Number(r.scores[k]>=0.5)))]))
 return {name,step:site==='BE'?1:5,reports,rows}
}
function run(dir,final){
 const dk=aalborg(dir)
 const split=(letters,start,end)=>Object.fromEntries([...letters].map(k=>[k,dk[k].filter(r=>r.date>=start&&r.date<end)]))
 const trainDK=train(Object.values(split('ABCDE','2023-02-27','2023-08-01')).flat(),'DK')
 const trainBE=train(belgium(dir,'datatraining.txt'),'BE')
 const models={...trainDK.models,transfer:trainBE.models.fusion}
 const periods=[evaluate('validation','DK',split('ABCDE','2023-08-01','2023-10-01'),models)]
 if(final) {
  periods.push(evaluate('Belgium','BE',{office:belgium(dir,'datatest2.txt')},trainBE.models))
  for(const k of 'ABCDEF')periods.push(evaluate(k,'DK',split(k,'2023-10-01','2024-01-01'),models))
  periods.push(evaluate('Aalborg','DK',split('ABCDEF','2023-10-01','2024-01-01'),models))
  const counts=Object.values(split('ABCDE','2023-02-27','2023-08-01')).flat().filter(r=>complete(r,'DK')&&r.count!==null)
  const counters={light:countModel(counts,[0]),multi:countModel(counts,[0,1,2,3,4,5,6,7])}
  for(const p of periods.filter(p=>p.name!=='Belgium'&&p.name!=='validation')){
   const valid=Object.values(split(p.name==='Aalborg'?'ABCDEF':p.name,'2023-10-01','2024-01-01')).flat()
      .filter(r=>r.count!==null&&complete(r,'DK'))
   p.counts={}
   for(const [name,fn] of Object.entries(counters)){
    const diffs=valid.map(r=>fn(r.x)-r.count)
    p.counts[name]={n:diffs.length,exact:diffs.filter(x=>x===0).length,
      absolute:diffs.reduce((s,x)=>s+Math.abs(x),0),under:diffs.filter(x=>x<0).length,
      occupiedN:valid.filter(r=>r.count>0).length,occupiedAbs:diffs.reduce((s,x,i)=>s+(valid[i].count?Math.abs(x):0),0)}
   }
  }
 }
 return {training:{DK:trainDK.n,BE:trainBE.n},periods}
}
if(require.main===module){
 const result=run(process.argv[2],process.argv.includes('--final'))
 fs.writeFileSync(process.argv[3],JSON.stringify(result))
 console.log(result.training)
 for(const p of result.periods) for(const [key,r] of Object.entries(p.reports))
  console.log(p.name,key,[r.balanced,r.recall,r.specificity,r.precision].map(a=>a==null?'–':(100*a).toFixed(1)).join(' '),r.tp+r.fn,r.fp,r.fn,r.unlabelled,r.abstain)
}
module.exports={run,working,train,evaluate}
module.exports.aalborg=aalborg
module.exports.belgium=belgium
module.exports.complete=complete
