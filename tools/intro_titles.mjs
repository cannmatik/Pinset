// Prepare the two editable Hyperframes leaders for the 24 fps Godot capture.
import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const gsap = process.argv[2]
if(!gsap) throw Error("Pass a local gsap.min.js as the first argument")
for(const turn of [true,false]){
  const [w,h,seconds,id]=turn?[1080,1920,3.5,'turn']:[1920,1080,2.5,'logo']
  const folder='.godot/film-'+id
  mkdirSync(join(folder,'assets/fonts'),{recursive:true})
  copyFileSync(gsap,join(folder,'assets/gsap.min.js'))
  copyFileSync('assets/ui/pinset_boot_splash.png',join(folder,'assets/logo.png'))
  copyFileSync('assets/fonts/Jersey20-Regular.ttf',join(folder,'assets/fonts/game.ttf'))
  writeFileSync(join(folder,'index.html'),`<!doctype html><html lang="tr"><meta charset="utf-8"><title>PİNSET</title>
<style>
@font-face{font-family:Game;src:url('assets/fonts/game.ttf')}
body{margin:0;background:#24170e}
#root,.clip{position:absolute;inset:0;width:${w}px;height:${h}px;overflow:hidden}
.clip{display:grid;place-content:center;justify-items:center;gap:44px;box-sizing:border-box;padding-bottom:${turn?176:0}px}
img{image-rendering:pixelated}
#message{font:88px/.92 Game;color:#ffe6b2;letter-spacing:1px;text-align:center}
#cue{width:820px;height:820px;display:grid;justify-items:center;align-content:center;gap:8px}
#ticks{display:grid;width:220px;height:190px}
#ticks b{grid-area:1/1;font:184px/1 Game;text-align:center;color:#ffbd42;text-shadow:0 8px #853e1d}
strong{color:#fabe49;font-weight:400}
</style>
<script src="assets/gsap.min.js"></script>
<body><main id="root" data-composition-id="${id}" data-width="${w}" data-height="${h}" data-start="0" data-duration="${seconds}">
<div id="panel" class="clip" data-track-index="1" data-start="0" data-duration="${seconds}">
${turn?`<div id="cue"><svg width="368" height="368" viewBox="-6 -6 92 92" shape-rendering="crispEdges">
<path transform="translate(-5,-4)" fill="#ffba3d" d="M6 33H3V19H6V25H9V20H12V15H16V11H22V8H30V5H41V8H31V11H23V14H17V18H14V23H11V28H10V30H18V33Z"/>
<g id="phone"><path fill="#a76530" d="M25 14H55V17H58V66H55V69H25V66H22V17H25Z"/>
<path fill="#ffce70" d="M25 12H55V15H58V64H55V67H25V64H22V15H25Z"/>
<path fill="#3b2112" d="M25 18H55V60H25Z M36 14H44V16H36Z M38 62H42V65H38Z"/>
<path fill="#fff0bc" d="M37 40H43V46H46V49H34V46H37Z"/>
<path fill="#e68a32" d="M31 41V35H34V32H37V30H43V32H46V35H49V41Z"/>
<path fill="#ffe7a1" d="M34 36H37V39H34Z M39 32H42V35H39Z M44 36H47V39H44Z"/></g></svg>
<div id="message">Telefonu <strong>sola</strong><br>çevirin</div>
<div id="ticks"><b id="three">3</b><b id="two">2</b><b id="one">1</b></div></div>`:`<img id="brand" src="assets/logo.png" width="1280" height="960" alt="PINSET Mushroom Empire">`}
</div></main>
<script>
const tl=gsap.timeline({paused:true})
tl.fromTo('#panel',{opacity:${turn?.82:0}},{opacity:1,duration:${turn?.28:.7},ease:'sine.inOut'},0)
${turn?`
tl.to('#phone',{rotation:-90,svgOrigin:'40 40',duration:.84,ease:'power2.inOut'},.44)
tl.to('#cue',{rotation:90,duration:1.05,ease:'power2.inOut'},1.32)
tl.to('#cue svg',{opacity:0,duration:.24},1.42)
tl.to('#message,#ticks',{y:-154,duration:.8,ease:'sine.inOut'},1.54)
;['#three','#two','#one'].forEach((name,i)=>{
  tl.fromTo(name,{opacity:0,scale:.65},{opacity:1,scale:1,duration:.16,ease:'back.out(2)'},.25+i)
  tl.to(name,{opacity:0,duration:.08},1.17+i)
})`:""}
tl.to('#panel',{opacity:0,duration:.42,ease:'sine.inOut'},${seconds-.42})
window.__timelines=window.__timelines||{};window.__timelines['${id}']=tl
</script></body></html>`)
}
