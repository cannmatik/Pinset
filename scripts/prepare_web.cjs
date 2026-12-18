// Only the isolated web build imports photographic backdrops with lossy compression.
// Never change the artist's source files, native imports or project cache.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const stage = path.resolve(process.argv[2])
if (path.dirname(stage) !== path.join(root,'.godot') || !path.basename(stage).startsWith('web-source-'))
  throw Error('Unexpected staging directory')
fs.mkdirSync(stage)
for (const name of ['addons','assets','autoload','data','pandora','scenes','scripts','ui','web',
                    'project.godot','icon.png','icon.png.import','export_presets.cfg']) {
  fs.cpSync(path.join(root,name),path.join(stage,name),{recursive:true})
}
for (const file of fs.readdirSync(path.join(stage,'assets'), {recursive:true})) {
  if (!file.endsWith('.import')) continue
  const name = file.replaceAll('\\','/')
  if (!/^map\/.+\.(png|webp)\.import$/.test(name) && !/^nano_banana_3\/.+\.jpg\.import$/.test(name)) continue
  const p = path.join(stage,'assets',file)
  const settings = fs.readFileSync(p,'utf8')
  fs.writeFileSync(p, settings.replace('compress/mode=0','compress/mode=1')
    .replace(/compress\/lossy_quality=[\d.]+/,'compress/lossy_quality=0.80'))
}
