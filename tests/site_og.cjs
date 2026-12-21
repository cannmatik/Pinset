// node tests/site_og.cjs [http://127.0.0.1:PORT | https://pinsetmantar.com]
// Check the actual initial HTML, without executing scripts or sending analytics.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {createHash} = require('node:crypto')
const {createRequire} = require('node:module')
const root = path.resolve(__dirname, '..')
const sharp = createRequire(path.join(root, '.godot/webqa/package.json'))('sharp')
const pub = path.join(root, 'builds/web/publish')
const origin = 'https://pinsetmantar.com'
const base = process.argv[2] && new URL(process.argv[2]).origin
const files = fs.readdirSync(pub, {recursive:true}).filter(f => f.endsWith('.html'))
const local = file => fs.readFileSync(path.join(pub, file))
const version = data => createHash('sha256').update(data).digest('hex').slice(0,10)
const urlFor = file => origin + file + '?v=' + version(local(file))
const square = '/site/pinset-paylasim-kare.png'
const small = '/site/pinset-kurumsal-ikon.png'
const wide = '/site/pinset-mantar-paylasim.png'
const game = '/game/og-image.png'
const images = new Map()

async function get(url, type) {
  const uri = new URL(url,origin)
  assert.equal(uri.origin,origin)
  if (!base) return local(uri.pathname.endsWith('/') ? uri.pathname + 'index.html' : uri.pathname)
  const response = await fetch(base + uri.pathname + uri.search, {signal: AbortSignal.timeout(20000)})
  assert.equal(response.status, 200, url)
  assert.equal(response.redirected, false, url)
  assert.ok(response.headers.get('content-type')?.startsWith(type), url + ' ' + type)
  return Buffer.from(await response.arrayBuffer())
}

function asset(url) {
  if (!images.has(url)) images.set(url, (async () => {
    const raw = await get(url, 'image/png')
    assert.ok(raw.equals(local(new URL(url,origin).pathname)), 'Image differs: ' + url)
    const {info} = await sharp(raw).raw().toBuffer({resolveWithObject:true})
    return [info.width, info.height]
  })())
  return images.get(url)
}

async function verify(file) {
  const route = '/' + file.replaceAll('\\','/').replace(/index\.html$/,'')
  const head = (await get(route,'text/html')).toString('utf8').split('</head>')[0]
  const tags = [...head.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)]
  const meta = key => tags.filter(t => t[1] === key).map(t => t[2])
  if (['/admin/','/game/aktar/'].includes(route)) {
    assert.match(meta('robots').join(), /noindex/)
    assert.deepEqual([...meta('og:image'), ...meta('twitter:image')], [])
    return console.log(route, 'noindex, no card')
  }
  const primary = ['/game/','/intro/'].includes(route) ? game : wide
  const urls = [primary, square, small].map(urlFor)
  assert.deepEqual(meta('og:url'), [origin + route], route)
  assert.deepEqual(meta('og:image'), urls, route)
  assert.deepEqual(meta('og:image:secure_url'), urls, route)
  assert.deepEqual(meta('twitter:card'), ['summary_large_image'])
  assert.deepEqual(meta('twitter:image'), [urls[0]])
  assert.deepEqual(meta('twitter:image:alt'), [meta('og:image:alt')[0]])
  const keys = ['og:image', 'og:image:secure_url', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt']
  assert.deepEqual(tags.map(t => t[1]).filter(key => key.startsWith('og:image')), [...keys, ...keys, ...keys])
  for (const [i,url] of urls.entries()) {
    const size = [[1200,630],[1024,1024],[512,512]][i]
    assert.deepEqual(await asset(url), size, url)
    assert.deepEqual([+meta('og:image:width')[i], +meta('og:image:height')[i]], size)
    assert.equal(meta('og:image:type')[i], 'image/png')
    assert.match(meta('og:image:alt')[i], i ? /amblem/i : /PİNSET/)
  }
  for (const [,data] of head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    JSON.parse(data, (key,value) => {
      if (key === 'logo') assert.equal(value, urlFor(small))
      if (key === 'image') assert.ok([urlFor(game),urlFor(wide)].includes(value), value)
      return value
    })
  }
  if (route === '/intro/') await asset('/site/intro-poster.png')
  console.log(route, 'OG 1200×630 + 1024 + 512, Twitter OK')
}

async function main() {
  assert.ok(local(game).equals(local(wide)))
  assert.ok(local(wide).equals(fs.readFileSync(path.join(root,'assets/ui/pinset_thumbnail_og.png'))))
  assert.ok(local(square).equals(fs.readFileSync(path.join(root,'brand/02-sosyal-medya-logo/pinset-sosyal-profil-1024.png'))))
  assert.ok(local('/og-image.png').equals(local(wide)))
  await asset('/og-image.png')
  for (let i=0; i<files.length; i+=4) await Promise.all(files.slice(i,i+4).map(verify))
  console.log(base || pub, files.length, 'HTML files and', images.size, 'image URLs verified')
}
main().catch(err => { console.error(err); process.exitCode = 1 })
