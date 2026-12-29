(() => {
'use strict';
const $=id=>document.getElementById(id), el=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
const world=$('world'), music=$('bgm'), fw=new Fireworks($('fire')), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let scene='home', timers=new Set(),request=0,wantsMusic=false,muted=false,musicEpoch=0,toastTimer,cardData,lastFocus;
function later(ms,fn){const id=setTimeout(()=>{timers.delete(id);fn()},ms);timers.add(id);return id}
function caption(node,text){node.textContent=text;node.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:360})}
function toast(t,ms=2300){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,ms)}
function volume(target,seconds=.6){
 const start=music.volume,begin=performance.now();cancelAnimationFrame(request);
 const step=now=>{let p=Math.min(1,(now-begin)/(1000*seconds));music.volume=Math.max(0,Math.min(1,start+(target-start)*p));if(p<1)request=requestAnimationFrame(step)};
 request=requestAnimationFrame(step)
}
function setAudio(){
 for(const b of [$('sound'),$('firstSound')]){b.setAttribute('aria-pressed',String(wantsMusic));b.classList.toggle('off',muted);b.setAttribute('aria-label',wantsMusic?'关闭音乐':'开启音乐')}
}
function playAudio(){
 const n=++musicEpoch;wantsMusic=true;muted=false;setAudio();music.volume=.38;
 const result=music.play();
 result?.catch(()=>{if(n!==musicEpoch||document.hidden)return;wantsMusic=false;setAudio();toast('轻点右上角，打开音乐')});
}
function toggle(){
 if(wantsMusic){musicEpoch++;music.pause();wantsMusic=false;muted=true;setAudio()}else playAudio();
}
$('firstSound').onclick=$('sound').onclick=toggle;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){music.pause();musicEpoch++}
 else if(wantsMusic)playAudio()
});
function navigate(next){
 timers.forEach(clearTimeout);timers.clear();cancelAnimationFrame(wordLoop);$('toast').hidden=true;
 $(scene).hidden=true;scene=next;world.dataset.part=scene;$(scene).hidden=false;
 world.scrollTop=0;$('sound').hidden=scene==='home';fw.stop();
 if(scene!=='home' && scene!=='letter')fw.start();
 if(wantsMusic)volume(scene==='letter'?.22:scene==='end'?.42:.37);
}
function drift(){
 const layer=$('drift');
 for(let j=0;j<52;j++){
  const leaf=j<11,d=el(leaf?'i':'b'),r=leaf?4+Math.random()*6:1+Math.random()*1.7;
  d.style.cssText='left:'+Math.random()*100+'%;width:'+r+'px;height:'+(leaf?r*.6:r)+'px;animation-delay:-'+Math.random()*16+'s;animation-duration:'+(leaf?10+Math.random()*9:2.2+Math.random()*4)+'s;';
  if(!leaf)d.style.top=Math.random()*96+'%';layer.append(d);
 }
}
drift();setAudio();
window.addEventListener('resize',()=>{if(fw.active)fw.resize()});
const welcome={
 bunny:['贵贵，快来！\n大能猫偷偷排练了好几遍。','他还说，见到你可不能紧张。','我数过了，他一共藏了五颗星。'],
 cat:['……说好替我保密的呢？','好吧，就想看你笑一下。\n我把想说的话都藏在星星里了。','别笑嘛。今晚的烟花，\n都是给你准备的。']
};
let voiced={bunny:0,cat:0};
function say(role){
 const lines=welcome[role],t=lines[voiced[role]++%lines.length];
 document.querySelectorAll('.animal').forEach(b=>b.classList.toggle('says',b.dataset.voice===role));
 $('who').textContent=role==='cat'?'大能猫':'贵贵兔';caption($('line'),t);
 $('meetNext').textContent=voiced.cat?'看看他藏了什么':'大能猫呢？';
}
for(const b of document.querySelectorAll('.animal'))b.onclick=()=>say(b.dataset.voice);
$('firstBunny').onclick=()=>toast('贵贵兔　嘘，有人等你好久了。');
$('firstCat').onclick=()=>toast('大能猫　我才没紧张呢。');
$('enter').onclick=()=>{
 if(!wantsMusic&&!muted)playAudio();
 navigate('hello');say('bunny')
};
$('meetNext').onclick=()=>{if(!voiced.cat)return say('cat');navigate('stars')};
const xy=[[11,58],[30,18],[51,55],[78,30],[88,79]];
const lines=['贵贵，我发现自己有个小习惯。','每次碰到好玩的事，','脑子里就会冒出一句……','“这个得讲给贵贵听。”','所以，今晚这场烟花，\n我也想和你一起看。'];
let found=0,chain=[],nextLineAt=0;
xy.forEach(([x,y],i)=>{
 const b=el('button');b.style.left=x+'%';b.style.top=y+'%';b.setAttribute('aria-label','点亮星星 '+(i+1));
 b.innerHTML='<svg viewBox="0 0 60 60" style="animation-delay:-'+(i*.6)+'s"><use href="#star"/></svg>';
 b.onclick=()=>{
  if(b.disabled)return;b.disabled=true;chain.push([x,y].join(','));document.querySelector('#trail polyline').setAttribute('points',chain.join(' '));
  const a=b.getBoundingClientRect(),box=$('fire').getBoundingClientRect();
  if(!reduced)fw.bloom(a.x+a.width/2-box.x,a.y+a.height/2-box.y);
  const index=found++,now=performance.now(),delay=Math.max(0,nextLineAt-now);nextLineAt=now+delay+[1450,1150,1200,1450,1200][index];
  later(delay,()=>{caption($('starLine'),lines[index]);if(index===4){$('starsHint').hidden=true;$('toWish').hidden=false}});$('progress').textContent='心 动 星 光　'+found+' / 5';
  $('starsTitle').textContent=found===5?'星星都亮了。':'点亮五颗星';
  $('starsHint').textContent='继续点亮下一颗';
  if(found===5)$('starsHint').textContent='';
 };
 $('points').append(b)
});
$('toWish').onclick=()=>navigate('wish');
$('send').onclick=()=>{
 $('words').value='';$('words').blur();$('send').disabled=true;
 $('wish').classList.add('fly');later(reduced?550:2620,()=>openSky())
};
$('words').addEventListener('focus',()=>setTimeout(()=>{if(scene==='wish')$('words').scrollIntoView({block:'center'})},250));
const sky=$('freeSky'), textFX=$('skyWords'), g=textFX.getContext('2d');
let hold=0,pointer=null,sent=false,wordLoop=0,live=false,launchCount=0;
function clearWords(){cancelAnimationFrame(wordLoop);g.clearRect(0,0,textFX.width,textFX.height)}
function openSky(){
 navigate('sky');clearWords();live=false;sky.disabled=false;$('post').hidden=true;$('prelude').hidden=false;
 $('subtitle').textContent='';$('countdown').replaceChildren();$('prelude').querySelector('p').textContent='贵贵，第一朵烟花交给你。';
}
function launch(x,y,heart){
 const w=fw.w,h=fw.h,r=fw.scale*(heart?.35:.14);
 x=Math.max(r,Math.min(w-r,x));y=Math.max(r+h*.035,Math.min(h*.58-r,y));
 fw.shoot(x,y,heart);
 launchCount++;if(launchCount===1 || heart)$('prelude').querySelector('p').textContent=heart?'这一颗心，被你发现啦。':'好看。还有一场，等你来倒数。';
}
sky.addEventListener('contextmenu',e=>e.preventDefault());
sky.addEventListener('pointerdown',e=>{
 if(live||pointer||e.button>0)return;e.preventDefault();
 const rect=sky.getBoundingClientRect();pointer={id:e.pointerId,x:e.clientX-rect.left,y:e.clientY-rect.top};sent=false;
 sky.setPointerCapture?.(e.pointerId);
 hold=setTimeout(()=>{if(pointer&&!live){sent=true;launch(pointer.x,pointer.y,true)}},450)
});
sky.addEventListener('pointerup',e=>{if(pointer?.id!==e.pointerId)return;
 clearTimeout(hold);if(!live&&!sent)launch(pointer.x,pointer.y,false);pointer=null});
