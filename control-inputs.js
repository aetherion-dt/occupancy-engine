'use strict'
// The lighting trial can only observe room activity and the trend in CO₂.
// Keep reference counts and actual lamp state in separate evaluation fields.
const {aalborg,complete}=require('./field-check')
function exportRows(dk){
 const rows=[]
 for(const [room,rr] of Object.entries(dk))for(const r of rr){
  if(r.date<'2023-08-01'||room==='F'&&r.date<'2023-10-01')continue
  const valid=complete(r,'DK')
  rows.push({room,date:r.date,minute:r.minute,
   signal:valid?{motion:r.x[6],rise:r.x[2]}:null,reference:r.label,lamp:valid?r.x[5]:null})
 }
 return rows
}
if(require.main===module)require('node:fs').writeFileSync(process.argv[3],JSON.stringify(exportRows(aalborg(process.argv[2]))))
module.exports={exportRows}
