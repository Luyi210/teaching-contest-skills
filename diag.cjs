'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process'),{setTimeout:wait}=require('node:timers/promises');
assert(process.platform==='win32' && process.env.GITHUB_ACTIONS==='true');
const root=process.env.RUNNER_TEMP;
const original=path.join(root,'备赛 测试','XiaoLaoshi');
const token='1234567890abcdef1234567890abcdef';
(async()=>{
 const app=path.join(original,'resources','app');
 const edit=(rel,subs)=>{
  const file=path.join(app,rel);
  let body=fs.readFileSync(file,'utf8');
  for(const [a,b] of subs){assert(body.includes(a));body=body.replace(a,b)}
  fs.writeFileSync(file,body);
 };
 edit('main.cjs',[[`const updates=require`,`
 const diag=(...parts)=>fs.appendFileSync(path.join(process.env.RUNNER_TEMP,'boot.log'),JSON.stringify(parts)+'\\n');
 app.on('web-contents-created',(_,wc)=>{
  wc.on('did-fail-load',(e,n,m)=>diag('load failed',n,m));
  wc.on('did-finish-load',()=>diag('loaded',wc.getURL()));
  wc.on('console-message',e=>diag('console',e.message?.slice(0,140)));
  wc.on('preload-error',(e,file,err)=>diag('preload',err.message));
 });
 global.diag=diag;
 diag('start',process.argv,app.isPackaged,process.defaultApp);
 const updates=require`],[`if(type==='ready'){`,`if(type==='ready'){diag('desk received ready');`]]);
 edit('updates/index.cjs',[['if(!pending)return;', "global.diag('paint',pending,home);if(!pending)return;"],["if(!enabled)return;", "global.diag('enabled',enabled,attempt);if(!enabled)return;"],["}catch{app.exit(2)}","}catch(e){global.diag(e.message);app.exit(2)}"]]);
 edit('pet/index.cjs',[["if(!closed&&valid(w)&&event.senderFrame","global.diag(key,event.senderFrame?.url,pathToFileURL(page).href);if(!closed&&valid(w)&&event.senderFrame"],["if(closed||_event.senderFrame","global.diag('asset',n);if(closed||_event.senderFrame"]]);
 for(const name of ['中文 目录','中文 [目录]','独立窗口']){
  const dir=path.join(root,name,'XiaoLaoshi');
  fs.mkdirSync(path.dirname(dir),{recursive:true});fs.renameSync(original,dir);
  const proc=spawn(path.join(dir,'XiaoLaoshi.exe'),['--update-start='+token,...(name==='独立窗口'?[]:['--workbench'])],{cwd:dir,stdio:'ignore'});
  try{
   const start=Date.now();
   while (Date.now()-start<7000 && proc.exitCode===null && !fs.existsSync(path.join(dir,'.updated-'+token)))await wait(300);
   console.log('Direct restart',name,'receipt',fs.existsSync(path.join(dir,'.updated-'+token)), 'exit',proc.exitCode,'elapsed',Date.now()-start);
  }finally{
    if(fs.existsSync(path.join(root,'boot.log'))){
      console.log(fs.readFileSync(path.join(root,'boot.log'),'utf8').slice(-1800));
      fs.unlinkSync(path.join(root,'boot.log'));
    }
   if(proc.exitCode===null)execFileSync('taskkill.exe',['/F','/T','/PID',String(proc.pid)]);
   await wait(1600);
   fs.rmSync(path.join(dir,'.updated-'+token),{force:true});
   fs.renameSync(dir,original);
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
