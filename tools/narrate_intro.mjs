// Production tool only. Read the scripts from the same sources as the game.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs"
const read = path => readFileSync(path,"utf8")
const scenes = [...read("scripts/IntroCutscene.gd").matchAll(/"text": "([^"]+)"/g)].map(m=>m[1].replaceAll("”",""))
const story = JSON.parse(read("scripts/BesiktasStory.gd").match(/const VOICES := (\[.*\])/)[1])
const taunts = JSON.parse(read("data/besiktas_characters_and_quests.json")).characters.find(c=>c.id==="kral_rifki").ui.cozy_quotes
const [setup, lesson] = scenes[1].split("“").map(s=>s.trim())
const actors = {
  Charon:"A wise elderly Turkish storyteller. Deep, resonant bass-baritone, expressive and agile. Calm, intimate epic storytelling, a living memory told by the fire. Keep moving at a flowing natural conversational pace, about 145 words per minute. No trailer voice.",
  Sulafat:"A warm mature woman professor, teaching in an Istanbul classroom. Kind and feminine with a mischievous smile, speaking directly to her students.",
  Orus:"Rıfkı. A heavy-set bearded 55-year-old Istanbul wholesale kingpin with a massive, low, resonant bass voice. Dense, dark chest register, a dry gravelly edge, clipped endings. Speak directly to a junior across your desk. Absolute self-importance and controlled contempt. Measured, unhurried Turkish street diction. Low and firm even when surprised. No sing-song, no shouting, no theatrics, no narration.",
  Fenrir:"An eccentric middle-aged mad scientist. Wiry, reedy, slightly nasal male voice. Conversational, clearly spoken, then quick bursts of delighted manic glee, playful dark wit. Sharp diction, never shouting."
}
const takes = {}
function act(id,voice,source,script,direction) {
  const plain = s=>s.replace(/<(short pause|laugh|laughter)>/g,"").replace(/[^\p{L}]/gu,"").toLocaleLowerCase("tr")
  if(!source || plain(source)!==plain(script)) throw Error("Caption mismatch: "+id)
  takes[id]={voice,source,script,style:"Act in native Istanbul Turkish. Dry studio dialogue only. "+actors[voice]+" "+direction+" Speak only the transcript. No added laughs or breath effects."}
}
const [lead,questions] = scenes[0].split(" Artık ")
act("narrator_0","Charon",lead,"Beşiktaş’ta sabah ilk vapurun düdüğüyle başlar. O sabah dört arkadaşın aklında aynı kaygı vardı…",
  "Speak the first sentence in ONE seamless flowing breath as a native speaker. Connect sabah ilk without any break at all, no silence after sabah. Only pause after başlar. Then soften with concern on kaygı.")
for(const id of ["morning_b","morning_c"]){
  takes[id]={...takes.narrator_0,style:actors.Charon+(id==="morning_b"?" İstanbul Türkçesi. İlk cümleyi tek nefeste, doğal ve seri oku. Sabah ile ilk birbirine bitişik aksın. Sadece başlar kelimesinden sonra nefes al. İkinci cümleye kaygı ve merak kat.":" Speak fluent Istanbul Turkish with an uninterrupted legato opening sentence. Link every single syllable evenly. Strictly no pause on sabah. Tell this story with warmth but mild worry, dry studio dialogue.")}
}
const questionsTR = ("Artık "+questions).match(/[^?]+\?/g).map(s=>s.trim())
if(questionsTR.length!==3)throw Error("Expected three questions")
const worried = "One short question, native Istanbul Turkish. A mature male Turkish storyteller in a warm low bass-baritone now voicing his friends' real anxiety. Intimate, vulnerable, sincerely worried. NO SMILE, no laughter, no sighs. Ask, don't narrate. Dry dialogue only."
const doubts=[
  ["Artık kendi işimizi KURALIM mı?", "Hesitant but heartfelt. Fear of risking your savings. Pitch must jump UP on kuralım and hang high on mı, waiting for reassurance."],
  ["MANTAR işine mi girsek?!","A doubtful second thought. Surge up on işine mi. Lift again on girsek? Genuinely confused, ask for the listener's opinion."],
  ["Peki… NASIL yaparız?!","Sudden anxious concern about how to do it. Short hesitant peki then pitch leaps up with urgency on nasıl and hold the ending high, asking for help."]
]
for(const [i,[text,style]] of doubts.entries()){
  for(const suffix of ["","_alt"]){
    const id="doubt"+i+(i<2?(suffix?"":"_alt"):suffix)
    act(id,"Charon",questionsTR[i],text,style)
    takes[id].style=worried+" "+style+(suffix ? " Endişeli ve tedirgin bir soru! Cümleyi sesini yukarı kaldırarak bitir. Arkadaşından gerçekten yanıt istiyorsun." : "")
  }
}
for(const [id,name] of Object.entries({narrator_1:"Ra İsa",teacher_b:"Ra-i-sa",teacher_c:"Ra.İ.sa"})){
  act(id,"Charon",setup,"Cevabı "+name+" Hoca’nın dersinde buldular. Hoca eline küçük bir mantar aldı.",
    "Pronounce the name in THREE distinct Turkish syllables Ra - i - sa, individually articulated with a clear vowel onset for i, naturally joined. Then give küçük a little weight. Stop and wait.")
}
act("raisa_intro","Sulafat",lesson,"Çocuklar, bu iş SABIR ister… Acele eden ancak KÜF toplar!",
  "Sınıfta en sevdiğin öğrencilere takılıyorsun. Canlı, gülümseyen bir kadın sesi. İlk cümle ciddi bir öğüt, sonra ufak bir muziplik. Gülmeden, sınıfa tatlı sert bir uyarı yap. No chuckle at the end.")
