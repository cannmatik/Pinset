// Preserve acting, pitch and intentional pauses. Normalize each voice offline.
import {spawnSync} from "node:child_process"
import {existsSync,mkdirSync,copyFileSync,writeFileSync} from "node:fs"
// Original two-chime ferry whistle, distant quay reflections and a soft air attack.
function ferry(file) {
  const rate=24000, data=new Float32Array(rate*3)
  for (const [hz,start,level] of [[166,0,0.104],[207.5,0.047,0.079]]) {
    let phase=0
    for(let i=0;i<data.length;i++){
      const t=i/rate-start
      if(t<0)continue
      const off=Math.max(0,t-1.04)
      const env=(1-Math.exp(-27*t))*Math.exp(-11*off)
      phase+=2*Math.PI*hz/rate*(1-0.037*Math.exp(-24*t)-0.02*off+0.0018*Math.sin(18*t))
      data[i]+=level*env*(Math.sin(phase)+0.57*Math.sin(phase*2)+0.42*Math.sin(phase*3)+0.16*Math.sin(phase*4)+0.13*Math.sin(phase*5))
    }
  }
  const dry=data.slice()
  for(const [ms,gain] of [[115,.17],[247,.13],[332,.08],[419,.066],[547,.052],[680,.038],[855,.024],[1051,.016]]){
    for(let i=ms*24;i<data.length;i++)data[i]+=gain*dry[i-ms*24]
  }
  writeFileSync(file,Buffer.from(data.buffer))
}
const all=["narrator_0","narrator_1","raisa_intro","raisa_note","raisa_first","narrator_2","rifki_intro","narrator_4",
  ...Array.from({length:6},(_,i)=>"story_"+i),...Array.from({length:6},(_,i)=>"rifki_taunt_"+(i+1))]
const requested=process.argv.slice(2)
const tracks=requested.length?requested:all
const root=".godot/newcast/"
mkdirSync(root+"mix",{recursive:true})
for(const id of tracks) {
  if(!all.includes(id)||!existsSync(root+id+".wav"))throw Error("Missing or unknown take "+id)
  const input=["-i",root+id+".wav"]
  let join=""
  if(id==="narrator_0"){
    for(let i=0;i<3;i++)input.push("-i",root+"doubt"+i+".wav")
    ferry(root+"ferry.f32")
    input.push("-f","f32le","-ar","24000","-ac","1","-i",root+"ferry.f32")
    // The selected take has silence at 3.51–3.96 s. Make room after “başlar”.
    join="[0:a]asplit[a][b];[a]atrim=end=3.72,apad=pad_dur=1.12[first];[b]atrim=start=3.72,asetpts=PTS-STARTPTS[rest];[first][rest]concat=n=2:v=0:a=1[lead];[4:a]adelay=3610[horn];[lead][horn]amix=inputs=2:duration=first:normalize=0,apad=pad_dur=0.24[body];[1:a]apad=pad_dur=0.20[q1];[2:a]apad=pad_dur=0.18[q2];[3:a]volume=5dB[q3];[body][q1][q2][q3]concat=n=4:v=0:a=1,"
  }
  if(id.startsWith("rifki_")||id==="story_4")join="bass=f=155:g=3,equalizer=f=2500:t=q:w=1.1:g=1.3,"
  if(id==="rifki_intro" && ["rifki_base","ending_a","snicker"].every(n=>existsSync(root+n+".wav"))){
    // Keep the deliberate wait for a price. Join the punch line in one breath,
    // then the isolated Orus chuckle. Trim the generation tails before joining.
    input[1]=root+"rifki_base.wav"
    input.push("-i",root+"ending_a.wav","-i",root+"snicker.wav")
    join="[0:a]atrim=end=10.33[ask];[1:a]atrim=end=2.64,volume=-2.5dB,apad=pad_dur=0.10[line];[2:a]afade=t=out:st=0.8:d=0.06[laugh];[ask][line][laugh]concat=n=3:v=0:a=1,"+join
  }
  // Keep the beat in the narration stream, so skip/replay also cancel the handoff.
  if(id==="narrator_1")join="apad=pad_dur=0.82,"
  const run=spawnSync("ffmpeg",["-v","error","-nostdin","-y",...input,
    "-filter_complex",join+"highpass=f=48,loudnorm=I=-17.5:TP=-2:LRA=10","-ar","24000","-ac","1","-b:a","96k",root+"mix/"+id+".mp3"])
  if(run.status!==0)throw Error(run.stderr?.toString()||"ffmpeg unavailable")
}
for(const id of tracks)copyFileSync(root+"mix/"+id+".mp3","assets/audio/voice/"+id+".mp3")
