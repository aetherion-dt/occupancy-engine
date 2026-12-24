// Write the recorded day as runs of estimate and count: node export-day.js > ../room-intelligence/measured-day.js
const fs=require('node:fs')
const roomReplay=require('./room')
const rows=require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/room-data.js','utf8')+'\nroomRecords')
const runs=roomReplay.intervals(roomReplay(Array.from(rows,r=>Array.from(r))))
process.stdout.write(`// One office room on 23 December 2017 as runs of [from, to, estimated people, recorded people] in seconds of the day.
// null: no sample for more than 60 seconds. Estimates: nearest mean of four light sensors, learned on 22 December.
// Derived with export-day.js in Occupancy Engine from Singh & Chaudhari (2018), Room Occupancy Estimation,
// https://doi.org/10.24432/C5P605, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
const measuredDay=[
${runs.map(r=>JSON.stringify(r)).join(',\n')}
]
if(typeof module!=='undefined')module.exports=measuredDay
`)