const teacher = JSON.parse(read("data/besiktas_characters_and_quests.json")).characters.find(c=>c.id==="raisa_hoca").ui
teacher.quote_voices.forEach((id,i)=>{
  if(id!=="raisa_intro")act(id,"Sulafat",teacher.cozy_quotes[i],teacher.cozy_quotes[i],"Smile warmly. Ask any question with real curiosity.")
})
act("narrator_2","Charon",scenes[2],
  "Can atölyeyi kurdu, Doğa hasadı planladı, Doğaç miseli hazırladı, Sude ilk siparişi bile almıştı! <short pause> Ama her şey güllük gülistanlık değildi… Haber Fulya Hali’ne ÇOKTAN ulaşmıştı.",
  "One fast sweeping breath, flow from name to name with growing pride, peak on Sude. After the beat, turn ominous on Ama, go lower and quieter, land the warning on çoktan. Can is the Turkish male name.")
act("rifki_intro","Orus",scenes[3],
  "İki raf kurdunuz diye bana rakip mi oldunuz siz? <short pause> Ben… Mantar Kralı Rıfkı. Beşiktaş’ta mantar kaç para, biliyor musun? <short pause> Daha ben söylemedim ki nereden bileceksin! <laugh>",
  "Ağırbaşlı ve kibirlisin. İlk soruyu küçümseyen tok bir sesle sor. İsmini kimsenin unutamayacağı kadar net söyle. İkinci soruda sadece son heceyi hafif kaldır, cevabı bekle. BEN vurgusundan sonra son cümleyi soğuk bir kesinlikle kes.")
const ending = "Daha ben söylemedim ki nereden bileceksin!"
if(!scenes[3].endsWith(ending)) throw Error("Rıfkı ending out of sync")
for(const [id,tag] of [["rifki_intro","laugh"],["ending_a","laugh"],["ending_b","laughter"]]){
  if(id!=="rifki_intro")act(id,"Orus",ending,ending+" <"+tag+">","")
  takes[id].style=takes[id].style.split("No added laughs")[0]+" Son cümleyi TEK NEFESTE, ki nereden arasında hiç durmadan, küçümseyerek söyle. Yalnızca bileceksin bittikten sonra tok, kısa, alaycı bir erkek kahkahası at. Finish with an audible deep mocking chuckle AFTER the last word, absolutely no pause after ki."
}
act("narrator_4","Charon",scenes[4],
  "Doğaç’la Sude’nin balkonunda iki raf ve TEK bir poşet vardı. <short pause> Şimdi sıra SENDE. Raflar’a dokun, ilk poşeti birlikte açalım.",
  "One small beginning. Then address one listener with warm encouragement, an inviting smile, not a command.")
