// One lockup for website, game and trailer. Run before packaging, or pass --check.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { createRequire } = require('node:module')
const root = path.resolve(__dirname, '..')
const sharp = createRequire(path.join(root, '.godot/webqa/package.json'))('sharp')
const read = file => fs.readFileSync(path.join(root, file))
const origin = 'https://pinsetmantar.com'
const version = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 10)
const wideAlt = 'Pinset amblemi ve ince PİNSET yazısı, orman yeşili zemin üzerinde'
const squareAlt = 'Orman yeşili zemin üzerinde altın ve krem Pinset amblemi'

function imageTags(url, width, height, alt) {
  const props = { '': url, ':secure_url': url, ':type': 'image/png', ':width': width, ':height': height, ':alt': alt }
  return Object.entries(props).map(([suffix, value]) =>
    '<meta property="og:image' + suffix + '" content="' + value + '">')
}

function metadata(html, game, urls) {
  const wide = game ? urls.game : urls.site
  const groups = [
    ...imageTags(wide, 1200, 630, wideAlt),
    ...imageTags(urls.square, 1024, 1024, squareAlt),
    ...imageTags(urls.small, 512, 512, squareAlt)
  ]
  const twitter = ['<meta name="twitter:image" content="' + wide + '">',
    '<meta name="twitter:image:alt" content="' + wideAlt + '">']
  const update = (pattern, lines) => {
    const hits = [...html.matchAll(pattern)]
    if (hits.length !== 1) throw Error('Expected one image block for ' + lines[0])
    const indent = hits[0][1]
    html = html.replace(pattern, () => indent + lines.join('\n' + indent))
  }
  update(/^([ \t]*)<meta property="og:image" [^>]*>(?:\r?\n[ \t]*<meta property="og:image(?::\w+)?" [^>]*>)*/gm, groups)
  update(/^([ \t]*)<meta name="twitter:image" [^>]*>(?:\r?\n[ \t]*<meta name="twitter:image:alt" [^>]*>)?/gm, twitter)
  return html
    .replace(/("image":\s*")https:\/\/pinsetmantar\.com\/site\/pinset-mantar-paylasim\.png[^"]*/g, '$1' + urls.site)
    .replace(/("image":\s*")https:\/\/pinsetmantar\.com\/(?:site\/oyun\.webp|game\/og-image\.png)[^"]*/g, '$1' + urls.game)
    .replace(/("logo":\s*")https:\/\/pinsetmantar\.com\/site\/pinset-kurumsal-ikon\.png[^"]*/g, '$1' + urls.small)
}

async function render({ check = false } = {}) {
  // Rasterize the actual outlines at 4x. No typesetting or external fonts.
  const logo = await sharp(read('site/logo-compact-koyu.svg'), { density: 432 })
    .resize(3360).png().toBuffer()
  const wide = await sharp({create: {width: 4800, height: 2520, channels: 3, background: '#0E2922'}})
    .composite([{input: logo, gravity: 'centre'}]).png().toBuffer()
  const png = await sharp(wide).resize(1200, 630).removeAlpha().png({compressionLevel: 9}).toBuffer()
  const square = read('brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png')
  const small = read('site/pinset-kurumsal-ikon.png')
  const urls = {
    site: origin + '/site/pinset-mantar-paylasim.png?v=' + version(png),
    game: origin + '/game/og-image.png?v=' + version(png),
    square: origin + '/site/pinset-paylasim-kare.png?v=' + version(square),
    small: origin + '/site/pinset-kurumsal-ikon.png?v=' + version(small)
  }
  const save = (file, bytes) => {
    const dest = path.join(root, file)
    if (fs.existsSync(dest) && read(file).equals(Buffer.from(bytes))) return
    if (check) throw Error('Outdated file: ' + file)
    fs.mkdirSync(path.dirname(dest), {recursive: true})
    fs.writeFileSync(dest, bytes)
  }
  for (const file of ['site/pinset-mantar-paylasim.png', 'assets/ui/pinset_thumbnail_og.png',
    'brand/02-sosyal-medya-logo/web/pinset-mantar-paylasim.png']) save(file, png)
  save('site/pinset-paylasim-kare.png', square)
  if (!check && fs.existsSync(path.join(root, 'builds/web'))) save('builds/web/og-image.png', png)
  for (const file of ['site/index.html', 'site/icerikler.html', 'site/gizlilik.html',
    'site/links/index.html', 'web/pinset_shell.html', 'web/intro.html']) {
    save(file, metadata(read(file).toString('utf8'), file.startsWith('web/'), urls))
  }
  console.log('Pinset OG', version(png), png.length, 'bytes | square', version(square), square.length, 'bytes')
  return urls
}

module.exports = render
if (require.main === module) render({check: process.argv.includes('--check')}).catch(error => {
  console.error(error)
  process.exitCode = 1
})
