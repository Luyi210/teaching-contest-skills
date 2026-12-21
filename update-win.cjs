'use strict';
// Windows CI only. Exercise the exact updater in the published ZIP without
// modifying its code, installing a test key or touching real user profiles.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const {createHash}=require('node:crypto');
assert(process.env.GITHUB_ACTIONS==='true'&&process.platform==='win32');
const base=process.env.RUNNER_TEMP;
assert(path.isAbsolute(base));
const root=fs.mkdtempSync(path.join(base,'教学 升级 [测试]-'));
const target=path.join(root,'XiaoLaoshi');
const src=path.join(base,'备赛 测试','XiaoLaoshi','resources','app');
// Report native updater failures in the isolated runner only.
const cp=require('node:child_process');
cp.spawn=function(file,args,options){
 const proc=spawn(file,args,{...options,stdio:['ignore','inherit','inherit']});
 proc.on('exit',code=>console.log('Native helper',path.basename(file),code));
 return proc;
};
const tx=require(path.join(src,'updates','transaction.cjs'));
const feed=require(path.join(src,'updates','feed.cjs'));
const {version}=require(path.join(src,'package.json'));
const zip=path.join(base,'app.zip');
const info={version,size:fs.statSync(zip).size,sha256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex')};
const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const stopIsolatedWin=()=>execFileSync(ps,['-NoProfile','-NonInteractive','-Command',
 'Get-Process -Name XiaoLaoshi -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:CI_APP } | Stop-Process -Force -ErrorAction SilentlyContinue; exit 0'],
 {env:{...process.env,CI_APP:path.join(target,'XiaoLaoshi.exe')}});
async function install(stage,expected){
 const parent=spawn(process.execPath,['-e','setInterval(()=>{},3000)'],{stdio:'ignore'});
 let timer;
 try{
  const worker=await tx.arm(stage,true,parent.pid);
  assert(!fs.existsSync(stage.backup));
  worker.proceed();
  await wait(300);
  assert(!fs.existsSync(stage.backup),'must wait for parent exit');
  parent.kill();
  const actual=await Promise.race([worker.done,new Promise(resolve=>{timer=setTimeout(()=>resolve(-1),85000)})]);
  assert.equal(actual,expected,'updater exit status');
 }finally{
  clearTimeout(timer);
  if(!parent.killed)parent.kill();
  await wait(800);
  stopIsolatedWin();
  await wait(800);
 }
}
(async()=>{
 // The signed feed can be published after this pre-publication check.
 let published;
 try{published=await feed.latest(new AbortController().signal)}catch{
  console.log('Live feed unavailable, verify it separately after deploying Pages.');
 }
 if(published?.version===version){
  assert.equal(published.sha256,info.sha256);assert.equal(published.size,info.size);
  console.log('PASS published Ed25519 feed and exact GitHub release');
 }
 fs.mkdirSync(target);
 fs.writeFileSync(path.join(target,'XiaoLaoshi.exe'),'Previous version placeholder');
 const file='老师的材料（模拟）.txt';
 fs.writeFileSync(path.join(target,file),'fixture');
 const stage=await tx.begin(target,'0.17.0',info.size);
 fs.copyFileSync(zip,stage.archive);
 await assert.rejects(tx.extract(stage,{...info,sha256:'0'.repeat(64)}));
 assert(!fs.existsSync(path.join(stage.work,'XiaoLaoshi')));
 console.log('PASS wrong digest rejected before extraction');
 await tx.extract(stage,info);
 await install(stage,0);
 assert.equal(fs.readFileSync(path.join(stage.backup,file),'utf8'),'fixture');
 const active=path.join(target,'resources','app','package.json');
 assert.equal(JSON.parse(fs.readFileSync(active,'utf8')).main,'main.cjs');
 assert(!fs.existsSync(stage.work));
 console.log('PASS verified release ZIP extracted, new desktop painted after restart, previous folder retained');
 // Provoke a startup error after the swap, independently of archive validation.
 // This synthetic file is never distributed in the software.
 const bad=await tx.begin(target,version,info.size);
 fs.mkdirSync(path.join(bad.work,'XiaoLaoshi'));
 fs.writeFileSync(path.join(bad.work,'XiaoLaoshi','XiaoLaoshi.exe'),'not an executable');
 const bytes=fs.statSync(path.join(target,'XiaoLaoshi.exe')).size;
 await install(bad,6);
 assert.equal(fs.statSync(path.join(target,'XiaoLaoshi.exe')).size,bytes);
 assert.equal(JSON.parse(fs.readFileSync(active,'utf8')).version,version);
 assert(!fs.existsSync(bad.backup));
 console.log('PASS simulated launch failure rolled back original release');
})().catch(error=>{console.error(error);process.exitCode=1});
