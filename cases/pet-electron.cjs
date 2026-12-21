'use strict'; console.log=console.error=(...args)=>require('node:fs').appendFileSync(process.env.TEST_LOG,require('node:util').format(...args)+String.fromCharCode(10));
'use strict';
// Run this entry with the Electron runtime. It never opens a production profile.
const {app,BrowserWindow,screen,powerMonitor}=require('electron');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'xiaolaoshi-pet-smoke-'));
app.setPath('userData',scratch);app.setPath('sessionData',scratch);
const {create}=require('../pet/index.cjs');
app.on('window-all-closed',()=>{});
const wait=t=>new Promise(r=>setTimeout(r,t));
async function until(test,msg,t=6000){
 const start=Date.now();
 while(!await test()){if(Date.now()-start>t)throw Error(msg);await wait(50)}
}
let controller;
const abort=setTimeout(()=>{console.error('TIMEOUT');app.exit(1)},30000);
app.whenReady().then(async()=>{
 app.dock?.hide();
 const errors=[],record={};
 let activated=0,reminders=0,weekly=0;
 const options={getDesk:()=>null,getData:()=>record,openWeekly:()=>weekly++,openDesk:()=>activated++,
  onReminder:at=>{assert.equal(at,record.reminder.at);delete record.reminder;reminders++},
  webRoot:fs.existsSync(path.resolve(__dirname,'../Web'))?path.resolve(__dirname,'../Web'):path.resolve(__dirname,'../../Web')};
 app.on('web-contents-created',(_e,contents)=>{
  contents.on('preload-error',(_e,_p,err)=>errors.push(err.message));
  contents.on('console-message',(_e,...args)=>{const detail=args.find(v=>typeof v==='string');if(/uncaught|error/i.test(detail))errors.push(detail)})
 });
 const main=()=>BrowserWindow.getAllWindows().find(w=>!w.webContents.getURL().includes('?bubble'));
 const bubble=()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().includes('?bubble'));
 controller=create(options);controller.show();controller.play(4);
 await until(()=>main()?.isVisible(),'teacher hidden');
 const win=main(),web=win.webContents;
 const flags=web.getLastWebPreferences();
 assert.equal(flags.sandbox,true);assert.equal(flags.nodeIntegration,false);assert.equal(flags.contextIsolation,true);
 assert.equal(await web.executeJavaScript('typeof require'),'undefined');
 const current=()=>web.executeJavaScript("Number(document.querySelector('#pet img').dataset.pose)");
 const prefs=()=>JSON.parse(fs.readFileSync(path.join(scratch,'pet.json'),'utf8'));
 const reduced=await web.executeJavaScript('matchMedia("(prefers-reduced-motion:reduce)").matches');
 // Headless Windows workers start in reduced-motion mode. Exercise the same
 // preference change event as the isolated renderer without altering OS settings.
 if(reduced){
  assert.equal(await current(),0);
  assert.equal(controller.walkNow(),false);
  web.ipc.emit('reduce',{senderFrame:web.mainFrame},false);
  controller.play(4)
 }
 {
  await until(async()=>await current()===4,'wave missing');
  controller.play(1);await until(async()=>await current()===1,'blink missing');
  for(const n of [2,3,5,6,7,8,9,10]){
   controller.play(n);await until(async()=>await current()===n,'gesture '+n);
   controller.play(1)
  }
  const origin=win.getBounds();win.setPosition(origin.x-128,origin.y,false);
  assert(controller.walkNow());
  await until(async()=>await current()===11,'walking missing');
  await wait(310);
  const stepped=win.getBounds().x;
  controller.play(1);
  assert(stepped<origin.x-128);
  assert(controller.walkNow());await until(async()=>await current()===12,'reverse missing');
  controller.play(1);
 }
 web.ipc.emit('reduce',{senderFrame:web.mainFrame},true);
 await until(async()=>await current()===0,'static pose missing');
 assert.equal(controller.walkNow(),false);
 web.ipc.emit('reduce',{senderFrame:web.mainFrame},reduced);
 console.log('PASS isolated renderer, 10 gestures, both walk directions, static pose and reduced-motion change');
 const base=screen.getPrimaryDisplay().workArea;
 for(const h of [136,238,182]){
  controller.resize(h);assert.equal(prefs().height,h);
  assert(Math.abs(win.getBounds().height-h)<=1)
 }
 controller.reset();assert(Math.abs(win.getBounds().x-(base.x+base.width-14-win.getBounds().width))<2);
 controller.suspend();assert(!win.isVisible());controller.resume();assert(win.isVisible());
 controller.hide();controller.suspend();controller.resume();assert(!win.isVisible());controller.show();
 await web.executeJavaScript("document.getElementById('pet').click()");
 await until(()=>activated===1,'activation missing');
 record.reminder={title:'虚构练习',at:Date.now()+450};controller.schedule(record);
 await until(()=>bubble()?.isVisible(),'notice hidden');
 assert.match(await bubble().webContents.executeJavaScript("document.body.textContent"),/虚构练习/);
 assert.equal(reminders,1);assert(!bubble().isFocused());
 await bubble().webContents.executeJavaScript("document.getElementById('bubble').click()");
 await until(()=>activated===2&&!bubble(),'notice activation missing');
 controller.hide();record.reminder={title:'不打扰',at:Date.now()+80};controller.schedule(record);
 await until(()=>reminders===2,'background clock');assert(!bubble());
 controller.show();record.reminder={title:'已取消',at:Date.now()+80};controller.schedule(record);delete record.reminder;controller.schedule(record);
 await wait(330);assert.equal(reminders,2);assert(!bubble());
 record.reminder={title:'唤醒',at:Date.now()-500};controller.schedule(record);powerMonitor.emit('resume');
 await until(()=>bubble()?.isVisible(),'wake missing');
 assert.equal(reminders,3);
 console.log('PASS resize / reset, hide / resume, click and reminder, cancellation, wake');
 controller.close();assert.equal(BrowserWindow.getAllWindows().length,0);
 assert.deepEqual(errors,[]);assert.equal(weekly,0);
 clearTimeout(abort);app.exit(0)
}).catch(err=>{console.error(err.stack);controller?.close();app.exit(1)});
