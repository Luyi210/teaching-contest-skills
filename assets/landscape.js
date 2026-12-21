(function(){
const $=s=>document.querySelector(s)
const svg=(selector,html)=>$(selector).innerHTML=html;
let seed=97;function roll(){seed=seed*16807%2147483647;return seed/2147483647}
function art(){
 const repeat=(count,cell)=>Array.from({length:count},(_,i)=>cell(i)).join('');
 const knots=[[73,196],[101,194],[161,158],[177,175],[184,210],[232,168],[205,141],[249,168],[281,124],[269,154],[312,139],[319,90],[339,93],[381,61],[358,142],[344,165],[327,222],[329,242],[299,251],[276,277],[245,220],[110,161],[48,251],[26,214],[405,134],[424,104],[299,66],[345,51],[360,50],[394,82],[284,264],[311,231],[195,138],[347,130],[151,214],[95,201]];
 svg('#petals',knots.map(([x,y])=>repeat(2+Math.floor(roll()*4),()=>'<use href="#flower" transform="translate('+(x+roll()*29-15)+' '+(y+roll()*24-12)+') rotate('+roll()*360+') scale('+(.25+roll()*.53)+')" opacity="'+(.52+roll()*.48)+'"/>')).join(''));
 svg('#trees',repeat(94,i=>{
   const x=i*5.55, h=10+roll()*53+45*Math.exp(-Math.pow((x-415)/54,2))+40*Math.exp(-Math.pow((x-46)/46,2));
   return '<use href="#firs" transform="translate('+x+' '+(248-roll()*9)+') scale('+(.23+roll()*.5)+' '+(h/110)+')" opacity="'+(.4+roll()*.6)+'"/>';
 }));
 svg('#water',repeat(166,i=>'<path d="M'+(roll()*1600)+' '+(735+roll()*209)+'l'+(4+roll()*134)+' '+((roll()-.5)*2)+'" opacity="'+(.14+roll()*.72)+'"/>'));
 svg('#reeds',repeat(2,i=>'<g fill="var(--wood)" opacity="'+(.38-i*.21)+'" filter="url(#washout)"><path d="M'+(1060-i*76)+' 734Q1230 706 1330 676L1478 686L1620 635V747L1390 744Z"/>'+repeat(126,j=>{
 const x=1190+j*3.6, h=.21+roll()*.42;
 return '<use href="#firs" transform="translate('+x+' '+(727-(x-1190)*.11)+') scale('+(.3+roll()*.63)+' '+(h*(x-1190)/260)+')" />';
 })+'</g>'));
 const noise=document.createElement('canvas');noise.width=noise.height=160;
 const pen=noise.getContext('2d'), image=pen.createImageData(160,160);
 for(let i=0;i<image.data.length;i+=4) {image.data[i]=image.data[i+1]=image.data[i+2]=roll()*255;image.data[i+3]=255}
 pen.putImageData(image,0,0);$('.grain').style.backgroundImage='url('+noise.toDataURL()+')';
}
art();
})();