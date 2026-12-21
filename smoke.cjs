// Loaded only inside an isolated validation copy, never in the distributed application.
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=process.env.CHECK_DIR,pass=process.env.CHECK_PASS;
assert(base&&path.isAbsolute(base)&&fs.existsSync(path.join(base,'isolated.flag')));
assert(['save','restore'].includes(pass));
const home=path.join(base,'小老师备赛助手');
const profile=path.join(home,'个人备赛.json');
const log=(...data)=>fs.appendFileSync(path.join(base,pass+'.log'),data.join(' ')+'\n');
const fail=e=>{log('FAIL',e.stack||e);app.exit(1)};
app.setPath('appData',base);app.setPath('userData',base);
app.setPath('sessionData',base);
dialog.showErrorBox=(...args)=>fail(new Error(args.join(' ')));
process.on('uncaughtException',fail);process.on('unhandledRejection',fail);
const errors=[];
app.on('web-contents-created',(_,wc)=>{
 wc.on('console-message',(e,...args)=>{
  const m=e.message||args[1]||'';
  if(e.level==='error'||args[0]===3){log('renderer',m.slice(0,300));if(/Uncaught|Unable to load preload script/.test(m))errors.push(m)}
 });
 wc.on('did-fail-load',(_,c,d,url)=>log('load error',c,d,url));
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,name){
 for(let i=0;i<100;i++){const value=await fn();if(value)return value;await pause(100)}
 throw Error('timed out: '+name)
}
const match=s=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith(s)&&!w.webContents.isLoading());
process.argv.push('--workbench');
log(process.platform,process.arch,process.versions.electron,pass);
require('./main.cjs');
app.whenReady().then(async()=>{
 assert.equal(app.getPath('userData'),home);
 const w=await until(()=>match('/Web/index.html'),'open workbench');
 const js=s=>w.webContents.executeJavaScript(s);
 await until(()=>js("typeof data!=='undefined' && !!data && !!host && Object.keys(window.teachingModules||{}).length===8"),'8 skills');
 assert.equal(await js('Object.keys(data.tracks).length'),6);
 assert.equal(await js('typeof require'),'undefined');
 assert(await js("document.title==='教学比赛备赛助手'&&['fudan-seal.svg','cfd-logo.png'].every(file=>[...document.images].some(i=>i.src.endsWith(file)&&i.complete&&i.naturalWidth>0&&i.getBoundingClientRect().width>0))"));
 assert(await js("document.querySelector('.institutionMarks img').getBoundingClientRect().bottom<=document.querySelector('.cfdMark').getBoundingClientRect().top+1"));
 log('product name and both visible marks stacked OK');
 await until(()=>js(`[...document.querySelectorAll('.scenery img')].some(i=>
   i.src.endsWith('/guanghua.svg') && i.complete && i.naturalWidth>0
   && i.getBoundingClientRect().width>0 && i.getBoundingClientRect().height>0)`),'Guanghua Towers');
 assert(await js("!document.querySelector('script[src$=\"landscape.js\"]')"));
 log('Guanghua Towers SVG loaded locally, previous lake script absent');
 let checked=false;
 const original=dialog.showMessageBox;
 dialog.showMessageBox=async(...args)=>{checked=args.at(-1).message.includes('预览或测试');return {response:0}};
 await js("document.querySelector('.identity').click();document.querySelector('[data-desk=checkUpdate]').click()");
 await until(()=>checked,'manual check update channel without network');
 dialog.showMessageBox=original;
 log('updates action delivered, no network check in test mode');
 assert(w.isVisible());assert(BrowserWindow.getAllWindows().length>=2);
 if(pass==='restore')assert.equal(await js('record().course'),'物理实验');
 log('ready: isolated workbench, pet, six stages and eight skills');
 for(const tab of ['today','diagnosis','plan','lesson','innovation','review','jury','memory','progress','guide']){
  assert(await js("go('"+tab+"');page.innerText.trim().length>4"),tab);
 }
 await js("go('today');ask('我的作品能打几分？');void 0");
 assert(await js("document.body.innerText.includes('不替评委')"));
 log('10 sections, feedback boundary OK');
 if(pass==='save'){
  await js("record().course='物理实验'; save();void 0");
  await until(()=>fs.existsSync(profile)&&fs.readFileSync(profile,'utf8').includes('物理实验'),'save');
  const file=path.join(base,'试验 课表.ics');
  fs.writeFileSync(file,'BEGIN:VCALENDAR\r\nEND:VCALENDAR');
  let result;
  const read=async(type,f)=>{
   result=null;
   await require('./readers/index.cjs').handle(type,{id:'t1'},{confirm:async()=>false,openFiles:async()=>[f],send:(ev,id,r)=>{result=r}});
   assert(result?.ok??!!result?.text,result?.error||type);
  };
  await read('readSchedule',file);assert(result.text.includes('VCALENDAR'));
  const {createCanvas}=require('@napi-rs/canvas');assert(createCanvas(10,10).toBuffer('image/png').length);
  const pdf=path.join(base,'备赛预览.pdf');fs.writeFileSync(pdf,await w.webContents.printToPDF({}));
  await read('readLesson',pdf);
  log('local save, Chinese ICS filename, native canvas, PDF extraction OK');
  const dest=path.join(base,'本周计划.txt');
  dialog.showSaveDialog=async()=>({filePath:dest,canceled:false});
  await js("post('exportPlan',{text:'物理实验'});void 0");
  await until(()=>fs.existsSync(dest)&&fs.readFileSync(dest,'utf8')==='物理实验','plan export');
  await js("post('pdf',{page:17});void 0");
  const reader=await until(()=>match('/manual/index.html'),'handbook');
  await until(()=>reader.webContents.executeJavaScript("!!document.querySelector('canvas')&&document.title.includes('第 17 / 41')"),'manual page 17');
  assert(await reader.webContents.executeJavaScript("[...document.images].every(i=>i.complete&&i.naturalWidth>0)&&document.querySelector('.marks img').getBoundingClientRect().bottom<document.querySelector('.marks span').getBoundingClientRect().top"));
  log('plan export and handbook p.17 OK');reader.close();
 }else log('saved course restored');
 if(process.platform==='win32'){
  const key='dummy-integration-value';
  const config=path.join(home,'模型设置.json');
  if(pass==='save'){
   await js("callNative('configure',{model:'deepseek-flash',key:'"+key+"'}).promise");
   assert(!fs.readFileSync(config,'utf8').includes(key));
   assert(await js('assistant.enabled'));
   await js("callNative('disable').promise");
  }else{
   assert(await js('assistant.hasKey&&!assistant.enabled'));
   await js("callNative('enable').promise");
   assert(await js('assistant.enabled'));
   await js("callNative('forget').promise");
   assert(!fs.existsSync(config));
  }
  log('Windows local credential protection OK');
 }
 w.close();await pause(200);assert(!w.isDestroyed()&&!w.isVisible());
 assert.equal(errors.length,0);
 log('PASS',pass);app.quit()
}).catch(fail);
setTimeout(()=>fail(Error('forced test timeout')),55000).unref();
