'use strict'; console.log=console.error=(...args)=>require('node:fs').appendFileSync(process.env.TEST_LOG,require('node:util').format(...args)+String.fromCharCode(10));
'use strict';
// node Windows/tests/readers.cjs    or   electron Windows/tests/readers.cjs
// All inputs are synthetic. No live files, settings or network are required.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {crc32,deflateRawSync}=require('node:zlib');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const {handle}=require('../readers/index.cjs');

function pack(entries){
  const locals=[],central=[];let offset=0;
  for(const [name,data] of Object.entries(entries)){
    const label=Buffer.from(name),raw=Buffer.from(data),packed=deflateRawSync(raw);
    const entry=Buffer.alloc(30);
    entry.writeUInt32LE(0x04034b50,0);entry.writeUInt16LE(20,4);entry.writeUInt16LE(8,8);
    entry.writeUInt32LE(crc32(raw),14);entry.writeUInt32LE(packed.length,18);
    entry.writeUInt32LE(raw.length,22);entry.writeUInt16LE(label.length,26);
    locals.push(entry,label,packed);
    const dir=Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50,0);dir.writeUInt16LE(20,4);entry.copy(dir,6,4,30);
    dir.writeUInt32LE(offset,42);central.push(dir,label);
    offset+=entry.length+label.length+packed.length;
  }
  const end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(central.length/2,8);end.writeUInt16LE(central.length/2,10);
  end.writeUInt32LE(Buffer.concat(central).length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...locals,...central,end]);
}
function pdf(){
  const stream=content=>'<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream';
  const content=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 6 0 R 8 0 R] /Count 3 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    stream('BT /F1 15 Tf 15 70 Td (Teaching plan) Tj ET'),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Contents 7 0 R /Resources << /XObject << /Im1 10 0 R >> >> >>',
    stream('q 3 0 0 3 60 50 cm /Im1 Do Q'),
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 240 240] /Contents 9 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    stream('BT /F1 15 Tf 15 70 Td (Practice) Tj ET'),
    '<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /BitsPerComponent 8 /ColorSpace /DeviceGray /Length 1 >>\nstream\nx\nendstream',
    '<< /Author (SECRET) >>'
  ];
  let body='%PDF-1.4\n',indexes='0000000000 65535 f \n';
  for(const [i,o] of content.entries()){
    indexes+=String(body.length).padStart(10,'0')+' 00000 n \n';
    body+=(i+1)+' 0 obj\n'+o+'\nendobj\n';
  }
  const xref=body.length;
  return Buffer.from(body+'xref\n0 12\n'+indexes+'trailer\n<< /Size 12 /Root 1 0 R /Info 11 0 R >>\nstartxref\n'+xref+'\n%%EOF');
}
const presentation={
  'ppt/presentation.xml':'<p:presentation><p:sldIdLst><p:sldId r:id="B"/><p:sldId r:id="C"/><p:sldId r:id="A"/></p:sldIdLst></p:presentation>',
  'ppt/_rels/presentation.xml.rels':'<Relationships><Relationship Id="A" Target="/ppt/slides/slide1.xml"/><Relationship Id="B" Target="slides/slide2.xml"/><Relationship Id="C" Target="slides/slide3.xml"/></Relationships>',
  'ppt/slides/slide1.xml':'<p:sld><p><a:t>目标</a:t></p></p:sld>',
  'ppt/slides/slide2.xml':'<p:sld><p:pic/><a:p><a:t>测量</a:t><a:t>误差</a:t></a:p></p:sld>',
  'ppt/slides/slide3.xml':'<p:sld show="0"><a:p><a:t>SECRET</a:t></a:p></p:sld>',
  'ppt/slides/_rels/slide2.xml.rels':'<Relationships><Relationship Id="N" Type="urn:example/notesSlide" Target="../notesSlides/notesSlide7.xml"/></Relationships>',
  'ppt/notesSlides/notesSlide7.xml':'<p:notes><p:sp><p:ph type="body"/><p:txBody><a:p><a:t>先猜</a:t><a:t>想</a:t></a:p><a:p><a:t>再解释</a:t></a:p></p:txBody></p:sp><p:sp><p:ph type="ftr"/><a:t>SECRET</a:t></p:sp></p:notes>',
  'docProps/core.xml':'<cp:coreProperties><cp:lastModifiedBy>SECRET</cp:lastModifiedBy></cp:coreProperties>'
};
const word='<w:document><w:body><w:p><w:r><w:t>目标 &amp; 方法</w:t></w:r><w:r><w:rPr><w:vanish/></w:rPr><w:t>SECRET</w:t></w:r></w:p><w:del><w:p><w:t>SECRET</w:t></w:p></w:del><w:tbl><w:tr><w:tc><w:p><w:t>观察</w:t></w:p></w:tc><w:tc><w:p><w:t>理由</w:t></w:p><w:p><w:t>误差</w:t></w:p></w:tc></w:tr></w:tbl><w:drawing/></w:body></w:document>';
const sheet='<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>S01</t></is></c><c r="B2"><v>0</v></c><c r="C2"><v>88</v></c></row><row r="4"><c r="A4" t="inlineStr"><is><t>S02</t></is></c><c r="C4"><v>93</v></c></row></sheetData></worksheet>';
const xlsx={
 'xl/workbook.xml':'<workbook><sheets><sheet r:id="S3"/><sheet r:id="S1"/></sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="S1" Type="x/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="S3" Type="x/worksheet" Target="/xl/worksheets/sheet3.xml"/></Relationships>',
 'xl/worksheets/sheet3.xml':sheet,'xl/worksheets/sheet1.xml':'SECRET',
 'xl/sharedStrings.xml':'<sst><si><t>编号</t></si><si><r><t>前</t></r><r><t>测</t></r></si><si><t>后测</t><rPh><t>SECRET</t></rPh></si><si><t>SECRET</t></si></sst>',
 'xl/styles.xml':'<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="10"/></cellXfs></styleSheet>'
};
async function tests(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'teacher-document-'));
  let calls=0;
  function fixture(kind,bytes){
    const file=path.join(dir,'教学 测试'+randomUUID()+'.'+kind);
    fs.writeFileSync(file,bytes);
    return file;
  }
  async function read(action,files,opts={}){
    const {review,ok=true,confirm=false,video}=opts;
    const id=randomUUID();let reply;
    await handle(action,{id,file:'evil-path',notes:true,ocr:true},{
      openFiles:async options=>{assert.equal(options.multiple,action==='readReview');return Array.isArray(files)?files:[files]},
      send:(event,key,result)=>{assert.equal(key,id);assert(!reply);reply={event,result}},
      confirm:async()=>confirm,video,alive:()=>true
    });
    assert(reply);
    const {event,result}=reply;
    assert.equal(event,({readMaterial:'materialPreview',readLesson:'Studio.receive',readInnovation:'Innovation.receive',readReview:'ReviewDesk.receive',readSchedule:'CourseCal.preview',readPairs:'Innovation.receivePairs'})[action]);
    assert.equal(result.ok??!!result.text,ok,JSON.stringify(result).slice(0,320));
    assert(!JSON.stringify(result).includes(dir));
    assert(!JSON.stringify(result).includes('SECRET'));
    if(action!=='readLesson'&&action!=='readReview')assert(!JSON.stringify(result).includes('教学 测试'));
    calls++;return result;
  }
  try{
    const deck=fixture('pptx',pack(presentation)),doc=fixture('docx',pack({'word/document.xml':word,'word/header1.xml':'SECRET'}));
    const plain=await read('readLesson',deck);
    assert.deepEqual(plain.pages.map(p=>[p.n,p.text,p.notes]),[[1,'测量误差',''],[3,'目标','']]);
    const full=await read('readLesson',deck,{confirm:true});
    assert.equal(full.pages[0].notes,'先猜想\n再解释');
    const external=fixture('pptx',pack({...presentation,'ppt/slides/_rels/slide2.xml.rels':'<Relationships><Relationship Id="N" TargetMode="External" Type="x/notesSlide" Target="../notesSlides/notesSlide7.xml"/></Relationships>'}));
    assert(!(await read('readLesson',external,{confirm:true})).pages[0].notes);
    assert.deepEqual((await read('readLesson',doc)).pages.map(p=>p.text),['目标 & 方法','观察\t理由 / 误差']);
    assert.equal((await read('readMaterial',doc)).text,'目标 & 方法\n观察\n理由\n误差');
    assert.equal((await read('readMaterial',deck)).text,'【幻灯片 1】\n测量误差\n【幻灯片 3】\n目标');
    const fpdf=fixture('pdf',pdf());
    assert.deepEqual((await read('readLesson',fpdf)).pages.map(p=>p.text),['Teaching plan','','Practice']);
    assert.match((await read('readMaterial',fpdf)).text,/第 3 页】\nPractice/);
    const txt=fixture('TXT','\ufeff课堂导入\r\n模拟问题\r反馈');
    assert.equal((await read('readMaterial',txt)).text,'课堂导入\n模拟问题\n反馈');
    const large=await read('readMaterial',fixture('txt','课'.repeat(11999)+'🍎'));
    assert(large.truncated&&large.text.length===11999);
    const long=await read('readLesson',fixture('md','a\n'.repeat(410)));
    assert(long.truncated&&long.total===410&&long.pages.length===400);
    assert.equal((await read('readSchedule',fixture('ics','\ufeffBEGIN:VCALENDAR\r\nEND:VCALENDAR'))).text,'BEGIN:VCALENDAR\r\nEND:VCALENDAR');
    const csv='编号,前测,后测\nS01,0,88\nS02,,93';
    assert.equal((await read('readPairs',fixture('csv','\ufeff'+csv))).text,csv);
    assert.equal((await read('readPairs',fixture('xlsx',pack(xlsx)))).text,csv);
    for(const modified of [
      sheet.replace('<v>88','<f>SUM()</f><v>88'),sheet.replace('"C4"','"C3"'),
      sheet.replace('"C4"','"C4" s="1"'),sheet.replace('"C4"','"H4"'),
      sheet.replace('<row r="4">','<row r="4" hidden="1">'),sheet.replace('worksheet>','worksheet><mergeCell/>')
    ])await read('readPairs',fixture('xlsx',pack({...xlsx,'xl/worksheets/sheet3.xml':modified})),{ok:false});
    const captions='1\r\n00:00:12,225 --> 00:00:13,556\r\n核对依据\r\n\r\n2\r\n00:00:15,555 --> 00:00:18,400\r\n改判';
    for(const ext of ['srt','vtt','txt'])assert.equal((await read('readInnovation',fixture(ext,captions))).pages[0].text,captions.replaceAll('\r',''));
    assert.deepEqual((await read('readLesson',fixture('rtf',String.raw`{\rtf1\ansi opening\par reflection\par \u27979?\u35797?{\v SECRET}}`))).pages.map(p=>p.text),['opening','reflection','测试']);
    if(process.platform==='darwin'){
      const bytes=require('node:child_process').execFileSync('/usr/bin/textutil',['-convert','doc','-stdin','-stdout','-format','txt'],{input:'Teaching plan'});
      assert.match((await read('readLesson',fixture('doc',bytes))).pages[0].text,/Teaching plan/);
    }
    const badbody=pack({'word/document.xml':word});badbody[badbody.lastIndexOf(Buffer.from('PK\x01\x02'))+16]^=1;
    for(const bad of [badbody,pack({'word/document.xml':'<!DOCTYPE x>'+word}),pack({'word/document.xml':'<wrong/>'}),
      pack({'word/document.xml':'<w:document>'}),pack({'word/document.xml':'x'.repeat((5<<20)+1)})]){
      await read('readMaterial',fixture('docx',bad),{ok:false});
    }
    await read('readLesson',fixture('doc','<html>SECRET</html>'),{ok:false});
    await read('readMaterial',fixture('txt',Buffer.from([255,252])),{ok:false});
    await read('readMaterial',fixture('txt','a'.repeat(2*1024*1024+1)),{ok:false});
    await read('readMaterial','https://example.invalid/foo.txt',{ok:false});
    if(process.platform!=='win32'){
      const link=path.join(dir,'link.txt');fs.symlinkSync(txt,link);await read('readMaterial',link,{ok:false});
    }
    const clip=fixture('mp4','synthetic video'),bad=fixture('doc','unknown');
    const batch=await read('readReview',[deck,doc,fpdf,bad,clip],{video:{available:['mp4'],review:async file=>{
      assert.equal(file,clip);return {ok:true,pages:[],meta:{video:true},total:0}
    }}});
    const [ppt,wordDoc,pdfInfo,body,media]=batch.files;
    assert(ppt.meta.authorPresent&&ppt.meta.notesSkipped);
    assert.deepEqual(ppt.meta.hiddenPages,[2]);assert.deepEqual(ppt.meta.visualPages,[1]);
    assert(wordDoc.meta.partial);assert(pdfInfo.meta.authorPresent);
    assert.deepEqual(pdfInfo.meta.blankPages,[2]);assert.deepEqual(pdfInfo.meta.visualPages,[2]);
    assert(!body.ok&&media.meta.video);
    await read('readReview',Array(13).fill(deck),{ok:false});
    assert((await read('readSchedule',[],{ok:false})).cancelled);
    let active=true;
    await handle('readLesson',{id:'fixture'},{openFiles:async()=>{active=false;return [doc]},alive:()=>active,send:()=>assert.fail('late response')});
    console.log('PASS',calls,'Windows document bridge checks: DOCX, PPTX + notes, table rows, PDF text/images, XLSX and CSV, RTF, schedule, SRT/VTT, review, limits, cancellation, disclosure.');
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
const electron=process.versions.electron&&process.type==='browser'?require('electron').app:null;
Promise.resolve(electron?.whenReady()).then(tests).then(()=>electron?.exit(0)).catch(e=>{console.error(e);process.exitCode=1;electron?.exit(1)});
