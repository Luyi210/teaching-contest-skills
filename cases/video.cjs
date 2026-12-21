'use strict'; console.log=console.error=(...args)=>require('node:fs').appendFileSync(process.env.TEST_LOG,require('node:util').format(...args)+String.fromCharCode(10));
// Run in Electron: Electron Windows/tests/video.cjs
// Generates strictly synthetic fixtures in an isolated profile using ffmpeg.
// Pass WIN_VIDEO_FIXTURES to reuse the same folder for a runner without ffmpeg.
'use strict';
const {app,protocol,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'xiaolaoshi-video-'));
app.setPath('userData',profile);
app.commandLine.appendSwitch('no-first-run');
app.commandLine.appendSwitch('disable-background-networking');
protocol.registerSchemesAsPrivileged([{scheme:'fduclip',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true,corsEnabled:true}}]);
const {create}=require('../video/index.cjs');
const {parseRange,selectFile}=require('../video/data.cjs');
const folder=process.env.WIN_VIDEO_FIXTURES||profile;
const make=(name,args)=>{
  const p=path.join(folder,name);
  if(!fs.existsSync(p))execFileSync('ffmpeg',['-hide_banner','-nostdin','-v','error','-threads','1',...args,p]);
  return p
};
const color=(name,n)=>['-f','lavfi','-i',`color=c=${name}:s=320x180:r=10:d=${n}`];
const pix=['-c:v','libx264','-pix_fmt','yuv420p','-preset','ultrafast','-g','10'];
const audio=['-f','lavfi','-i','sine=frequency=400:sample_rate=44100:duration=10'];
app.on('web-contents-created',(e,wc)=>{
  wc.on('did-fail-load',(_,status,error)=>console.error('load error',status,error));
});
app.on('window-all-closed',()=>{});
app.whenReady().then(async()=>{
  const owner=new BrowserWindow({show:false,webPreferences:{sandbox:true}});
  const sent=[],events=[],queue=[];
  const controller=create({openFiles:async()=>queue.shift()||[],getOwner:()=>owner,
    send:(name,...args)=>{sent.push([name,...args]);if(name!=='Studio.progress')events.push([name,...args])}});
  const read=async file=>{
    const id=randomUUID();
    queue.push([file]);
    await controller.handle('readVideo',{id});
    const [name,req,report]=events.at(-1);
    assert.equal(req,id);
    assert.equal(name,'Studio.receive');
    assert.ok(!JSON.stringify(report).includes(file));
    assert.ok(!JSON.stringify(report).includes(path.basename(file)));
    return report
  };
  const win=()=>BrowserWindow.getAllWindows().find(w=>w!==owner);
  try{
    const base=make('lesson.mp4',[...color('black',5),...color('white',5),...audio,
      '-filter_complex',"[0:v][1:v]concat=n=2:v=1:a=0[v];[2:a]volume=enable='between(t,3,6)':volume=0[a]",
      '-map','[v]','-map','[a]','-ac','2','-c:a','aac',...pix]);
    const file=path.join(profile,'课堂里的文件名不得出现在报告.mp4');
    fs.copyFileSync(base,file);
    assert.deepEqual(parseRange('bytes=4-9',10),[4,9]);
    assert.deepEqual(parseRange('bytes=-2',10),[8,9]);
    assert.deepEqual(parseRange('bytes=5-',10),[5,9]);
    assert.equal(parseRange('bytes=10-',10),null);
    assert.equal(parseRange('bytes=0-1,4-6',10),null);
    const src=await selectFile(file);
    const partial=await src.respond(new Request('https://example.invalid/',{headers:{range:'bytes=4-7'}}));
    assert.equal(partial.status,206);
    assert.equal(await partial.text(),'ftyp');await src.close();
    const report=await read(file);
    console.log('Test MP4',report);
    assert.equal(report.ok,true);
    assert.ok(Math.abs(report.duration-10)<.1);
    assert.equal(report.width,320);assert.equal(report.height,180);assert.equal(report.fps,10);
    assert.equal(report.hasAudio,true);assert.equal(report.audioOK,true);
    assert.equal(report.pauseCount,1);
    assert.ok(Math.abs(report.pauses[0].start-3)<=.25 && Math.abs(report.pauses[0].end-6)<=.25);
    assert.ok(report.quietPct>25 && report.quietPct<35);
    assert.ok(report.changes.some(x=>Math.abs(x-5)<.5));
    assert.ok(report.levels[4]<-60 && report.levels[0]>-30);
    assert.equal(report.quietBins.length,100);
    assert.equal(win(),undefined);
    console.log('PASS H264, AAC, 100 ms levels, pause and image change');
    await assert.rejects(controller.review(file,()=>false),/取消/);
    const info=await controller.review(file);
    assert.equal(info.kind,'mp4');assert.equal(info.meta.container,'mp4');
    assert.ok(info.meta.hasAudio && info.meta.video && info.meta.partial && info.meta.width===320);
    assert.equal(win(),undefined);
    const count=events.length;
    await controller.handle('replayVideo',{token:report.token,second:5});
    assert.equal(events.length,count,JSON.stringify(events.at(-1)));
    assert.ok(win()&&win().isVisible());
    const state=await win().webContents.executeJavaScript(`(async()=>({t:document.querySelector('video').currentTime,
       node:typeof require, secret:location.href.includes('mp4'), remote:await fetch('https://example.invalid/').then(()=>true,()=>false)}))()`);
    assert.equal(state.node,'undefined');assert.equal(state.remote,false);assert.equal(state.secret,false);assert.ok(state.t>=4.9);
    win().close();
    await controller.handle('replayVideo',{token:report.token,second:report.duration});
    assert.ok(win()&&win().isVisible());
    win().close();
    queue.push([file]);await controller.handle('seekInnovation',{seconds:2.125,choose:true});
    assert.equal(events.length,count,JSON.stringify(events.at(-1)));
    assert.ok(win()&&win().isVisible());
    const paused=await win().webContents.executeJavaScript(`({paused:document.querySelector('video').paused, t:document.querySelector('video').currentTime,text:document.querySelector('time').textContent})`);
    assert.ok(paused.paused);assert.ok(Math.abs(paused.t-2.125)<.01);assert.equal(paused.text,'00:00:02.125');
    await controller.handle('seekInnovation',{seconds:4.5});
    assert.ok(win().isVisible());
    await controller.handle('seekInnovation',{seconds:14});
    assert.ok(events.at(-1)[1].includes('超出'));assert.equal(win(),undefined);
    await controller.handle('releaseInnovation');
    fs.appendFileSync(file,Buffer.from('changed'));
    await controller.handle('replayVideo',{token:report.token,second:5});
    assert.ok(events.at(-1)[1].includes('原片'));assert.equal(win(),undefined);
    console.log('PASS review metadata, replay, no renderer Node access, cue seek/pause, changed source and beyond duration');
    const mute=make('mute.mp4',[...color('blue',4),...pix]);
    const noAudio=await read(mute);
    assert.ok(noAudio.ok&&!noAudio.hasAudio&&!noAudio.audioOK&&!noAudio.levels.length&&!noAudio.changes.length);
    const rotated=make('rotate.mp4',['-display_rotation','90','-i',mute,'-c','copy']);
    const turn=await read(rotated);
    assert.equal(turn.height,320);assert.equal(turn.width,180);
    const sparse=await read(make('sparse.mp4',['-f','lavfi','-i','color=c=blue:s=96x64:r=1:d=361',...pix]));
    assert.ok(sparse.ok&&sparse.sampleStep===2&&sparse.changes.length===0);
    const long=await read(make('toolong.mp4',['-f','lavfi','-i','color=c=black:s=96x64:r=1/60:d=7201',...pix]));
    assert.equal(long.ok,false);assert.match(long.error,/2 小时/);
    console.log('PASS adaptive frame sampling and 2-hour limit');
    const silent=await read(make('silence.mov',[...color('green',5),'-f','lavfi','-i','anullsrc=r=48000:cl=stereo:d=5','-c:a','pcm_s16le',...pix]));
    assert.ok(silent.audioOK&&silent.format==='MOV'&&silent.quietPct===100&&silent.warnings.some(x=>x.includes('静音')),JSON.stringify(silent));
    const loud=await read(make('hot.mov',[...color('yellow',3),'-f','lavfi','-i','aevalsrc=sgn(sin(2*PI*400*t)):d=3','-c:a','pcm_s16le',...pix]));
    assert.ok(loud.clippedPct>95&&loud.peakDb>=-.1,JSON.stringify(loud));
    const voice=await read(make('voice.mp4',[...audio,'-c:a','aac']));
    assert.ok(!voice.ok);
    const invalid=path.join(profile,'broken.mp4');
    fs.writeFileSync(invalid,'this is not a movie');
    assert.equal((await read(invalid)).ok,false);
    assert.equal((await read('https://example.invalid/video.mp4')).ok,false);
    if(process.platform!=='win32'){
      const link=path.join(profile,'link.mov');fs.symlinkSync(mute,link);
      assert.equal((await read(link)).ok,false)
    }
    const cancelled=randomUUID();
    queue.push([base]);
    const job=controller.handle('readVideo',{id:cancelled});
    await controller.handle('cancelVideo');
    await job;
    assert.ok(!events.some(e=>e[1]===cancelled));
    const started=randomUUID();
    queue.push([base]);
    const running=controller.handle('readVideo',{id:started});
    await new Promise(resolve=>setTimeout(resolve,25));
    await controller.handle('cancelVideo');
    await running;
    assert.ok(!events.some(e=>e[1]===started));assert.equal(win(),undefined);
    console.log('PASS silent track, missing audio, clipping, rotation, MOV, invalid and remote files, cancellation');
  }finally{controller.close();owner.destroy()}
}).then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
