// Offline report. Accept only QA log folders. No profile or save data is read.
const fs = require('node:fs')
const path = require('node:path')
if (!process.argv[2]) throw Error('Pass the .godot/ux-... directory')
const base = path.resolve(process.argv[2])
const rows = []
for (const folder of fs.readdirSync(base).sort()) {
  const dim = folder.match(/^(\d+x\d+)-/)
  if (!dim) continue
  const dir = path.join(base, folder)
  for (const name of fs.readdirSync(dir).filter(n=>n.endsWith('.log'))) {
    const lines = fs.readFileSync(path.join(dir,name),'utf8').split(/\r?\n/)
    const records = key => lines.filter(l=>l.startsWith(key+' ')).map(l=>l.slice(key.length+1))
    const actions = records('TARGET').map(l=>JSON.parse(l))
    const screens = records('SCREEN').map(l=>JSON.parse(l))
    const clicks = records('CLICK').map(l=>JSON.parse(l))
    const errors = lines.filter(l=>/^(?:FINDING |ERROR:|SCRIPT ERROR|BLOCK |REFUSED|MISS )/.test(l))
    const end = lines.find(l=>/^(?:AUDIT_END|CAMPAIGN_OK)/.test(l))
    if (!end) errors.push('No end marker')
    const summary = {size:dim[1],phase:name.slice(0,-4),clicks:clicks.length,errors,end,
      screens:screens.map(([screen,total,miss,pages,bounds])=>{
        const a=actions.filter(t=>t[0]===screen)
        if (a.length!==total || miss!==a.filter(t=>!t[5]).length) errors.push('Incomplete target log '+screen)
        return {screen,total,miss,pages,bounds,belowFold:a.filter(t=>!t[4]).length,
          under48:a.filter(t=>Math.min(t[2],t[3])<48).length,
          under48Scaled:a.filter(t=>Math.min(t[6],t[7])<48).length,
          widest:Math.max(0,...a.map(t=>t[2]))}
      })}
    rows.push(summary)
    if (screens.length) console.log(dim[1],screens.length,'screens', actions.length,'targets',
      ...['miss','belowFold','under48','under48Scaled'].map(k=>k+'='+summary.screens.reduce((n,s)=>n+s[k],0)))
    if (clicks.length && name==='campaign.log') console.log(dim[1],clicks.length,'clicks',end?.split(' lessons')[0],errors.length,'flags')
  }
}
if (!rows.length) throw Error('No QA logs found')
fs.writeFileSync(path.join(base,'summary.json'),JSON.stringify(rows,null,2)+'\n')
console.log(rows.length,'runs,',rows.filter(r=>r.errors.length).length,'with findings')
