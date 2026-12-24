const assert=require('node:assert/strict')
const {simulate}=require('./engine')
const {review,pending,choices,trend}=require('./roles')
const moment=require('../moment')

const day=simulate('stress')
const kinds=list=>list.map(x=>x.kind)
const floors=list=>list.map(x=>x.floor+1)

// 12:15 · two floors without a count, one crowded floor.
const noon=review(day[17])
assert.deepEqual(kinds(noon),['busy','unknown','unknown','clear','clear'])
assert.deepEqual(floors(pending(noon)),[2,3,1])
assert.deepEqual(floors(choices(noon)),[4,5])

// 12:30 · both counters on floor 3 read zero while 17 people are there.
const wrong=review(day[18])
assert.deepEqual([day[18][2].truth,day[18][2].value,wrong[2].kind],[17,0,'zero'])
assert.equal(floors(choices(wrong)).at(-1),3)
assert.deepEqual(floors(pending(wrong))[0],3)

// A visit resolves the floor for everyone, but the estimate itself stays unknown.
const visited=review(day[17],[null,null,13])
assert.equal(visited[2].kind,'visited')
assert.equal(visited[2].row.value,null)
assert.deepEqual(floors(pending(visited)),[2,1])
assert.deepEqual(floors(choices(visited)),[4,5,3])
assert.deepEqual(floors(choices(review(day[17],[null,null,24]))),[4,5])
// Nobody there is a finding too, not a missing record.
assert.deepEqual(floors(choices(review(day[17],[null,0]))),[2,4,5])

for(let t=0;t<48;t++)for(const x of review(day[t])){
 assert.equal(x.kind==='unknown',x.row.value===null)
 if(x.count===null)assert(!choices(review(day[t])).some(c=>c.floor===x.floor))
}
// 11:30 to 12:15 · one of four slots lacks a signal on floor 3, two of four on floor 4.
assert.deepEqual(trend(day,17,2),{change:null,lossRate:25})
assert.deepEqual(trend(day,17,3),{change:-2,lossRate:50})
assert.equal(trend(day,0,0).change,null)

// Addresses keep only what differs from the opening moment and ignore bad values.
assert.equal(moment.write(moment.start),'')
assert.equal(moment.write({t:18,floor:0,mode:'loss',ttl:15,hold:true},{role:'field'}),'?role=field&at=12:30&floor=1&mode=loss&ttl=15&hold=1')
for(let t=0;t<48;t++){
 const now={...moment.start,t,floor:t%5}
 assert.deepEqual(moment.read(moment.write(now)),now)
}
assert.deepEqual(moment.read('?at=07:45&floor=9&mode=x&ttl=5&hold=yes'),moment.start)
assert.deepEqual(moment.read('?at=20:00'),moment.start)
assert.deepEqual(moment.read(''),moment.start)

// Every floor counted in the sentence is marked on the board, whatever the reason.
for(let t=0;t<48;t++){
 const list=review(day[t])
 assert.deepEqual(floors(list.filter(x=>x.due)).sort(),floors(pending(list)).sort())
}
assert.deepEqual(floors(review(day[36]).filter(x=>x.due)),[1,5])
assert.equal(visited[2].due,false)
const page=file=>require('node:fs').readFileSync(require('node:path').join(__dirname,file),'utf8')
assert.match(page('roles-view.js'),/x\.due\?' due':''/)
assert.match(page('roles.css'),/#levels \.due\{/)
// The clock bar keeps the bottom edge when a role fills less than one screen.
assert.match(page('roles.css'),/body\{display:flex;flex-direction:column;min-height:100dvh\}/)
assert.match(page('roles.css'),/#controls\{margin-top:auto;position:sticky/)
// A control reached with the keyboard stops above that bar, on both pages that share it.
assert.match(page('roles.css'),/body>:not\(#controls\) :is\([^)]*\[tabindex\]\)\{scroll-margin-bottom:calc\(88px/)
