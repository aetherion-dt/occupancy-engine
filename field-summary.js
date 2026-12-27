'use strict'
const fs=require('node:fs')
const {periods,training}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
console.log('// Derived statistics from Melgaard et al. (10.5281/zenodo.10673763) and Candanedo (10.24432/C5X01N), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')
const summary=Object.fromEntries(periods.filter(p=>p.name!=='validation').map(({name,counts,reports})=>[name,{counts,reports}]))
console.log('const occupancyChecks='+JSON.stringify({training,summary}))
