(()=>{
 'use strict';
 const $=id=>document.getElementById(id),all=sel=>Array.from(document.querySelectorAll(sel));
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const nav=$('siteNav'),menu=$('menu');
 function toggleMenu(open){
  menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'收起导航':'展开导航');
  nav.classList.toggle('opened',open)
 }
 menu.onclick=()=>{
  const open=menu.getAttribute('aria-expanded')!=='true';toggleMenu(open);
  if(open)nav.querySelector('a').focus({preventScroll:true});
 };
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&nav.classList.contains('opened')){toggleMenu(false);menu.focus()}
 });
 document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false)});
 document.addEventListener('focusin',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))toggleMenu(false)});
 matchMedia('(min-width:901px)').addEventListener('change',()=>toggleMenu(false));
 const links=all('#siteNav a');
 if('IntersectionObserver' in window){
  const spy=new IntersectionObserver(changes=>{
   for(const item of changes)if(item.isIntersecting){
    for(const link of links)if(link.hash==='#'+item.target.id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')
   }
  },{rootMargin:'-15% 0px -58% 0px'});
  links.forEach(link=>spy.observe($(link.hash.slice(1))));spy.observe(document.querySelector('.cover'))
 }

 const tips=['先试一句学生能回答的开场白。','只剩十分钟？练一道追问吧。','说“效果好”时，能举个例子吗？','老师好，今天想练哪一段？'];
 const portrait=$('teacher'),base=portrait.src;let cycle=0,timeout;
 $('pet').onclick=()=>{
  $('voice').textContent=tips[cycle++%tips.length];
  if(reduced.matches||navigator.connection?.saveData)return;
  const wave=new Image();
  wave.onload=()=>{
   if(reduced.matches)return;
   portrait.src=wave.src;clearTimeout(timeout);timeout=setTimeout(()=>portrait.src=base,3650)
  };
  wave.src='assets/wave.webp';
 };
 reduced.addEventListener('change',()=>{if(reduced.matches){clearTimeout(timeout);portrait.src=base}});

 const items=all('#tour button[data-skill]'),img=$('workshot'),zoom=$('zoom');
 let selected=3;
 function choose(index,deep=false){
  selected=(index+items.length)%items.length;
  items.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===selected)));
  const cur=items[selected],name=cur.querySelector('span').textContent,id=cur.dataset.skill;
  $('tourNote').textContent=cur.querySelector('small').textContent;
  img.alt=name+'工作台示例';img.src='assets/'+id+'.png';
  $('caption').textContent=name+' · 示例课程';$('count').textContent=(selected+1)+' / '+items.length;
  if(deep)history.replaceState(null,'','#tour-'+id);
 }
 items.forEach((btn,i)=>{
  btn.onclick=()=>choose(i,true);
  btn.onkeydown=e=>{
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[e.key];
   if(delta){e.preventDefault();choose(i+delta,true);items[selected].focus()}
  }
 });
 $('prev').onclick=()=>choose(selected-1,true);$('next').onclick=()=>choose(selected+1,true);
 $('enlarge').onclick=()=>{
  $('zoomPic').src=img.src;$('zoomPic').alt=img.alt;$('picTitle').textContent=img.alt;zoom.showModal();
  const frame=zoom.querySelector('.zoomframe');frame.scrollLeft=0;frame.scrollTop=0;
 };
 function sync(){
  const hash=location.hash.slice(1);
  const deep=items.findIndex(b=>'tour-'+b.dataset.skill===hash);
  if(deep!==-1){choose(deep);$('tour').scrollIntoView({block:'start',behavior:'instant'});return}
  const target=$(hash);
  if(!target)return;
  const details=target.matches('details')?target:target.matches('.skillRow')?target.querySelector('details'):null;
  if(details&&!details.open){details.open=true;target.scrollIntoView({block:'start',behavior:'instant'})}
 }
 choose(3);sync();
 addEventListener('hashchange',sync);
 all('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{if(link.hash===location.hash)sync()}));
 const each=all('.skillRow details'),expand=$('expand');
 function updateExpand(){
  const open=each.every(t=>t.open);expand.textContent=open?'收起全部示例':'展开全部示例';expand.setAttribute('aria-expanded',String(open));
 }
 each.forEach(d=>d.addEventListener('toggle',updateExpand));
 expand.onclick=()=>{const open=!each.every(t=>t.open);each.forEach(d=>d.open=open);updateExpand()};
 async function copy(source,label,ok){
  const original=label.dataset.original||label.textContent;
  label.dataset.original=original;
  try{
   await navigator.clipboard.writeText(source.textContent.trim());label.textContent=ok
  }catch{
   const r=document.createRange(),s=getSelection();r.selectNodeContents(source);s.removeAllRanges();s.addRange(r);label.textContent='已选中，请手动复制'
  }
  clearTimeout(label.timer);label.timer=setTimeout(()=>label.textContent=original,2600)
 }
 all('[data-copy]').forEach(btn=>btn.onclick=()=>copy(btn.parentElement.querySelector('blockquote'),btn.querySelector('span'),'已复制'));
 all('[data-share]').forEach(btn=>btn.onclick=()=>$('shareSite').showModal());
 $('copySite').onclick=()=>copy($('address'),$('copySite').querySelector('span'),'已复制官网链接');
 all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
 for(const el of [zoom,$('shareSite')])el.addEventListener('click',e=>{
  if(e.target!==el)return;
  const rect=el.getBoundingClientRect();
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)el.close()
 });
})();
