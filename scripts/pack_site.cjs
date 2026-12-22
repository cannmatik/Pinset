// Shared static site build. Site-only releases leave the game and admin bundles intact.
const fs = require('node:fs')
const path = require('node:path')

module.exports = function packSite(dest) {
  const site=path.resolve(__dirname,'../site')
  fs.mkdirSync(path.join(dest,'site'),{recursive:true})
  for(const file of fs.readdirSync(site)){
    if(/^(?:(?:field|akis|tercihler|navigation)\.(?:js|css)|(?:newsreader|manrope)[a-z-]*\.(?:woff2|txt)|pinset-(?:mantar-paylasim|paylasim-kare|kurumsal-ikon|v3-avatar|oyun-v3-512)\.png|logo-compact-(?:koyu|acik)\.(?:svg|webp)|logo-stacked-(?:forest-dark|forest-light|apothecary-dark|apothecary-light|gold-foil)-v3\.webp|logo-(?:koyu|acik|mark-dark|mark-light)-v3\.webp|ekip-(?:can|dogac|sude|doga|raisa)\.png|anket-(?:mantar|ambalaj)-[ab]\.webp|hedef-(?:dukkan|icmekan|tabela)\.webp|kadro-(?:can|dogac|sude|doga)\.png|oyun(?:-(?:balkon|harita|sera)(?:-dikey)?)?\.webp|sokak-[0-9a-z-]+\.(?:avif|webp)|besiktas-sokak-loop\.(?:mp3|ogg)|mockup-[0-9a-z-]+\.webp|(?:logo-acik|logo-koyu|logo-stacked-game-v3|logo-seal-circular-forest-v3|logo-wordmark-bespoke-v3|pinset-p-to-logo-v3)\.svg|intro-poster\.png|favicon\.(?:svg|ico)|apple-touch-icon\.png|icon-(?:192|512)\.png|manifest\.json)$/i.test(file))
      fs.copyFileSync(path.join(site,file),path.join(dest,'site',file))
  }
  // Keep corporate OG, adaptive favicons, PWA manifest & mobile touch icons at site root (/) so WhatsApp / Safari share sheets never pull game/YT badge icons.
  if (fs.existsSync(path.join(site, 'pinset-mantar-paylasim.png'))) {
    fs.copyFileSync(path.join(site, 'pinset-mantar-paylasim.png'), path.join(dest, 'og-image.png'))
  }
  if (fs.existsSync(path.join(site, 'pinset-kurumsal-ikon.png'))) {
    for (const rootIcon of ['favicon.png', 'index.apple-touch-icon.png', 'index.icon.png']) {
      fs.copyFileSync(path.join(site, 'pinset-kurumsal-ikon.png'), path.join(dest, rootIcon))
    }
  }
  for (const rootV3 of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'manifest.json']) {
    const srcV3 = path.join(site, rootV3)
    if (fs.existsSync(srcV3)) fs.copyFileSync(srcV3, path.join(dest, rootV3))
  }
  require('./site_navigation.cjs')()
  const home=fs.readFileSync(path.join(site,'index.html'),'utf8')
  const details=fs.readFileSync(path.join(site,'icerikler.html'),'utf8')
  const DRAFT_SLUGS=new Set(['uretim','urunler','tesisimiz'])
  for(const slug of ['','icerikler','gunluk','uretim','urunler','tesisimiz']){
    let pageHtml=slug?details:home
    if(slug==='gunluk'){
      pageHtml=pageHtml
        .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://pinsetmantar.com/gunluk/">')
        .replace(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="https://pinsetmantar.com/gunluk/">')
        .replace(/<title>[^<]*<\/title>/, '<title>Pinset Mantar · Kuruluş Günlüğü</title>')
    }else if(DRAFT_SLUGS.has(slug)){
      pageHtml=pageHtml
        .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="https://pinsetmantar.com/${slug}/">`)
        .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="https://pinsetmantar.com/${slug}/">`)
        .replace('</head>', '<meta name="robots" content="noindex, follow">\n</head>')
    }
    fs.mkdirSync(path.join(dest,slug),{recursive:true})
    fs.writeFileSync(path.join(dest,slug,'index.html'),pageHtml)
  }
  fs.mkdirSync(path.join(dest,'gizlilik'),{recursive:true})
  fs.copyFileSync(path.join(site,'gizlilik.html'),path.join(dest,'gizlilik','index.html'))
  const linksSrc=path.join(site,'links')
  if (fs.existsSync(linksSrc)) {
    fs.mkdirSync(path.join(dest,'links'),{recursive:true})
    for (const file of fs.readdirSync(linksSrc)) {
      const srcPath = path.join(linksSrc, file)
      if (fs.statSync(srcPath).isFile()) {
        fs.copyFileSync(srcPath, path.join(dest, 'links', file))
      }
    }
  }
  fs.copyFileSync(path.join(site,'robots.txt'),path.join(dest,'robots.txt'))
  fs.copyFileSync(path.join(site,'sitemap.xml'),path.join(dest,'sitemap.xml'))
}
