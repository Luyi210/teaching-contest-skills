'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process'),{setTimeout:wait}=require('node:timers/promises');
assert(process.platform==='win32' && process.env.GITHUB_ACTIONS==='true');
const root=process.env.RUNNER_TEMP;
const original=path.join(root,'备赛 测试','XiaoLaoshi');
const token='1234567890abcdef1234567890abcdef';
(async()=>{
 for(const name of ['中文 目录','中文 [目录]']){
  const dir=path.join(root,name,'XiaoLaoshi');
  fs.mkdirSync(path.dirname(dir),{recursive:true});fs.renameSync(original,dir);
  const proc=spawn(path.join(dir,'XiaoLaoshi.exe'),['--update-start='+token,'--workbench'],{cwd:dir,stdio:'ignore'});
  try{
   const start=Date.now();
   while (Date.now()-start<13000 && proc.exitCode===null && !fs.existsSync(path.join(dir,'.updated-'+token)))await wait(300);
   console.log('Direct restart',name,'receipt',fs.existsSync(path.join(dir,'.updated-'+token)), 'exit',proc.exitCode,'elapsed',Date.now()-start);
  }finally{
   execFileSync('taskkill.exe',['/F','/T','/PID',String(proc.pid)]);
   await wait(1600);
   fs.rmSync(path.join(dir,'.updated-'+token),{force:true});
   fs.renameSync(dir,original);
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
