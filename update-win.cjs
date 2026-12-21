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
const src=path.join(base,'备赛 测试','XiaoLaoshi','resources','app');
// Isolated native transaction diagnostics. Capture no release data or user files.
const cp=require('node:child_process');
cp.spawn=function(file,args,options){
 const report=fs.openSync(path.join(root,'native.log'),'a');
 if(options.env.XLS_PARENT){
   console.log('Native handoff test',options.detached,options.env.XLS_PARENT);
   const note=message=>"[IO.File]::AppendAllText([IO.Path]::Combine($work, 'trace.txt'), ("+message+") + [Environment]::NewLine)";
   args[args.length-1]=args.at(-1)
     .replace("if (!$parent.WaitForExit", note("'arm ' + $PID + ' for ' + $parent.Id")+'\nif (!$parent.WaitForExit')
     .replace("exit 5",note("'no consent'")+';exit 5')
     .replace('Move-Directory $target $backup', note("'old'")+'\n Move-Directory $target $backup')
     .replace('Move-Directory $incoming $target',note("'new'")+'\n Move-Directory $incoming $target')
     .replace('for ($i = 0; $i -lt 225', note("'pid ' + $next.Id")+'\n for ($i = 0; $i -lt 225')
     .replace('    # Do not terminate',note('$_.Exception.Message + $_.ScriptStackTrace')+'\n    # Do not terminate')
     .replace('Add-Type -AssemblyName System.Windows.Forms',note('$_.Exception.Message + $_.ScriptStackTrace')+'\n exit 7');
 }
 if (options.env.XLS_PARENT) {
    options.env.XLS_INSTALL= args.at(-1);
    args[args.length-1]=`
      $ErrorActionPreference = 'Stop'
      $start = [Diagnostics.ProcessStartInfo]::new()
      $start.FileName = [IO.Path]::Combine($PSHOME, 'powershell.exe')
      $start.Arguments = '-NoProfile -NonInteractive -NoLogo -Command ' + [char]34 + $env:XLS_INSTALL + [char]34
      $start.EnvironmentVariables.Remove('XLS_INSTALL')
      $start.UseShellExecute = $false
      $start.CreateNoWindow = $true
      $start.WorkingDirectory = [IO.Path]::GetDirectoryName($env:XLS_WORK)
      $installer = [Diagnostics.Process]::Start($start)
      $installer.WaitForExit()
      exit $installer.ExitCode
    `
 }
 const proc=spawn(file,args,{...options,detached:false,stdio:['ignore',report,report]});
 fs.closeSync(report);
 return proc;
};
const tx=require(path.join(src,'updates','transaction.cjs'));
const feed=require(path.join(src,'updates','feed.cjs'));
const {version}=require(path.join(src,'package.json'));
const zip=path.join(base,'app.zip');
const info=handoff?null:{version,size:fs.statSync(zip).size,sha256:createHash('sha256').update(fs.readFileSync(zip)).digest('hex')};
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
  const deadline=Date.now()+55000;
  let last='';
  while(fs.existsSync(stage.work)&&Date.now()<deadline){
   try{
    const t=fs.readFileSync(path.join(stage.work,'trace.txt'),'utf8');
    if(t!==last){console.log(t);last=t}
    if(t.includes('line '))break;
   }catch{}
   await wait(500)
  }
  console.log('State',fs.readdirSync(root),fs.existsSync(stage.work)&&fs.readdirSync(stage.work));
  console.log('Diagnostics',fs.readFileSync(path.join(root,'native.log'),'utf8').slice(-1900));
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
  console.log(fs.readdirSync(stage.work));console.log('PASS helper armed and waiting for its own parent process to exit');
  return; // No explicit exit, mock parent, or synthetic process termination.
 }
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