function cancelPointer(){clearTimeout(hold);pointer=null}
sky.onpointercancel=sky.onlostpointercapture=cancelPointer;
sky.onclick=e=>{if(!live&&e.detail===0)launch(fw.w/2,fw.h*.27,e.shiftKey)};
// Draw lettering as hundreds of scattered points of light instead of a flat text label.
function skyName(label,duration,cy,frac){
 clearWords();
 const w=fw.w,h=fw.h,d=Math.min(devicePixelRatio||1,2);
 textFX.width=w*d;textFX.height=h*d;g.setTransform(d,0,0,d,0,0);
 const off=el('canvas');off.width=520;off.height=160;const o=off.getContext('2d',{willReadFrequently:true});
 o.font=(label==='2027'?'bold 129px Georgia,serif':'105px Song,serif');o.textAlign='center';o.textBaseline='middle';o.fillStyle=o.strokeStyle='white';o.lineWidth=2.7;o.strokeText(label,260,80);o.fillText(label,260,80);
 const pixels=o.getImageData(0,0,520,160).data,dots=[],k=fw.scale*frac/o.measureText(label).width;
 for(let j=0;j<160;j+=3)for(let i=0;i<520;i+=3)if(pixels[(520*j+i)*4+3]>100)dots.push([(i-260)*k,(j-80)*k,Math.random()*6.28,Math.random()]);
 const t0=performance.now();
 function shine(now){
  const f=(now-t0)/duration;
  g.clearRect(0,0,w,h);if(f>=1)return;
  const approach=1-Math.min(1,f*4),alpha=Math.max(0,Math.min(f*5,1,(1-f)*4));
  for(const [x,y,theta,v] of dots){
   const r=(1-v*.56)*Math.max(1,2.4*k);
   const px=w/2+x+Math.cos(theta)*approach*fw.scale*.12,py=cy*h+y+Math.sin(theta)*approach*fw.scale*.12+Math.max(0,f-.81)**2*200;
   g.fillStyle=v>.76?'#ffabad':'#ffecb0';g.globalAlpha=alpha*.13;g.fillRect(px-r*2,py-r*2,r*4,r*4);
   g.globalAlpha=alpha*(.76+.23*Math.cos(theta+f*12));g.fillStyle=v>.6?'#ffc689':'#fff8dc';g.fillRect(px-r*.75,py-r*.75,r*1.5,r*1.5)
  }
  g.globalAlpha=1;wordLoop=requestAnimationFrame(shine)
 }
 wordLoop=requestAnimationFrame(shine)
}
function sub(t){$('subtitle').textContent=t;$('subtitle').style.opacity=t?1:0}
function begin(){
 if(live)return;cancelPointer();sky.disabled=true;live=true;clearWords();fw.stop();fw.start();sub('');
 $('prelude').hidden=$('post').hidden=true;
 function count(n){const c=el('span');c.textContent=n;$('countdown').replaceChildren(c)}
 count(3);later(1000,()=>count(2));later(2000,()=>count(1));
 later(3000,()=>{
  $('countdown').replaceChildren();fw.finale();if(wantsMusic)volume(.54,2.1);
  later(850,()=>skyName('2027',2560,.285,.5));
  later(1750,()=>sub('贵贵，新年快乐！'));
  later(3950,()=>sub(''));
  later(4340,()=>skyName('贵贵',1970,.292,.255));
  later(4600,()=>sub('谢谢你，陪我走过 2026。'));
  later(8250,()=>{if(wantsMusic)volume(.31,1.2)});
  later(9470,()=>{sub('');$('post').hidden=false;live=false;sky.disabled=false})
 });

}
$('countIn').onclick=$('againShow').onclick=begin;
const words='刚才倒数的时候，我也许了个愿。\n\n不过，先让我好好说声谢谢。\n\n2026 年，谢谢你陪我。好多小事，本来笑一下就过去了。可一想到还能讲给你听，就又开心了一次。\n\n新的一年，愿你常有好消息，偶尔偷个懒，晚上也睡得香。\n\n至于我的愿望嘛……\n明年再遇到好玩的事，\n我还想笑着跟你说——';
const whole=Array.from(words).map(ch=>{const s=el('span');s.textContent=ch;$('letterText').append(s);return s});
function read(){
 if(live)return;navigate('letter');clearWords();cancelPointer();
 $('skip').hidden=false;$('surprise').hidden=true;$('from').style.opacity=0;
 whole.forEach(s=>s.className='');let index=0,done=false;
 function finish(){
  if(done)return;done=true;whole.forEach(s=>s.className='visible');
  $('skip').hidden=true;$('from').style.opacity=1;$('surprise').hidden=false;
 }
 function tick(){
  if(done)return;if(index>=whole.length){finish();return}
  const s=whole[index++];s.className='visible';
  if(s.offsetTop>$('paper').scrollTop+$('paper').clientHeight-20)$('paper').scrollTop=s.offsetTop-60;
  later(/[。，…]/.test(s.textContent)?200:s.textContent==='\n'?120:57,tick)
 }
 $('skip').onclick=finish;$('paper').onclick=finish;
 if(reduced)finish();else later(440,tick)
}
$('read').onclick=read;
$('surprise').onclick=()=>{
 navigate('end');$('end').classList.remove('ready','together');
 fw.shoot(fw.w*.5,fw.h*.285,true);
 later(1520,()=>{$('end').classList.add('together')});
 later(3340,()=>{$('end').classList.add('ready')})
};
$('more').onclick=()=>{openSky();begin()};
$('restart').onclick=()=>{location.reload()};
async function card(){
 if(!$('cardView').hidden)return;
 try{
  lastFocus=document.activeElement;
  cardData=cardData||await window.makeCard();
  $('keepsake').src=cardData;$('download').href=cardData;$('cardView').hidden=false;
  $(scene).inert=true;$('sound').inert=true;$('close').focus();
 }catch(err){toast('纪念卡还没准备好，点一下重试。')}
}
function closeCard(){if($('cardView').hidden)return;$('cardView').hidden=true;$(scene).inert=false;$('sound').inert=false;lastFocus?.focus()}
$('firstSave').onclick=$('card').onclick=card;$('close').onclick=closeCard;
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCard()});
window.addEventListener('pagehide',()=>{$('words').value=''});
})();
