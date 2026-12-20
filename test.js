const assert=require('node:assert/strict')
const {estimate,simulate,metrics,schedule}=require('./engine')
for(const row of [{ppm:450},{gate:0,ppm:450},{gate:4,camera:9},{gate:0,camera:0,ppm:1100}])
  assert.equal(estimate(row)[0],null)
assert.equal(estimate({gate:0,camera:0})[0],0)
assert.equal(estimate({gate:8,camera:10})[0],9)
assert.equal(metrics([[{value:null,truth:9}]]).mae,null)
for(const mode of ['clean','mixed','loss','bias']){
  const data=simulate(mode)
  assert.equal(data.flat().length,240)
  console.log(mode,metrics(data))
  for(const rows of data){
    const q=schedule(rows)
    assert(q.after<=q.before)
    assert.deepEqual(q.order.slice().sort(),rows.map((_,i)=>i).filter(i=>rows[i].value!==null))
  }
}
assert(simulate('loss').slice(12,32).flat().every(r=>r.value===null))
assert(simulate('bias')[17][2].value===0)
// Exercise the page controller with minimal DOM stand-ins.
const fs=require('node:fs'), vm=require('node:vm')
const nodes={tick:{value:17},mode:{value:'mixed'}}
let advance
const context=vm.createContext({
  document:{getElementById:id=>nodes[id]??={}},
  setInterval:fn=>{advance=fn;return 1},clearInterval:()=>{advance=null}
})
vm.runInContext(fs.readFileSync('engine.js','utf8')+'\n'+fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0],context)
assert.match(nodes.clock.textContent,/12:15/)
nodes.play.onclick()
advance()
assert.equal(nodes.clock.textContent,'12:30')
nodes.play.onclick()
assert.equal(advance,null)
nodes.mode.value='loss'
nodes.mode.onchange()
assert.match(nodes.queue.innerHTML,/전 층 보류/)
vm.runInContext('floor=4;draw()',context)
assert.match(nodes.detail.innerHTML,/5F/)
nodes.tick.value=47
nodes.tick.oninput()
assert.equal(nodes.clock.textContent,'19:45')
