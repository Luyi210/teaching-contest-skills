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
const handoff=process.argv[2]==='--handoff';
const root=handoff?process.argv[3]:fs.mkdtempSync(path.join(base,'教学 升级 [测试]-'));
assert.equal(path.dirname(root),base);
const target=path.join(root,'XiaoLaoshi');
const previous=path.join(base,'previous','XiaoLaoshi');
const oldApp=path.join(previous,'resources','app');
const installed=require(path.join(oldApp,'package.json')).version;
assert.equal(installed,'0.18.0');
const src=path.join(base,'备赛 测试','XiaoLaoshi','resources','app');
const {version}=require(path.join(src,'package.json'));
const feed=require(path.join(oldApp,'updates','feed.cjs'));
const tx=require(path.join(oldApp,'updates','transaction.cjs'));
const zip=path.join(base,'app.zip');
const info=feed.release(fs.readFileSync(path.join(__dirname,'candidate.json')));
assert.equal(info.version,version);assert(feed.newer(version,installed));
const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
const stopIsolatedWin=()=>execFileSync(ps,['-NoProfile','-NonInteractive','-Command',
 'Get-Process -Name XiaoLaoshi -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:CI_APP } | Stop-Process -Force -ErrorAction SilentlyContinue; exit 0'],
 {env:{...process.env,CI_APP:path.join(target,'XiaoLaoshi.exe')}});
function verifyWindow(){
 const script=`
  $until = [DateTime]::UtcNow.AddSeconds(18)
  while ([DateTime]::UtcNow -lt $until) {
    $app = Get-Process -Name XiaoLaoshi -ErrorAction SilentlyContinue |
      Where-Object { $_.Path -eq $env:CI_APP -and $_.MainWindowHandle -ne 0 -and $_.Responding } |
      Select-Object -First 1
    if ($app) {
      Start-Sleep -Milliseconds 950
      $app.Refresh()
      if (!$app.HasExited -and $app.Responding -and $app.MainWindowHandle -ne 0 -and
          $app.MainWindowTitle -and $app.MainWindowTitle -notmatch 'Error|错误') {
          Write-Output ('PASS responsive restarted app PID ' + $app.Id)
          exit 0
      }
    }
    Start-Sleep -Milliseconds 300
  }
  exit 9
 `;
 execFileSync(ps,['-NoProfile','-NonInteractive','-Command',script],{
  env:{...process.env,CI_APP:path.join(target,'XiaoLaoshi.exe')},stdio:'inherit',timeout:25000
 });
}
async function install(stage,expected){
 // This child owns the helper process. Its natural exit must release the
 // helper, which must finish even though its launching process is gone.
 const parent=spawn(process.execPath,[__filename,'--handoff',root,JSON.stringify(stage)],{
  stdio:['ignore','inherit','inherit'],timeout:36000
 });
 try{
  const status=await new Promise((resolve,reject)=>{
   parent.once('error',reject);parent.once('close',resolve);
  });
  assert.equal(status,0,'update initiator must exit normally');
  const deadline=Date.now()+92000;
  while(fs.existsSync(stage.work)&&Date.now()<deadline)await wait(250);
  assert(!fs.existsSync(stage.work),'update transaction incomplete');
  assert.equal(fs.existsSync(stage.backup),expected===0,'swap or rollback result');
  assert(fs.existsSync(path.join(target,'XiaoLaoshi.exe')));
  assert(!fs.readdirSync(target).some(n=>n.startsWith('.updated-')),'uncleared restart acknowledgement');
  verifyWindow();
 }finally{
  stopIsolatedWin();
  await wait(1100);
 }
}
(async()=>{
 if(handoff){
  const stage=JSON.parse(process.argv[4]);
  assert.equal(stage.target,target);
  assert.equal(path.dirname(stage.work),root);
  assert.equal(path.dirname(stage.backup),root);
  const worker=await tx.arm(stage,true);
  assert(!fs.existsSync(stage.backup));
  worker.proceed();
  await wait(450);
  assert(fs.existsSync(path.join(stage.work,'proceed')));
  assert(!fs.existsSync(stage.backup),'must wait for actual parent exit');
  console.log('PASS helper armed and waiting for its own parent process to exit');
  return; // No explicit exit, mock parent, or synthetic process termination.
 }
 if(process.argv[2]==='--channel'){
  assert.equal(info.size,fs.statSync(zip).size);
  const hash=createHash('sha256');
  for await(const chunk of fs.createReadStream(zip))hash.update(chunk);
  assert.equal(hash.digest('hex'),info.sha256);
  console.log('PASS signed candidate and exact ZIP verified with original '+installed+' release');
  const published=await feed.latest();
  const live=published.version===version;
  if(live){
   assert.deepEqual(published,info);
   console.log('PASS production channel now advertises the exact signed release');
  }else{
   assert.equal(published.version,installed,'unexpected published version');
   console.log('Preflight only: production still on '+installed+'. Rerun after publishing for the live startup test.');
  }
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'live='+live+'\n');
  return;
 }
 // Set up the test directory explicitly and verify the whole old release
 // is usable before adding a fictional user file to the portable folder.
 fs.mkdirSync(target);
 for(const entry of fs.readdirSync(previous)){
  fs.cpSync(path.join(previous,entry),path.join(target,entry),{recursive:true,errorOnExist:true,force:false});
 }
 assert.equal(fs.statSync(path.join(target,'XiaoLaoshi.exe')).size,fs.statSync(path.join(previous,'XiaoLaoshi.exe')).size);
 assert.equal(JSON.parse(fs.readFileSync(path.join(target,'resources','app','package.json'),'utf8')).version,installed);
 console.log('PASS staged original Windows '+installed+' in an isolated portable directory');
 const file='老师的材料（模拟）.txt';
 fs.writeFileSync(path.join(target,file),'fixture');
 const stage=await tx.begin(target,installed,info.size);
 fs.copyFileSync(zip,stage.archive);
 await assert.rejects(tx.extract(stage,{...info,sha256:'0'.repeat(64)}));
 assert(!fs.existsSync(path.join(stage.work,'XiaoLaoshi')));
 console.log('PASS wrong digest rejected before extraction');
 await tx.extract(stage,info);
 await install(stage,0);
 assert.equal(fs.readFileSync(path.join(stage.backup,file),'utf8'),'fixture');
 const active=path.join(target,'resources','app','package.json');
 const pkg=JSON.parse(fs.readFileSync(active,'utf8'));
 assert.equal(pkg.main,'main.cjs');
 assert.equal(pkg.version,version);
 assert.equal(JSON.parse(fs.readFileSync(path.join(stage.backup,'resources','app','package.json'),'utf8')).version,installed);
 assert(!fs.existsSync(path.join(target,'resources','app','Web','landscape.js')));
 assert.deepEqual(fs.readFileSync(path.join(target,'resources','app','Web','guanghua.svg')),fs.readFileSync(path.join(src,'Web','guanghua.svg')));
 assert(!fs.existsSync(stage.work));
 console.log('PASS '+installed+' updater installed '+version+', new desktop painted with Guanghua Towers, previous folder retained');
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
