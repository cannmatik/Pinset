// Native Godot capture + Hyperframes leaders. Never stretch or crop the workshop.
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {homedir} from 'node:os'
const body=process.argv[2]
if(!body)throw Error("Pass the 1920x1080 24 fps Godot AVI")
const out=process.argv[3] || join(homedir(),'Downloads')
const landscape=join(out,'Pinset-v1.5-intro-1080p.mp4')
const portrait=join(out,'Pinset-v1.5-Story.mp4')
function encode(inputs,graph,crf,filename){
  const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...inputs.flatMap(f=>['-i',f]),
    '-filter_complex',graph,'-map','[v]','-map','[a]','-c:v','libx264','-preset','veryfast','-crf',crf,'-threads','6','-pix_fmt','yuv420p',
    '-c:a','aac','-ar','48000','-b:a','192k','-movflags','+faststart',filename],{stdio:'inherit'})
  if(r.status!==0)throw Error(filename)
  console.log(filename)
}
encode(['.godot/logo.mp4',body,'assets/audio/bgm/bgm_title_theme.mp3'],
  '[0:v]setsar=1[brand];[1:v]scale=in_range=full:out_range=tv,format=yuv420p,setsar=1,fade=t=in:d=0.4:color=0x24170e[game];'+
  '[brand][game]concat=n=2:v=1:a=0[v];'+
  '[2:a]atrim=duration=2.5,afade=t=in:d=0.22,afade=t=out:st=1.7:d=0.8,loudnorm=I=-22:TP=-3:LRA=9,aresample=48000,asetpts=N/SR/TB[theme];'+
  '[theme][1:a]concat=n=2:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=9,aresample=48000,asetpts=N/SR/TB[a]','15',landscape)
encode(['.godot/countdown.mp4',landscape],
  '[1:v]transpose=clock,setsar=1[film];[0:v]setsar=1[cue];[cue][film]concat=n=2:v=1:a=0[v];[1:a]adelay=3500:all=1[a]','17',portrait)
