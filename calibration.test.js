'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {trial,choose}=require('./calibration')
const {exportRows}=require('./control-inputs')
const data=n=>Array.from({length:n},(_,i)=>({date:i%2?'2023-08-01':'2023-08-02',x:[i%2],label:i%2,count:i%2}))
test('keep the base model without data from both classes and multiple days',()=>{
 const rules={base:()=>1,room:x=>x[0]}
 assert.equal(choose(data(58),rules),'base')
 assert.equal(choose(data(80).map(r=>({...r,date:'2023-08-01'})),rules),'base')
 assert.equal(choose(data(80),rules),'room')
 assert.equal(choose(data(80),rules,true),'room')
})
test('a rule cannot improve its score by abandoning occupied intervals',()=>{
 assert.equal(choose(data(90),{base:()=>1,miss:()=>0}),'base')
})
test('future labels affect scores only and overlapping partitions fail',()=>{
 const train=data(100).map(r=>({...r,date:'2023-07-01'}))
 const check=data(90)
 const final=data(50).map(r=>({...r,date:'2023-10-03'}))
 const base={detect:()=>1}
 assert.throws(()=>trial(train,check,check,base,false))
 const a=trial(train,check,final,base,false)
 const b=trial(train,check,final.map(r=>({...r,label:1-r.label})),base,false)
 assert.equal(a.rule,b.rule)
 assert.notEqual(a.after.balanced,b.after.balanced)
})
test('the lighting controller has no access to labels, lux or switch, and F starts cold',()=>{
 const row={date:'2023-09-01',minute:510,x:[12,451,32,0,0,1,0,0],label:1}
 const decisions=exportRows({A:[row],F:[row]})
 assert.equal(decisions.length,1)
 assert.deepEqual(decisions[0].signal,{motion:0,rise:32})
})
test('calibration compares identical denominators and includes the cold start',()=>{
 const d=vm.runInNewContext(fs.readFileSync(__dirname+'/calibration-data.js','utf8')+'\nsiteCalibration')
 assert.equal(d.F.checked,0)
 assert.equal(d.F.count,'base')
 assert.equal(d.Belgium.rule,'light')
 assert.equal(d.Aalborg.n,21014)
 const errors=d.Aalborg.error.map(x=>(x/d.Aalborg.n).toFixed(3))
 assert.equal(errors.join('/'),'0.473/0.413')
 for(const v of Object.values(d))for(const m of [v.before,v.after])assert.equal(m.tp+m.fp+m.tn+m.fn,v.n)
})
