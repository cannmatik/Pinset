// Static navigation component. Render once for local HTML and check it before packaging.
const fs = require('node:fs')
const path = require('node:path')
const site = path.resolve(__dirname, '../site')
const template = fs.readFileSync(path.join(site, 'navigation.html'), 'utf8').trim().replaceAll('\r\n','\n')
const pages = ['index.html', 'icerikler.html', 'gizlilik.html', 'links/index.html']
function sync(write = false) {
  for (const file of pages) {
    const home = file === 'index.html', hub = file === 'links/index.html'
    const data = {
      home: home ? '' : '/',
      current: home ? ' aria-current="location"' : '',
      cta: hub ? 'links_header' : file === 'gizlilik.html' ? 'gizlilik_header' : 'header',
      track: hub ? ' data-track-id="header_home" data-track-group="navigation"' : '',
      source: hub ? 'links' : 'site'
    }
    const html = template.replace(/{{(\w+)}}/g, (_, key) => {
      if (!Object.hasOwn(data,key)) throw Error('Unknown header value '+key)
      return data[key]
    })
    const [header, dialog] = html.split(/\n(?=<dialog id="directory")/)
    const filename = path.join(site, file)
    const before = fs.readFileSync(filename,'utf8').replaceAll('\r\n','\n')
    const after = before.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, () => header)
      .replace(/<dialog id="directory"[\s\S]*?<\/dialog>/, () => dialog)
    if (!dialog || !after.includes(header) || !after.includes(dialog)) throw Error('Missing navigation slot in '+file)
    if (after === before) continue
    if (!write) throw Error('Stale navigation in '+file+'. Run node scripts/site_navigation.cjs')
    fs.writeFileSync(filename,after)
    console.log('Updated', file)
  }
}
if (require.main === module) sync(!process.argv.includes('--check'))
module.exports = sync