const lines = [
  ["Rıfkı mı? <short pause> Oğlum gibidir. Biraz ÇOK konuşur yalnız…","Start with an amused echo question. Pitch up on Rıfkı, a soft suspended mı? Wait for an answer, then affectionate pride. Deliver the last sentence as a sly aside."],
  ["Ben kimsenin EKMEĞİYLE oynamam evladım… <short pause> Benim oyuncağım KOMPOST!","Pretend to be offended, then spring the punchline with wicked delight. Contrast ekmeğiyle and kompost."],
  ["Siz mantar yetiştiriyorsunuz çocuklar… Ben MANTARCI yetiştiriyorum!","Kindly patronizing at first. Relish the extra syllable in mantarcı, a sudden burst of grandiose pride."],
  ["Alo… Çocuklar Beşiktaş’ı aldı. <short pause> İstanbul’dakilere HABER verin.","Cool calculation on the phone. A little alarm at Beşiktaş, then a sudden decisive order."],
  ["Efendim patron? <short pause> Yok, faturayı görmediler. <short pause> Ne?! Ra-i-sa Hoca mı?!","Keep the same deep timbre but suddenly become deferential. Answer your boss with a deferential rising question. Reassure him quietly, listen. A startled restrained Ne?! Then an incredulous second question. Strong pitch peak on Hoca, light suspended mı, waiting for confirmation."],
  ["Rıfkı… İlk üç partiye sakın dokundum deme! <short pause> DOKUNDUN mu?!","Telaşla Rıfkı’ya soru sor, hemen cevap istiyorsun. Dokundun mu kısmı bir anda çok daha tiz ve yüksek sesli, şaşkınlıkla güvence arıyorsun! Net ve canlı bir soru. ASLA fısıldama."]
]
lines.forEach(([s,d],i)=>act("story_"+i,i===4?"Orus":"Fenrir",story[i],s,d))
const boasts = [
  ["Sektörün yüzde doksan BEŞİ benim… Beşi de rekabet olsun diye duruyor.","Boast under your breath. Then pretend to be generous."],
  [taunts[1],"Emphasize bir tek and savor the word aynada. Finish with a brief smug chuckle."],
  ["Ben fiyatı kâğıda yazmam evladım… SÖYLERİM, gazete basar!","Patronize them. Swagger, savor the last two words."],
  ["Benim kamyonun mazotu sizin CİRONUZ… <short pause> O da rölantide!","Insult your rivals then add a gleeful afterthought."],
  ["Şef SENİ mi aradı?! Vah vah… Demek BANA ulaşamamış.","Disdainful, slightly rising question. Fake pity then a smug put-down."],
  ["İki rafla bana kafa mı tutuyorsunuz? <short pause> Benim şoförün torpidosunda ÜÇ raf var!","Keep iki rafla bana kafa mı tutuyorsunuz in a single breath. Clearly articulate rafla. Stress kafa with an incredulous questioning lift. Deadpan punchline, very low."]
]
boasts.forEach(([s,d],i)=>act("rifki_taunt_"+(i+1),"Orus",taunts[i],s,d))
act("boss_b","Orus",story[4],"Efendim patron? <short pause> Yok, faturayı görmediler. <short pause> Ne?! Ra İsa Hoca mı?!",lines[4][1]+" Three clear syllables Ra, i, sa.")
const out = ".godot/newcast"
mkdirSync(out,{recursive:true})
const ids=process.argv.slice(2)
if(ids[0]==="--check") {
  console.log(Object.keys(takes).length+" caption matches (including alternative takes)")
  process.exit(0)
}
const key=process.env.GEMINI_API_KEY
if(!key) throw Error("Set GEMINI_API_KEY in this process")
for(const id of ids.length?ids:Object.keys(takes).filter(id=>!id.startsWith('morning_') && !id.endsWith('_alt') && !['teacher_b','teacher_c','boss_b','ending_a','ending_b'].includes(id))){
  const {script,style,voice}=takes[id]
  const body = {model:"gemini-3.8-flash-tts",
    input:[{type:"user_input",content:[{type:"text",text:script,annotations:[{type:"speech_metadata",style}]}]}],
    response_format:{type:"audio"},generation_config:{speech_config:[{voice}]},store:false}
  for(let attempt=0;attempt<3;attempt++){
    const r=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
      method:"POST",headers:{"x-goog-api-key":key,"Content-Type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(95000)
    })
    if((r.status===429 || r.status>=500) && attempt<2){
      await new Promise(resolve=>setTimeout(resolve,12000*(attempt+1)))
      continue
    }
    const result=await r.json()
    const audio=result.steps?.flatMap(s=>s.content??[]).find(x=>x.type==="audio")
    if(!audio) throw Error(id+" TTS "+r.status+" "+(result.error?.status??"missing audio"))
    const bytes=Buffer.from(audio.data,"base64")
    if(bytes.toString("ascii",0,4)!=="RIFF") throw Error("Expected WAV")
    writeFileSync(out+"/"+id+".wav",bytes)
    console.log(id,body.model,voice,bytes.length)
    break
  }
}